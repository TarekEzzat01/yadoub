// Deletes everything we hold for the caller: encrypted backup files, entitlement and usage rows, the auth user.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { json } from '../_shared/guard.ts';
import { report, withSentry } from '../_shared/sentry.ts';

const TAGS = { feature: 'X2', journey: 'J12', fn: 'delete-account' };

Deno.serve(withSentry(TAGS, async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: u } = await admin.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer /, ''));
  const user = u?.user;
  if (!user) return json({ error: 'auth' }, 401);

  const { data: files } = await admin.storage.from('backups').list(user.id);
  if (files?.length) await admin.storage.from('backups').remove(files.map((f) => `${user.id}/${f.name}`));
  // entitlements / llm_usage rows go with the user (on delete cascade).
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    await report(new Error('delete_user_failed'), TAGS);
    return json({ error: 'delete_failed' }, 500);
  }
  return json({ ok: true });
}));
