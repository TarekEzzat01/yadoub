import type { Halalas } from './money';
import type { TxKind } from './types';

/** Spending kinds that reduce "what's left". Transfers between own accounts and card payments don't. */
export const SPEND_KINDS: ReadonlySet<TxKind> = new Set(['purchase', 'fee', 'atm', 'bnpl', 'remittance']);

export interface Cycle {
  start: Date; // inclusive, local midnight
  end: Date; // exclusive — next payday
}

function daysInMonth(y: number, m: number) {
  return new Date(y, m + 1, 0).getDate();
}

function payday(y: number, m: number, salaryDay: number) {
  return new Date(y, m, Math.min(salaryDay, daysInMonth(y, m)));
}

/** Pay cycle containing `today`. Month starts on the salary day (clamped to month length). */
export function currentCycle(today: Date, salaryDay: number = 1): Cycle {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisMonth = payday(d.getFullYear(), d.getMonth(), salaryDay);
  if (d >= thisMonth) {
    return { start: thisMonth, end: payday(d.getFullYear(), d.getMonth() + 1, salaryDay) };
  }
  return { start: payday(d.getFullYear(), d.getMonth() - 1, salaryDay), end: thisMonth };
}

export interface SalaryCycle extends Cycle {
  /** No salary deposit seen for this cycle yet → the number is an estimate ("تقديري"). */
  estimated: boolean;
  /** Expected payday passed with no deposit: days late (cycle keeps running, never resets). */
  salaryLateDays: number;
}

/** Window around payday in which a big deposit from the usual source counts as salary (B4). */
export const SALARY_WINDOW_DAYS = 5;
export const SALARY_MIN_SHARE = 0.7;

/**
 * Journey 7: the cycle starts on the day the salary actually landed (early or late), and ends on
 * the next expected payday. If that payday passes with no deposit, the cycle stretches day by day.
 */
export function salaryCycle(today: Date, salaryDay: number, salaryDeposits: Date[]): SalaryCycle {
  const t = startOfDay(today);
  const last = salaryDeposits
    .map(startOfDay)
    .filter((d) => d <= t && t.getTime() - d.getTime() <= 45 * 86400_000)
    .sort((a, b) => b.getTime() - a.getTime())[0];
  if (!last) return { ...currentCycle(today, salaryDay), estimated: true, salaryLateDays: 0 };

  // The scheduled payday this deposit belongs to (nearest of prev / this / next month).
  const cands = [-1, 0, 1].map((k) => payday(last.getFullYear(), last.getMonth() + k, salaryDay));
  const sched = cands.sort((a, b) => Math.abs(a.getTime() - last.getTime()) - Math.abs(b.getTime() - last.getTime()))[0];
  const next = payday(sched.getFullYear(), sched.getMonth() + 1, salaryDay);
  if (t < next) return { start: last, end: next, estimated: false, salaryLateDays: 0 };
  const lateDays = Math.round((t.getTime() - next.getTime()) / 86400_000);
  return { start: last, end: new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1), estimated: false, salaryLateDays: lateDays };
}

/** Is this deposit the salary? Usual source + ≥70% of the known salary + within ±5 days of payday. */
export function looksLikeSalary(p: { amount: Halalas; date: Date; salaryDay: number; salaryH: Halalas | null }): boolean {
  if (!p.salaryH || p.amount < p.salaryH * SALARY_MIN_SHARE) return false;
  const d = startOfDay(p.date);
  return [-1, 0, 1].some((k) => Math.abs(payday(d.getFullYear(), d.getMonth() + k, p.salaryDay).getTime() - d.getTime()) <= SALARY_WINDOW_DAYS * 86400_000);
}

export function daysLeft(today: Date, cycle: Cycle): number {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(1, Math.round((cycle.end.getTime() - d.getTime()) / 86400_000));
}

export interface BudgetTx {
  amount: Halalas; // positive, in SAR halalas
  kind: TxKind;
  direction: 'in' | 'out';
  occurredAt: Date;
}

export interface Commitment {
  amount: Halalas;
  dueDate: Date;
  paid: boolean;
}

export interface BudgetSummary {
  cycle: Cycle;
  income: Halalas;
  spent: Halalas;
  committed: Halalas;
  remaining: Halalas;
  /** B2: what is left to spend today (X in «X من Y»). Never negative. */
  todayAllowance: Halalas;
  /** Today's limit (Y): what was left at the start of today ÷ days to payday, whole riyals. */
  todayLimit: Halalas;
  spentToday: Halalas;
  daysLeft: number;
  /** 0..1 share of income used (spent + committed). */
  used: number;
  hasIncome: boolean;
  /** Spent past zero: shown as "you went over by X", never as a negative number (AC7.4). */
  over: Halalas;
  estimated: boolean;
  salaryLateDays: number;
}

export function summarize(params: {
  today: Date;
  salaryDay?: number | null;
  salaryAmount?: Halalas | null;
  txs: BudgetTx[];
  commitments?: Commitment[];
  /** Cycle from actual salary deposits (salaryCycle). Defaults to the fixed salary day. */
  cycle?: SalaryCycle;
}): BudgetSummary {
  const { today, txs, commitments = [] } = params;
  const cycle: SalaryCycle = params.cycle ?? { ...currentCycle(today, params.salaryDay ?? 1), estimated: true, salaryLateDays: 0 };
  const inCycle = (d: Date) => d >= cycle.start && d < cycle.end;

  let spent = 0;
  let salaryIn = 0;
  let spentToday = 0;
  const dayStart = startOfDay(today);
  for (const tx of txs) {
    if (!inCycle(tx.occurredAt)) continue;
    const isToday = tx.occurredAt >= dayStart;
    if (tx.direction === 'out' && SPEND_KINDS.has(tx.kind)) {
      spent += tx.amount;
      if (isToday) spentToday += tx.amount;
    }
    if (tx.direction === 'in' && tx.kind === 'refund') {
      spent -= tx.amount;
      if (isToday) spentToday -= tx.amount;
    }
    if (tx.direction === 'in' && tx.kind === 'salary') salaryIn += tx.amount;
  }
  spent = Math.max(0, spent);

  const committed = commitments.filter((c) => !c.paid && c.dueDate >= startOfDay(today) && c.dueDate < cycle.end).reduce((s, c) => s + c.amount, 0);

  const income = Math.max(params.salaryAmount ?? 0, salaryIn);
  const raw = income - spent - committed;
  const remaining = Math.max(0, raw);
  const dl = daysLeft(today, cycle);
  return {
    cycle: { start: cycle.start, end: cycle.end },
    income,
    spent,
    committed,
    remaining,
    ...today_(raw, Math.max(0, spentToday), dl),
    daysLeft: dl,
    used: income > 0 ? Math.min(1, (spent + committed) / income) : 0,
    hasIncome: income > 0,
    over: Math.max(0, -raw),
    estimated: cycle.estimated && salaryIn === 0,
    salaryLateDays: cycle.salaryLateDays,
  };
}

/** Y is fixed for the day (from what was left this morning); X = Y − spent today. Recomputed after each transaction and at midnight (AC7.6). */
function today_(rawRemaining: Halalas, spentToday: Halalas, days: number) {
  const atMorning = Math.max(0, rawRemaining + spentToday);
  const limit = Math.floor(atMorning / days / 100) * 100;
  return { todayLimit: limit, spentToday, todayAllowance: Math.max(0, limit - spentToday) };
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
