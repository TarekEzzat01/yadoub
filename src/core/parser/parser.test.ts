import { parseMessage } from './index';
import { FIXTURES, RECEIVED_AT } from './__fixtures__/messages';

describe('parseMessage — fictional Saudi bank messages', () => {
  it('has at least 40 fixtures across 8 banks', () => {
    expect(FIXTURES.length).toBeGreaterThanOrEqual(40);
  });

  for (const f of FIXTURES) {
    it(f.name, () => {
      const r = parseMessage({ body: f.body, sender: f.sender, receivedAt: RECEIVED_AT });
      expect(r.status).toBe(f.expect.status);
      if (f.expect.status !== 'parsed' || r.status !== 'parsed') return;
      const e = f.expect;
      expect(r.tx.kind).toBe(e.kind);
      expect(r.tx.amount).toBe(e.amount);
      if (e.currency) expect(r.tx.currency).toBe(e.currency);
      else expect(r.tx.currency).toBe('SAR');
      if (e.merchant === null) expect(r.tx.merchantRaw).toBeUndefined();
      else if (e.merchant) expect(r.tx.merchantRaw).toBe(e.merchant);
      if (e.last4) expect(r.tx.last4).toBe(e.last4);
      if (e.balance !== undefined) expect(r.tx.balanceAfter).toBe(e.balance);
      if (e.bank) expect(r.bank).toBe(e.bank);
      if (e.bnpl) expect(r.tx.bnpl).toBe(e.bnpl);
      if (e.amountSar) expect(r.tx.amountSar).toBe(e.amountSar);
      if (e.remittanceCountry) expect(r.tx.remittanceCountry).toBe(e.remittanceCountry);
    });
  }

  it('never classifies a bank as a merchant', () => {
    for (const name of ['Al Rajhi Bank', 'SNB', 'بنك الرياض', 'stc pay', 'Alinma Bank', 'مصرف الإنماء']) {
      const r = parseMessage({ body: `Purchase\nAmount: SAR 10.00\nAt: ${name}\nCard: **1111`, sender: 'ANB', receivedAt: RECEIVED_AT });
      if (r.status === 'parsed') expect(r.tx.merchantRaw).toBeUndefined();
    }
  });

  it('never uses the balance as the transaction amount', () => {
    const r = parseMessage({ body: 'Balance: SAR 9,999.00\nPurchase\nAmount: SAR 12.00\nAt: JAHEZ', sender: 'SNB', receivedAt: RECEIVED_AT });
    expect(r.status).toBe('parsed');
    if (r.status === 'parsed') {
      expect(r.tx.amount).toBe(1200);
      expect(r.tx.balanceAfter).toBe(999900);
    }
  });

  it('parses the date in KSA time', () => {
    const r = parseMessage({ body: 'Purchase\nAmount: SAR 38.00\nAt: KUDU\nDate: 2026-12-14 14:10', sender: 'SNB', receivedAt: RECEIVED_AT });
    expect(r.status === 'parsed' && r.tx.occurredAt).toBe('2026-12-14T11:10:00.000Z');
  });
});
