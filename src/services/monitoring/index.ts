import * as Sentry from '@sentry/react-native';
import { scrubEvent, scrubBreadcrumb, scrubTransaction } from '../../core/telemetry';
import { setFeatureReporter } from '../../core/featureMonitor';

const ENV = process.env.EXPO_PUBLIC_APP_ENV ?? (__DEV__ ? 'development' : 'production');

/**
 * Crash reporting and performance with no PII (D-026, D-034). Every event, breadcrumb and
 * transaction passes the scrubber. Release and dist come from the native app version/build
 * (set by the Sentry Expo plugin), so EAS builds and uploaded source maps line up.
 */
export function initMonitoring() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn || process.env.EXPO_PUBLIC_DEMO === '1') return;
  Sentry.init({
    dsn,
    environment: ENV,
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    enableAutoSessionTracking: true, // crash-free sessions metric
    tracesSampleRate: ENV === 'production' ? 0.1 : 1.0,
    profilesSampleRate: ENV === 'production' ? 0.1 : 1.0,
    maxBreadcrumbs: 30,
    beforeSend: (event) => scrubEvent(event as any) as typeof event,
    beforeSendTransaction: (event) => scrubTransaction(event as any) as typeof event,
    beforeBreadcrumb: (b) => scrubBreadcrumb(b),
  });

  setFeatureReporter({
    error(e, tags) {
      Sentry.withScope((scope) => {
        scope.setTags(clean(tags));
        Sentry.captureException(e);
      });
    },
    parseFailure({ reason, ...tags }) {
      Sentry.withScope((scope) => {
        scope.setTags({ ...clean(tags), parse_reason: reason });
        scope.setLevel('warning');
        // One issue per bank: a spike in one bank's issue = that bank changed its message format.
        scope.setFingerprint(['parse_failed', tags.bank ?? 'unknown']);
        Sentry.captureMessage('parse_failed');
      });
    },
  });
}

function clean(tags: object): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(tags)) if (typeof v === "string" && v) out[k] = v;
  return out;
}

/** Root component wrapper (touch + session tracking). A no-op passthrough when Sentry is off. */
export const wrapRoot = <P extends Record<string, unknown>>(C: React.ComponentType<P>) =>
  process.env.EXPO_PUBLIC_SENTRY_DSN && process.env.EXPO_PUBLIC_DEMO !== '1' ? Sentry.wrap(C) : C;
