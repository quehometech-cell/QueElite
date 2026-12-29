-- Monday / Wednesday / Friday client reminders.
-- Off by default: a client only gets reminders once enabled = true.
create table if not exists public.client_reminders (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default false,
  stopped_at timestamptz,
  stop_token uuid not null unique default gen_random_uuid(),
  last_sent_on date,
  created_at timestamptz not null default now()
);
-- Only the server (service role) reads or writes this table.
alter table public.client_reminders enable row level security;
revoke all on public.client_reminders from anon, authenticated;
