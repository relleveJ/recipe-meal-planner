-- Recipe and Meal Planner: initial schema (SRS v1.2).
-- Run in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Keep this file in GitHub (SRS 7.4: migrations are stored in the repository).
-- Later changes go in new files (0002_..., 0003_...); do not edit this one after running it.

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  full_name           text not null default '',
  city                text,
  daily_calorie_goal  int check (daily_calorie_goal is null or daily_calorie_goal > 0),
  consented_at        timestamptz,
  created_at          timestamptz not null default now()
);

-- Create a profile row automatically when someone registers (FR-01).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, consented_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when coalesce(new.raw_user_meta_data ->> 'consent', 'false') = 'true' then now() end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- member data
create table public.favorites (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  recipe_id   text not null,                  -- TheMealDB id
  title       text not null,
  image       text,
  created_at  timestamptz not null default now(),
  unique (user_id, recipe_id)
);

create table public.meal_plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  week_start  date not null,
  created_at  timestamptz not null default now(),
  unique (user_id, week_start)
);

create table public.meal_plan_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  plan_id       uuid not null references public.meal_plans (id) on delete cascade,
  plan_date     date not null,
  slot          text not null check (slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  recipe_id     text not null,
  recipe_title  text not null,
  servings      numeric not null default 1 check (servings > 0),
  unique (plan_id, plan_date, slot, recipe_id)
);

create table public.pantry_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  quantity    text,
  barcode     text,
  created_at  timestamptz not null default now()
);

-- Remembers which grocery items a member ticked (FR-10).
create table public.grocery_checks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  week_start  date not null,
  item_key    text not null,
  checked     boolean not null default false,
  unique (user_id, week_start, item_key)
);

-- ---------------------------------------------------------------- system table
create table public.api_cache (
  cache_key   text primary key,
  payload     jsonb not null,
  expires_at  timestamptz not null
);

-- ---------------------------------------------------------------- Row Level Security (NFR-04)
alter table public.profiles        enable row level security;
alter table public.favorites       enable row level security;
alter table public.meal_plans      enable row level security;
alter table public.meal_plan_items enable row level security;
alter table public.pantry_items    enable row level security;
alter table public.grocery_checks  enable row level security;
alter table public.api_cache       enable row level security;

-- A member can read and change only their own profile row.
create policy "own profile select" on public.profiles for select using (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Own-rows-only policies for member tables.
create policy "own rows" on public.favorites       for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows" on public.meal_plans      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows" on public.meal_plan_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows" on public.pantry_items    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows" on public.grocery_checks  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- api_cache has no policies: only the service role (the server) can use it.

-- ---------------------------------------------------------------- housekeeping
-- Expired cache rows are ignored and overwritten on the next request.
-- To clean them by hand: delete from public.api_cache where expires_at < now();