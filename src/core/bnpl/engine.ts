import { splitEven, type Halalas } from '../money';
import type { BnplProvider } from '../types';

/**
 * Tabby / Tamara plan logic. Pure functions over plain objects — the data layer applies the
 * returned decisions. Golden rule (R4): an installment is "late" ONLY when it is still scheduled,
 * its due date + 2 days passed with no matching debit, AND the user answered "not yet" to "was it paid?".
 * Paid / paid elsewhere / waived installments are never late.
 */

export type PlanType = 'installments' | 'pay_later' | 'pay_in_full';
export type InstStatus = 'scheduled' | 'paid' | 'paid_elsewhere' | 'waived';

export interface PlanInst {
  id: string;
  seq: number;
  dueDate: string; // YYYY-MM-DD
  amountH: Halalas;
  status: InstStatus;
  paidAt?: string | null;
  transactionId?: string | null;
  /** User answered "not yet" to "was it paid?" (R4). Only then can it show as late. */
  unpaidConfirmedAt?: string | null;
}

export interface Plan {
  id: string;
  provider: BnplProvider;
  planType: PlanType;
  merchantName?: string | null;
  category?: string | null;
  totalH: Halalas;
  count: number;
  installmentH: Halalas;
  status: 'open' | 'closed' | 'refunded';
  closedReason?: string | null;
  createdAt: string;
  installments: PlanInst[];
}

export const TOLERANCE_H = 100; // ±1 SAR
/** On-time window (D3): ±3 days around the due date, nearest due wins. */
export const MATCH_WINDOW_DAYS = 3;
/** Ask "was it paid?" this many days after the due date with no matching debit (R4). */
export const ASK_PAID_AFTER_DAYS = 2;
/** A paid-late debit still settles an overdue installment up to this many days late. */
export const LATE_MATCH_MAX_DAYS = 60;

const DAY = 86400_000;
export function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
function dayDiff(a: Date, b: Date) {
  return Math.round((parseYmd(ymd(a)).getTime() - parseYmd(ymd(b)).getTime()) / DAY);
}

export function isLate(inst: Pick<PlanInst, 'status' | 'dueDate' | 'unpaidConfirmedAt'>, today: Date): boolean {
  return inst.status === 'scheduled' && !!inst.unpaidConfirmedAt && inst.dueDate < ymd(today);
}

/** Past due + grace with no debit, user not asked/answered yet → "was it paid?" (not late yet). */
export function isAwaitingAnswer(inst: Pick<PlanInst, 'status' | 'dueDate' | 'unpaidConfirmedAt'>, today: Date): boolean {
  return inst.status === 'scheduled' && !inst.unpaidConfirmedAt && inst.dueDate < ymd(addDays(today, -ASK_PAID_AFTER_DAYS));
}

export function isSettled(inst: Pick<PlanInst, 'status'>): boolean {
  return inst.status !== 'scheduled';
}

export function remainingH(plan: Plan): Halalas {
  return plan.installments.filter((i) => i.status === 'scheduled').reduce((s, i) => s + i.amountH, 0);
}

export function nextDue(plan: Plan): PlanInst | undefined {
  return plan.installments.filter((i) => i.status === 'scheduled').sort((a, b) => a.seq - b.seq)[0];
}

export function paidCount(plan: Plan): number {
  return plan.installments.filter(isSettled).length;
}

// ─────────────── creation ───────────────

export interface CreatePlanInput {
  id: string;
  instIds: (seq: number) => string;
  provider: BnplProvider;
  planType: PlanType;
  /** Amount of the payment that triggered the question (= one installment for 'installments'). */
  paymentH: Halalas;
  count: number; // 3 | 4 | 6 for installments; 1 otherwise
  paidOn: Date; // date of that payment
  transactionId?: string | null;
  merchantName?: string | null;
  category?: string | null;
  intervalDays?: number;
  now: Date;
  /** Total when known (e.g. from a tabby notification) — lets unequal installments split by halalas. */
  totalH?: Halalas;
}

export function createPlan(input: CreatePlanInput): Plan {
  const interval = input.intervalDays ?? 30;
  const base = { id: input.id, provider: input.provider, merchantName: input.merchantName ?? null, category: input.category ?? null, createdAt: input.now.toISOString(), closedReason: null };

  if (input.planType === 'pay_later') {
    // Tamara "pay in 30 days": the triggering message is the purchase confirmation; nothing paid yet.
    const due = addDays(input.paidOn, 30);
    return {
      ...base,
      planType: 'pay_later',
      totalH: input.paymentH,
      count: 1,
      installmentH: input.paymentH,
      status: 'open',
      installments: [{ id: input.instIds(1), seq: 1, dueDate: ymd(due), amountH: input.paymentH, status: 'scheduled', paidAt: null, transactionId: null }],
    };
  }
  if (input.planType === 'pay_in_full') {
    return {
      ...base,
      planType: 'pay_in_full',
      totalH: input.paymentH,
      count: 1,
      installmentH: input.paymentH,
      status: 'closed',
      closedReason: 'paid_in_full',
      installments: [{ id: input.instIds(1), seq: 1, dueDate: ymd(input.paidOn), amountH: input.paymentH, status: 'paid', paidAt: input.paidOn.toISOString(), transactionId: input.transactionId ?? null }],
    };
  }

  const count = input.count;
  const total = input.totalH ?? input.paymentH * count;
  const parts = input.totalH ? splitEven(total, count) : Array.from({ length: count }, () => input.paymentH);
  const insts: PlanInst[] = parts.map((amountH, i) => ({
    id: input.instIds(i + 1),
    seq: i + 1,
    dueDate: ymd(addDays(input.paidOn, i * interval)),
    amountH,
    status: i === 0 ? 'paid' : 'scheduled',
    paidAt: i === 0 ? input.paidOn.toISOString() : null,
    transactionId: i === 0 ? (input.transactionId ?? null) : null,
  }));
  return { ...base, planType: 'installments', totalH: total, count, installmentH: input.paymentH, status: count === 1 ? 'closed' : 'open', installments: insts };
}

// ─────────────── matching a payment ───────────────

export type MatchResult =
  | { type: 'installment'; planId: string; installmentId: string }
  | { type: 'early_payoff'; planId: string; installmentIds: string[] }
  | { type: 'late_fee_suspect'; planId: string }
  | { type: 'none' };

export function matchPayment(payment: { provider: BnplProvider; amountH: Halalas; date: Date }, plans: Plan[]): MatchResult {
  const open = plans.filter((p) => p.status === 'open' && p.provider === payment.provider);

  // 1) single installment, amount ±1 SAR. Tiers: on time (±3 days, nearest due) → paid late
  //    (oldest overdue) → paid early (next upcoming). A matching debit always settles something,
  //    so a paid installment can never end up "late" (AC4.2).
  const all: { plan: Plan; inst: PlanInst; diff: number }[] = [];
  for (const plan of open) {
    for (const inst of plan.installments) {
      if (inst.status !== 'scheduled') continue;
      if (Math.abs(inst.amountH - payment.amountH) > TOLERANCE_H) continue;
      all.push({ plan, inst, diff: dayDiff(payment.date, parseYmd(inst.dueDate)) }); // + = paid after due
    }
  }
  const byAge = (a: { plan: Plan; inst: PlanInst }, b: { plan: Plan; inst: PlanInst }) => a.plan.createdAt.localeCompare(b.plan.createdAt) || a.inst.seq - b.inst.seq;
  const onTime = all.filter((c) => Math.abs(c.diff) <= MATCH_WINDOW_DAYS).sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff) || byAge(a, b));
  const overdue = all.filter((c) => c.diff > MATCH_WINDOW_DAYS && c.diff <= LATE_MATCH_MAX_DAYS).sort((a, b) => b.diff - a.diff || byAge(a, b));
  const early = all.filter((c) => c.diff < -MATCH_WINDOW_DAYS).sort((a, b) => b.diff - a.diff || byAge(a, b));
  const best = onTime[0] ?? overdue[0] ?? early[0];
  if (best) {
    // Within one plan always settle the earliest scheduled installment with that amount first.
    const earliest = best.plan.installments.filter((i) => i.status === 'scheduled' && Math.abs(i.amountH - payment.amountH) <= TOLERANCE_H).sort((a, b) => a.seq - b.seq)[0];
    return { type: 'installment', planId: best.plan.id, installmentId: earliest.id };
  }

  // 2) early payoff: amount = everything still scheduled (≥ 2 installments).
  for (const plan of open) {
    const sched = plan.installments.filter((i) => i.status === 'scheduled');
    if (sched.length < 2) continue;
    if (Math.abs(remainingH(plan) - payment.amountH) <= TOLERANCE_H) {
      return { type: 'early_payoff', planId: plan.id, installmentIds: sched.map((i) => i.id) };
    }
  }

  // 3) odd amount while a plan of the same provider is overdue → maybe a late fee (only a question).
  const late = open.find((p) => p.installments.some((i) => i.status === 'scheduled' && i.dueDate < ymd(payment.date)));
  if (late && payment.amountH < late.installmentH) return { type: 'late_fee_suspect', planId: late.id };

  return { type: 'none' };
}

/** Applies a match to a plan (immutably). */
export function applyMatch(plan: Plan, match: MatchResult, txId: string, paidAt: Date): Plan {
  if (match.type === 'installment' && match.planId === plan.id) {
    const insts = plan.installments.map((i) => (i.id === match.installmentId ? { ...i, status: 'paid' as const, paidAt: paidAt.toISOString(), transactionId: txId } : i));
    return closeIfDone({ ...plan, installments: insts });
  }
  if (match.type === 'early_payoff' && match.planId === plan.id) {
    const insts = plan.installments.map((i) => (match.installmentIds.includes(i.id) ? { ...i, status: 'paid' as const, paidAt: paidAt.toISOString(), transactionId: txId } : i));
    return { ...plan, installments: insts, status: 'closed', closedReason: 'early_payoff' };
  }
  return plan;
}

/** "Not yet" answer to "was it paid?" → now it is late (R4). */
export function markStillUnpaid(plan: Plan, installmentId: string, at: Date): Plan {
  return { ...plan, installments: plan.installments.map((i) => (i.id === installmentId && i.status === 'scheduled' ? { ...i, unpaidConfirmedAt: at.toISOString() } : i)) };
}

/** "I returned the product" → plan closes, upcoming installments are removed (journey 4). */
export function markReturned(plan: Plan): Plan {
  const insts = plan.installments.map((i) => (i.status === 'scheduled' ? { ...i, status: 'waived' as const } : i));
  return { ...plan, installments: insts, status: 'refunded', closedReason: 'returned' };
}

export function markPaidElsewhere(plan: Plan, installmentId: string, at: Date): Plan {
  const insts = plan.installments.map((i) => (i.id === installmentId && i.status === 'scheduled' ? { ...i, status: 'paid_elsewhere' as const, paidAt: at.toISOString() } : i));
  return closeIfDone({ ...plan, installments: insts });
}

function closeIfDone(plan: Plan): Plan {
  if (plan.status === 'open' && plan.installments.every(isSettled)) return { ...plan, status: 'closed', closedReason: plan.closedReason ?? 'completed' };
  return plan;
}

// ─────────────── refunds ───────────────

export type RefundResult =
  | { type: 'refunded'; plan: Plan }
  | { type: 'reduced'; plan: Plan }
  | { type: 'none' };

/**
 * Full refund (= total or = remaining) closes the plan as refunded.
 * Partial refund shrinks the remaining installments starting from the last one.
 */
export function applyRefund(refund: { provider: BnplProvider; amountH: Halalas; date: Date }, plans: Plan[]): RefundResult {
  const open = plans.filter((p) => p.status === 'open' && p.provider === refund.provider).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const plan of open) {
    if (Math.abs(plan.totalH - refund.amountH) <= TOLERANCE_H || Math.abs(remainingH(plan) - refund.amountH) <= TOLERANCE_H) {
      const insts = plan.installments.map((i) => (i.status === 'scheduled' ? { ...i, status: 'waived' as const } : i));
      return { type: 'refunded', plan: { ...plan, installments: insts, status: 'refunded', closedReason: 'refund' } };
    }
  }
  const target = open.find((p) => remainingH(p) > refund.amountH);
  if (!target) return { type: 'none' };
  let left = refund.amountH;
  const insts = [...target.installments].sort((a, b) => b.seq - a.seq).map((i) => {
    if (i.status !== 'scheduled' || left <= 0) return i;
    const cut = Math.min(i.amountH, left);
    left -= cut;
    return cut === i.amountH ? { ...i, amountH: 0, status: 'waived' as const } : { ...i, amountH: i.amountH - cut };
  });
  insts.sort((a, b) => a.seq - b.seq);
  return { type: 'reduced', plan: closeIfDone({ ...target, totalH: target.totalH - refund.amountH, installments: insts }) };
}

// ─────────────── follow-ups ───────────────

/** Due date + 2 days, no matching debit, not answered yet → ask "was it paid?" (journey 4). */
export function paidElsewhereCandidates(plans: Plan[], today: Date): { planId: string; installmentId: string }[] {
  const out: { planId: string; installmentId: string }[] = [];
  for (const p of plans) {
    if (p.status !== 'open') continue;
    for (const i of p.installments) if (isAwaitingAnswer(i, today)) out.push({ planId: p.id, installmentId: i.id });
  }
  return out;
}

// ─────────────── totals ───────────────

export interface DebtTotals {
  tabbyH: Halalas;
  tamaraH: Halalas;
  cardsH: Halalas;
  totalH: Halalas;
  lateCount: number;
}

export function debtTotals(plans: Plan[], creditCardBalancesH: Halalas[], today: Date): DebtTotals {
  let tabby = 0;
  let tamara = 0;
  let late = 0;
  for (const p of plans) {
    if (p.status !== 'open') continue;
    const r = remainingH(p);
    if (p.provider === 'tabby') tabby += r;
    else tamara += r;
    late += p.installments.filter((i) => isLate(i, today)).length;
  }
  const cards = creditCardBalancesH.reduce((s, b) => s + Math.max(0, b), 0);
  return { tabbyH: tabby, tamaraH: tamara, cardsH: cards, totalH: tabby + tamara + cards, lateCount: late };
}

/** Installments due inside [from, to) — for the home strip, calendar and budget commitments. */
export function dueBetween(plans: Plan[], from: Date, to: Date): (PlanInst & { plan: Plan })[] {
  const a = ymd(from);
  const b = ymd(to);
  return plans
    .filter((p) => p.status === 'open')
    .flatMap((p) => p.installments.filter((i) => i.status === 'scheduled' && i.dueDate >= a && i.dueDate < b).map((i) => ({ ...i, plan: p })))
    .sort((x, y) => x.dueDate.localeCompare(y.dueDate));
}

/** Share of monthly salary going to BNPL installments due this cycle. */
export function installmentShareOfSalary(plans: Plan[], salaryH: Halalas, from: Date, to: Date): number {
  if (!salaryH) return 0;
  const due = plans.filter((p) => p.status === 'open').flatMap((p) => p.installments.filter((i) => i.dueDate >= ymd(from) && i.dueDate < ymd(to)));
  return due.reduce((s, i) => s + i.amountH, 0) / salaryH;
}
