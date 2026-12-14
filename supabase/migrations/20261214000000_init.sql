-- Yadoub server schema. The server stores NO readable financial data:
-- only subscription status, a per-day LLM call counter, and encrypted backup files (Storage).

create table public.entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pro_active boolean not null default false,
  product_id text,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.llm_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Riyadh')::date,
  calls integer not null default 0,
  primary key (user_id, day)
);

alter table public.entitlements enable row level security;
alter table public.llm_usage enable row level security;

-- Users can read their own entitlement; only the service role (webhook) writes it.
create policy "read own entitlement" on public.entitlements for select using (auth.uid() = user_id);
-- llm_usage is written by the classify function with the service role; users can read their count.
create policy "read own usage" on public.llm_usage for select using (auth.uid() = user_id);

-- Atomic per-day counter used by the classify function (service role only).
create or replace function public.bump_llm_usage(p_user uuid, p_limit integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into llm_usage (user_id, calls) values (p_user, 1)
  on conflict (user_id, day) do update set calls = llm_usage.calls + 1
  returning calls into n;
  return n <= p_limit;
end $$;
revoke all on function public.bump_llm_usage(uuid, integer) from public, anon, authenticated;

-- Encrypted backups: one private bucket, each user only touches <uid>/*.
insert into storage.buckets (id, name, public, file_size_limit) values ('backups', 'backups', false, 20971520)
on conflict (id) do nothing;

create policy "own backup read" on storage.objects for select
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own backup write" on storage.objects for insert
  with check (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own backup update" on storage.objects for update
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own backup delete" on storage.objects for delete
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
