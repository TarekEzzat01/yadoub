import { parseMessage } from '../core/parser';
import { bankFromPackage } from '../core/parser/banks';
import { sanitizeForLLM, looksSensitive } from '../core/sanitize';
import { categorize, lookupMerchant, merchantKey } from '../core/categorize';
import { looksLikeSalary } from '../core/budget';
import { COUNTRY_BY_CODE, foreignAmount, rateFor } from '../core/remittance';
import { matchPayment, applyMatch, applyRefund, paidElsewhereCandidates } from '../core/bnpl/engine';
import { fromSar } from '../core/money';
import type { ParsedTx, BankCode } from '../core/types';
import type { LlmClassifier } from '../services/llm/types';
import { LLM_MIN_CONFIDENCE, LLM_REVIEW_BELOW } from '../config';
import { reportFeatureError, reportParseFailure, withFeature } from '../core/featureMonitor';
import * as R from './repo';
import { eq } from 'drizzle-orm';
import { remittances, rawMessages } from './schema';
import type { Db } from './repo';

export interface IncomingMessage {
  source: 'ios_shortcut' | 'android_notification' | 'manual_test';
  sender?: string | null;
  pkg?: string | null;
  body: string;
  receivedAt: Date;
}

export interface IngestOptions {
  /** Entitlement active (trial or paid). Locked apps still record on-device, but don't call the server LLM. */
  llmAllowed: boolean;
  llm?: LlmClassifier | null;
  now?: Date;
}

export type IngestOutcome =
  | { status: 'duplicate' }
  | { status: 'ignored'; reason: string }
  | { status: 'needs_review'; cardId: string }
  | { status: 'recorded'; transactionId: string; bnpl?: 'matched' | 'early_payoff' | 'refund' | 'question' | 'late_fee'; autoCount: number };

function monthStartIso(now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
}

/** One message from the native queue → raw_messages → transaction / review card. */
export async function ingestMessage(db: Db, msg: IncomingMessage, opts: IngestOptions): Promise<IngestOutcome> {
  const now = opts.now ?? new Date();
  const rawId = R.newId('m_');
  const ins = R.insertRawMessage(db, { id: rawId, source: msg.source, sender: msg.sender ?? null, pkg: msg.pkg ?? null, body: msg.body, receivedAt: msg.receivedAt.toISOString() });
  if (!ins.inserted) return { status: 'duplicate' };
  return processRaw(db, rawId, msg, opts, now);
}

/** Sentry tags by entry point: the feature closest to the user (UX map). */
function captureTags(source: IncomingMessage['source']): { feature: string; journey: string } {
  if (source === 'ios_shortcut') return { feature: 'CAP1', journey: 'J2' };
  if (source === 'android_notification') return { feature: 'CAP2', journey: 'J2' };
  return { feature: 'ON5', journey: 'J1' }; // onboarding "try it"
}

async function processRaw(db: Db, rawId: string, msg: IncomingMessage, opts: IngestOptions, now: Date): Promise<IngestOutcome> {
  const bankHint: BankCode | null = bankFromPackage(msg.pkg);
  const cap = captureTags(msg.source);
  const parsed = withFeature({ ...cap, bank: bankHint ?? undefined }, () =>
    parseMessage({ body: msg.body, sender: msg.sender, bankHint, receivedAt: msg.receivedAt }),
  );

  if (parsed.status === 'ignored') {
    R.setRawStatus(db, rawId, 'ignored', null, parsed.reason);
    return { status: 'ignored', reason: parsed.reason };
  }

  let tx: ParsedTx | null = parsed.status === 'parsed' ? parsed.tx : null;
  let source: 'sms' | 'notification' | 'llm' = msg.source === 'android_notification' ? 'notification' : 'sms';
  let llmCategory: string | null = null;

  if (!tx) {
    // Ambiguous → sanitized text → backend LLM (one plan, D-024). Offline/locked → ask the user.
    if (opts.llmAllowed && opts.llm) {
      const clean = sanitizeForLLM(msg.body);
      if (!looksSensitive(clean)) {
        try {
          const r = await opts.llm.classify(clean);
          if (r && r.isTransaction && r.amount && r.kind && r.direction && r.confidence >= LLM_MIN_CONFIDENCE) {
            tx = { kind: r.kind, direction: r.direction, amount: fromSar(r.amount), currency: r.currency ?? 'SAR', merchantRaw: r.merchant ?? undefined, confidence: r.confidence };
            llmCategory = r.category;
            source = 'llm';
          }
        } catch (e) {
          // network/LLM failure → fall through to a review card
          reportFeatureError(e, { feature: 'CAP4', journey: cap.journey, bank: parsed.bank ?? undefined });
        }
      }
    }
    if (!tx) {
      const amb = parsed as Extract<typeof parsed, { status: 'ambiguous' }>;
      R.setRawStatus(db, rawId, 'ambiguous', null, amb.reason);
      reportParseFailure({ ...cap, bank: amb.bank ?? undefined, reason: amb.reason });
      const cardId = R.addReviewCard(db, 'unknown_tx', rawId, { amountH: amb.amount ?? null, bank: amb.bank }, now);
      return { status: 'needs_review', cardId };
    }
  }

  const autoCount = R.countAutoCapturedSince(db, monthStartIso(now));

  const bank = parsed.bank;
  const occurredAt = tx.occurredAt ?? msg.receivedAt.toISOString();
  const amountSarH = tx.currency === 'SAR' ? tx.amount : (tx.amountSar ?? tx.amount);

  let accountId: string | null = null;
  let accountCreated = false;
  if (bank && bank !== 'tabby' && bank !== 'tamara') {
    const kindHint = tx.availableLimit !== undefined || /credit|ائتمان/i.test(msg.body) ? 'credit' : 'debit';
    const r = R.findOrCreateAccount(db, bank, tx.last4, kindHint, now, tx.network);
    accountId = r.account.id;
    accountCreated = r.created;
  }

  // Same transaction seen from another channel (SMS + notification) → skip.
  if (R.findNearDuplicate(db, accountId, tx.amount, tx.kind, occurredAt, { source: msg.source, sender: msg.sender, pkg: msg.pkg })) {
    R.setRawStatus(db, rawId, 'ignored', null, 'near_duplicate');
    return { status: 'ignored', reason: 'near_duplicate' };
  }

  // B4: a big deposit near payday from the usual payer is the salary, even without the word "راتب".
  let salaryQuestion = false;
  if (tx.direction === 'in' && (tx.kind === 'salary' || tx.kind === 'transfer_in')) {
    const salaryDay = R.getNumber(db, R.SettingKeys.salaryDay) ?? 1;
    const salaryH = R.getNumber(db, R.SettingKeys.salaryH);
    const payer = merchantKey(tx.merchantRaw) ?? bank ?? 'unknown';
    const knownPayer = R.getSetting(db, R.SettingKeys.salarySource);
    if (tx.kind === 'transfer_in' && looksLikeSalary({ amount: amountSarH, date: new Date(occurredAt), salaryDay, salaryH })) {
      if (knownPayer && knownPayer === payer) tx = { ...tx, kind: 'salary' };
      else salaryQuestion = true; // "salary or extra income?" (journey 7)
    }
    if (tx.kind === 'salary') {
      R.setSetting(db, R.SettingKeys.salarySource, payer);
      if (amountSarH !== salaryH) R.setSetting(db, R.SettingKeys.salaryH, String(amountSarH)); // amount changed → update
    }
  }

  let decision = categorize({ kind: tx.kind, merchantRaw: tx.merchantRaw, remittanceCountry: tx.remittanceCountry, llmCategory }, R.getUserRules(db));
  // User said "don't track external transfers" → plain transfer (AC8.5).
  if (tx.kind === 'remittance' && R.getSetting(db, R.SettingKeys.remittanceTracking) === 'no') decision = { ...decision, category: 'transfers' };
  const merchant = tx.direction === 'out' && !tx.bnpl ? R.resolveMerchant(db, tx.merchantRaw, tx.merchantBranch, now) : null;
  const txId = R.newId('t_');
  R.insertTransaction(db, {
    id: txId,
    accountId,
    amountH: tx.amount,
    currency: tx.currency,
    amountSarH,
    direction: tx.direction,
    kind: tx.kind,
    merchantKey: merchant?.key ?? decision.merchantKey,
    merchantRaw: tx.merchantRaw ?? null,
    merchantName: null,
    merchantBranch: merchant?.branch ?? null,
    category: decision.category,
    occurredAt,
    note: null,
    source,
    rawMessageId: rawId,
    installmentId: null,
    balanceAfterH: tx.balanceAfter ?? tx.availableLimit ?? null,
    splitParentId: null,
    needsReview: false,
    createdAt: now.toISOString(),
  });
  R.setRawStatus(db, rawId, 'parsed', parsed.status === 'parsed' ? parsed.parser : 'llm');

  const stated = tx.balanceAfter ?? tx.availableLimit; // credit cards: available limit
  if (accountId && stated !== undefined) R.recordBalanceFromMessage(db, accountId, stated, occurredAt);
  if (accountId && accountCreated && stated === undefined && tx.kind !== 'card_payment') {
    R.addReviewCard(db, 'opening_balance', accountId, { bank, last4: tx.last4 ?? null }, now);
  }

  if (tx.kind === 'remittance') {
    // Journey 8: the day's rate (or the last known one) is stored with the transfer; none → "—".
    const country = tx.remittanceCountry ? COUNTRY_BY_CODE[tx.remittanceCountry] : null;
    const fx = country ? rateFor(R.getFxCache(db), country.currency) : null;
    db.insert(remittances).values({
      transactionId: txId,
      country: country?.code ?? null,
      currency: country?.currency ?? null,
      rate: fx?.rate ?? null,
      rateDate: fx?.date ?? null,
      foreignMinor: fx ? foreignAmount(amountSarH, fx.rate) : null,
      feeH: tx.feeH ?? null,
    }).run();
    // First external transfer: ask once whether to track them (journey 8, step 2).
    if (!R.getSetting(db, R.SettingKeys.remittanceTracking) && !R.wasAsked(db, 'remittance_track', 'first')) {
      R.addReviewCard(db, 'remittance_track', 'first', { kind: 'remittance', transactionId: txId }, now);
    }
  }

  // Subscriptions: known recurring merchants get a one-tap suggestion.
  const dict = lookupMerchant(tx.merchantRaw);
  if (dict?.subscription && tx.direction === 'out') R.suggestSubscription(db, dict.key, amountSarH, new Date(occurredAt));

  if (salaryQuestion) R.addReviewCard(db, 'salary_check', txId, { kind: 'transfer_in', amountH: amountSarH, transactionId: txId }, now);

  // Low-confidence LLM read: recorded (counts in "left"), but the user confirms it (AC2.7).
  const unsure = source === 'llm' && tx.confidence < LLM_REVIEW_BELOW;
  if (unsure) R.updateTransaction(db, txId, { needsReview: true });

  // Category question for unknown merchants (one per merchant), or for an unsure LLM read.
  if ((unsure || decision.source === 'fallback') && (decision.merchantKey || unsure) && tx.direction === 'out') {
    R.addReviewCard(db, 'category', decision.merchantKey ?? txId, { merchant: tx.merchantRaw ?? decision.merchantKey ?? '', transactionId: txId }, now);
  }

  // BNPL
  let bnplOutcome: 'matched' | 'early_payoff' | 'refund' | 'question' | 'late_fee' | undefined;
  if (tx.bnpl) {
    const plans = R.loadPlans(db, { openOnly: true });
    const date = new Date(occurredAt);
    if (tx.bnplRefund) {
      const r = applyRefund({ provider: tx.bnpl, amountH: amountSarH, date }, plans);
      if (r.type !== 'none') {
        R.savePlan(db, r.plan);
        bnplOutcome = 'refund';
      }
    } else {
      const m = withFeature({ feature: 'D3', journey: 'J4' }, () => matchPayment({ provider: tx.bnpl!, amountH: amountSarH, date }, plans));
      if (m.type === 'installment' || m.type === 'early_payoff') {
        const plan = plans.find((p) => p.id === m.planId)!;
        R.savePlan(db, applyMatch(plan, m, txId, date));
        if (plan.merchantName) R.updateTransaction(db, txId, { merchantName: plan.merchantName });
        bnplOutcome = m.type === 'installment' ? 'matched' : 'early_payoff';
      } else if (m.type === 'late_fee_suspect') {
        R.updateTransaction(db, txId, { needsReview: true });
        R.addReviewCard(db, 'bnpl_late_fee', txId, { provider: tx.bnpl, amountH: amountSarH, planId: m.planId }, now);
        bnplOutcome = 'late_fee';
      } else {
        R.updateTransaction(db, txId, { needsReview: true });
        R.addReviewCard(db, 'bnpl_unknown', txId, { provider: tx.bnpl, amountH: amountSarH }, now);
        bnplOutcome = 'question';
      }
    }
  }

  return { status: 'recorded', transactionId: txId, bnpl: bnplOutcome, autoCount: autoCount + 1 };
}

/** Daily checks: installments past due with no matching message → "paid it another way?" card. */
export function runFollowUps(db: Db, today = new Date()): number {
  const plans = R.loadPlans(db, { openOnly: true });
  let n = 0;
  for (const c of paidElsewhereCandidates(plans, today)) {
    if (R.wasAsked(db, 'bnpl_paid_elsewhere', c.installmentId)) continue;
    const plan = plans.find((p) => p.id === c.planId)!;
    const inst = plan.installments.find((i) => i.id === c.installmentId)!;
    R.addReviewCard(db, 'bnpl_paid_elsewhere', inst.id, { provider: plan.provider, planId: plan.id, merchant: plan.merchantName ?? '', dueDate: inst.dueDate, amountH: inst.amountH }, today);
    n++;
  }
  n += R.expireIgnoredCards(db, today); // AC5.4
  return n;
}
