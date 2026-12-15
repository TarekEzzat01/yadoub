import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { SECURE_KEYS } from '../config';
import { backend } from './backend';
import { Capture } from './capture';
import * as R from '../data/repo';
import type { Db } from '../data/repo';
import { track, resetAnalytics } from './analytics';

export type WipeResult = { local: true; server: 'deleted' | 'none' | 'pending' };

/**
 * Journey 12: delete everything. Local data goes immediately, even offline; the server copy is
 * deleted now or on the next launch with a connection (pending flag), and we say so.
 */
export async function deleteEverything(db: Db, now = new Date()): Promise<WipeResult> {
  let server: WipeResult['server'] = 'none';
  if (backend.configured && (await backend.currentUserId().catch(() => null))) {
    try {
      await backend.deleteAccount();
      await backend.signOut().catch(() => {});
      server = 'deleted';
    } catch {
      server = 'pending';
    }
  }
  await Capture.drain().catch(() => []); // discard anything the Shortcut queued
  await Promise.resolve().then(() => Notifications.cancelAllScheduledNotificationsAsync()).catch(() => {}); // no-op on web
  for (const k of SECURE_KEYS) await Promise.resolve().then(() => SecureStore.deleteItemAsync(k)).catch(() => {});
  R.wipeAll(db);
  // After a wipe, anything queued before this moment is ignored (AC12.5).
  R.setSetting(db, R.SettingKeys.captureResetAt, now.toISOString());
  if (server === 'pending') R.setSetting(db, R.SettingKeys.pendingServerDelete, '1');
  track('data_deleted', { server });
  resetAnalytics();
  return { local: true, server };
}

/** Called on launch: finish a server deletion that failed while offline. */
export async function retryPendingServerDelete(db: Db) {
  if (R.getSetting(db, R.SettingKeys.pendingServerDelete) !== '1' || !backend.configured) return;
  try {
    await backend.deleteAccount();
    await backend.signOut().catch(() => {});
    R.setSetting(db, R.SettingKeys.pendingServerDelete, '0');
  } catch {
    // still offline — try next launch
  }
}
