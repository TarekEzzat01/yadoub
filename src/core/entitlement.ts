/**
 * One plan, one entitlement (UX-SPEC 1.2, D-024). Pure logic so it can be tested without the SDK.
 * The store decides trial eligibility and billing; we only read what RevenueCat reports.
 */

export type Period = 'trial' | 'paid';

export type EntitlementState =
  | { status: 'unknown' } // still loading; never shows a paywall
  | { status: 'locked'; hadAccess: boolean }
  | {
      status: 'active';
      period: Period;
      /** Store reported a billing problem but access continues (grace / billing retry). */
      billingIssue: boolean;
      expiresAt: string | null;
      willRenew: boolean;
      productId: string;
    };

/** The subset of RevenueCat's CustomerInfo we rely on. */
export interface EntitlementInfoLike {
  isActive: boolean;
  periodType: 'NORMAL' | 'INTRO' | 'TRIAL' | 'PREPAID';
  expirationDate: string | null;
  willRenew: boolean;
  productIdentifier: string;
  billingIssueDetectedAt: string | null;
}
export interface CustomerInfoLike {
  entitlements: { active: Record<string, EntitlementInfoLike>; all: Record<string, EntitlementInfoLike> };
}

export function stateFromCustomerInfo(info: CustomerInfoLike, entitlementId: string): EntitlementState {
  const e = info.entitlements.active[entitlementId];
  if (!e || !e.isActive) return { status: 'locked', hadAccess: !!info.entitlements.all[entitlementId] };
  return {
    status: 'active',
    period: e.periodType === 'TRIAL' ? 'trial' : 'paid',
    billingIssue: !!e.billingIssueDetectedAt,
    expiresAt: e.expirationDate,
    willRenew: e.willRenew,
    productId: e.productIdentifier,
  };
}

export const isActive = (s: EntitlementState) => s.status === 'active';

export const TRIAL_REMINDER_HOURS_BEFORE = 48;

/**
 * Day-5 reminder: 48h before the trial ends (AC10.2). Only while the trial will convert —
 * if the user already turned auto-renew off there is no charge to warn about.
 */
export function trialReminderAt(s: EntitlementState): Date | null {
  if (s.status !== 'active' || s.period !== 'trial' || !s.willRenew || !s.expiresAt) return null;
  return new Date(new Date(s.expiresAt).getTime() - TRIAL_REMINDER_HOURS_BEFORE * 3600_000);
}

/** Show the in-app "trial ends on …" card from the reminder time until the trial ends. */
export function showTrialEndingCard(s: EntitlementState, now: Date): boolean {
  const at = trialReminderAt(s);
  if (!at || s.status !== 'active' || !s.expiresAt) return false;
  return now >= at && now < new Date(s.expiresAt);
}
