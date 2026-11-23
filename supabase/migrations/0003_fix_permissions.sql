-- Recipe and Meal Planner: Grant table privileges to Supabase roles (anon, authenticated, service_role)
-- Run this in Supabase Dashboard: SQL Editor > New query > paste > Run.

-- 1. Ensure usage on schema public
grant usage on schema public to anon, authenticated, service_role;

-- 2. Grant table DML permissions to authenticated and service_role
-- Row Level Security (RLS) is already active on all tables and strictly protects user row isolation.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;

-- 3. Grant select to anon (needed for public read scenarios or API routes)
grant select on all tables in schema public to anon;

-- 4. Grant sequence usage (for serial/auto-generated values)
grant usage, select on all sequences in schema public to authenticated, service_role;

-- 5. Ensure all future tables and sequences automatically inherit these privileges
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;

-- 6. Enforce column security on profiles: regular members must never update role or is_active directly
revoke update on public.profiles from anon, authenticated;
grant update (full_name, city, daily_calorie_goal, dietary_preference, allergens, weekly_email) on public.profiles to authenticated;

-- 7. Ensure profile insert policy exists for authenticated users (in case trigger was bypassed)
do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'own profile insert'
  ) then
    create policy "own profile insert" on public.profiles for insert with check (auth.uid() = id);
  end if;
end
$$;
