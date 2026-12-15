import {
  createPlan,
  matchPayment,
  applyMatch,
  applyRefund,
  markPaidElsewhere,
  markStillUnpaid,
  markReturned,
  paidElsewhereCandidates,
  debtTotals,
  isLate,
  remainingH,
  ymd,
  type Plan,
} from './engine';

const d = (s: string) => {
  const [y, m, day] = s.split('-').map(Number);
  return new Date(y, m - 1, day, 12);
};
let n = 0;
const mk = (over: Partial<Parameters<typeof createPlan>[0]> & { paidOn: Date; paymentH: number }) => {
  const id = `p${++n}`;
  return createPlan({ id, instIds: (s) => `${id}-${s}`, provider: 'tabby', planType: 'installments', count: 4, now: over.paidOn, ...over });
};

describe('createPlan', () => {
  it('4 installments, first is paid, rest monthly', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-12-01'), transactionId: 'tx1' });
    expect(p.totalH).toBe(40100);
    expect(p.installments.map((i) => i.status)).toEqual(['paid', 'scheduled', 'scheduled', 'scheduled']);
    expect(p.installments.map((i) => i.dueDate)).toEqual(['2026-12-01', '2026-12-31', '2027-01-30', '2027-03-01']);
    expect(p.installments[0].transactionId).toBe('tx1');
  });

  it('unequal halalas: total known → split keeps the sum exact', () => {
    const p = mk({ paymentH: 33333, totalH: 100000, count: 3, paidOn: d('2026-12-01') });
    expect(p.installments.map((i) => i.amountH)).toEqual([33333, 33333, 33334]);
    expect(p.installments.reduce((s, i) => s + i.amountH, 0)).toBe(100000);
  });

  it('tamara pay-later: one scheduled payment 30 days out, nothing paid yet', () => {
    const p = mk({ provider: 'tamara', planType: 'pay_later', paymentH: 50000, count: 1, paidOn: d('2026-12-01') });
    expect(p.planType).toBe('pay_later');
    expect(p.installments).toHaveLength(1);
    expect(p.installments[0]).toMatchObject({ status: 'scheduled', dueDate: '2026-12-31' });
  });

  it('tamara pay-in-full: closed immediately, not installments', () => {
    const p = mk({ provider: 'tamara', planType: 'pay_in_full', paymentH: 50000, count: 1, paidOn: d('2026-12-01') });
    expect(p.status).toBe('closed');
    expect(p.installments[0].status).toBe('paid');
  });
});

describe('matchPayment', () => {
  it('matches the next installment within ±1 SAR', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    const r = matchPayment({ provider: 'tabby', amountH: 10000, date: d('2026-12-01') }, [p]);
    expect(r).toEqual({ type: 'installment', planId: p.id, installmentId: `${p.id}-2` });
  });

  it('rejects amounts more than 1 SAR off', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    expect(matchPayment({ provider: 'tabby', amountH: 10200, date: d('2026-12-01') }, [p]).type).toBe('none');
  });

  it('does not match another provider', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    expect(matchPayment({ provider: 'tamara', amountH: 10025, date: d('2026-12-01') }, [p]).type).toBe('none');
  });

  it('two plans with the same installment → the one whose due date is nearest', () => {
    const a = mk({ paymentH: 20000, paidOn: d('2026-10-10') }); // next due 2026-11-09, then 2026-12-09
    const b = mk({ paymentH: 20000, paidOn: d('2026-11-28') }); // next due 2026-12-28
    // a's seq2 (11-09) gets paid normally first
    let plans: Plan[] = [a, b];
    const m1 = matchPayment({ provider: 'tabby', amountH: 20000, date: d('2026-11-09') }, plans);
    expect(m1).toMatchObject({ planId: a.id });
    plans = plans.map((p) => applyMatch(p, m1, 'tx-a2', d('2026-11-09')));
    const m2 = matchPayment({ provider: 'tabby', amountH: 20000, date: d('2026-12-27') }, plans);
    expect(m2).toMatchObject({ type: 'installment', planId: b.id });
    const m3 = matchPayment({ provider: 'tabby', amountH: 20000, date: d('2026-12-10') }, plans);
    expect(m3).toMatchObject({ type: 'installment', planId: a.id, installmentId: `${a.id}-3` });
  });

  it('paid early (outside ±3) → settles the next installment', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') }); // next due 12-01
    expect(matchPayment({ provider: 'tabby', amountH: 10025, date: d('2026-11-15') }, [p])).toMatchObject({ type: 'installment', installmentId: `${p.id}-2` });
  });

  it('AC4.1: ±1 SAR and 2 days after the due date → closes with no interaction', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') }); // seq2 due 12-01
    const m = matchPayment({ provider: 'tabby', amountH: 10100, date: d('2026-12-03') }, [p]);
    expect(m).toMatchObject({ type: 'installment', installmentId: `${p.id}-2` });
  });

  it('±3 days wins over an older overdue installment of another plan', () => {
    const a = mk({ paymentH: 10025, paidOn: d('2026-10-01') }); // a seq2 due 10-31 (overdue)
    const b = mk({ paymentH: 10025, paidOn: d('2026-11-03') }); // b seq2 due 12-03
    expect(matchPayment({ provider: 'tabby', amountH: 10025, date: d('2026-12-02') }, [a, b])).toMatchObject({ planId: b.id });
  });

  it('paid late beyond ±3 → settles the oldest overdue one', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') }); // seq2 due 12-01, seq3 12-31
    expect(matchPayment({ provider: 'tabby', amountH: 10025, date: d('2026-12-12') }, [p])).toMatchObject({ installmentId: `${p.id}-2` });
  });

  it('early payoff: amount = remaining installments → closes the plan', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    const m = matchPayment({ provider: 'tabby', amountH: 30075, date: d('2026-11-20') }, [p]);
    expect(m.type).toBe('early_payoff');
    const after = applyMatch(p, m, 'tx9', d('2026-11-20'));
    expect(after.status).toBe('closed');
    expect(after.closedReason).toBe('early_payoff');
    expect(remainingH(after)).toBe(0);
  });

  it('odd amount next to a late plan → late fee suspect', () => {
    const p = mk({ paymentH: 16667, provider: 'tamara', count: 3, paidOn: d('2026-10-01') }); // seq2 due 10-31, late
    const m = matchPayment({ provider: 'tamara', amountH: 2500, date: d('2026-11-20') }, [p]);
    expect(m).toEqual({ type: 'late_fee_suspect', planId: p.id });
  });
});

describe('the golden rule: a paid installment is never late', () => {
  const today = d('2027-06-01'); // far after every due date

  it('paid by message → not late', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    const m = matchPayment({ provider: 'tabby', amountH: 10025, date: d('2026-12-03') }, [p]);
    const after = applyMatch(p, m, 'tx2', d('2026-12-03'));
    expect(isLate(after.installments[1], today)).toBe(false);
  });

  it('paid late (20 days after due) → still matched and not late', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    const m = matchPayment({ provider: 'tabby', amountH: 10025, date: d('2026-12-20') }, [p]);
    expect(m.type).toBe('installment');
    const after = applyMatch(p, m, 'tx2', d('2026-12-20'));
    expect(after.installments.filter((i) => isLate(i, d('2026-12-21')))).toHaveLength(0);
  });

  it('paid elsewhere → not late', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    const after = markPaidElsewhere(p, `${p.id}-2`, d('2026-12-10'));
    expect(isLate(after.installments[1], today)).toBe(false);
  });

  it('early payoff → none of the remaining are late', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    const after = applyMatch(p, matchPayment({ provider: 'tabby', amountH: 30075, date: d('2026-11-15') }, [p]), 'tx', d('2026-11-15'));
    expect(after.installments.some((i) => isLate(i, today))).toBe(false);
  });

  it('refunded plan → none late', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    const r = applyRefund({ provider: 'tabby', amountH: 40100, date: d('2026-11-05') }, [p]);
    expect(r.type).toBe('refunded');
    if (r.type !== 'none') expect(r.plan.installments.some((i) => isLate(i, today))).toBe(false);
  });

  it('first installment (the purchase itself) is never late', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    expect(isLate(p.installments[0], today)).toBe(false);
  });

  it('a whole plan paid in sequence → closed, 0 late, 0 remaining', () => {
    let p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    for (const due of ['2026-12-01', '2026-12-31', '2027-01-30']) {
      const m = matchPayment({ provider: 'tabby', amountH: 10025, date: d(due) }, [p]);
      p = applyMatch(p, m, `tx-${due}`, d(due));
    }
    expect(p.status).toBe('closed');
    expect(remainingH(p)).toBe(0);
    expect(p.installments.some((i) => isLate(i, today))).toBe(false);
  });

  it('AC4.3: past due alone is NOT late — only after the user says "not yet"', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') }); // seq2 due 12-01
    expect(p.installments.filter((i) => isLate(i, d('2026-12-05')))).toHaveLength(0);
    const after = markStillUnpaid(p, `${p.id}-2`, d('2026-12-04'));
    expect(after.installments.filter((i) => isLate(i, d('2026-12-05'))).map((i) => i.seq)).toEqual([2]);
  });

  it('AC4.2: debit 3 days before the due date → paid, never late', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') }); // seq2 due 12-01
    const m = matchPayment({ provider: 'tabby', amountH: 10025, date: d('2026-11-28') }, [p]);
    const after = applyMatch(p, m, 'tx', d('2026-11-28'));
    expect(after.installments[1].status).toBe('paid');
    expect(after.installments.filter((i) => isLate(i, today))).toHaveLength(0);
  });

  it('"not yet" then the debit arrives late → paid, and no longer late', () => {
    let p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    p = markStillUnpaid(p, `${p.id}-2`, d('2026-12-04'));
    const m = matchPayment({ provider: 'tabby', amountH: 10025, date: d('2026-12-09') }, [p]);
    p = applyMatch(p, m, 'tx', d('2026-12-09'));
    expect(p.installments.filter((i) => isLate(i, d('2026-12-10')))).toHaveLength(0);
  });

  it('"I returned it" → plan closed, upcoming removed, none late', () => {
    const p = markReturned(mk({ paymentH: 10025, paidOn: d('2026-11-01') }));
    expect(p.status).toBe('refunded');
    expect(remainingH(p)).toBe(0);
    expect(p.installments.some((i) => isLate(i, today))).toBe(false);
  });
});

describe('refunds', () => {
  it('full refund of total closes as refunded', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    const r = applyRefund({ provider: 'tabby', amountH: 40100, date: d('2026-11-03') }, [p]);
    expect(r.type).toBe('refunded');
  });
  it('refund of the remaining closes as refunded', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') });
    const r = applyRefund({ provider: 'tabby', amountH: 30075, date: d('2026-11-03') }, [p]);
    expect(r.type).toBe('refunded');
  });
  it('partial refund shrinks from the last installment', () => {
    const p = mk({ paymentH: 10000, paidOn: d('2026-11-01') });
    const r = applyRefund({ provider: 'tabby', amountH: 15000, date: d('2026-11-03') }, [p]);
    expect(r.type).toBe('reduced');
    if (r.type === 'reduced') {
      expect(r.plan.installments.map((i) => [i.amountH, i.status])).toEqual([
        [10000, 'paid'],
        [10000, 'scheduled'],
        [5000, 'scheduled'],
        [0, 'waived'],
      ]);
      expect(remainingH(r.plan)).toBe(15000);
    }
  });
});

describe('follow-ups and totals', () => {
  it('asks "was it paid?" only after due + 2 days, and only once', () => {
    const p = mk({ paymentH: 10025, paidOn: d('2026-11-01') }); // seq2 due 12-01
    expect(paidElsewhereCandidates([p], d('2026-12-03'))).toHaveLength(0);
    expect(paidElsewhereCandidates([p], d('2026-12-04'))).toEqual([{ planId: p.id, installmentId: `${p.id}-2` }]);
    const answered = markStillUnpaid(p, `${p.id}-2`, d('2026-12-04'));
    expect(paidElsewhereCandidates([answered], d('2026-12-06'))).toHaveLength(0);
  });

  it('debt total = tabby + tamara remaining + credit cards, no double counting', () => {
    const a = mk({ paymentH: 10025, paidOn: d('2026-11-01') }); // 3 left = 30075
    const b = mk({ provider: 'tamara', paymentH: 16667, count: 3, paidOn: d('2026-12-08') }); // 2 left = 33334
    const closed = mk({ paymentH: 5000, paidOn: d('2026-10-01'), count: 1 });
    const t = debtTotals([a, b, closed], [212000, -500], d('2026-12-10'));
    expect(t).toMatchObject({ tabbyH: 30075, tamaraH: 33334, cardsH: 212000, totalH: 30075 + 33334 + 212000 });
  });

  it('ymd is local-date based', () => {
    expect(ymd(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
