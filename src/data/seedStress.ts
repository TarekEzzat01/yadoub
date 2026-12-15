/**
 * Worst-case data for layout checks (M9): very long merchant names, 7-digit amounts, many rows,
 * many plans, overspent month. Web preview only (?stress=1). ⚠️ ALL MESSAGES ARE FICTIONAL.
 */
import { createPlan } from '../core/bnpl/engine';
import { ingestMessage } from './ingest';
import * as R from './repo';
import type { Db } from './repo';

export async function seedStress(db: Db, now = new Date()) {
  R.setSetting(db, R.SettingKeys.salaryDay, '27');
  R.setSetting(db, R.SettingKeys.salaryH, String(450_000));
  R.setSetting(db, R.SettingKeys.banks, JSON.stringify(['alrajhi', 'snb', 'stcbank', 'riyad', 'alinma']));
  const at = (d: number, h: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, h, 7);
  const long = [
    'AL MUTLAQ INTERNATIONAL TRADING AND CONTRACTING COMPANY LIMITED BRANCH',
    'مؤسسة عبدالرحمن بن عبدالعزيز للتجارة والمقاولات العامة فرع الملز',
    'HYPERMARKET',
    'X',
  ];
  let i = 0;
  for (let d = 0; d < 25; d++) {
    for (const name of long) {
      const amt = i % 9 === 0 ? '1,234,567.89' : i % 5 === 0 ? '98,765.43' : (12.5 + i).toFixed(2);
      await ingestMessage(db, { source: 'ios_shortcut', sender: 'AlRajhiBank', body: `شراء عبر نقاط البيع\nبطاقة: 4821;مدى\nمبلغ: SAR ${amt}\nلدى: ${name}`, receivedAt: at(d, 9 + (i % 12)) }, { llmAllowed: false, now });
      i++;
    }
  }
  await ingestMessage(db, { source: 'ios_shortcut', sender: 'AlRajhiBank', body: 'إيداع راتب\nحساب: **4821\nمبلغ: SAR 4,500.00', receivedAt: at(18, 8) }, { llmAllowed: false, now });
  for (let p = 0; p < 6; p++) {
    const plan = createPlan({ id: `sp${p}`, instIds: (s) => `sp${p}-${s}`, provider: p % 2 ? 'tamara' : 'tabby', planType: 'installments', paymentH: 123_456_78 + p, count: 6, paidOn: at(40 - p * 5, 12), merchantName: long[p % 2], now });
    R.savePlan(db, plan);
  }
  R.setSetting(db, R.SettingKeys.onboarded, '1');
}
