-- Journey 8 (UX 1.3): one SAR rate snapshot per day, fetched by the `fx` function.
-- No user data here. Only the service role (Edge Functions) reads/writes it.
create table if not exists public.fx_rates (
  day date primary key,
  source_updated_at timestamptz,
  rates jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.fx_rates enable row level security;
revoke all on public.fx_rates from anon, authenticated;
