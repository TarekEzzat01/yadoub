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
  todayAllowance: Halalas;
  daysLeft: number;
  /** 0..1 share of income used (spent + committed). */
  used: number;
  hasIncome: boolean;
}

export function summarize(params: {
  today: Date;
  salaryDay?: number | null;
  salaryAmount?: Halalas | null;
  txs: BudgetTx[];
  commitments?: Commitment[];
}): BudgetSummary {
  const { today, txs, commitments = [] } = params;
  const cycle = currentCycle(today, params.salaryDay ?? 1);
  const inCycle = (d: Date) => d >= cycle.start && d < cycle.end;

  let spent = 0;
  let salaryIn = 0;
  for (const tx of txs) {
    if (!inCycle(tx.occurredAt)) continue;
    if (tx.direction === 'out' && SPEND_KINDS.has(tx.kind)) spent += tx.amount;
    if (tx.direction === 'in' && tx.kind === 'refund') spent -= tx.amount;
    if (tx.direction === 'in' && tx.kind === 'salary') salaryIn += tx.amount;
  }
  spent = Math.max(0, spent);

  const committed = commitments.filter((c) => !c.paid && c.dueDate >= startOfDay(today) && c.dueDate < cycle.end).reduce((s, c) => s + c.amount, 0);

  const income = Math.max(params.salaryAmount ?? 0, salaryIn);
  const remaining = income - spent - committed;
  const dl = daysLeft(today, cycle);
  return {
    cycle,
    income,
    spent,
    committed,
    remaining,
    todayAllowance: Math.max(0, Math.floor(remaining / dl / 100) * 100),
    daysLeft: dl,
    used: income > 0 ? Math.min(1, (spent + committed) / income) : 0,
    hasIncome: income > 0,
  };
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
