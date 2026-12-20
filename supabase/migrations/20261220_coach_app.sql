-- Coach app: security fix, quick-add gym clients, gym session logging,
-- coach-recorded progress, and phone notifications.
-- Every new table has row level security: coaches reach only clients in
-- their own workspace (private.coach_can_access_client); clients reach
-- only their own rows.

-- 1. SECURITY FIX ------------------------------------------------------
-- Workout logs and meal plans used is_coach(), which let ANY coach account
-- read or edit ANY client's data. Limit coaches to their own clients.
do $$
declare p record; q text; c text; alias text;
begin
  for p in
    select tablename, policyname, qual, with_check from pg_policies
    where schemaname = 'public'
      and tablename in ('workout_exercise_logs','workout_set_logs','meal_plan_meals','meal_plan_foods')
      and (coalesce(qual,'') like '%is_coach()%' or coalesce(with_check,'') like '%is_coach()%')
  loop
    alias := case when p.tablename like 'workout%' then 'ws' else 'mp' end;
    q := replace(p.qual, 'is_coach()', format('private.coach_can_access_client(%s.user_id)', alias));
    c := replace(p.with_check, 'is_coach()', format('private.coach_can_access_client(%s.user_id)', alias));
    if q is not null then execute format('alter policy %I on public.%I using (%s)', p.policyname, p.tablename, q); end if;
    if c is not null then execute format('alter policy %I on public.%I with check (%s)', p.policyname, p.tablename, c); end if;
  end loop;
end $$;

-- 2. QUICK-ADD CLIENT DETAILS ------------------------------------------
alter table public.profiles
  add column if not exists phone text,
  add column if not exists goal text,
  add column if not exists added_by_coach boolean not null default false;

-- 3. GYM SESSION LOGGING -----------------------------------------------
create table if not exists public.gym_sessions (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  coach_id uuid references public.profiles(id) on delete set null,
  session_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists gym_sessions_client_date_idx on public.gym_sessions (client_id, session_date desc);

create table if not exists public.gym_session_sets (
  id bigint generated always as identity primary key,
  session_id bigint not null references public.gym_sessions(id) on delete cascade,
  exercise_id bigint references public.exercises(id) on delete set null,
  exercise_name text not null,
  exercise_order smallint not null default 1 check (exercise_order >= 1),
  set_number smallint not null check (set_number >= 1),
  reps integer check (reps is null or reps >= 0),
  weight numeric check (weight is null or weight >= 0),
  weight_unit text not null default 'lb' check (weight_unit in ('lb','kg')),
  created_at timestamptz not null default now()
);
create index if not exists gym_session_sets_session_idx on public.gym_session_sets (session_id);

alter table public.gym_sessions enable row level security;
alter table public.gym_session_sets enable row level security;

create policy "coaches manage their clients' gym sessions" on public.gym_sessions
  for all to authenticated
  using (private.coach_can_access_client(client_id))
  with check (private.coach_can_access_client(client_id));
create policy "clients view own gym sessions" on public.gym_sessions
  for select to authenticated using (client_id = (select auth.uid()));

create policy "coaches manage their clients' gym sets" on public.gym_session_sets
  for all to authenticated
  using (exists (select 1 from public.gym_sessions s where s.id = gym_session_sets.session_id and private.coach_can_access_client(s.client_id)))
  with check (exists (select 1 from public.gym_sessions s where s.id = gym_session_sets.session_id and private.coach_can_access_client(s.client_id)));
create policy "clients view own gym sets" on public.gym_session_sets
  for select to authenticated
  using (exists (select 1 from public.gym_sessions s where s.id = gym_session_sets.session_id and s.client_id = (select auth.uid())));

-- 4. COACH-RECORDED PROGRESS (weigh-ins) --------------------------------
create policy "workspace coaches add progress" on public.progress_entries
  for insert to authenticated with check (private.coach_can_access_client(user_id));
create policy "workspace coaches update progress" on public.progress_entries
  for update to authenticated
  using (private.coach_can_access_client(user_id))
  with check (private.coach_can_access_client(user_id));

-- 5. PHONE NOTIFICATIONS -------------------------------------------------
create table if not exists public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "users manage own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
