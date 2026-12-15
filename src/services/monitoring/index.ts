import * as Sentry from '@sentry/react-native';
import { scrubEvent, scrubBreadcrumb } from '../../core/telemetry';

/** Crash reporting with no PII: every event and breadcrumb passes the scrubber (D-026). */
export function initMonitoring() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn || process.env.EXPO_PUBLIC_DEMO === '1') return;
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    tracesSampleRate: 0,
    maxBreadcrumbs: 30,
    beforeSend: (event) => scrubEvent(event as any) as typeof event,
    beforeBreadcrumb: (b) => scrubBreadcrumb(b),
  });
}

