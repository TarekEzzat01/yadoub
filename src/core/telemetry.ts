/**
 * Privacy rules for PostHog and Sentry (brief: "events only — no amounts, merchants or message text").
 * Pure so they are unit-tested; the SDK wrappers only call these.
 */

/** Every event the app may send, with the only properties it may carry. */
export interface AnalyticsEvents {
  onboarding_step: { step: 'welcome' | 'subscribe' | 'example' | 'banks' | 'capture' | 'salary' | 'notify' | 'try' | 'done' };
  test_capture_result: { ok: boolean; reason?: 'timeout' | 'not_parsed' };
  first_auto_txn: Record<string, never>;
  needs_answer_shown: { type: string };
  needs_answer_answered: { type: string };
  bnpl_plan_created: { provider: 'tabby' | 'tamara'; count: number };
  installment_auto_matched: { provider: 'tabby' | 'tamara' };
  paywall_shown: { trigger: 'onboarding' | 'locked' };
  trial_started: { plan: 'monthly' | 'yearly' };
  subscribed: { plan: 'monthly' | 'yearly' };
  trial_reminder_shown: Record<string, never>;
  subscription_lapsed: Record<string, never>;
  locked_open: Record<string, never>;
  subscription_cancel_reason: { reason: 'price' | 'not_using' | 'inaccurate' | 'alternative' | 'other' };
  capture_stalled_detected: { platform: 'ios' | 'android'; cause: 'permission' | 'no_messages' };
  data_deleted: { server: 'deleted' | 'none' | 'pending' };
  /** AC5.5 quality metric as a bucket, never an amount. */
  other_share: { bucket: 'lt5' | '5to10' | '10to20' | 'gt20' };
}
export type EventName = keyof AnalyticsEvents;

/** Numeric properties allowed (small counts only). Anything else numeric is dropped. */
const COUNT_KEYS = new Set(['count']);
const MAX_COUNT = 24;
/** Enum-like strings only: short, lowercase/ids — no spaces, no digits runs, no Arabic. */
const ENUM_RE = /^[a-z][a-z0-9_]{0,31}$/;

export function scrubProps(props: Record<string, unknown> | undefined): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props ?? {})) {
    if (typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'number' && COUNT_KEYS.has(k) && Number.isInteger(v) && v >= 0 && v <= MAX_COUNT) out[k] = v;
    else if (typeof v === 'string' && ENUM_RE.test(v) && !/\d{3,}/.test(v)) out[k] = v;
  }
  return out;
}

export function otherShareBucket(share: number): AnalyticsEvents['other_share']['bucket'] {
  return share < 0.05 ? 'lt5' : share < 0.1 ? '5to10' : share < 0.2 ? '10to20' : 'gt20';
}

// ─────────────── Sentry ───────────────

/**
 * Crash text can contain whatever a message had in it. Remove: numbers (amounts, cards, IBANs,
 * phones, OTPs), quoted fragments, Arabic text, emails, and ALL-CAPS words (bank SMS merchant style).
 */
export function scrubText(s: string): string {
  return s
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/(["'`«»“”]).*?\1/g, '[text]')
    .replace(/[؀-ۿ][؀-ۿ\s.,،:]*/g, '[ar]')
    .replace(/\b[A-Z]{2}\d[\dA-Z ]{10,}\b/g, '[iban]')
    .replace(/[0-9٠-٩][0-9٠-٩,.\s*xX-]*/g, '#')
    .replace(/\b[A-Z][A-Z&'-]{2,}(?:\s+[A-Z][A-Z&'-]{2,})*\b/g, '[caps]');
}

type Frameless = { message?: string; exception?: { values?: { value?: string; type?: string }[] }; breadcrumbs?: { category?: string; message?: string; data?: unknown }[]; extra?: unknown; contexts?: Record<string, unknown>; request?: unknown; user?: unknown; tags?: Record<string, unknown> };

/** Sentry beforeSend: keep the crash (type + stack frames), drop or scrub anything user-made. */
export function scrubEvent<E extends Frameless>(event: E): E {
  const e = { ...event };
  if (e.message) e.message = scrubText(e.message);
  if (e.exception?.values) e.exception = { ...e.exception, values: e.exception.values.map((v) => ({ ...v, value: v.value ? scrubText(v.value) : v.value })) };
  if (e.breadcrumbs) e.breadcrumbs = e.breadcrumbs.map(scrubBreadcrumb).filter((b): b is NonNullable<typeof b> => !!b);
  delete e.extra;
  delete e.request;
  delete e.user;
  if (e.contexts) {
    const { os, device, app, runtime, trace } = e.contexts as Record<string, unknown>;
    e.contexts = { os, device, app, runtime, trace };
  }
  if (e.tags) e.tags = keepTags(e.tags);
  return e;
}

/** Our own tags are IDs only; anything else that looks user-made is dropped. */
const OWN_TAGS = new Set(['feature', 'journey', 'bank', 'parse_reason']);
function keepTags(tags: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(tags)) {
    if (OWN_TAGS.has(k)) {
      if (typeof v === 'string' && /^[\w.-]{1,40}$/.test(v)) out[k] = v;
    } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      out[k] = typeof v === 'string' ? scrubText(v) : v; // SDK tags (os, device, release…)
    }
  }
  return out;
}

type Span = { description?: string; op?: string; data?: unknown };
type Txn = Frameless & { transaction?: string; spans?: Span[] };

/** Sentry beforeSendTransaction: timings and route names only. URLs lose their query, span data is dropped. */
export function scrubTransaction<T extends Txn>(event: T): T {
  const e = scrubEvent(event);
  if (e.transaction) e.transaction = scrubUrl(e.transaction);
  if (e.spans) e.spans = e.spans.map((sp) => ({ ...sp, description: sp.description ? scrubUrl(sp.description) : sp.description, data: undefined }));
  return e;
}

function scrubUrl(s: string): string {
  return scrubText(s.replace(/[?#].*$/, ''));
}

/** Only navigation and app lifecycle crumbs survive, without data; console/http/touch crumbs are dropped. */
export function scrubBreadcrumb<B extends { category?: string; message?: string; data?: unknown }>(b: B): B | null {
  if (b.category !== 'navigation' && b.category !== 'app.lifecycle') return null;
  return { ...b, message: b.message ? scrubText(b.message) : b.message, data: undefined };
}
