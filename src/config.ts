/** Product knobs. Change here, not in screens. */

/** One plan (UX-SPEC 1.2, D-024): no feature gating, no capture limits. */

/** LLM answers below this are discarded (needs-answer card instead). */
export const LLM_MIN_CONFIDENCE = 0.5;
/** LLM answers below this are recorded (they count in "left") but also get a needs-answer card (AC2.7). */
export const LLM_REVIEW_BELOW = 0.7;

/** RevenueCat entitlement + product identifiers (configure the same ids in the stores). */
export const ENTITLEMENT_PRO = 'pro';
export const PRODUCT_MONTHLY = 'yadoub_pro_monthly';
export const PRODUCT_YEARLY = 'yadoub_pro_yearly';

/** Max open "needs an answer" cards shown on Home. */
export const MAX_REVIEW_CARDS_HOME = 3;

/** Remind this many days before an installment is due. */
export const INSTALLMENT_REMINDER_DAYS_BEFORE = 1;

/** Legal pages linked from the subscription page (required by both stores). PLACEHOLDER until the site exists. */
export const TERMS_URL = 'https://yadoub.app/terms';
export const PRIVACY_URL = 'https://yadoub.app/privacy';

/** Q4: no accounts in the MVP. Encrypted backup + sign-in come in 1.1 (code kept, entry hidden). */
export const BACKUP_ENABLED = false;
