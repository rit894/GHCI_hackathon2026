-- Diagram Walkthrough — Multi-User Authentication & Progress Schema (Supabase / PostgreSQL)
-- Run this SQL once in your Supabase project's SQL Editor (Dashboard -> SQL Editor -> New Query).
-- Design principles:
--   1. Minor-safe minimal PII: NO school name, NO disability info, NO phone, NO date of birth.
--   2. Strict Row Level Security (RLS): every query is bound to auth.uid() = user_id.
--   3. Strict role separation: public sign-up ALWAYS creates role = 'learner'.
--      Clients can NEVER escalate themselves to 'reviewer' or 'admin'.

-- 1. User profiles & saved accessibility preferences
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  role text not null default 'learner' check (role in ('learner', 'reviewer')),
  preferred_language text not null default 'ta' check (preferred_language in ('ta', 'en')),
  preferred_theme text not null default 'day' check (preferred_theme in ('day', 'night', 'high-contrast')),
  font_scale text not null default '100' check (font_scale in ('100', '115', '130')),
  audio_speed numeric(3, 2) not null default 1.00 check (audio_speed in (0.75, 1.00, 1.25, 1.50)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Force role = 'learner' on INSERT and prevent role escalation on UPDATE from client roles.
-- Note: runs as SECURITY INVOKER (default) so current_user reflects the real calling role
-- ('authenticated'/'anon') rather than the function owner.
create or replace function public.enforce_learner_role()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  effective_role text := coalesce(current_setting('role', true), current_user);
begin
  if tg_op = 'INSERT' then
    if effective_role in ('authenticated', 'anon') then
      new.role := 'learner';
    end if;
  elsif tg_op = 'UPDATE' then
    if effective_role in ('authenticated', 'anon') and new.role is distinct from old.role then
      raise exception 'Role changes require administrative privileges.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_enforce_learner_role on public.profiles;
create trigger trg_enforce_learner_role
before insert or update on public.profiles
for each row execute function public.enforce_learner_role();

-- Auto-create minimal learner profile on new auth.users sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60),
    'learner'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles for insert
to authenticated
with check (auth.uid() = id and role = 'learner');

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()));

-- 2. Independent per-user lesson progress & quiz scores
create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  module_id text not null check (module_id in ('reflex_arc', 'human_blood_circulation', 'position_time_graph')),
  visited_item_ids text[] not null default '{}',
  last_item_id text,
  completed boolean not null default false,
  best_quiz_score integer check (best_quiz_score is null or best_quiz_score >= 0),
  last_quiz_score integer check (last_quiz_score is null or last_quiz_score >= 0),
  first_try_score integer check (first_try_score is null or first_try_score >= 0),
  quiz_total integer check (quiz_total is null or quiz_total >= 0),
  last_visited_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, module_id)
);

alter table public.lesson_progress enable row level security;

drop policy if exists "progress_select_own" on public.lesson_progress;
create policy "progress_select_own"
on public.lesson_progress for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "progress_insert_own" on public.lesson_progress;
create policy "progress_insert_own"
on public.lesson_progress for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "progress_update_own" on public.lesson_progress;
create policy "progress_update_own"
on public.lesson_progress for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "progress_delete_own" on public.lesson_progress;
create policy "progress_delete_own"
on public.lesson_progress for delete
to authenticated
using (auth.uid() = user_id);

-- Performance index for dashboard queries
create index if not exists idx_lesson_progress_user_recent
on public.lesson_progress (user_id, last_visited_at desc);

-- Explicit least-privilege database grants (defense-in-depth alongside RLS)
grant usage on schema public to anon, authenticated;
revoke all on table public.profiles, public.lesson_progress from anon, public;
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.lesson_progress to authenticated;

-- Note: Enable email confirmation and rate limiting under
-- Supabase Dashboard -> Authentication -> Providers -> Email and Rate Limits.
-- Set Site URL and Redirect URLs to your HTTPS deployment origin for password reset links.
