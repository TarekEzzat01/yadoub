/**
 * Demo data — goes through the real ingest pipeline so screens show exactly what users will see.
 * ⚠️ ALL MESSAGES ARE FICTIONAL.
 */
import { createPlan, ymd } from '../core/bnpl/engine';
import { ingestMessage } from './ingest';
import * as R from './repo';
import { accounts } from './schema';
import { eq } from 'drizzle-orm';
import type { Db } from './repo';

export async function seedDemo(db: Db, now = new Date()) {
  if (R.getSetting(db, 'demo_seeded')) return;
  const at = (daysAgo: number, h: number, m = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, h, m);
  const dt = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  R.setSetting(db, R.SettingKeys.salaryDay, '27');
  R.setSetting(db, R.SettingKeys.salaryH, String(1_000_000));
  // Demo FX (fictional snapshot) so external transfers show the received amount.
  R.setFxCache(db, { date: ymd(now), rates: { EGP: 13.2, INR: 22.4, PKR: 74.1, PHP: 15.3 } });
  R.setSetting(db, R.SettingKeys.banks, JSON.stringify(['alrajhi', 'snb', 'stcbank']));

  // Accounts with known balances (as if the user answered the opening-balance question).
  const rajhi = R.findOrCreateAccount(db, 'alrajhi', '4821', 'debit', now).account;
  const snbCc = R.findOrCreateAccount(db, 'snb', '1234', 'credit', now).account;
  const stc = R.findOrCreateAccount(db, 'stcbank', '7730', 'debit', now).account;
  db.update(accounts).set({ network: 'mada' }).where(eq(accounts.id, rajhi.id)).run();
  db.update(accounts).set({ network: 'VISA', creditLimitH: 1_000_000, dueDay: 15, minDueH: 10_600 }).where(eq(accounts.id, snbCc.id)).run();
  db.update(accounts).set({ network: 'mada' }).where(eq(accounts.id, stc.id)).run();
  const start = at(20, 0);
  R.setOpeningBalance(db, rajhi.id, 420_000, start);
  R.setOpeningBalance(db, stc.id, 120_000, start);

  const msgs: [string, string, Date][] = [
    ['AlRajhiBank', `إيداع راتب\nحساب: **4821\nمبلغ: SAR 10,000.00`, at(17, 8)],
    ['AlRajhiBank', `حوالة دولية صادرة\nمبلغ: SAR 2,000.00\nإلى: أحمد م - مصر`, at(3, 20)],
    ['AlRajhiBank', `سداد حكومي\nالمبلغ: 650.00 ريال\nالجهة: الجوازات - تجديد إقامة\nالحساب: **4821`, at(8, 12)],
    ['AlRajhiBank', `سداد فاتورة\nمبلغ: SAR 230.00\nلدى: STC\nبطاقة: 4821;مدى`, at(4, 11)],
    ['AlRajhiBank', `شراء عبر نقاط البيع\nبطاقة: 4821;مدى\nمبلغ: SAR 215.30\nلدى: TAMIMI MARKETS\nفي: ${dt(at(6, 19))}`, at(6, 19)],
    ['SNB-AlAhli', `Credit Card Purchase\nAmount: SAR 583.33\nAt: EXTRA STORES\nCard: **1234 VISA\nAvailable Limit: SAR 9,358.57`, at(5, 17)],
    ['SNB-AlAhli', `Credit Card Purchase\nAmount: SAR 112.40\nAt: NAHDI\nCard: **1234 VISA\nAvailable Limit: SAR 9,246.17`, at(2, 13)],
    ['STCBANK', `Purchase\nAmount: 24.00 SAR\nMerchant: STARBUCKS\nCard: ****7730`, at(1, 8, 20)],
    ['STCBANK', `Purchase\nAmount: 64.00 SAR\nMerchant: HUNGERSTATION\nCard: ****7730`, at(1, 21, 40)],
    ['SNB-AlAhli', `Credit Card Purchase\nAmount: USD 15.49 (SAR 58.10)\nAt: NETFLIX.COM\nCard: **1234 VISA\nAvailable Limit: SAR 9,941.90`, at(9, 3)],
    ['SNB-AlAhli', `Credit Card Purchase\nAmount: SAR 39.00\nAt: SHAHID.NET\nCard: **1234 VISA\nAvailable Limit: SAR 10,000.00`, at(11, 3)],
    ['AlRajhiBank', `شراء عبر نقاط البيع\nبطاقة: 4821;مدى\nمبلغ: SAR 27.00\nلدى: CAREEM`, at(0, 9, 5)],
    ['STCBANK', `Purchase\nAmount: 38.00 SAR\nMerchant: KUDU\nCard: ****7730`, at(0, 14, 10)],
    ['SNB-AlAhli', `Credit Card Purchase\nAmount: SAR 62.50\nAt: PANDA\nCard: **1234 VISA\nAvailable Limit: SAR 9,183.67`, at(0, 18, 30)],
    ['AlRajhiBank', `شراء عبر نقاط البيع\nبطاقة: 4821;مدى\nمبلغ: SAR 146.00\nلدى: ABU SAAD TRADING EST`, at(2, 16)],
    // Previous pay cycle (for month-over-month comparison)
    ['AlRajhiBank', `حوالة دولية صادرة\nمبلغ: SAR 2,000.00\nإلى: أحمد م - مصر`, at(40, 20)],
    ['AlRajhiBank', `شراء عبر نقاط البيع\nبطاقة: 4821;مدى\nمبلغ: SAR 612.40\nلدى: PANDA`, at(36, 19)],
    ['STCBANK', `Purchase\nAmount: 412.00 SAR\nMerchant: HUNGERSTATION\nCard: ****7730`, at(30, 21)],
    ['STCBANK', `Purchase\nAmount: 286.00 SAR\nMerchant: KUDU\nCard: ****7730`, at(27, 14)],
    ['AlRajhiBank', `شراء عبر نقاط البيع\nبطاقة: 4821;مدى\nمبلغ: SAR 340.00\nلدى: CAREEM`, at(33, 9)],
    ['AlRajhiBank', `سداد فاتورة\nمبلغ: SAR 230.00\nلدى: STC\nبطاقة: 4821;مدى`, at(34, 11)],
    ['SNB-AlAhli', `Credit Card Purchase\nAmount: SAR 155.20\nAt: NAHDI\nCard: **1234 VISA`, at(29, 13)],
    ['SNB-AlAhli', `Credit Card Purchase\nAmount: SAR 390.00\nAt: SHEIN\nCard: **1234 VISA`, at(25, 22)],
  ];
  for (const [sender, body, d] of msgs) {
    await ingestMessage(db, { source: 'manual_test', sender, body, receivedAt: d }, { llmAllowed: true, now: d });
  }

  // Tabby: headphones from noon — 4 × 100.25, first paid ~30 days ago, second matched today.
  const p1 = createPlan({ id: 'demo-p1', instIds: (s) => `demo-p1-${s}`, provider: 'tabby', planType: 'installments', paymentH: 10025, count: 4, paidOn: at(30, 10), merchantName: 'سماعات · نون', category: 'electronics', now: at(30, 10) });
  R.savePlan(db, p1);
  await ingestMessage(db, { source: 'manual_test', sender: 'AlRajhiBank', body: `شراء إنترنت\nبطاقة: 4821;مدى\nمن: TABBY\nمبلغ: SAR 100.25\nفي: ${dt(at(0, 10, 2))}`, receivedAt: at(0, 10, 2) }, { llmAllowed: true, now: at(0, 10, 2) });

  // Tabby: fridge from eXtra — 6 × 583.33, 2 paid.
  const p2 = createPlan({ id: 'demo-p2', instIds: (s) => `demo-p2-${s}`, provider: 'tabby', planType: 'installments', paymentH: 58333, count: 6, paidOn: at(36, 10), merchantName: 'ثلاجة · إكسترا', category: 'electronics', now: at(36, 10) });
  p2.installments[1] = { ...p2.installments[1], status: 'paid', paidAt: at(6, 10).toISOString() };
  R.savePlan(db, p2);

  // Tamara: clothes from SHEIN — 3 × 166.67, first paid, next in 6 days.
  const p3 = createPlan({ id: 'demo-p3', instIds: (s) => `demo-p3-${s}`, provider: 'tamara', planType: 'installments', paymentH: 16667, count: 3, paidOn: at(24, 10), merchantName: 'لبس · شي إن', category: 'shopping', now: at(24, 10) });
  R.savePlan(db, p3);

  // A tabby payment with no plan → a "needs an answer" card.
  await ingestMessage(db, { source: 'manual_test', sender: 'STCBANK', body: `Online purchase\nAmount: 249.75 SAR\nMerchant: TABBY\nCard: ****7730`, receivedAt: at(0, 12) }, { llmAllowed: true, now: at(0, 12) });

  R.setSetting(db, R.SettingKeys.onboarded, '1');
  R.setSetting(db, 'demo_seeded', ymd(now));
}
