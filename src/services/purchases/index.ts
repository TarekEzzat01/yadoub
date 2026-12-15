import { MockPurchases } from './mock';
import { RevenueCatClient, revenueCatConfigured } from './revenuecat';
import type { PurchasesClient } from './types';

const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

/** Demo preview: a trial that ends in 40h, so the "trial ends" card is visible. */
const demoState = () => ({
  status: 'active' as const,
  period: 'trial' as const,
  billingIssue: false,
  expiresAt: new Date(Date.now() + 40 * 3600_000).toISOString(),
  willRenew: true,
  productId: 'yadoub_pro_yearly',
});

function make(): PurchasesClient {
  if (revenueCatConfigured && !DEMO) return new RevenueCatClient();
  const m = new MockPurchases(DEMO ? demoState() : undefined);
  // A release build must never unlock without the store.
  if (!DEMO && !__DEV__) m.nextResult = { ok: false, reason: 'not_configured' };
  return m;
}

export const purchases: PurchasesClient = make();
export type { Plan, PurchaseResult, PurchasesClient } from './types';
