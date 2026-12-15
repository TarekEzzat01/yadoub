import PostHog from 'posthog-react-native';
import { scrubProps, type AnalyticsEvents, type EventName } from '../../core/telemetry';

/**
 * PostHog behind one function. No key → no-op. No identify, no person profiles, no geo-IP,
 * no autocapture, no session replay. Properties pass through scrubProps (allow-list).
 */
const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com';

let client: PostHog | null = null;
function get(): PostHog | null {
  if (!KEY || process.env.EXPO_PUBLIC_DEMO === '1') return null;
  if (!client) {
    client = new PostHog(KEY, {
      host: HOST,
      disableGeoip: true,
      personProfiles: 'never',
      captureAppLifecycleEvents: false,
      enableSessionReplay: false,
      before_send: (e: any) => (e ? { ...e, properties: { ...scrubProps(e.properties as Record<string, unknown>), $lib: e.properties?.$lib, $lib_version: e.properties?.$lib_version, $os: e.properties?.$os, $app_version: e.properties?.$app_version } } : e),
    } as any);
  }
  return client;
}

export function track<E extends EventName>(event: E, props?: AnalyticsEvents[E]) {
  try {
    get()?.capture(event, scrubProps(props as Record<string, unknown>));
  } catch {
    // analytics must never break the app
  }
}

/** "Delete my data" also resets the anonymous analytics id. */
export function resetAnalytics() {
  try {
    get()?.reset();
  } catch {}
}
