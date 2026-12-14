import { currentCycle, summarize, daysLeft } from './budget';

const d = (y: number, m: number, day: number, h = 12) => new Date(y, m - 1, day, h);

describe('pay cycle', () => {
  it('salary on the 27th: before payday belongs to last cycle', () => {
    const c = currentCycle(d(2026, 12, 14), 27);
    expect(c.start).toEqual(new Date(2026, 10, 27));
    expect(c.end).toEqual(new Date(2026, 11, 27));
  });
  it('on payday a new cycle starts', () => {
    expect(currentCycle(d(2026, 12, 27), 27).start).toEqual(new Date(2026, 11, 27));
  });
  it('salary on the 31st clamps to short months (Feb)', () => {
    const c = currentCycle(d(2027, 2, 15), 31);
    expect(c.start).toEqual(new Date(2027, 0, 31));
    expect(c.end).toEqual(new Date(2027, 1, 28));
    expect(currentCycle(d(2027, 2, 28), 31).start).toEqual(new Date(2027, 1, 28));
  });
  it('year boundary', () => {
    const c = currentCycle(d(2027, 1, 5), 27);
    expect(c.start).toEqual(new Date(2026, 11, 27));
    expect(c.end).toEqual(new Date(2027, 0, 27));
  });
  it('days left includes today', () => {
    expect(daysLeft(d(2026, 12, 26), currentCycle(d(2026, 12, 26), 27))).toBe(1);
  });
});

describe('summarize', () => {
  const today = d(2026, 12, 14);
  const tx = (amount: number, kind: any, direction: 'in' | 'out', at = d(2026, 12, 10)) => ({ amount, kind, direction, occurredAt: at });

  it('remaining = income − spend − upcoming commitments; transfers and card payments ignored', () => {
    const s = summarize({
      today,
      salaryDay: 27,
      salaryAmount: 1_000_000,
      txs: [tx(50_000, 'purchase', 'out'), tx(200_000, 'remittance', 'out'), tx(100_000, 'transfer_out', 'out'), tx(80_000, 'card_payment', 'out'), tx(10_000, 'refund', 'in'), tx(99_999, 'purchase', 'out', d(2026, 11, 20))],
      commitments: [
        { amount: 10_025, dueDate: d(2026, 12, 15), paid: false },
        { amount: 10_025, dueDate: d(2026, 12, 5), paid: true },
        { amount: 58_333, dueDate: d(2027, 1, 2), paid: false }, // next cycle
      ],
    });
    expect(s.spent).toBe(240_000);
    expect(s.committed).toBe(10_025);
    expect(s.remaining).toBe(1_000_000 - 240_000 - 10_025);
    expect(s.daysLeft).toBe(13);
    expect(s.todayAllowance).toBe(Math.floor((1_000_000 - 250_025) / 13 / 100) * 100);
  });

  it('salary transaction bigger than the setting wins', () => {
    const s = summarize({ today, salaryDay: 27, salaryAmount: 500_000, txs: [tx(800_000, 'salary', 'in', d(2026, 11, 27))] });
    expect(s.income).toBe(800_000);
  });

  it('no salary: income 0, allowance never negative', () => {
    const s = summarize({ today, txs: [tx(5_000, 'purchase', 'out')] });
    expect(s.hasIncome).toBe(false);
    expect(s.todayAllowance).toBe(0);
  });
});
