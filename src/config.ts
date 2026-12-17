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
/**
 * Website + support contact: ONE place. PLACEHOLDERS until the domain chat confirms the spelling
 * (candidate: yadob.io). Change SITE_URL / SUPPORT_EMAIL here only.
 */
export const SITE_URL = 'https://yadob.io';
export const SUPPORT_EMAIL = 'support@yadob.io';
export const TERMS_URL = `${SITE_URL}/terms`;
export const PRIVACY_URL = `${SITE_URL}/privacy`;

/** Q4: no accounts in the MVP. Encrypted backup + sign-in come in 1.1 (code kept, entry hidden). */
export const BACKUP_ENABLED = false;

/**
 * App Review demo mode (Apple 2.1): reviewers have no Saudi bank SMS. Long-press the title on the
 * first screen and enter this code → sample data + a "send test message" button. Not a secret:
 * it only loads fictional data on that phone. Stated in App Review Notes.
 */
export const REVIEW_CODE = 'YADOUB2026';

/** Website pages (Website chat builds them). PLACEHOLDERS until Tarek sends the final links. */
export const SUPPORT_URL = `${SITE_URL}/support`;
export const DELETE_DATA_URL = `${SITE_URL}/delete-data`;

/** Every Keychain/Keystore item the app writes — wiped by "delete everything" (journey 12). */
export const SECURE_KEYS = ['yadoub.backup.key'] as const;
