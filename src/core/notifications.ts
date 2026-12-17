import type { Halalas } from './money';
import { formatAmount } from './money';

/**
 * Local notifications are planned as pure data, then a thin service makes the OS schedule match
 * the plan exactly (cancel ours, schedule these). Every data change re-plans, so a matched
 * installment's reminder simply disappears (AC9.4). Nothing here talks to a server.
 */

export interface PlannedNotification {
  id: string;
  at: Date;
  title: string;
  body: string;
  /** In-app route opened on tap (deep link, AC9.3). */
  url: string;
}

export interface PlanInput {
  now: Date;
  lang: 'ar' | 'en';
  entitled: boolean;
  installmentRemindersOn: boolean;
  installments: {
    id: string;
    planId: string;
    provider: 'tabby' | 'tamara';
    merchant: string | null;
    dueDate: string; // YYYY-MM-DD
    amountH: Halalas;
    status: string;
    unpaidConfirmedAt?: string | null;
  }[];
  /** Debit card with the highest balance stated in a bank message, if any (never invented). */
  bestCard: { label: string; balanceH: Halalas } | null;
  trialReminderAt: Date | null;
  trialEndsAt: Date | null;
  /** Journey 11 inputs. */
  lastCaptureAt: Date | null;
  capturesLast14Days: number;
  travelUntil: Date | null;
}

export const REMINDER_HOUR = 19; // 7 pm, phone time (AC9.2)
export const STALL_DAYS = 3;
/** iOS keeps 64 pending local notifications per app; stay well under it. */
export const MAX_SCHEDULED = 40;

const PROVIDER = { tabby: { ar: 'تابي', en: 'Tabby' }, tamara: { ar: 'تمارا', en: 'Tamara' } };

function at7pm(ymd: string, addDays: number): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d + addDays, REMINDER_HOUR, 0, 0, 0);
}
const fmtDate = (d: Date, lang: 'ar' | 'en') => d.toLocaleDateString(lang === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export function planNotifications(p: PlanInput): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  const ar = p.lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);

  // Day-5 trial reminder: 48h before the store charges (AC10.2). Once — the id is per trial end.
  if (p.trialReminderAt && p.trialEndsAt && p.trialReminderAt > p.now) {
    out.push({
      id: `trial-${p.trialEndsAt.toISOString().slice(0, 10)}`,
      at: p.trialReminderAt,
      title: L('التجربة تنتهي بعد يومين', 'Your trial ends in 2 days'),
      body: L(`يبدأ الاشتراك ${fmtDate(p.trialEndsAt, p.lang)}. إن لم ترغب في الاستمرار، ألغِه من المتجر قبلها.`, `The subscription starts ${fmtDate(p.trialEndsAt, p.lang)}. Cancel in the store before then if you don't want it.`),
      url: '/settings/subscription',
    });
  }

  // Locked: scheduled reminders stop (journey 10, step 5).
  if (!p.entitled) return out;

  if (p.installmentRemindersOn) {
    // One notification per due day, the evening before (AC9.5: two on the same day = one).
    const byDay = new Map<string, PlanInput['installments']>();
    for (const i of p.installments) {
      if (i.status !== 'scheduled') continue;
      byDay.set(i.dueDate, [...(byDay.get(i.dueDate) ?? []), i]);
    }
    for (const [day, items] of [...byDay.entries()].sort()) {
      const at = at7pm(day, -1);
      if (at <= p.now) continue;
      const total = items.reduce((s, i) => s + i.amountH, 0);
      const one = items.length === 1 ? items[0] : null;
      const what = one
        ? L(`غدًا قسط ${PROVIDER[one.provider].ar} ${formatAmount(one.amountH)}${one.merchant ? ` (${one.merchant})` : ''}.`, `Tomorrow: ${PROVIDER[one.provider].en} installment ${formatAmount(one.amountH)}${one.merchant ? ` (${one.merchant})` : ''}.`)
        : L(`غدًا ${items.length} أقساط بـ ${formatAmount(total)}.`, `Tomorrow: ${items.length} installments, ${formatAmount(total)}.`);
      // The balance sentence only when a bank message stated it (R5).
      const card = p.bestCard ? L(` ${p.bestCard.label} فيها ${formatAmount(p.bestCard.balanceH, { decimals: 0 })}.`, ` ${p.bestCard.label} has ${formatAmount(p.bestCard.balanceH, { decimals: 0 })}.`) : '';
      out.push({ id: `inst-${day}`, at, title: L('قسط غدًا', 'Installment tomorrow'), body: what + card, url: one ? `/debts?plan=${one.planId}` : '/debts' });
    }

    // "Not yet" answer → one reminder the next evening (journey 4, step 5).
    for (const i of p.installments) {
      if (i.status !== 'scheduled' || !i.unpaidConfirmedAt) continue;
      const c = new Date(i.unpaidConfirmedAt);
      const at = new Date(c.getFullYear(), c.getMonth(), c.getDate() + 1, REMINDER_HOUR, 0, 0, 0);
      if (at <= p.now) continue;
      out.push({
        id: `late-${i.id}`,
        at,
        title: L('قسط متأخر', 'Late installment'),
        body: L(`قسط ${PROVIDER[i.provider].ar} ${formatAmount(i.amountH)}${i.merchant ? ` (${i.merchant})` : ''} لم يُدفع بعد.`, `${PROVIDER[i.provider].en} installment ${formatAmount(i.amountH)}${i.merchant ? ` (${i.merchant})` : ''} is still due.`),
        url: `/debts?plan=${i.planId}`,
      });
    }
  }

  // Journey 11: no capture for 3 days from someone who usually logs ≥1 a day → ONE nudge (AC11.2).
  const usuallyDaily = p.capturesLast14Days >= 14;
  const travelling = p.travelUntil && p.travelUntil > p.now;
  if (usuallyDaily && !travelling && p.lastCaptureAt) {
    const at = new Date(p.lastCaptureAt.getTime() + STALL_DAYS * 86400_000);
    if (at > p.now) {
      out.push({
        id: 'capture-stalled',
        at,
        title: L('هل توقف التسجيل؟', 'Is logging still on?'),
        body: L(`لم نسجّل أي عملية منذ ${STALL_DAYS} أيام. نتأكد أن التسجيل يعمل؟`, `Nothing logged for ${STALL_DAYS} days. Shall we check logging still works?`),
        url: '/settings/capture',
      });
    }
  }

  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_SCHEDULED);
}

/** Journey 11 banner on Home: same rule, evaluated now. */
export function captureLooksStalled(p: Pick<PlanInput, 'now' | 'lastCaptureAt' | 'capturesLast14Days' | 'travelUntil'>): boolean {
  if (p.capturesLast14Days < 14 || !p.lastCaptureAt) return false;
  if (p.travelUntil && p.travelUntil > p.now) return false;
  return p.now.getTime() - p.lastCaptureAt.getTime() >= STALL_DAYS * 86400_000;
}
