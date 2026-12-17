// POST { text } → { result: LlmTx | null }. Pro users only, rate limited, never stores or logs the text.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { AnthropicProvider, type LlmProvider } from '../_shared/llm.ts';
import { looksSensitive, json } from '../_shared/guard.ts';
import { report, withSentry } from '../_shared/sentry.ts';

const DAILY_LIMIT = Number(Deno.env.get('LLM_DAILY_LIMIT') ?? '50');
const provider: LlmProvider = new AnthropicProvider();

const TAGS = { feature: 'CAP4', journey: 'J2', fn: 'classify' };

Deno.serve(withSentry(TAGS, async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const auth = req.headers.get('Authorization') ?? '';
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: u } = await admin.auth.getUser(auth.replace(/^Bearer /, ''));
  const user = u?.user;
  if (!user) return json({ error: 'auth' }, 401);

  const { data: ent } = await admin.from('entitlements').select('pro_active, expires_at').eq('user_id', user.id).maybeSingle();
  const pro = !!ent?.pro_active && (!ent.expires_at || new Date(ent.expires_at) > new Date());
  if (!pro) return json({ error: 'pro_required' }, 402);

  let text = '';
  try {
    text = String((await req.json())?.text ?? '');
  } catch {
    return json({ error: 'body' }, 400);
  }
  if (!text || text.length > 1200) return json({ error: 'length' }, 400);
  if (looksSensitive(text)) return json({ error: 'not_sanitized' }, 422);

  const { data: ok } = await admin.rpc('bump_llm_usage', { p_user: user.id, p_limit: DAILY_LIMIT });
  if (!ok) return json({ error: 'rate_limited' }, 429);

  try {
    const result = await provider.classify(text);
    return json({ result });
  } catch (e) {
    // Log the error class only — never the text.
    console.error('classify_failed', (e as Error)?.name ?? 'Error');
    await report(e, TAGS);
    return json({ result: null }, 200);
  }
}));
