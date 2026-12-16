import { summarize, currentCycle, salaryCycle, SPEND_KINDS } from '../core/budget';
import { debtTotals, dueBetween, isLate, installmentShareOfSalary, nextDue, remainingH, paidCount, type Plan } from '../core/bnpl/engine';
import { otherShare } from '../core/categorize';
import * as R from './repo';
import type { Db } from './repo';
import type { TxKind } from '../core/types';

export function salarySettings(db: Db) {
  return { salaryDay: R.getNumber(db, R.SettingKeys.salaryDay) ?? 1, salaryH: R.getNumber(db, R.SettingKeys.salaryH) };
}

/** Current pay cycle from actual salary deposits (journey 7), falling back to the salary day. */
export function activeCycle(db: Db, today = new Date()) {
  const { salaryDay } = salarySettings(db);
  const from = new Date(today.getTime() - 60 * 86400_000).toISOString();
  const deposits = R.listTransactions(db, { from, limit: 5000 }).filter((t) => t.kind === 'salary' && t.direction === 'in').map((t) => new Date(t.occurredAt));
  return salaryCycle(today, salaryDay, deposits);
}

export function homeModel(db: Db, today = new Date()) {
  const { salaryDay, salaryH } = salarySettings(db);
  const cycle = activeCycle(db, today);
  const txs = R.listTransactions(db, { from: cycle.start.toISOString(), limit: 5000 });
  const plans = R.loadPlans(db);
  const subs = R.listSubscriptions(db).filter((s) => s.status === 'tracked');

  const commitments = [
    ...dueBetween(plans, today, cycle.end).map((i) => ({ amount: i.amountH, dueDate: new Date(i.dueDate + 'T12:00:00'), paid: false })),
    ...subs.map((s) => ({ amount: s.amountH, dueDate: new Date(s.nextDate + 'T12:00:00'), paid: false })),
  ];
  const summary = summarize({
    today,
    salaryDay,
    salaryAmount: salaryH,
    txs: txs.map((t) => ({ amount: t.amountSarH, kind: t.kind as TxKind, direction: t.direction, occurredAt: new Date(t.occurredAt) })),
    commitments,
    cycle,
  });

  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const upcoming = dueBetween(plans, today, monthEnd);
  const thisMonthAll = plans.flatMap((p) => p.installments.filter((i) => i.dueDate >= ymdOf(monthStart) && i.dueDate < ymdOf(monthEnd)).map((i) => ({ ...i, plan: p })));

  const accounts = R.listAccounts(db).map((a) => ({ ...a, balanceH: R.accountBalance(db, a) }));
  return {
    summary,
    recent: R.listTransactions(db, { limit: 6 }),
    accounts,
    upcoming,
    installmentsThisMonthH: thisMonthAll.reduce((s, i) => s + i.amountH, 0),
    installmentsThisMonthCount: thisMonthAll.length,
    reviewCards: R.openReviewCards(db, 3),
  };
}

function ymdOf(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function debtsModel(db: Db, today = new Date()) {
  const plans = R.loadPlans(db);
  const open = plans.filter((p) => p.status === 'open');
  const cards = R.listAccounts(db).filter((a) => a.kind === 'credit');
  const cardBalances = cards.map((c) => {
    const avail = R.accountBalance(db, c);
    // credit "balance" from messages is the available limit → owed = limit − available
    const owed = c.creditLimitH && avail !== null ? Math.max(0, c.creditLimitH - avail) : 0;
    return { account: c, owedH: owed };
  });
  const totals = debtTotals(plans, cardBalances.map((c) => c.owedH), today);
  const { salaryDay, salaryH } = salarySettings(db);
  const cycle = currentCycle(today, salaryDay);
  return {
    totals,
    plans: open.map((p) => ({ plan: p, next: nextDue(p), paid: paidCount(p), remainingH: remainingH(p), late: p.installments.some((i) => isLate(i, today)) })),
    closedPlans: plans.filter((p) => p.status !== 'open'),
    cards: cardBalances,
    shareOfSalary: salaryH ? installmentShareOfSalary(plans, salaryH, cycle.start, cycle.end) : null,
  };
}

export function insightsModel(db: Db, today = new Date()) {
  const { salaryDay } = salarySettings(db);
  const cur = activeCycle(db, today);
  const prev = currentCycle(new Date(cur.start.getTime() - 86400_000), salaryDay);
  const sumBy = (from: Date, to: Date) => {
    const rows = R.listTransactions(db, { from: from.toISOString(), to: to.toISOString(), limit: 10000 });
    const map = new Map<string, number>();
    let total = 0;
    for (const r of rows) {
      // 4b: «الصرف» excludes external transfers (they still reduce "left").
      if (r.direction === 'out' && SPEND_KINDS.has(r.kind as TxKind) && r.kind !== 'remittance') {
        map.set(r.category, (map.get(r.category) ?? 0) + r.amountSarH);
        total += r.amountSarH;
      }
      if (r.direction === 'in' && r.kind === 'refund') {
        map.set(r.category, (map.get(r.category) ?? 0) - r.amountSarH);
        total -= r.amountSarH;
      }
    }
    return { map, total, rows };
  };
  const a = sumBy(cur.start, cur.end);
  const b = sumBy(prev.start, prev.end);
  const cats = [...a.map.entries()]
    .map(([category, amount]) => {
      const before = b.map.get(category) ?? 0;
      return { category, amount, before, delta: before ? (amount - before) / before : null };
    })
    .sort((x, y) => y.amount - x.amount);
  return {
    cycle: cur,
    total: a.total,
    prevTotal: b.total,
    delta: b.total ? (a.total - b.total) / b.total : null,
    cats,
    otherShare: otherShare(a.rows.map((r) => ({ amount: r.amountSarH, category: r.category, direction: r.direction }))),
    question: R.openReviewCards(db, 10).find((c) => c.type === 'category') ?? null,
  };
}

export type HomeModel = ReturnType<typeof homeModel>;
export type DebtsModel = ReturnType<typeof debtsModel>;
export type PlanView = DebtsModel['plans'][number];
export type { Plan };

export interface RunwayDay {
  date: Date;
  key: string; // YYYY-MM-DD
  spentH: number;
  dueH: number;
  isToday: boolean;
  isPast: boolean;
  isPayday: boolean;
}

/** One entry per day of the current pay cycle, for the hero strip. */
export function runwayModel(db: Db, today = new Date()) {
  const { salaryH } = salarySettings(db);
  const cycle = activeCycle(db, today);
  const txs = R.listTransactions(db, { from: cycle.start.toISOString(), to: cycle.end.toISOString(), limit: 10000 });
  const plans = R.loadPlans(db, { openOnly: true });
  const spent = new Map<string, number>();
  for (const t of txs) {
    if (t.direction !== 'out' || !SPEND_KINDS.has(t.kind as TxKind)) continue;
    const k = ymdOf(new Date(t.occurredAt));
    spent.set(k, (spent.get(k) ?? 0) + t.amountSarH);
  }
  const due = new Map<string, number>();
  for (const i of dueBetween(plans, cycle.start, cycle.end)) due.set(i.dueDate, (due.get(i.dueDate) ?? 0) + i.amountH);

  const todayKey = ymdOf(today);
  const days: RunwayDay[] = [];
  for (let d = new Date(cycle.start); d < cycle.end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const key = ymdOf(d);
    days.push({ date: d, key, spentH: spent.get(key) ?? 0, dueH: due.get(key) ?? 0, isToday: key === todayKey, isPast: key < todayKey, isPayday: false });
  }
  days.push({ date: cycle.end, key: ymdOf(cycle.end), spentH: 0, dueH: 0, isToday: false, isPast: false, isPayday: true });
  const dailyBudgetH = salaryH ? Math.round(salaryH / (days.length - 1)) : 0;
  return { days, dailyBudgetH };
}

export interface UpcomingItem {
  key: string;
  date: string; // YYYY-MM-DD
  type: 'installment' | 'subscription' | 'card';
  title: string;
  subtitle?: string;
  amountH: number;
  provider?: 'tabby' | 'tamara';
  bank?: string;
  paid: boolean;
}

/** Everything due in a calendar month: installments (paid ones shown as paid, never late), tracked subscriptions, card due dates. */
export function upcomingModel(db: Db, month: Date) {
  const from = new Date(month.getFullYear(), month.getMonth(), 1);
  const to = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const a = ymdOf(from);
  const b = ymdOf(to);
  const items: UpcomingItem[] = [];
  for (const p of R.loadPlans(db)) {
    for (const i of p.installments) {
      if (i.dueDate < a || i.dueDate >= b || i.status === 'waived') continue;
      items.push({ key: i.id, date: i.dueDate, type: 'installment', title: p.merchantName ?? p.provider, subtitle: `${i.seq}/${p.count}`, amountH: i.amountH, provider: p.provider, paid: i.status !== 'scheduled' });
    }
  }
  for (const s of R.listSubscriptions(db).filter((x) => x.status === 'tracked')) {
    let d = new Date(s.nextDate + 'T12:00:00');
    while (ymdOf(d) < a) d = new Date(d.getFullYear(), d.getMonth() + 1, d.getDate());
    if (ymdOf(d) < b) items.push({ key: s.id + ymdOf(d), date: ymdOf(d), type: 'subscription', title: s.merchantKey, amountH: s.amountH, paid: false });
  }
  for (const acc of R.listAccounts(db).filter((x) => x.kind === 'credit' && x.dueDay)) {
    const day = Math.min(acc.dueDay!, new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate());
    items.push({ key: acc.id + a, date: ymdOf(new Date(from.getFullYear(), from.getMonth(), day)), type: 'card', title: acc.bank, subtitle: acc.last4 ?? undefined, amountH: acc.minDueH ?? 0, bank: acc.bank, paid: false });
  }
  items.sort((x, y) => x.date.localeCompare(y.date));
  return { from, items };
}

/** Journey 8: «حوالات خارجية» — month/year totals in SAR, each with the received amount at its saved rate. */
export function externalTransfersModel(db: Db, today = new Date()) {
  const yearStart = new Date(today.getFullYear(), 0, 1);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const txs = R.listTransactions(db, { from: yearStart.toISOString(), limit: 5000 }).filter((t) => t.kind === 'remittance' && t.direction === 'out' && t.category === 'external_transfer');
  const extra = R.remittanceDetails(db, txs.map((t) => t.id));
  const items = txs.map((t) => ({ tx: t, ...(extra.get(t.id) ?? { country: null, currency: null, foreignMinor: null, rate: null, rateDate: null, feeH: null }) }));
  const monthItems = items.filter((i) => new Date(i.tx.occurredAt) >= monthStart);
  return {
    visible: items.length > 0 || R.listTransactions(db, { limit: 1, category: 'external_transfer' }).length > 0, // AC8.3: hidden before the first transfer
    monthH: monthItems.reduce((s, i) => s + i.tx.amountSarH, 0),
    yearH: items.reduce((s, i) => s + i.tx.amountSarH, 0),
    monthFeesH: monthItems.reduce((s, i) => s + (i.feeH ?? 0), 0),
    recent: items.slice(0, 5),
  };
}
