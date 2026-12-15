import { Linking, Platform } from 'react-native';
import Purchases, { INTRO_ELIGIBILITY_STATUS, PACKAGE_TYPE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { stateFromCustomerInfo, type EntitlementState } from '../../core/entitlement';
import { ENTITLEMENT_PRO } from '../../config';
import type { Plan, PurchaseResult, PurchasesClient } from './types';

/** Public SDK keys (safe in the app). Set in .env — never hardcoded. */
const KEY = Platform.select({ ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY, android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY });

export const revenueCatConfigured = !!KEY && Platform.OS !== 'web';

const toState = (i: CustomerInfo): EntitlementState => stateFromCustomerInfo(i as any, ENTITLEMENT_PRO);

function trialDays(p: PurchasesPackage): number | null {
  const ip = p.product.introPrice;
  if (!ip || ip.price !== 0) return null;
  const n = ip.periodNumberOfUnits * ip.cycles;
  return ip.periodUnit === 'WEEK' ? n * 7 : ip.periodUnit === 'DAY' ? n : null;
}

export class RevenueCatClient implements PurchasesClient {
  readonly kind = 'revenuecat' as const;
  private packages = new Map<string, PurchasesPackage>();
  private managementURL: string | null = null;

  async init(appUserId: string | null) {
    if (!KEY) return;
    if (!(await Purchases.isConfigured())) {
      // appUserID = the anonymous Supabase user id, so the webhook can map the entitlement (D-024).
      Purchases.configure({ apiKey: KEY, appUserID: appUserId });
    } else if (appUserId) {
      await Purchases.logIn(appUserId);
    }
  }

  async getState() {
    const info = await Purchases.getCustomerInfo();
    this.managementURL = info.managementURL;
    return toState(info);
  }

  onChange(cb: (s: EntitlementState) => void) {
    const l = (i: CustomerInfo) => {
      this.managementURL = i.managementURL;
      cb(toState(i));
    };
    Purchases.addCustomerInfoUpdateListener(l);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(l);
    };
  }

  async getPlans(): Promise<Plan[]> {
    const off = (await Purchases.getOfferings()).current;
    if (!off) return [];
    const pkgs = [off.annual, off.monthly].filter(Boolean) as PurchasesPackage[];
    // iOS reports eligibility; on Android an ineligible user simply gets no free phase in the offer.
    const elig = Platform.OS === 'ios' ? await Purchases.checkTrialOrIntroductoryPriceEligibility(pkgs.map((p) => p.product.identifier)) : {};
    return pkgs.map((p) => {
      this.packages.set(p.identifier, p);
      const days = trialDays(p);
      const st = (elig as Record<string, { status: INTRO_ELIGIBILITY_STATUS }>)[p.product.identifier]?.status;
      return {
        id: p.identifier,
        period: p.packageType === PACKAGE_TYPE.ANNUAL ? 'yearly' : 'monthly',
        priceString: p.product.priceString,
        pricePerMonthString: p.packageType === PACKAGE_TYPE.ANNUAL ? p.product.pricePerMonthString : null,
        trialEligible: days !== null && st !== INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE,
        trialDays: days,
      };
    });
  }

  async purchase(planId: string): Promise<PurchaseResult> {
    const p = this.packages.get(planId);
    if (!p) return { ok: false, reason: 'failed' };
    try {
      const { customerInfo } = await Purchases.purchasePackage(p);
      return toState(customerInfo).status === 'active' ? { ok: true } : { ok: false, reason: 'failed' };
    } catch (e: any) {
      if (e?.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR || e?.userCancelled) return { ok: false, reason: 'cancelled' };
      return { ok: false, reason: 'failed' };
    }
  }

  async restore() {
    return toState(await Purchases.restorePurchases());
  }

  async manage() {
    if (Platform.OS === 'ios') return Purchases.showManageSubscriptions();
    await Linking.openURL(this.managementURL ?? 'https://play.google.com/store/account/subscriptions?package=app.yadoub');
  }
}
