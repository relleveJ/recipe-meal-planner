-- Recipe and Meal Planner: completion schema (26 FRs, 5 modules).
-- Run in the Supabase dashboard: SQL Editor > New query > paste > Run.

-- 1. Extend profiles with roles, status, diet, allergens, and weekly email toggle
alter table public.profiles
  add column if not exists role text not null default 'member' check (role in ('member', 'admin')),
  add column if not exists is_active boolean not null default true,
  add column if not exists dietary_preference text not null default 'none' check (dietary_preference in ('none', 'vegetarian', 'vegan', 'pescatarian')),
  add column if not exists allergens text[] not null default '{}',
  add column if not exists weekly_email boolean not null default false;

-- 2. Close the privilege hole: revoke table-wide update, grant only safe columns to authenticated members
revoke update on public.profiles from anon, authenticated;
grant update (full_name, city, daily_calorie_goal, dietary_preference, allergens, weekly_email) on public.profiles to authenticated;

-- 3. own_recipes table (FR-10)
create table if not exists public.own_recipes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null,
  ingredients jsonb not null, -- array of {name, measure}
  steps       text not null,
  servings    int not null default 4 check (servings > 0),
  photo_url   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.own_recipes enable row level security;
create policy "own rows" on public.own_recipes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. email_logs table (FR-24)
create table if not exists public.email_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  recipient   text not null,
  subject     text not null,
  kind        text not null check (kind in ('plan', 'weekly')),
  week_start  date not null,
  status      text not null check (status in ('sent', 'failed')),
  error       text,
  created_at  timestamptz not null default now()
);

alter table public.email_logs enable row level security;
-- Only select allowed for member own rows; inserts/updates are performed via service role
create policy "own rows select" on public.email_logs for select using (auth.uid() = user_id);

create index if not exists idx_email_logs_user_created on public.email_logs (user_id, created_at desc);
create index if not exists idx_email_logs_kind_week_user on public.email_logs (kind, week_start, user_id);

-- 5. api_call_log table (FR-25) & log_api_call function
create table if not exists public.api_call_log (
  day       date not null,
  provider  text not null,
  calls     int not null default 0,
  primary key (day, provider)
);

alter table public.api_call_log enable row level security;
-- No policies on api_call_log: only service role can read/write

create or replace function public.log_api_call(p_provider text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.api_call_log (day, provider, calls)
  values ((now() at time zone 'Asia/Manila')::date, p_provider, 1)
  on conflict (day, provider)
  do update set calls = public.api_call_log.calls + 1;
end;
$$;

-- 6. Function public.admin_daily_report(p_days int default 14) (FR-25)
create or replace function public.admin_daily_report(p_days int default 14)
returns table (
  day           date,
  users         int,
  saved_recipes int,
  meal_plans    int,
  emails_sent   int,
  api_calls     int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_end_date date := (now() at time zone 'Asia/Manila')::date;
  v_start_date date := v_end_date - (p_days - 1);
begin
  return query
  with days as (
    select d::date as report_date
    from generate_series(v_start_date, v_end_date, interval '1 day') as d
  ),
  u as (
    select (created_at at time zone 'Asia/Manila')::date as day, count(*)::int as count
    from public.profiles
    where (created_at at time zone 'Asia/Manila')::date between v_start_date and v_end_date
    group by 1
  ),
  sr as (
    select (created_at at time zone 'Asia/Manila')::date as day, count(*)::int as count
    from public.favorites
    where (created_at at time zone 'Asia/Manila')::date between v_start_date and v_end_date
    group by 1
  ),
  mp as (
    select (created_at at time zone 'Asia/Manila')::date as day, count(*)::int as count
    from public.meal_plans
    where (created_at at time zone 'Asia/Manila')::date between v_start_date and v_end_date
    group by 1
  ),
  es as (
    select (created_at at time zone 'Asia/Manila')::date as day, count(*)::int as count
    from public.email_logs
    where status = 'sent'
      and (created_at at time zone 'Asia/Manila')::date between v_start_date and v_end_date
    group by 1
  ),
  ac as (
    select api_call_log.day, sum(api_call_log.calls)::int as count
    from public.api_call_log
    where api_call_log.day between v_start_date and v_end_date
    group by 1
  )
  select
    days.report_date as day,
    coalesce(u.count, 0) as users,
    coalesce(sr.count, 0) as saved_recipes,
    coalesce(mp.count, 0) as meal_plans,
    coalesce(es.count, 0) as emails_sent,
    coalesce(ac.count, 0) as api_calls
  from days
  left join u on days.report_date = u.day
  left join sr on days.report_date = sr.day
  left join mp on days.report_date = mp.day
  left join es on days.report_date = es.day
  left join ac on days.report_date = ac.day
  order by days.report_date desc;
end;
$$;

-- 7. Secure functions: execute allowed only for service_role
revoke execute on function public.log_api_call(text) from public, anon, authenticated;
grant execute on function public.log_api_call(text) to service_role;

revoke execute on function public.admin_daily_report(int) from public, anon, authenticated;
grant execute on function public.admin_daily_report(int) to service_role;

-- 8. One-time command to make the first admin (run in Supabase SQL Editor after replacing YOUR_EMAIL):
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL');
