import { and, desc, eq, gte, inArray, like, lt, or, sql } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import * as s from './schema';
import { markPaidElsewhere, type Plan, type PlanInst } from '../core/bnpl/engine';
import type { BankCode } from '../core/types';
import { MERCHANTS, merchantIdentity, merchantKey, normalizeMerchant } from '../core/categorize';
import type { FxCache } from '../core/remittance';

export type Db = BaseSQLiteDatabase<'sync', any, typeof s>;

let counter = 0;
export function newId(prefix = ''): string {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** FNV-1a 32-bit ×2 — dedupe key for raw messages (local only, not a security hash). */
export function hashBody(body: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < body.length; i++) {
    const c = body.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x811c9dc5) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

// ─────────────── settings ───────────────
export const SettingKeys = {
  lang: 'lang',
  salaryDay: 'salary_day',
  salaryH: 'salary_h',
  calendar: 'calendar', // 'gregorian' | 'hijri'
  egpRate: 'egp_rate', // deprecated (pre-1.3 manual EGP rate)
  fxCache: 'fx_cache', // JSON FxCache: daily SAR rates from our server (journey 8)
  remittanceTracking: 'remittance_tracking', // 'yes' | 'no' after the first-transfer question
  onboarded: 'onboarded',
  banks: 'banks', // JSON BankCode[]
  autoCapturedTotal: 'auto_captured_total',
  /** JSON Consent. Privacy notice acceptance. */
  consentPrivacy: 'consent_privacy',
  /** JSON Consent. "Offers where you already spend" — OFF unless the user turns it on. Gates nothing else. */
  consentOffers: 'consent_offers',
  /** ISO time of the last "delete everything": queued captures from before it are dropped. */
  captureResetAt: 'capture_reset_at',
  pendingServerDelete: 'pending_server_delete',
  reviewMode: 'review_mode',
  setupStage: 'setup_stage', // 'example' (example home + gate) | 'setup' (in the setup sheet) | 'done' // '1' after the App Review code
  appLock: 'app_lock', // '1' = Face ID / passcode on open (X1)
  salarySource: 'salary_source',
  firstAutoTracked: 'first_auto_tracked',
  installmentReminders: 'installment_reminders', // '1' (default) | '0'
  travelUntil: 'travel_until', // ISO: stalled-capture checks paused (AC11.5) // canonical payer of the last salary deposit (B4)
  entitlementCache: 'entitlement_cache', // last known 'active' | 'locked'
  trialCardDismissedFor: 'trial_card_dismissed_for',
  cancelCardShownFor: 'cancel_card_shown_for', // expiresAt of the cancelled period the card was closed for // expiresAt of the trial the card was closed for
} as const;

// ─────────────── FX (journey 8) ───────────────
export function remittanceDetails(db: Db, txIds: string[]) {
  if (!txIds.length) return new Map<string, Omit<s.Remittance, 'transactionId' | 'egpH'>>();
  const rows = db.select().from(s.remittances).where(inArray(s.remittances.transactionId, txIds)).all();
  return new Map(rows.map((r) => [r.transactionId, { country: r.country, currency: r.currency, foreignMinor: r.foreignMinor, rate: r.rate, rateDate: r.rateDate, feeH: r.feeH }]));
}
export function getFxCache(db: Db): FxCache | null {
  const v = getSetting(db, SettingKeys.fxCache);
  if (!v) return null;
  try { return JSON.parse(v) as FxCache; } catch { return null; }
}
export function setFxCache(db: Db, c: FxCache) {
  setSetting(db, SettingKeys.fxCache, JSON.stringify(c));
}

/** "Don't track" → external transfers are recorded as ordinary transfers (AC8.5). */
export function setRemittanceTracking(db: Db, on: boolean) {
  setSetting(db, SettingKeys.remittanceTracking, on ? 'yes' : 'no');
  if (!on) db.update(s.transactions).set({ category: 'transfers' }).where(eq(s.transactions.kind, 'remittance')).run();
}

// ─────────────── consents ───────────────
export const CONSENT_VERSIONS = { privacy: '2026-12-14', offers: '2026-12-14', ai: '2026-12-15', notification_access: '2026-12-15' } as const;
export interface Consent { granted: boolean; version: string; at: string }

const consentKey = (kind: keyof typeof CONSENT_VERSIONS) => `consent_${kind}`;

export function getConsent(db: Db, kind: keyof typeof CONSENT_VERSIONS): Consent | null {
  const v = getSetting(db, consentKey(kind));
  if (!v) return null;
  try { return JSON.parse(v) as Consent; } catch { return null; }
}
export function setConsent(db: Db, kind: keyof typeof CONSENT_VERSIONS, granted: boolean, now: Date): Consent {
  const c: Consent = { granted, version: CONSENT_VERSIONS[kind], at: now.toISOString() };
  setSetting(db, consentKey(kind), JSON.stringify(c));
  return c;
}
/**
 * Apple 5.1.2: sanitized text goes to an outside AI service (Anthropic) only after the user agreed.
 * Off by default; without it unclear messages become "needs an answer" cards.
 */
export function aiAllowed(db: Db): boolean {
  const c = getConsent(db, 'ai');
  return !!c && c.granted;
}

/** Offers are allowed only with an explicit grant of the current version. Default: off. */
export function offersAllowed(db: Db): boolean {
  const c = getConsent(db, 'offers');
  return !!c && c.granted && c.version === CONSENT_VERSIONS.offers;
}

// ─────────────── merchants ───────────────
/** Insert the built-in dictionary (idempotent). New dictionary entries are added on the next run. */
export function seedMerchants(db: Db, now: Date) {
  const at = now.toISOString();
  db.transaction((t) => {
    for (const m of MERCHANTS) {
      t.insert(s.merchants).values({ canonicalId: m.key, nameAr: m.ar, nameEn: m.en, category: m.category, source: 'seed', createdAt: at }).onConflictDoNothing().run();
      for (const a of new Set([...m.aliases, m.en, m.ar].map(normalizeMerchant).filter(Boolean))) {
        t.insert(s.merchantAliases).values({ alias: a, canonicalId: m.key }).onConflictDoNothing().run();
      }
    }
  });
}

/**
 * Map a merchant string from a message to its canonical id, learning the spelling as an alias.
 * Known alias → its merchant; else dictionary / normalized id (merchantIdentity).
 */
export function resolveMerchant(db: Db, raw: string | undefined | null, cityTail: string | undefined, now: Date): { key: string; branch?: string } | null {
  const id = merchantIdentity(raw, cityTail);
  if (!id) return null;
  const known = db.select().from(s.merchantAliases).where(eq(s.merchantAliases.alias, id.alias)).get();
  if (known) return { key: known.canonicalId, branch: id.branch };
  const e = id.entry;
  db.insert(s.merchants)
    .values({ canonicalId: id.key, nameAr: e?.ar ?? null, nameEn: e?.en ?? raw!.trim(), category: e?.category ?? null, source: e ? 'seed' : 'learned', createdAt: now.toISOString() })
    .onConflictDoNothing()
    .run();
  db.insert(s.merchantAliases).values({ alias: id.alias, canonicalId: id.key }).onConflictDoNothing().run();
  return { key: id.key, branch: id.branch };
}

/** How much and how often the user spends at one merchant (net of refunds is out of scope here). */
export function merchantSpend(db: Db, canonicalId: string, fromIso?: string): { count: number; totalSarH: number } {
  const r = db
    .select({ n: sql<number>`count(*)`, t: sql<number>`coalesce(sum(${s.transactions.amountSarH}), 0)` })
    .from(s.transactions)
    .where(and(eq(s.transactions.merchantKey, canonicalId), eq(s.transactions.direction, 'out'), fromIso ? gte(s.transactions.occurredAt, fromIso) : undefined))
    .get()!;
  return { count: Number(r.n), totalSarH: Number(r.t) };
}

export function getSetting(db: Db, key: string): string | null {
  return db.select().from(s.settings).where(eq(s.settings.key, key)).get()?.value ?? null;
}
export function setSetting(db: Db, key: string, value: string) {
  db.insert(s.settings).values({ key, value }).onConflictDoUpdate({ target: s.settings.key, set: { value } }).run();
}
export function getNumber(db: Db, key: string): number | null {
  const v = getSetting(db, key);
  return v === null ? null : Number(v);
}

// ─────────────── accounts ───────────────
export function findOrCreateAccount(db: Db, bank: BankCode, last4: string | undefined, kindHint: 'debit' | 'credit', now: Date, network?: string): { account: s.Account; created: boolean } {
  const r = findOrCreateAccountInner(db, bank, last4, kindHint, now, network);
  if (network && !r.account.network) {
    db.update(s.accounts).set({ network }).where(eq(s.accounts.id, r.account.id)).run();
    r.account = { ...r.account, network };
  }
  return r;
}

function findOrCreateAccountInner(db: Db, bank: BankCode, last4: string | undefined, kindHint: 'debit' | 'credit', now: Date, network?: string): { account: s.Account; created: boolean } {
  const l4 = last4 ?? null;
  const existing = db
    .select()
    .from(s.accounts)
    .where(and(eq(s.accounts.bank, bank), l4 === null ? sql`${s.accounts.last4} is null` : eq(s.accounts.last4, l4)))
    .get();
  if (existing) return { account: existing, created: false };
  // No card/account number in the message → attach to that bank's existing account (most used).
  if (l4 === null) {
    const any = db.select().from(s.accounts).where(and(eq(s.accounts.bank, bank), eq(s.accounts.archived, false))).orderBy(s.accounts.createdAt).get();
    if (any) return { account: any, created: false };
  }
  const row: s.Account = {
    id: newId('a_'),
    bank,
    kind: kindHint,
    last4: l4,
    network: network ?? null,
    nickname: null,
    openingBalanceH: null,
    openingBalanceAt: null,
    lastBalanceH: null,
    lastBalanceAt: null,
    creditLimitH: null,
    dueDay: null,
    minDueH: null,
    archived: false,
    createdAt: now.toISOString(),
  };
  db.insert(s.accounts).values(row).run();
  return { account: row, created: true };
}

export function listAccounts(db: Db): s.Account[] {
  return db.select().from(s.accounts).where(eq(s.accounts.archived, false)).all();
}

/** Balance from the bank message when known; else opening balance + movements after it. Never invented. */
export function accountBalance(db: Db, acc: s.Account): number | null {
  if (acc.lastBalanceH !== null && (!acc.openingBalanceAt || (acc.lastBalanceAt ?? '') >= acc.openingBalanceAt)) {
    const since = acc.lastBalanceAt!;
    return acc.lastBalanceH + movementsSince(db, acc.id, since, true);
  }
  if (acc.openingBalanceH !== null && acc.openingBalanceAt) return acc.openingBalanceH + movementsSince(db, acc.id, acc.openingBalanceAt, false);
  return null;
}

function movementsSince(db: Db, accountId: string, sinceIso: string, exclusive: boolean): number {
  const rows = db
    .select({ amount: s.transactions.amountSarH, direction: s.transactions.direction })
    .from(s.transactions)
    .where(and(eq(s.transactions.accountId, accountId), exclusive ? sql`${s.transactions.occurredAt} > ${sinceIso}` : gte(s.transactions.occurredAt, sinceIso), sql`${s.transactions.splitParentId} is null`, sql`${s.transactions.balanceAfterH} is null`))
    .all();
  return rows.reduce((sum, r) => sum + (r.direction === 'in' ? r.amount : -r.amount), 0);
}

export function setOpeningBalance(db: Db, accountId: string, balanceH: number, at: Date) {
  db.update(s.accounts).set({ openingBalanceH: balanceH, openingBalanceAt: at.toISOString() }).where(eq(s.accounts.id, accountId)).run();
}

export function recordBalanceFromMessage(db: Db, accountId: string, balanceH: number, atIso: string) {
  const acc = db.select().from(s.accounts).where(eq(s.accounts.id, accountId)).get();
  if (!acc) return;
  if (!acc.lastBalanceAt || atIso >= acc.lastBalanceAt) {
    db.update(s.accounts).set({ lastBalanceH: balanceH, lastBalanceAt: atIso }).where(eq(s.accounts.id, accountId)).run();
  }
}

// ─────────────── category rules ───────────────
export function getUserRules(db: Db): Map<string, string> {
  return new Map(db.select().from(s.categoryRules).all().map((r) => [r.merchantKey, r.category]));
}

/** "Remember" a category for a merchant; optionally re-categorize past transactions. */
export function rememberCategory(db: Db, merchantKey: string, category: string, applyToPast: boolean, now: Date) {
  db.insert(s.categoryRules)
    .values({ merchantKey, category, source: 'user', updatedAt: now.toISOString() })
    .onConflictDoUpdate({ target: s.categoryRules.merchantKey, set: { category, source: 'user', updatedAt: now.toISOString() } })
    .run();
  if (applyToPast) {
    db.update(s.transactions).set({ category }).where(and(eq(s.transactions.merchantKey, merchantKey), inArray(s.transactions.kind, ['purchase', 'refund']))).run();
  }
}

// ─────────────── transactions ───────────────
export function insertTransaction(db: Db, tx: s.NewTransaction) {
  db.insert(s.transactions).values(tx).run();
}

export function updateTransaction(db: Db, id: string, patch: Partial<s.NewTransaction>) {
  db.update(s.transactions).set(patch).where(eq(s.transactions.id, id)).run();
}

export function getTransaction(db: Db, id: string): s.Transaction | undefined {
  return db.select().from(s.transactions).where(eq(s.transactions.id, id)).get();
}

export interface TxQuery {
  search?: string;
  category?: string;
  accountId?: string;
  direction?: 'in' | 'out';
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export function listTransactions(db: Db, q: TxQuery = {}): s.Transaction[] {
  const conds = [sql`${s.transactions.splitParentId} is null`];
  if (q.search) {
    const term = `%${q.search}%`;
    conds.push(or(like(s.transactions.merchantRaw, term), like(s.transactions.merchantName, term), like(s.transactions.note, term), like(s.transactions.merchantKey, term))!);
  }
  if (q.category) conds.push(eq(s.transactions.category, q.category));
  if (q.accountId) conds.push(eq(s.transactions.accountId, q.accountId));
  if (q.direction) conds.push(eq(s.transactions.direction, q.direction));
  if (q.from) conds.push(gte(s.transactions.occurredAt, q.from));
  if (q.to) conds.push(lt(s.transactions.occurredAt, q.to));
  return db
    .select()
    .from(s.transactions)
    .where(and(...conds))
    .orderBy(desc(s.transactions.occurredAt))
    .limit(q.limit ?? 200)
    .offset(q.offset ?? 0)
    .all();
}

/** Recent duplicate from another channel (same account, amount, kind within 2 minutes). */
/** AC2.4: the same purchase arriving by SMS and by app notification within 10 minutes. */
export const CROSS_CHANNEL_DEDUPE_MS = 10 * 60_000;

/**
 * Same card + same amount + same kind within ±10 minutes, from a DIFFERENT channel (source/sender/app).
 * Two identical messages from the same channel are two real purchases (two coffees), so they stay.
 */
export function findNearDuplicate(db: Db, accountId: string | null, amountH: number, kind: string, atIso: string, channel?: { source: string; sender?: string | null; pkg?: string | null }): s.Transaction | undefined {
  const t = new Date(atIso).getTime();
  const lo = new Date(t - CROSS_CHANNEL_DEDUPE_MS).toISOString();
  const hi = new Date(t + CROSS_CHANNEL_DEDUPE_MS).toISOString();
  const near = db
    .select({ tx: s.transactions, raw: s.rawMessages })
    .from(s.transactions)
    .leftJoin(s.rawMessages, eq(s.rawMessages.id, s.transactions.rawMessageId))
    .where(and(accountId ? eq(s.transactions.accountId, accountId) : sql`1=1`, eq(s.transactions.amountH, amountH), eq(s.transactions.kind, kind), gte(s.transactions.occurredAt, lo), lt(s.transactions.occurredAt, hi)))
    .all();
  const sameChannel = (r: s.RawMessage | null) => !!channel && !!r && r.source === channel.source && (r.sender ?? null) === (channel.sender ?? null) && (r.pkg ?? null) === (channel.pkg ?? null);
  return near.find((n) => n.tx.source !== 'manual' && !sameChannel(n.raw))?.tx;
}

/** Split: children carry the parts; the parent stays for history but is hidden from lists/totals. */
export function splitTransaction(db: Db, parentId: string, parts: { amountH: number; category: string; note?: string }[]) {
  const parent = getTransaction(db, parentId);
  if (!parent) throw new Error('not found');
  const sum = parts.reduce((a, p) => a + p.amountH, 0);
  if (sum !== parent.amountSarH) throw new Error('split parts must add up to the total');
  db.transaction((txdb) => {
    for (const p of parts) {
      txdb.insert(s.transactions).values({ ...parent, id: newId('t_'), amountH: p.amountH, amountSarH: p.amountH, currency: 'SAR', category: p.category, note: p.note ?? parent.note, splitParentId: null, balanceAfterH: null }).run();
    }
    // Hide the parent by marking it as its own split parent.
    txdb.update(s.transactions).set({ splitParentId: parent.id }).where(eq(s.transactions.id, parent.id)).run();
  });
}

// ─────────────── BNPL plans ───────────────
export function loadPlans(db: Db, opts: { openOnly?: boolean } = {}): Plan[] {
  const plans = opts.openOnly ? db.select().from(s.bnplPlans).where(eq(s.bnplPlans.status, 'open')).all() : db.select().from(s.bnplPlans).all();
  if (!plans.length) return [];
  const insts = db.select().from(s.installments).where(inArray(s.installments.planId, plans.map((p) => p.id))).all();
  return plans.map((p) => ({
    id: p.id,
    provider: p.provider,
    planType: p.planType,
    merchantName: p.merchantName,
    category: p.category,
    totalH: p.totalH,
    count: p.count,
    installmentH: p.installmentH,
    status: p.status,
    closedReason: p.closedReason,
    createdAt: p.createdAt,
    installments: insts.filter((i) => i.planId === p.id).sort((a, b) => a.seq - b.seq).map((i): PlanInst => ({ id: i.id, seq: i.seq, dueDate: i.dueDate, amountH: i.amountH, status: i.status, paidAt: i.paidAt, transactionId: i.transactionId, unpaidConfirmedAt: i.unpaidConfirmedAt })),
  }));
}

/** User says a deposit is the salary → it starts the new cycle and its payer is remembered (B4). */
export function confirmSalary(db: Db, txId: string) {
  const tx = getTransaction(db, txId);
  if (!tx) return;
  updateTransaction(db, txId, { kind: 'salary', category: 'income' });
  // Same payer key the pipeline uses (B4).
  setSetting(db, SettingKeys.salarySource, merchantKey(tx.merchantRaw) ?? tx.merchantKey ?? 'unknown');
  setSetting(db, SettingKeys.salaryH, String(tx.amountSarH));
}

/** "Paid from another card": closes the installment and records it as spending (journey 4). */
export function payInstallmentElsewhere(db: Db, plan: Plan, installmentId: string, now: Date) {
  const inst = plan.installments.find((i) => i.id === installmentId);
  if (!inst || inst.status !== 'scheduled') return;
  const txId = newId('t_');
  insertTransaction(db, {
    id: txId, accountId: null, amountH: inst.amountH, currency: 'SAR', amountSarH: inst.amountH, direction: 'out', kind: 'bnpl',
    merchantKey: plan.provider, merchantRaw: null, merchantName: plan.merchantName ?? null, merchantBranch: null, category: plan.category ?? 'installments',
    occurredAt: now.toISOString(), note: null, source: 'manual', rawMessageId: null, installmentId: inst.id, balanceAfterH: null, splitParentId: null,
    needsReview: false, autoClassified: false, createdAt: now.toISOString(),
  });
  savePlan(db, markPaidElsewhere(plan, installmentId, now));
}

export function savePlan(db: Db, plan: Plan) {
  db.transaction((t) => {
    t.insert(s.bnplPlans)
      .values({
        id: plan.id,
        provider: plan.provider,
        planType: plan.planType,
        merchantName: plan.merchantName ?? null,
        category: plan.category ?? null,
        totalH: plan.totalH,
        count: plan.count,
        installmentH: plan.installmentH,
        firstDue: plan.installments[0]?.dueDate ?? '',
        status: plan.status,
        closedReason: plan.closedReason ?? null,
        createdAt: plan.createdAt,
      })
      .onConflictDoUpdate({ target: s.bnplPlans.id, set: { status: plan.status, closedReason: plan.closedReason ?? null, totalH: plan.totalH, merchantName: plan.merchantName ?? null, category: plan.category ?? null } })
      .run();
    for (const i of plan.installments) {
      t.insert(s.installments)
        .values({ id: i.id, planId: plan.id, seq: i.seq, dueDate: i.dueDate, amountH: i.amountH, status: i.status, paidAt: i.paidAt ?? null, transactionId: i.transactionId ?? null, unpaidConfirmedAt: i.unpaidConfirmedAt ?? null })
        .onConflictDoUpdate({ target: s.installments.id, set: { amountH: i.amountH, status: i.status, paidAt: i.paidAt ?? null, transactionId: i.transactionId ?? null, unpaidConfirmedAt: i.unpaidConfirmedAt ?? null } })
        .run();
      if (i.transactionId) t.update(s.transactions).set({ installmentId: i.id }).where(eq(s.transactions.id, i.transactionId)).run();
    }
  });
}

// ─────────────── review cards ───────────────
export function addReviewCard(db: Db, type: s.ReviewCard['type'], refId: string | null, payload: Record<string, unknown>, now: Date): string {
  // One open card per (type, ref).
  if (refId) {
    const dup = db.select().from(s.reviewCards).where(and(eq(s.reviewCards.type, type), eq(s.reviewCards.refId, refId), eq(s.reviewCards.status, 'open'))).get();
    if (dup) return dup.id;
  }
  const id = newId('r_');
  db.insert(s.reviewCards).values({ id, type, refId, payload, status: 'open', createdAt: now.toISOString() }).run();
  return id;
}

/** R7 priority: installments first, then transfers, then everything else. */
export function cardPriority(c: Pick<s.ReviewCard, 'type' | 'payload'>): number {
  if (c.type.startsWith('bnpl_')) return 0;
  const kind = (c.payload as Record<string, unknown> | null)?.kind;
  if (c.type === 'remittance_track' || c.type === 'salary_check' || kind === 'transfer_out' || kind === 'transfer_in' || kind === 'remittance') return 1;
  return 2;
}

// ─────────────── needs an answer (UX 1.3: no daily cap) ───────────────

/** Every open question, oldest first (R7 cap removed in UX-SPEC 1.3). */
export function listOpenCards(db: Db): s.ReviewCard[] {
  return db.select().from(s.reviewCards).where(eq(s.reviewCards.status, 'open')).orderBy(s.reviewCards.createdAt).all();
}
export function unreadCardCount(db: Db): number {
  return Number(db.select({ n: sql<number>`count(*)` }).from(s.reviewCards).where(and(eq(s.reviewCards.status, 'open'), sql`${s.reviewCards.readAt} is null`)).get()!.n);
}
export function markCardsRead(db: Db, ids: string[] | 'all', now: Date) {
  const cond = ids === 'all' ? and(eq(s.reviewCards.status, 'open'), sql`${s.reviewCards.readAt} is null`) : and(inArray(s.reviewCards.id, ids.length ? ids : ['-']), sql`${s.reviewCards.readAt} is null`);
  db.update(s.reviewCards).set({ readAt: now.toISOString() }).where(cond).run();
}

/**
 * "Clear all" removes the questions only. Transactions stay, counted in every total, with the
 * category «غير مصنّف» (findable by filter). An unclear message with a known amount becomes such a
 * transaction so nothing silently drops out of "left" (UX 1.3, AC5.2).
 */
export function clearAllCards(db: Db, now: Date): number {
  const open = listOpenCards(db);
  db.transaction((t) => {
    for (const c of open) {
      const p = (c.payload ?? {}) as Record<string, unknown>;
      const txId = typeof p.transactionId === 'string' ? p.transactionId : c.type === 'bnpl_unknown' || c.type === 'bnpl_late_fee' || c.type === 'salary_check' ? c.refId : null;
      if (txId && (c.type === 'category' || c.type === 'bnpl_unknown')) {
        t.update(s.transactions).set({ category: 'uncategorized', needsReview: false }).where(eq(s.transactions.id, txId)).run();
      } else if (txId) {
        t.update(s.transactions).set({ needsReview: false }).where(eq(s.transactions.id, txId)).run();
      }
      if (c.type === 'unknown_tx' && typeof p.amountH === 'number' && p.amountH > 0) {
        const raw = c.refId ? t.select().from(s.rawMessages).where(eq(s.rawMessages.id, c.refId)).get() : undefined;
        t.insert(s.transactions).values({
          id: newId('t_'), accountId: null, amountH: p.amountH, currency: 'SAR', amountSarH: p.amountH, direction: 'out', kind: 'purchase',
          merchantKey: null, merchantRaw: null, merchantName: null, merchantBranch: null, category: 'uncategorized',
          occurredAt: raw?.receivedAt ?? c.createdAt, note: null, source: 'sms', rawMessageId: c.refId ?? null, installmentId: null,
          balanceAfterH: null, splitParentId: null, needsReview: false, autoClassified: false, createdAt: now.toISOString(),
        }).run();
      }
      t.update(s.reviewCards).set({ status: 'dismissed', closedAt: now.toISOString() }).where(eq(s.reviewCards.id, c.id)).run();
    }
  });
  return open.length;
}

/** A question the user already dismissed for this ref is not asked again (e.g. "was it paid?"). */
export function wasAsked(db: Db, type: s.ReviewCard['type'], refId: string): boolean {
  return !!db.select({ id: s.reviewCards.id }).from(s.reviewCards).where(and(eq(s.reviewCards.type, type), eq(s.reviewCards.refId, refId))).get();
}

export const CARD_IGNORE_DAYS = 7;

/**
 * Cards ignored for 7 days close themselves; the transaction keeps the best guess and is labelled
 * "auto-classified" (AC5.4). Installment questions never expire — debt truth needs an answer.
 */
export function expireIgnoredCards(db: Db, now: Date): number {
  const cutoff = new Date(now.getTime() - CARD_IGNORE_DAYS * 86400_000).toISOString();
  const old = db.select().from(s.reviewCards).where(and(eq(s.reviewCards.status, 'open'), lt(s.reviewCards.createdAt, cutoff))).all();
  let n = 0;
  for (const c of old) {
    if (c.type.startsWith('bnpl_')) continue;
    const txId = (c.payload as Record<string, unknown> | null)?.transactionId;
    if (typeof txId === 'string') db.update(s.transactions).set({ needsReview: false, autoClassified: true }).where(eq(s.transactions.id, txId)).run();
    db.update(s.reviewCards).set({ status: 'expired', closedAt: now.toISOString() }).where(eq(s.reviewCards.id, c.id)).run();
    n++;
  }
  return n;
}

function localYmd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function openReviewCards(db: Db, limit = 3): s.ReviewCard[] {
  return db.select().from(s.reviewCards).where(eq(s.reviewCards.status, 'open')).orderBy(desc(s.reviewCards.createdAt)).limit(limit).all();
}

export function closeReviewCard(db: Db, id: string, status: 'answered' | 'dismissed' = 'answered', now = new Date()) {
  db.update(s.reviewCards).set({ status, closedAt: now.toISOString() }).where(eq(s.reviewCards.id, id)).run();
}

// ─────────────── subscriptions ───────────────
export function suggestSubscription(db: Db, merchantKey: string, amountH: number, occurredAt: Date) {
  const next = new Date(occurredAt.getFullYear(), occurredAt.getMonth() + 1, occurredAt.getDate());
  const ymdNext = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  const existing = db.select().from(s.subscriptions).where(eq(s.subscriptions.merchantKey, merchantKey)).get();
  if (existing) {
    if (existing.status === 'tracked') db.update(s.subscriptions).set({ nextDate: ymdNext, amountH }).where(eq(s.subscriptions.id, existing.id)).run();
    return;
  }
  db.insert(s.subscriptions).values({ id: newId('s_'), merchantKey, amountH, cadence: 'monthly', nextDate: ymdNext, status: 'suggested' }).run();
}

export function listSubscriptions(db: Db): s.Subscription[] {
  return db.select().from(s.subscriptions).all();
}

export function setSubscriptionStatus(db: Db, id: string, status: 'tracked' | 'dismissed') {
  db.update(s.subscriptions).set({ status }).where(eq(s.subscriptions.id, id)).run();
}

// ─────────────── raw queue ───────────────
export function insertRawMessage(db: Db, row: Omit<s.RawMessage, 'bodyHash' | 'status' | 'parser' | 'error'>): { inserted: boolean; id: string } {
  // Same queue item read twice → same sender, body and minute. Two real purchases with identical text
  // (same amount, same shop, no timestamp in the SMS) arrive at different minutes and are both kept.
  const minute = row.receivedAt.slice(0, 16);
  const bodyHash = hashBody(`${row.sender ?? ''}|${minute}|${row.body}`);
  const dup = db.select({ id: s.rawMessages.id }).from(s.rawMessages).where(eq(s.rawMessages.bodyHash, bodyHash)).get();
  if (dup) return { inserted: false, id: dup.id };
  db.insert(s.rawMessages).values({ ...row, bodyHash, status: 'pending', parser: null, error: null }).run();
  return { inserted: true, id: row.id };
}

export function setRawStatus(db: Db, id: string, status: s.RawMessage['status'], parser?: string | null, error?: string | null) {
  db.update(s.rawMessages).set({ status, parser: parser ?? null, error: error ?? null }).where(eq(s.rawMessages.id, id)).run();
}

export function countAutoCapturedSince(db: Db, sinceIso: string): number {
  return db
    .select({ n: sql<number>`count(*)` })
    .from(s.transactions)
    .where(and(inArray(s.transactions.source, ['sms', 'notification', 'llm']), gte(s.transactions.createdAt, sinceIso)))
    .get()!.n;
}

/** Journey 11: when did the Shortcut / listener last deliver anything (any message, even ignored)? */
export function lastCaptureAt(db: Db): Date | null {
  const r = db.select({ t: sql<string | null>`max(${s.rawMessages.receivedAt})` }).from(s.rawMessages).where(sql`${s.rawMessages.source} != 'manual_test'`).get();
  return r?.t ? new Date(r.t) : null;
}
export function lastCapture(db: Db): s.RawMessage | undefined {
  return db.select().from(s.rawMessages).where(sql`${s.rawMessages.source} != 'manual_test'`).orderBy(desc(s.rawMessages.receivedAt)).limit(1).get();
}
/** Day-5 trial card: what the app did during the trial. */
export function trialStats(db: Db, sinceIso: string) {
  const logged = countAutoCapturedSince(db, sinceIso);
  const matched = Number(db.select({ n: sql<number>`count(*)` }).from(s.installments).where(and(eq(s.installments.status, 'paid'), gte(s.installments.paidAt, sinceIso), sql`${s.installments.transactionId} is not null`)).get()!.n);
  const reminders = Number(db.select({ n: sql<number>`count(*)` }).from(s.installments).where(and(eq(s.installments.status, 'scheduled'), gte(s.installments.dueDate, sinceIso.slice(0, 10)))).get()!.n);
  return { logged: Number(logged), matched, reminders };
}

export function countCapturesSince(db: Db, sinceIso: string): number {
  return Number(db.select({ n: sql<number>`count(*)` }).from(s.rawMessages).where(and(sql`${s.rawMessages.source} != 'manual_test'`, gte(s.rawMessages.receivedAt, sinceIso))).get()!.n);
}

/**
 * UX 1.3: the example home is filled with fictional data through the real pipeline. Starting the
 * setup removes ALL of it ("after «جرّب» there is no example number"); consents, language,
 * calendar and the entitlement cache stay.
 */
export function clearExampleData(db: Db) {
  const keep = new Set<string>([SettingKeys.lang, SettingKeys.calendar, SettingKeys.entitlementCache, 'consent_privacy', 'consent_offers', 'consent_ai', 'consent_notification_access', SettingKeys.appLock, SettingKeys.installmentReminders]);
  const kept = db.select().from(s.settings).all().filter((r) => keep.has(r.key));
  wipeAll(db);
  for (const r of kept) setSetting(db, r.key, r.value);
}

/** Account deletion: wipe every local table. */
export function wipeAll(db: Db) {
  db.transaction((t) => {
    for (const tbl of [s.remittances, s.reviewCards, s.subscriptions, s.installments, s.bnplPlans, s.transactions, s.rawMessages, s.categoryRules, s.merchantAliases, s.merchants, s.accounts, s.settings]) t.delete(tbl).run();
  });
}

export function getRawMessage(db: Db, id: string): s.RawMessage | undefined {
  return db.select().from(s.rawMessages).where(eq(s.rawMessages.id, id)).get();
}

export function getInstallmentWithPlan(db: Db, installmentId: string) {
  const inst = db.select().from(s.installments).where(eq(s.installments.id, installmentId)).get();
  if (!inst) return null;
  const plan = loadPlans(db).find((p) => p.id === inst.planId);
  return plan ? { inst, plan } : null;
}

/** Removes a transaction (and its raw message) — used for the onboarding test and manual deletes. */
export function deleteTransaction(db: Db, id: string) {
  const tx = getTransaction(db, id);
  if (!tx) return;
  db.transaction((t) => {
    t.delete(s.remittances).where(eq(s.remittances.transactionId, id)).run();
    t.delete(s.transactions).where(eq(s.transactions.id, id)).run();
    if (tx.rawMessageId) t.delete(s.rawMessages).where(eq(s.rawMessages.id, tx.rawMessageId)).run();
  });
}
