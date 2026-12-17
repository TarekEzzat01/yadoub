// GET → { date, rates } : 1 SAR in other currencies, fetched at most once a day from a free public
// source (open.er-api.com, ExchangeRate-API) and cached in fx_rates. The request to the source
// carries no user data. If the source is down, the last stored snapshot is returned (AC8.6).
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { json } from '../_shared/guard.ts';
import { checkIn, report, withSentry } from '../_shared/sentry.ts';

const SOURCE = 'https://open.er-api.com/v6/latest/SAR';

const TAGS = { feature: 'E3', journey: 'J8', fn: 'fx' };

Deno.serve(withSentry(TAGS, async (req) => {
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'method' }, 405);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const today = new Date().toISOString().slice(0, 10);

  const { data: cached } = await admin.from('fx_rates').select('day, rates').eq('day', today).maybeSingle();
  if (cached) return json({ date: cached.day, rates: cached.rates });

  try {
    const r = await fetch(SOURCE, { headers: { accept: 'application/json' } });
    const body = await r.json();
    if (body?.result !== 'success' || typeof body?.rates !== 'object') throw new Error('bad_source');
    const updated = body.time_last_update_unix ? new Date(body.time_last_update_unix * 1000) : new Date();
    await admin.from('fx_rates').upsert({ day: today, source_updated_at: updated.toISOString(), rates: body.rates });
    await checkIn('fx-daily', 'ok');
    return json({ date: today, rates: body.rates });
  } catch (e) {
    console.error('fx_source_failed', (e as Error)?.name ?? 'Error');
    await report(e, TAGS);
    await checkIn('fx-daily', 'error');
    const { data: last } = await admin.from('fx_rates').select('day, rates').order('day', { ascending: false }).limit(1).maybeSingle();
    return last ? json({ date: last.day, rates: last.rates, stale: true }) : json({ date: null, rates: null }, 503);
  }
}));
