import { parseMessage } from '../core/parser';
import { bankFromPackage } from '../core/parser/banks';
import { sanitizeForLLM, looksSensitive } from '../core/sanitize';
import { categorize, lookupMerchant } from '../core/categorize';
import { matchPayment, applyMatch, applyRefund, paidElsewhereCandidates } from '../core/bnpl/engine';
import { fromSar } from '../core/money';
import type { ParsedTx, BankCode } from '../core/types';
import type { LlmClassifier } from '../services/llm/types';
import { FREE_AUTO_CAPTURE_PER_MONTH } from '../config';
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
  isPro: boolean;
  llm?: LlmClassifier | null;
  now?: Date;
}

export type IngestOutcome =
  | { status: 'duplicate' }
  | { status: 'ignored'; reason: string }
  | { status: 'held'; reason: 'free_limit' }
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

async function processRaw(db: Db, rawId: string, msg: IncomingMessage, opts: IngestOptions, now: Date): Promise<IngestOutcome> {
  const bankHint: BankCode | null = bankFromPackage(msg.pkg);
  const parsed = parseMessage({ body: msg.body, sender: msg.sender, bankHint, receivedAt: msg.receivedAt });

  if (parsed.status === 'ignored') {
    R.setRawStatus(db, rawId, 'ignored', null, parsed.reason);
    return { status: 'ignored', reason: parsed.reason };
  }

  let tx: ParsedTx | null = parsed.status === 'parsed' ? parsed.tx : null;
  let source: 'sms' | 'notification' | 'llm' = msg.source === 'android_notification' ? 'notification' : 'sms';
  let llmCategory: string | null = null;

  if (!tx) {
    // Ambiguous. Pro users: sanitized text → backend LLM. Free users: ask the user.
    if (opts.isPro && opts.llm) {
      const clean = sanitizeForLLM(msg.body);
      if (!looksSensitive(clean)) {
        try {
          const r = await opts.llm.classify(clean);
          if (r && r.isTransaction && r.amount && r.kind && r.direction && r.confidence >= 0.6) {
            tx = { kind: r.kind, direction: r.direction, amount: fromSar(r.amount), currency: r.currency ?? 'SAR', merchantRaw: r.merchant ?? undefined, confidence: r.confidence };
            llmCategory = r.category;
            source = 'llm';
          }
        } catch {
          // network/LLM failure → fall through to a review card
        }
      }
    }
    if (!tx) {
      const amb = parsed as Extract<typeof parsed, { status: 'ambiguous' }>;
      R.setRawStatus(db, rawId, 'ambiguous', null, amb.reason);
      const cardId = R.addReviewCard(db, 'unknown_tx', rawId, { amountH: amb.amount ?? null, bank: amb.bank }, now);
      return { status: 'needs_review', cardId };
    }
  }

  // Free plan: hold (don't lose) auto-captured messages over the monthly limit.
  const autoCount = R.countAutoCapturedSince(db, monthStartIso(now));
  if (!opts.isPro && autoCount >= FREE_AUTO_CAPTURE_PER_MONTH) {
    R.setRawStatus(db, rawId, 'held', parsed.status === 'parsed' ? parsed.parser : 'llm', 'free_limit');
    return { status: 'held', reason: 'free_limit' };
  }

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
  if (R.findNearDuplicate(db, accountId, tx.amount, tx.kind, occurredAt)) {
    R.setRawStatus(db, rawId, 'ignored', null, 'near_duplicate');
    return { status: 'ignored', reason: 'near_duplicate' };
  }

  const decision = categorize({ kind: tx.kind, merchantRaw: tx.merchantRaw, remittanceCountry: tx.remittanceCountry, llmCategory }, R.getUserRules(db));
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
    const rate = R.getNumber(db, R.SettingKeys.egpRate);
    db.insert(remittances).values({ transactionId: txId, egpH: rate ? Math.round(amountSarH * rate) : null, rate: rate ?? null }).run();
  }

  // Subscriptions: known recurring merchants get a one-tap suggestion.
  const dict = lookupMerchant(tx.merchantRaw);
  if (dict?.subscription && tx.direction === 'out') R.suggestSubscription(db, dict.key, amountSarH, new Date(occurredAt));

  // Category question for unknown merchants (one per merchant).
  if (decision.source === 'fallback' && decision.merchantKey && tx.direction === 'out') {
    R.addReviewCard(db, 'category', decision.merchantKey, { merchant: tx.merchantRaw ?? decision.merchantKey, transactionId: txId }, now);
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
      const m = matchPayment({ provider: tx.bnpl, amountH: amountSarH, date }, plans);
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

/** Re-process messages held by the free limit (after subscribing or on a new month). */
export async function releaseHeld(db: Db, opts: IngestOptions): Promise<number> {
  const held = db.select().from(rawMessages).where(eq(rawMessages.status, 'held')).all();
  let n = 0;
  for (const h of held) {
    const r = await processRaw(db, h.id, { source: h.source, sender: h.sender, pkg: h.pkg, body: h.body, receivedAt: new Date(h.receivedAt) }, opts, opts.now ?? new Date());
    if (r.status === 'recorded') n++;
    if (r.status === 'held') break;
  }
  return n;
}

/** Daily checks: installments past due with no matching message → "paid it another way?" card. */
export function runFollowUps(db: Db, today = new Date()): number {
  const plans = R.loadPlans(db, { openOnly: true });
  let n = 0;
  for (const c of paidElsewhereCandidates(plans, today)) {
    const plan = plans.find((p) => p.id === c.planId)!;
    const inst = plan.installments.find((i) => i.id === c.installmentId)!;
    R.addReviewCard(db, 'bnpl_paid_elsewhere', inst.id, { provider: plan.provider, planId: plan.id, merchant: plan.merchantName ?? '', dueDate: inst.dueDate, amountH: inst.amountH }, today);
    n++;
  }
  return n;
}
