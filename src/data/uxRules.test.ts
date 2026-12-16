import { makeTestDb } from './__tests__/testDb';
import { ingestMessage, runFollowUps } from './ingest';
import * as R from './repo';
import { createPlan } from '../core/bnpl/engine';

// All messages are FICTIONAL.
const NOW = new Date('2026-12-15T12:00:00');
const at = (min: number) => new Date(NOW.getTime() + min * 60_000);
const opts = { llmAllowed: false, now: NOW };

describe('UX 1.3: needs-answer without a cap', () => {
  it('AC5.2: 6 unclear → 6 cards oldest first, 6 unread; mark all read keeps the cards', () => {
    const db = makeTestDb();
    for (let i = 0; i < 6; i++) R.addReviewCard(db, 'category', `m${i}`, { merchant: `SHOP ${i}` }, at(i));
    expect(R.listOpenCards(db).map((c) => c.refId)).toEqual(['m0', 'm1', 'm2', 'm3', 'm4', 'm5']);
    expect(R.unreadCardCount(db)).toBe(6);
    R.markCardsRead(db, 'all', NOW);
    expect(R.unreadCardCount(db)).toBe(0);
    expect(R.listOpenCards(db)).toHaveLength(6);
  });

  it('AC5.2: clear all → questions gone, transactions stay as «غير مصنّف», "left" unchanged', async () => {
    const db = makeTestDb();
    for (let i = 0; i < 6; i++) {
      await ingestMessage(db, { source: 'ios_shortcut', sender: 'SNB', body: `Purchase\nAmount: SAR ${10 + i}.00\nAt: UNKNOWN SHOP ${String.fromCharCode(65 + i)}\nCard: **1234`, receivedAt: at(i * 30) }, opts);
    }
    const before = R.listTransactions(db).reduce((s, t) => s + t.amountSarH, 0);
    expect(R.listOpenCards(db).filter((c) => c.type === 'category')).toHaveLength(6);
    R.clearAllCards(db, NOW);
    expect(R.listOpenCards(db)).toHaveLength(0);
    const txs = R.listTransactions(db);
    expect(txs).toHaveLength(6);
    expect(txs.every((t) => t.category === 'uncategorized')).toBe(true);
    expect(txs.reduce((s, t) => s + t.amountSarH, 0)).toBe(before);
  });

  it('a cleared "was it paid?" is not asked again', () => {
    const db = makeTestDb();
    const plan = createPlan({ id: 'p1', instIds: (s) => `p1-${s}`, provider: 'tabby', planType: 'installments', paymentH: 10025, count: 4, paidOn: new Date('2026-11-01T12:00:00'), now: NOW });
    R.savePlan(db, plan);
    runFollowUps(db, new Date('2026-12-04T12:00:00'));
    R.clearAllCards(db, NOW);
    runFollowUps(db, new Date('2026-12-05T12:00:00'));
    expect(R.listOpenCards(db).filter((c) => c.type === 'bnpl_paid_elsewhere')).toHaveLength(0);
  });

  it('AC5.4: ignored 7 days → closes, transaction marked auto-classified', async () => {
    const db = makeTestDb();
    await ingestMessage(db, { source: 'ios_shortcut', sender: 'SNB', body: 'Purchase\nAmount: SAR 64.00\nAt: ABU FAHAD TRADING\nCard: **1234', receivedAt: NOW }, opts);
    const tx = R.listTransactions(db)[0];
    expect(R.openReviewCards(db).some((c) => c.type === 'category')).toBe(true);
    runFollowUps(db, new Date(NOW.getTime() + 8 * 86400_000));
    expect(R.openReviewCards(db).some((c) => c.type === 'category')).toBe(false);
    expect(R.getTransaction(db, tx.id)).toMatchObject({ autoClassified: true, needsReview: false });
  });
});

describe('AC2.4: same purchase from SMS and app notification within 10 minutes → once', () => {
  const sms = (t: Date) => ({ source: 'ios_shortcut' as const, sender: 'SNB-AlAhli', body: 'Purchase\nAmount: SAR 62.50\nAt: PANDA\nCard: **1234', receivedAt: t });
  const notif = (t: Date) => ({ source: 'android_notification' as const, pkg: 'com.alahli.mobile', sender: 'SNB', body: 'شراء بمبلغ 62.50 ريال لدى PANDA بطاقة **1234', receivedAt: t });

  it('8 minutes apart, two channels → one transaction', async () => {
    const db = makeTestDb();
    await ingestMessage(db, sms(at(0)), opts);
    const r = await ingestMessage(db, notif(at(8)), opts);
    expect(r).toMatchObject({ status: 'ignored', reason: 'near_duplicate' });
    expect(R.listTransactions(db)).toHaveLength(1);
  });

  it('same channel twice in 5 minutes = two real purchases', async () => {
    const db = makeTestDb();
    await ingestMessage(db, sms(at(0)), opts);
    await ingestMessage(db, sms(at(5)), opts);
    expect(R.listTransactions(db)).toHaveLength(2);
  });

  it('11 minutes apart → two transactions', async () => {
    const db = makeTestDb();
    await ingestMessage(db, sms(at(0)), opts);
    await ingestMessage(db, notif(at(11)), opts);
    expect(R.listTransactions(db)).toHaveLength(2);
  });
});

describe('journey 4: "was it paid?"', () => {
  it('appears after due + 2 days; "paid from another card" closes it and counts as spending', () => {
    const db = makeTestDb();
    const plan = createPlan({ id: 'p1', instIds: (s) => `p1-${s}`, provider: 'tabby', planType: 'installments', paymentH: 10025, count: 4, paidOn: new Date('2026-11-01T12:00:00'), merchantName: 'سماعات', now: NOW });
    R.savePlan(db, plan);
    expect(runFollowUps(db, new Date('2026-12-02T12:00:00'))).toBe(0);
    runFollowUps(db, new Date('2026-12-04T12:00:00'));
    const card = R.openReviewCards(db).find((c) => c.type === 'bnpl_paid_elsewhere')!;
    expect(card.refId).toBe('p1-2');
    R.payInstallmentElsewhere(db, R.loadPlans(db)[0], 'p1-2', new Date('2026-12-04T12:00:00'));
    R.closeReviewCard(db, card.id);
    const saved = R.loadPlans(db)[0];
    expect(saved.installments[1].status).toBe('paid_elsewhere');
    expect(R.listTransactions(db).find((t) => t.installmentId === 'p1-2')).toMatchObject({ amountSarH: 10025, kind: 'bnpl', direction: 'out' });
    runFollowUps(db, new Date('2026-12-06T12:00:00'));
    expect(R.openReviewCards(db).filter((c) => c.type === 'bnpl_paid_elsewhere')).toHaveLength(0);
  });
});

describe('B4 in the pipeline', () => {
  it('unknown payer near payday → "salary or extra?" card; confirming remembers the payer', async () => {
    const db = makeTestDb();
    R.setSetting(db, R.SettingKeys.salaryDay, '27');
    R.setSetting(db, R.SettingKeys.salaryH, '800000');
    const dep = (t: Date) => ({ source: 'ios_shortcut' as const, sender: 'SNB-AlAhli', body: 'حوالة واردة\nمبلغ: SAR 8,000.00\nمن: ACME TRADING CO\nإلى: **1234', receivedAt: t });
    await ingestMessage(db, dep(new Date('2026-11-26T10:00:00')), { llmAllowed: false, now: NOW });
    const card = R.openReviewCards(db, 10).find((c) => c.type === 'salary_check');
    expect(card).toBeTruthy();
    R.confirmSalary(db, card!.refId!);
    R.closeReviewCard(db, card!.id);
    expect(R.getTransaction(db, card!.refId!)!.kind).toBe('salary');
    // next month: same payer → salary automatically, no card
    await ingestMessage(db, dep(new Date('2026-12-27T10:00:00')), { llmAllowed: false, now: NOW });
    const txs = R.listTransactions(db);
    expect(txs.filter((t) => t.kind === 'salary')).toHaveLength(2);
    expect(R.openReviewCards(db, 10).filter((c) => c.type === 'salary_check')).toHaveLength(0);
  });
});
