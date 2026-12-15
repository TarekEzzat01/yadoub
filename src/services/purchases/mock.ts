import type { EntitlementState } from '../../core/entitlement';
import type { Plan, PurchaseResult, PurchasesClient } from './types';

/**
 * Stand-in until RevenueCat keys exist (web preview, Jest, dev builds without keys).
 * Prices mirror the planned store prices for display only; real builds always use store prices.
 */
export class MockPurchases implements PurchasesClient {
  readonly kind = 'mock' as const;
  private state: EntitlementState;
  private usedTrial = false;
  private subs = new Set<(s: EntitlementState) => void>();
  /** Test hook: make the next purchase fail/cancel. */
  nextResult: PurchaseResult | null = null;

  constructor(initial: EntitlementState = { status: 'locked', hadAccess: false }, private now = () => new Date()) {
    this.state = initial;
  }
  async init() {}
  async getState() {
    return this.state;
  }
  onChange(cb: (s: EntitlementState) => void) {
    this.subs.add(cb);
    return () => {
      this.subs.delete(cb);
    };
  }
  set(s: EntitlementState) {
    this.state = s;
    this.subs.forEach((cb) => cb(s));
  }
  async getPlans(): Promise<Plan[]> {
    const t = !this.usedTrial;
    return [
      { id: '$rc_annual', period: 'yearly', priceString: '199.00 ر.س', pricePerMonthString: '16.58 ر.س', trialEligible: t, trialDays: 7 },
      { id: '$rc_monthly', period: 'monthly', priceString: '29.99 ر.س', pricePerMonthString: null, trialEligible: t, trialDays: 7 },
    ];
  }
  async purchase(planId: string): Promise<PurchaseResult> {
    if (this.nextResult) {
      const r = this.nextResult;
      this.nextResult = null;
      return r;
    }
    const trial = !this.usedTrial;
    this.usedTrial = true;
    const days = trial ? 7 : planId === '$rc_annual' ? 365 : 30;
    this.set({
      status: 'active',
      period: trial ? 'trial' : 'paid',
      billingIssue: false,
      expiresAt: new Date(this.now().getTime() + days * 86400_000).toISOString(),
      willRenew: true,
      productId: planId === '$rc_annual' ? 'yadoub_pro_yearly' : 'yadoub_pro_monthly',
    });
    return { ok: true };
  }
  async restore() {
    return this.state;
  }
  async manage() {}
}
