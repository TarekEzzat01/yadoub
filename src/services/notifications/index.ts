import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { planNotifications, type PlanInput, type PlannedNotification } from '../../core/notifications';
import { trialReminderAt, type EntitlementState } from '../../core/entitlement';
import { BANKS } from '../../core/parser/banks';
import { getLang } from '../../i18n';
import * as R from '../../data/repo';
import type { Db } from '../../data/repo';

const TAG = 'yadoub';
const CHANNEL = 'reminders';

/** Everything the planner needs, read from the local DB. Pure read. */
export function planInput(db: Db, ent: EntitlementState, now = new Date()): PlanInput {
  const plans = R.loadPlans(db, { openOnly: true });
  const debit = R.listAccounts(db)
    .filter((a) => a.kind === 'debit' && a.lastBalanceH !== null)
    .map((a) => ({ a, bal: R.accountBalance(db, a) }))
    .filter((x): x is { a: typeof x.a; bal: number } => x.bal !== null && x.bal > 0)
    .sort((x, y) => y.bal - x.bal)[0];
  const lang = getLang();
  const travel = R.getSetting(db, R.SettingKeys.travelUntil);
  const active = ent.status === 'active' ? ent : null;
  return {
    now,
    lang,
    entitled: ent.status !== 'locked',
    installmentRemindersOn: R.getSetting(db, R.SettingKeys.installmentReminders) !== '0',
    installments: plans.flatMap((p) => p.installments.map((i) => ({ id: i.id, planId: p.id, provider: p.provider, merchant: p.merchantName ?? null, dueDate: i.dueDate, amountH: i.amountH, status: i.status, unpaidConfirmedAt: i.unpaidConfirmedAt }))),
    bestCard: debit ? { label: lang === 'ar' ? `بطاقة ${BANKS[debit.a.bank as keyof typeof BANKS]?.nameAr ?? ''}` : `Your ${BANKS[debit.a.bank as keyof typeof BANKS]?.nameEn ?? ''} card`, balanceH: debit.bal } : null,
    trialReminderAt: trialReminderAt(ent),
    trialEndsAt: active?.period === 'trial' && active.expiresAt ? new Date(active.expiresAt) : null,
    lastCaptureAt: R.lastCaptureAt(db),
    capturesLast14Days: R.countCapturesSince(db, new Date(now.getTime() - 14 * 86400_000).toISOString()),
    travelUntil: travel ? new Date(travel) : null,
  };
}

let configured = false;
function configure() {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT }).catch(() => {});
  }
}

/** Ask once, only when there is something worth reminding about (first plan / trial start). */
async function ensurePermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Make the OS schedule equal the plan: cancel every notification we scheduled, schedule the plan.
 * Idempotent; called after data or entitlement changes.
 */
export async function syncNotifications(db: Db, ent: EntitlementState): Promise<PlannedNotification[]> {
  if (Platform.OS === 'web' || ent.status === 'unknown') return [];
  configure();
  const plan = planNotifications(planInput(db, ent));
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(existing.filter((n) => (n.content.data as any)?.tag === TAG).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!plan.length || !(await ensurePermission())) return [];
  for (const n of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title: n.title, body: n.body, data: { tag: TAG, url: n.url }, sound: false },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: CHANNEL },
    });
  }
  return plan;
}
