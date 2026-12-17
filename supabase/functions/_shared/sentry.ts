// Sentry for Edge Functions. Off unless SENTRY_DSN is set (Supabase secret). Errors only carry the
// error class, stack, and our tags (feature / journey / fn). Never the request body, message text,
// AI reply, user id, amounts or headers.
import * as Sentry from 'npm:@sentry/deno@11.24.0';

const DSN = Deno.env.get('SENTRY_DSN');
let ready = false;

function init() {
  if (ready || !DSN) return;
  Sentry.init({
    dsn: DSN,
    environment: Deno.env.get('SENTRY_ENVIRONMENT') ?? 'production',
    release: Deno.env.get('SENTRY_RELEASE') ?? undefined,
    // Requests share one isolate: no global request instrumentation, we scope per call.
    defaultIntegrations: false,
    tracesSampleRate: 0,
    beforeSend(event) {
      delete event.request;
      delete event.user;
      delete event.extra;
      delete event.breadcrumbs;
      // Error messages can echo input; keep the class, drop the text.
      event.exception?.values?.forEach((v) => (v.value = v.type ?? 'Error'));
      if (event.message) event.message = event.message.replace(/[^\w\s:<>-]/g, '').slice(0, 120);
      return event;
    },
  });
  ready = true;
}

type Tags = { feature: string; fn: string; journey?: string };

/** Report a handled failure. Await it before returning so the isolate does not drop the event. */
export async function report(e: unknown, tags: Tags): Promise<void> {
  init();
  if (!ready) return;
  Sentry.withScope((scope) => {
    scope.setTags(tags);
    Sentry.captureException(e instanceof Error ? e : new Error(String((e as Error)?.name ?? 'Error')));
  });
  await Sentry.flush(2000);
}

/** Wraps a Deno.serve handler: any uncaught throw is reported (no request data) and answered 500. */
export function withSentry(tags: Tags, handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      return await handler(req);
    } catch (e) {
      await report(e, tags);
      return new Response(JSON.stringify({ error: 'internal' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
  };
}

/** Cron monitor check-in (e.g. the daily FX refresh). Sentry alerts when a run is missed or fails. */
export async function checkIn(slug: string, status: 'ok' | 'error', schedule = '0 3 * * *'): Promise<void> {
  init();
  if (!ready) return;
  Sentry.captureCheckIn(
    { monitorSlug: slug, status },
    { schedule: { type: 'crontab', value: schedule }, checkinMargin: 60, maxRuntime: 5, timezone: 'UTC' },
  );
  await Sentry.flush(2000);
}
