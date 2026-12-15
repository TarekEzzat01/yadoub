import type { EntitlementState } from '../../core/entitlement';

export interface Plan {
  id: string; // package identifier
  period: 'monthly' | 'yearly';
  /** Store-formatted price in the user's currency (never hardcoded, AC10.3). */
  priceString: string;
  /** Yearly only: per-month equivalent from the store. */
  pricePerMonthString: string | null;
  /** Free-trial intro offer exists and this user is eligible (decided by the store). */
  trialEligible: boolean;
  trialDays: number | null;
}

export type PurchaseResult = { ok: true } | { ok: false; reason: 'cancelled' | 'failed' | 'not_configured' };

/** Everything the app needs from in-app purchases. RevenueCat implements it; a mock runs on web/dev. */
export interface PurchasesClient {
  readonly kind: 'revenuecat' | 'mock';
  init(appUserId: string | null): Promise<void>;
  getState(): Promise<EntitlementState>;
  onChange(cb: (s: EntitlementState) => void): () => void;
  getPlans(): Promise<Plan[]>;
  purchase(planId: string): Promise<PurchaseResult>;
  restore(): Promise<EntitlementState>;
  /** Opens the store's own subscription management page (cancel lives there, AC10.4). */
  manage(): Promise<void>;
}
