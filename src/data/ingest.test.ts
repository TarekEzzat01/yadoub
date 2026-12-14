import { makeTestDb } from './__tests__/testDb';
import { ingestMessage, releaseHeld } from './ingest';
import * as R from './repo';
import { createPlan } from '../core/bnpl/engine';
import { FREE_AUTO_CAPTURE_PER_MONTH } from '../config';

// All messages are FICTIONAL.
const NOW = new Date('2026-12-14T12:00:00Z');
const msg = (body: string, sender = 'SNB-AlAhli', at = NOW) => ({ source: 'ios_shortcut' as const, sender, body, receivedAt: at });

describe('ingest pipeline (SQLite)', () => {
  it('records a clear purchase with category, account and balance', async () => {
    const db = makeTestDb();
    const r = await ingestMessage(db, msg('Purchase\nAmount: SAR 38.00\nAt: KUDU\nCard: **1234 mada\nBalance: SAR 2,082.00'), { isPro: false, now: NOW });
    expect(r.status).toBe('recorded');
    const [tx] = R.listTransactions(db);
    expect(tx).toMatchObject({ amountH: 3800, category: 'dining', merchantKey: 'kudu', direction: 'out' });
    const [acc] = R.listAccounts(db);
    expect(acc).toMatchObject({ bank: 'snb', last4: '1234' });
    expect(R.accountBalance(db, acc)).toBe(208200);
  });

  it('dedupes the same message twice', async () => {
    const db = makeTestDb();
    const m = msg('Purchase\nAmount: SAR 38.00\nAt: KUDU\nCard: **1234');
    await ingestMessage(db, m, { isPro: false, now: NOW });
    expect((await ingestMessage(db, m, { isPro: false, now: NOW })).status).toBe('duplicate');
    expect(R.listTransactions(db)).toHaveLength(1);
  });

  it('balance is never invented: new account without balance asks once for an opening balance', async () => {
    const db = makeTestDb();
    await ingestMessage(db, msg('Purchase\nAmount: SAR 10.00\nAt: KUDU\nCard: **9999'), { isPro: false, now: NOW });
    await ingestMessage(db, msg('Purchase\nAmount: SAR 11.00\nAt: KUDU\nCard: **9999', 'SNB-AlAhli', new Date(NOW.getTime() + 3600_000)), { isPro: false, now: NOW });
    const acc = R.listAccounts(db)[0];
    expect(R.accountBalance(db, acc)).toBeNull();
    expect(R.openReviewCards(db).filter((c) => c.type === 'opening_balance')).toHaveLength(1);
    R.setOpeningBalance(db, acc.id, 50000, new Date('2026-12-01T00:00:00Z'));
    expect(R.accountBalance(db, R.listAccounts(db)[0])).toBe(50000 - 1000 - 1100);
  });

  it('remembers a user category for that merchant', async () => {
    const db = makeTestDb();
    R.rememberCategory(db, 'hungerstation', 'dining', false, NOW);
    await ingestMessage(db, msg('Purchase\nAmount: SAR 64.00\nAt: HUNGERSTATION\nCard: **1234'), { isPro: false, now: NOW });
    expect(R.listTransactions(db)[0].category).toBe('dining');
  });

  it('unknown merchant → "other" + one category question', async () => {
    const db = makeTestDb();
    await ingestMessage(db, msg('Purchase\nAmount: SAR 64.00\nAt: ABU FAHAD TRADING\nCard: **1234'), { isPro: false, now: NOW });
    const cards = R.openReviewCards(db).filter((c) => c.type === 'category');
    expect(cards).toHaveLength(1);
  });

  it('tabby with no open plan → question card; with a plan → auto-matched', async () => {
    const db = makeTestDb();
    const r1 = await ingestMessage(db, msg('شراء إنترنت\nبطاقة: 4821;مدى\nمن: TABBY\nمبلغ: SAR 100.25\nفي: 26-12-14 10:02', 'AlRajhiBank'), { isPro: false, now: NOW });
    expect(r1).toMatchObject({ status: 'recorded', bnpl: 'question' });
    expect(R.openReviewCards(db).some((c) => c.type === 'bnpl_unknown')).toBe(true);

    // user answers: new purchase, 4 installments
    const tx = R.listTransactions(db)[0];
    const plan = createPlan({ id: 'p1', instIds: (s) => `p1-${s}`, provider: 'tabby', planType: 'installments', paymentH: 10025, count: 4, paidOn: new Date(tx.occurredAt), transactionId: tx.id, merchantName: 'نون', category: 'electronics', now: NOW });
    R.savePlan(db, plan);

    const next = new Date('2027-01-13T09:00:00Z');
    const r2 = await ingestMessage(db, msg('شراء إنترنت\nبطاقة: 4821;مدى\nمن: TABBY\nمبلغ: SAR 100.25\nفي: 27-01-13 12:00', 'AlRajhiBank', next), { isPro: false, now: next });
    expect(r2).toMatchObject({ status: 'recorded', bnpl: 'matched' });
    const saved = R.loadPlans(db)[0];
    expect(saved.installments.map((i) => i.status)).toEqual(['paid', 'paid', 'scheduled', 'scheduled']);
  });

  it('free plan holds messages over the monthly limit (nothing lost) and releases them for Pro', async () => {
    const db = makeTestDb();
    for (let i = 0; i < FREE_AUTO_CAPTURE_PER_MONTH; i++) {
      await ingestMessage(db, msg(`Purchase\nAmount: SAR ${i + 1}.00\nAt: KUDU\nCard: **1234`, 'SNB', new Date(NOW.getTime() + i * 600_000)), { isPro: false, now: NOW });
    }
    const over = await ingestMessage(db, msg('Purchase\nAmount: SAR 999.00\nAt: JARIR\nCard: **1234', 'SNB', new Date(NOW.getTime() + 999 * 600_000)), { isPro: false, now: NOW });
    expect(over.status).toBe('held');
    expect(await releaseHeld(db, { isPro: true, now: NOW })).toBe(1);
    expect(R.listTransactions(db, { limit: 1000 })).toHaveLength(FREE_AUTO_CAPTURE_PER_MONTH + 1);
  });

  it('ambiguous: Pro uses the LLM with sanitized text only', async () => {
    const db = makeTestDb();
    const seen: string[] = [];
    const llm = { classify: async (t: string) => { seen.push(t); return { isTransaction: true, kind: 'purchase' as const, direction: 'out' as const, amount: 75, currency: 'SAR', merchant: 'BAQALA', category: 'groceries', confidence: 0.8 }; } };
    const r = await ingestMessage(db, msg('عملية بمبلغ 75 ريال على حسابك **9012 الرصيد 1,200 ريال', 'AlRajhiBank'), { isPro: true, llm, now: NOW });
    expect(r.status).toBe('recorded');
    expect(seen[0]).not.toMatch(/9012|1,200/);
    expect(R.listTransactions(db)[0]).toMatchObject({ category: 'groceries', source: 'llm' });
  });

  it('ambiguous: free plan never calls the LLM — asks the user', async () => {
    const db = makeTestDb();
    const llm = { classify: jest.fn() };
    const r = await ingestMessage(db, msg('عملية بمبلغ 75 ريال على حسابك **9012', 'AlRajhiBank'), { isPro: false, llm, now: NOW });
    expect(r.status).toBe('needs_review');
    expect(llm.classify).not.toHaveBeenCalled();
  });

  it('remittance to Egypt stores EGP when a rate is set', async () => {
    const db = makeTestDb();
    R.setSetting(db, R.SettingKeys.egpRate, '13.2');
    await ingestMessage(db, msg('حوالة دولية صادرة\nمبلغ: SAR 2,000.00\nإلى: أحمد م - مصر', 'AlRajhiBank'), { isPro: false, now: NOW });
    const tx = R.listTransactions(db)[0];
    expect(tx.category).toBe('remittance_eg');
  });

  it('split keeps the total and hides the parent', async () => {
    const db = makeTestDb();
    await ingestMessage(db, msg('Purchase\nAmount: SAR 100.00\nAt: LULU HYPERMARKET\nCard: **1234'), { isPro: false, now: NOW });
    const tx = R.listTransactions(db)[0];
    R.splitTransaction(db, tx.id, [{ amountH: 6000, category: 'groceries' }, { amountH: 4000, category: 'health' }]);
    const list = R.listTransactions(db);
    expect(list.map((t) => t.amountSarH).sort()).toEqual([4000, 6000]);
    expect(() => R.splitTransaction(db, list[0].id, [{ amountH: 1, category: 'other' }])).toThrow();
  });

  it('wipeAll deletes everything (account deletion)', async () => {
    const db = makeTestDb();
    await ingestMessage(db, msg('Purchase\nAmount: SAR 38.00\nAt: KUDU\nCard: **1234'), { isPro: false, now: NOW });
    R.wipeAll(db);
    expect(R.listTransactions(db)).toHaveLength(0);
    expect(R.listAccounts(db)).toHaveLength(0);
  });
});

describe('dedupe keeps real repeat purchases', () => {
  it('same text at different times = two transactions', async () => {
    const db = makeTestDb();
    const body = 'Purchase\nAmount: SAR 18.00\nAt: DUNKIN\nCard: **1234';
    await ingestMessage(db, msg(body, 'SNB', new Date('2026-12-14T06:00:00Z')), { isPro: false, now: NOW });
    await ingestMessage(db, msg(body, 'SNB', new Date('2026-12-14T09:30:00Z')), { isPro: false, now: NOW });
    expect(R.listTransactions(db)).toHaveLength(2);
  });
  it('the same queue item read twice = one transaction', async () => {
    const db = makeTestDb();
    const m = msg('Purchase\nAmount: SAR 18.00\nAt: DUNKIN\nCard: **1234', 'SNB', new Date('2026-12-14T06:00:12Z'));
    await ingestMessage(db, m, { isPro: false, now: NOW });
    expect((await ingestMessage(db, { ...m, receivedAt: new Date('2026-12-14T06:00:40Z') }, { isPro: false, now: NOW })).status).toBe('duplicate');
  });
});
