import { makeTestDb } from './__tests__/testDb';
import { seedDemo } from './seed';
import { homeModel, debtsModel, insightsModel } from './selectors';
import { isLate } from '../core/bnpl/engine';
import * as R from './repo';

describe('demo seed through the real pipeline', () => {
  const now = new Date(2026, 11, 14, 19, 0);
  it('produces a consistent world', async () => {
    const db = makeTestDb();
    await seedDemo(db, now);
    const home = homeModel(db, now);
    expect(home.accounts).toHaveLength(3);
    for (const a of home.accounts.filter((x) => x.kind === 'debit')) expect(a.balanceH).toBeGreaterThan(0); // never negative
    expect(home.summary.hasIncome).toBe(true);
    expect(home.reviewCards.length).toBeGreaterThan(0);

    const debts = debtsModel(db, now);
    // tabby noon plan: installment 2 matched automatically from today's message
    const noon = debts.plans.find((p) => p.plan.id === 'demo-p1')!;
    expect(noon.paid).toBe(2);
    // golden rule on the whole dataset
    for (const p of R.loadPlans(db)) for (const i of p.installments) if (i.status !== 'scheduled') expect(isLate(i, new Date(2030, 0, 1))).toBe(false);
    expect(debts.totals.totalH).toBe(debts.totals.tabbyH + debts.totals.tamaraH + debts.totals.cardsH);

    const ins = insightsModel(db, now);
    expect(ins.otherShare).toBeLessThan(0.15);
  });
});
