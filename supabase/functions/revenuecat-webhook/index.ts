// RevenueCat → entitlements. Auth: the shared secret configured in RevenueCat's webhook "Authorization header".
// app_user_id is the Supabase user id (the app calls Purchases.logIn(userId) after sign-in).
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { json } from '../_shared/guard.ts';
import { report, withSentry } from '../_shared/sentry.ts';

const ACTIVE = new Set(['INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_EXTENDED', 'TEMPORARY_ENTITLEMENT_GRANT']);
const INACTIVE = new Set(['EXPIRATION', 'BILLING_ISSUE_EXPIRED']);
// CANCELLATION = auto-renew turned off; access continues until expiration, so it does not deactivate.

const TAGS = { feature: 'P2', journey: 'J10', fn: 'revenuecat-webhook' };

Deno.serve(withSentry(TAGS, async (req) => {
  const secret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET');
  if (!secret || req.headers.get('Authorization') !== `Bearer ${secret}`) return json({ error: 'auth' }, 401);
  const body = await req.json().catch(() => null);
  const ev = body?.event;
  if (!ev?.app_user_id || !ev?.type) return json({ error: 'body' }, 400);
  if (!/^[0-9a-f-]{36}$/i.test(ev.app_user_id)) return json({ ok: true, skipped: 'anonymous' });
  if (!ev.entitlement_ids?.includes?.('pro') && !ev.entitlement_id?.includes?.('pro') && ev.type !== 'EXPIRATION') return json({ ok: true, skipped: 'other_entitlement' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const active = ACTIVE.has(ev.type) ? true : INACTIVE.has(ev.type) ? false : null;
  if (active === null) return json({ ok: true, ignored: ev.type });
  const { error } = await admin.from('entitlements').upsert({
    user_id: ev.app_user_id,
    pro_active: active,
    product_id: ev.product_id ?? null,
    expires_at: ev.expiration_at_ms ? new Date(ev.expiration_at_ms).toISOString() : null,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    await report(new Error(`entitlement_upsert_${error.code ?? 'failed'}`), TAGS);
    return json({ error: 'db' }, 500);
  }
  return json({ ok: true });
}));
