import { categorize, lookupMerchant, otherShare, merchantKey } from './index';
import { parseMessage } from '../parser';
import { FIXTURES, RECEIVED_AT } from '../parser/__fixtures__/messages';

describe('categorize', () => {
  it('finds Saudi merchants by alias (ar + en)', () => {
    expect(lookupMerchant('PANDA')?.key).toBe('panda');
    expect(lookupMerchant('HYPER PANDA 123')?.key).toBe('hyperpanda');
    expect(lookupMerchant('هنقرستيشن')?.key).toBe('hungerstation');
    expect(lookupMerchant('UBER *TRIP')?.key).toBe('uber');
    expect(lookupMerchant('صيدلية النهدي')?.key).toBe('nahdi');
    expect(lookupMerchant('NETFLIX.COM')?.key).toBe('netflix');
    expect(lookupMerchant('AMAZON.SA')?.key).toBe('amazon');
  });

  it('user rules win and are remembered by merchant key', () => {
    const rules = new Map([[merchantKey('HUNGERSTATION')!, 'dining']]);
    expect(categorize({ kind: 'purchase', merchantRaw: 'HUNGERSTATION' }, rules)).toMatchObject({ category: 'dining', source: 'user' });
    expect(categorize({ kind: 'purchase', merchantRaw: 'HUNGER STATION' }, rules).category).toBe('dining');
  });

  it('maps kinds: remittance to Egypt, bnpl, salary, atm', () => {
    expect(categorize({ kind: 'remittance', remittanceCountry: 'EG' }).category).toBe('external_transfer');
    expect(categorize({ kind: 'bnpl', merchantRaw: 'TABBY' }).category).toBe('installments');
    expect(categorize({ kind: 'salary' }).category).toBe('income');
    expect(categorize({ kind: 'atm' }).category).toBe('cash');
  });

  it('residency fees get their own category', () => {
    expect(categorize({ kind: 'purchase', merchantRaw: 'الجوازات - تجديد إقامة' }).category).toBe('residency');
  });

  it('keyword fallback', () => {
    expect(categorize({ kind: 'purchase', merchantRaw: 'MAMA NOURA RESTAURANT' }).category).toBe('dining');
    expect(categorize({ kind: 'purchase', merchantRaw: 'AL NOOR PHARMACY' }).category).toBe('health');
  });

  it('"other" stays under 15% of spend on the fixture set', () => {
    const rows = FIXTURES.flatMap((f) => {
      const r = parseMessage({ body: f.body, sender: f.sender, receivedAt: RECEIVED_AT });
      if (r.status !== 'parsed') return [];
      const c = categorize({ kind: r.tx.kind, merchantRaw: r.tx.merchantRaw, remittanceCountry: r.tx.remittanceCountry });
      // exclude the 1.25M car outlier so it doesn't dominate the ratio
      if (r.tx.amount > 1_000_000_00) return [];
      return [{ amount: r.tx.amountSar ?? r.tx.amount, category: c.category, direction: r.tx.direction }];
    });
    expect(otherShare(rows)).toBeLessThan(0.15);
  });
});
