import { stateFromCustomerInfo, trialReminderAt, showTrialEndingCard, type CustomerInfoLike, type EntitlementInfoLike } from './entitlement';
import { MockPurchases } from '../services/purchases/mock';

const ent = (o: Partial<EntitlementInfoLike> = {}): EntitlementInfoLike => ({
  isActive: true,
  periodType: 'TRIAL',
  expirationDate: '2026-12-22T10:00:00Z',
  willRenew: true,
  productIdentifier: 'yadoub_pro_yearly',
  billingIssueDetectedAt: null,
  ...o,
});
const info = (active: Record<string, EntitlementInfoLike>, all = active): CustomerInfoLike => ({ entitlements: { active, all } });

describe('entitlement state (one plan, D-024)', () => {
  it('trial', () => {
    expect(stateFromCustomerInfo(info({ pro: ent() }), 'pro')).toMatchObject({ status: 'active', period: 'trial', billingIssue: false });
  });
  it('paid', () => {
    expect(stateFromCustomerInfo(info({ pro: ent({ periodType: 'NORMAL' }) }), 'pro')).toMatchObject({ status: 'active', period: 'paid' });
  });
  it('grace / billing retry keeps access with a banner (AC10.6)', () => {
    expect(stateFromCustomerInfo(info({ pro: ent({ periodType: 'NORMAL', billingIssueDetectedAt: '2026-12-20T00:00:00Z' }) }), 'pro')).toMatchObject({ status: 'active', billingIssue: true });
  });
  it('expired → locked, remembers it had access', () => {
    expect(stateFromCustomerInfo(info({}, { pro: ent({ isActive: false }) }), 'pro')).toEqual({ status: 'locked', hadAccess: true });
    expect(stateFromCustomerInfo(info({}), 'pro')).toEqual({ status: 'locked', hadAccess: false });
  });
});

describe('trial reminder (AC10.2)', () => {
  const s = stateFromCustomerInfo(info({ pro: ent() }), 'pro');
  it('is exactly 48h before the trial ends', () => {
    expect(trialReminderAt(s)!.toISOString()).toBe('2026-12-20T10:00:00.000Z');
  });
  it('card shows only inside the last 48h', () => {
    expect(showTrialEndingCard(s, new Date('2026-12-20T09:00:00Z'))).toBe(false);
    expect(showTrialEndingCard(s, new Date('2026-12-20T10:30:00Z'))).toBe(true);
    expect(showTrialEndingCard(s, new Date('2026-12-22T10:00:01Z'))).toBe(false);
  });
  it('no reminder when auto-renew is off or after the trial', () => {
    expect(trialReminderAt(stateFromCustomerInfo(info({ pro: ent({ willRenew: false }) }), 'pro'))).toBeNull();
    expect(trialReminderAt(stateFromCustomerInfo(info({ pro: ent({ periodType: 'NORMAL' }) }), 'pro'))).toBeNull();
  });
});

describe('mock store', () => {
  it('locked → trial on first purchase → subscribe (no second trial)', async () => {
    const now = new Date('2026-12-15T10:00:00Z');
    const m = new MockPurchases(undefined, () => now);
    expect((await m.getState()).status).toBe('locked');
    let plans = await m.getPlans();
    expect(plans[0]).toMatchObject({ period: 'yearly', trialEligible: true });
    expect(await m.purchase(plans[0].id)).toEqual({ ok: true });
    const s = await m.getState();
    expect(s).toMatchObject({ status: 'active', period: 'trial', expiresAt: '2026-12-22T10:00:00.000Z' });
    plans = await m.getPlans();
    expect(plans.every((p) => !p.trialEligible)).toBe(true);
  });
  it('cancelled purchase stays locked', async () => {
    const m = new MockPurchases();
    m.nextResult = { ok: false, reason: 'cancelled' };
    expect(await m.purchase('$rc_annual')).toEqual({ ok: false, reason: 'cancelled' });
    expect((await m.getState()).status).toBe('locked');
  });
});
