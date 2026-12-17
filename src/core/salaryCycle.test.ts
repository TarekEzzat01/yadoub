import { salaryCycle, summarize, looksLikeSalary } from './budget';

const d = (s: string) => {
  const [y, m, day] = s.split('-').map(Number);
  return new Date(y, m - 1, day, 12);
};
const ymd = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;

describe('journey 7: cycle starts on the actual salary deposit', () => {
  it('no deposit yet → fixed payday, estimated', () => {
    const c = salaryCycle(d('2026-12-15'), 27, []);
    expect([ymd(c.start), ymd(c.end), c.estimated]).toEqual(['2026-11-27', '2026-12-27', true]);
  });
  it('salary came early (25th for the 27th) → starts the 25th, ends next 27th (AC7.1)', () => {
    const c = salaryCycle(d('2026-12-26'), 27, [d('2026-12-25')]);
    expect([ymd(c.start), ymd(c.end), c.estimated]).toEqual(['2026-12-25', '2027-01-27', false]);
  });
  it('salary late: payday passed, no deposit → cycle keeps running, days counted (AC7.5)', () => {
    const c = salaryCycle(d('2026-12-29'), 27, [d('2026-11-27')]);
    expect(ymd(c.start)).toBe('2026-11-27');
    expect(c.salaryLateDays).toBe(2);
    expect(ymd(c.end)).toBe('2026-12-30');
  });
  it('payday 31 in a 30-day month clamps', () => {
    const c = salaryCycle(d('2026-11-29'), 31, [d('2026-10-31')]);
    expect([ymd(c.start), ymd(c.end)]).toEqual(['2026-10-31', '2026-11-30']);
  });
});

describe('Q3 formula: salary − spent − commitments due before next payday (AC7.2–7.4)', () => {
  const cycle = salaryCycle(d('2026-12-10'), 27, [d('2026-11-27')]);
  const base = { today: d('2026-12-10'), salaryAmount: 800000, cycle };
  const spend = (amount: number, at: string) => ({ amount, kind: 'purchase' as const, direction: 'out' as const, occurredAt: d(at) });

  it('1) salary only', () => {
    expect(summarize({ ...base, txs: [] }).remaining).toBe(800000);
  });
  it('2) spending since the cycle start', () => {
    expect(summarize({ ...base, txs: [spend(50000, '2026-12-01'), spend(1000, '2026-11-20')] }).remaining).toBe(750000);
  });
  it('3) installment before next payday counts', () => {
    expect(summarize({ ...base, txs: [], commitments: [{ amount: 10025, dueDate: d('2026-12-20'), paid: false }] }).remaining).toBe(789975);
  });
  it('4) installment after next payday does NOT count (AC7.3)', () => {
    expect(summarize({ ...base, txs: [], commitments: [{ amount: 10025, dueDate: d('2026-12-28'), paid: false }] }).remaining).toBe(800000);
  });
  it('5) paid bill does not count twice', () => {
    expect(summarize({ ...base, txs: [spend(10025, '2026-12-05')], commitments: [{ amount: 10025, dueDate: d('2026-12-20'), paid: true }] }).remaining).toBe(789975);
  });
  it('never negative: shows "over by" instead (AC7.4)', () => {
    const s = summarize({ ...base, txs: [spend(900000, '2026-12-02')] });
    expect([s.remaining, s.over, s.todayAllowance]).toEqual([0, 100000, 0]);
  });
});

describe('B4: salary detection', () => {
  it('≥70% of known salary within ±5 days of payday', () => {
    expect(looksLikeSalary({ amount: 600000, date: d('2026-12-24'), salaryDay: 27, salaryH: 800000 })).toBe(true);
    expect(looksLikeSalary({ amount: 500000, date: d('2026-12-24'), salaryDay: 27, salaryH: 800000 })).toBe(false);
    expect(looksLikeSalary({ amount: 800000, date: d('2026-12-15'), salaryDay: 27, salaryH: 800000 })).toBe(false);
    expect(looksLikeSalary({ amount: 800000, date: d('2027-01-01'), salaryDay: 30, salaryH: 800000 })).toBe(true); // across month end
  });
});

describe('B2: «تقدر تصرف اليوم X من Y»', () => {
  const cycle = salaryCycle(d('2026-12-17'), 27, [d('2026-11-27')]); // 10 days left
  const spend = (amount: number, at: Date) => ({ amount, kind: 'purchase' as const, direction: 'out' as const, occurredAt: at });
  it('Y fixed from the morning, X = Y − spent today', () => {
    const s = summarize({ today: new Date(2026, 11, 17, 18), salaryAmount: 300000, cycle, txs: [spend(5000, new Date(2026, 11, 17, 9))] });
    expect(s.todayLimit).toBe(30000); // 3,000 left this morning ÷ 10 days
    expect(s.todayAllowance).toBe(25000);
  });
  it('spent the whole day → 0, never negative', () => {
    const s = summarize({ today: new Date(2026, 11, 17, 18), salaryAmount: 300000, cycle, txs: [spend(40000, new Date(2026, 11, 17, 9))] });
    expect(s.todayAllowance).toBe(0);
  });
});
