import { planNotifications, captureLooksStalled, type PlanInput } from './notifications';

const NOW = new Date(2026, 11, 15, 10, 0);
const base: PlanInput = {
  now: NOW,
  lang: 'ar',
  entitled: true,
  installmentRemindersOn: true,
  installments: [],
  bestCard: null,
  trialReminderAt: null,
  trialEndsAt: null,
  lastCaptureAt: null,
  capturesLast14Days: 0,
  travelUntil: null,
};
const inst = (o: Partial<PlanInput['installments'][0]>) => ({ id: 'i1', planId: 'p1', provider: 'tabby' as const, merchant: 'سماعات', dueDate: '2026-12-20', amountH: 10025, status: 'scheduled', ...o });

describe('installment reminders (journey 9)', () => {
  it('7 pm the day before, local notification, deep link to the plan (AC9.2, AC9.3)', () => {
    const [n] = planNotifications({ ...base, installments: [inst({})] });
    expect(n.at).toEqual(new Date(2026, 11, 19, 19, 0));
    expect(n.body).toContain('غدًا قسط تابي 100.25');
    expect(n.body).toContain('سماعات');
    expect(n.url).toBe('/debts?plan=p1');
  });
  it('paid / matched → no reminder (AC9.4)', () => {
    expect(planNotifications({ ...base, installments: [inst({ status: 'paid' })] })).toHaveLength(0);
  });
  it('two installments the same day → one notification (AC9.5)', () => {
    const ns = planNotifications({ ...base, installments: [inst({}), inst({ id: 'i2', planId: 'p2', provider: 'tamara', amountH: 20000 })] });
    expect(ns).toHaveLength(1);
    expect(ns[0].body).toContain('2 أقساط');
    expect(ns[0].url).toBe('/debts');
  });
  it('balance sentence only when a message stated it', () => {
    expect(planNotifications({ ...base, installments: [inst({})] })[0].body).not.toContain('فيه');
    expect(planNotifications({ ...base, installments: [inst({})], bestCard: { label: 'بطاقة الراجحي', balanceH: 391000 } })[0].body).toContain('بطاقة الراجحي فيها 3,910');
  });
  it('turned off in settings → none', () => {
    expect(planNotifications({ ...base, installmentRemindersOn: false, installments: [inst({})] })).toHaveLength(0);
  });
  it('locked → nothing scheduled except nothing (journey 10)', () => {
    expect(planNotifications({ ...base, entitled: false, installments: [inst({})] })).toHaveLength(0);
  });
  it('past reminders are not scheduled', () => {
    expect(planNotifications({ ...base, installments: [inst({ dueDate: '2026-12-15' })] })).toHaveLength(0);
  });
  it('"not yet" → one reminder the next evening', () => {
    const ns = planNotifications({ ...base, installments: [inst({ dueDate: '2026-12-10', unpaidConfirmedAt: new Date(2026, 11, 15, 9).toISOString() })] });
    expect(ns.map((n) => [n.id, n.at.getDate(), n.at.getHours()])).toEqual([['late-i1', 16, 19]]);
  });
});

describe('trial reminder (AC10.2)', () => {
  it('scheduled at the reminder time, once per trial', () => {
    const ends = new Date(2026, 11, 22, 10);
    const ns = planNotifications({ ...base, trialReminderAt: new Date(2026, 11, 20, 10), trialEndsAt: ends });
    expect(ns).toHaveLength(1);
    expect(ns[0].id).toBe('trial-2026-12-22');
    expect(ns[0].url).toBe('/settings/subscription');
  });
});

describe('capture stalled (journey 11)', () => {
  const daily = { ...base, capturesLast14Days: 20, lastCaptureAt: new Date(2026, 11, 14, 20) };
  it('one nudge 3 days after the last capture (AC11.2)', () => {
    const ns = planNotifications(daily).filter((n) => n.id === 'capture-stalled');
    expect(ns).toHaveLength(1);
    expect(ns[0].at).toEqual(new Date(2026, 11, 17, 20));
  });
  it('not for people who rarely log', () => {
    expect(planNotifications({ ...daily, capturesLast14Days: 5 }).some((n) => n.id === 'capture-stalled')).toBe(false);
  });
  it('"I\'m travelling" pauses it (AC11.5)', () => {
    expect(planNotifications({ ...daily, travelUntil: new Date(2026, 11, 22) }).some((n) => n.id === 'capture-stalled')).toBe(false);
  });
  it('banner rule', () => {
    expect(captureLooksStalled({ ...daily, now: new Date(2026, 11, 16) })).toBe(false);
    expect(captureLooksStalled({ ...daily, now: new Date(2026, 11, 18) })).toBe(true);
  });
});
