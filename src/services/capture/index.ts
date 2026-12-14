/**
 * Bridge to the native capture module (M5: modules/yadoub-capture).
 * iOS: App Intent "LogBankMessage" (run by a Shortcuts automation) writes each message to an App Group queue.
 * Android: NotificationListenerService (allowlisted packages only) writes notifications to a local queue.
 * JS drains the queue on launch / foreground and feeds it to ingestMessage().
 * Until the native module is linked (web preview, tests) this falls back to a no-op implementation.
 */
import { Platform } from 'react-native';

export interface QueuedMessage {
  source: 'ios_shortcut' | 'android_notification';
  sender?: string | null;
  pkg?: string | null;
  title?: string | null;
  body: string;
  receivedAt: string; // ISO
}

export interface CaptureModule {
  /** Pull and clear everything queued natively since the last drain. */
  drain(): Promise<QueuedMessage[]>;
  /** Android: is our NotificationListener enabled in system settings? iOS: always true (Shortcuts decides). */
  isEnabled(): Promise<boolean>;
  /** Android: open the notification-access settings page. iOS: open the Shortcuts app. */
  openSettings(): Promise<void>;
  /** Writes a fictional sample message through the same native path (App Group / listener queue) for the "try it" button. */
  enqueueTest(body: string): Promise<void>;
  /** Android: packages we accept notifications from. */
  setAllowlist(packages: string[]): Promise<void>;
  /** iOS: an App Intent asked the app to open a screen (e.g. "add" from Back Tap). */
  consumePendingAction(): Promise<string | null>;
  lastReceivedAt(): Promise<string | null>;
}

let native: CaptureModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  native = Platform.OS === 'web' ? null : (require('expo').requireOptionalNativeModule('YadoubCapture') as CaptureModule | null);
} catch {
  native = null;
}

const memoryQueue: QueuedMessage[] = [];

/** Fallback used on web and before the native module exists: an in-memory queue, so the flow is testable end to end. */
const fallback: CaptureModule = {
  async drain() {
    return memoryQueue.splice(0, memoryQueue.length);
  },
  async isEnabled() {
    return Platform.OS !== 'android';
  },
  async openSettings() {},
  async enqueueTest(body) {
    memoryQueue.push({ source: Platform.OS === 'android' ? 'android_notification' : 'ios_shortcut', sender: 'AlRajhiBank', body, receivedAt: new Date().toISOString() });
  },
  async setAllowlist() {},
  async consumePendingAction() {
    return null;
  },
  async lastReceivedAt() {
    return null;
  },
};

export const Capture: CaptureModule = native ?? fallback;
export const isNativeCapture = native !== null;
