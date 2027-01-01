-- PROPOSAL ONLY — NOT APPLIED TO PRODUCTION SUPABASE DATABASE
-- Requires explicit project-owner review and approval before execution.
--
-- Addresses two audit hardening recommendations:
-- 1. DW-04 / DATA-01 (cross-device atomic progress merge & optimistic version check):
--    Adds a server-maintained revision column and a monotonic merge RPC so two
--    concurrent devices cannot overwrite each other's visited_item_ids or best_quiz_score.
-- 2. SEC-02 (least-privilege DDL/extra privileges cleanup):
--    Removes default TRUNCATE / REFERENCES / TRIGGER privileges on public tables
--    from authenticated (which `grant select, insert, update` alone does not revoke).

alter table public.lesson_progress
  add column if not exists revision bigint not null default 1;

create or replace function public.merge_lesson_progress(
  p_module_id text,
  p_visited_item_ids text[],
  p_last_item_id text,
  p_completed boolean,
  p_best_quiz_score integer,
  p_last_quiz_score integer,
  p_first_try_score integer,
  p_quiz_total integer,
  p_last_visited_at timestamptz
)
returns public.lesson_progress
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_row public.lesson_progress;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.lesson_progress as lp (
    user_id, module_id, visited_item_ids, last_item_id, completed,
    best_quiz_score, last_quiz_score, first_try_score, quiz_total,
    last_visited_at, updated_at, revision
  ) values (
    v_user_id, p_module_id, coalesce(p_visited_item_ids, '{}'), p_last_item_id,
    coalesce(p_completed, false), p_best_quiz_score, p_last_quiz_score,
    p_first_try_score, p_quiz_total, coalesce(p_last_visited_at, now()), now(), 1
  )
  on conflict (user_id, module_id) do update set
    visited_item_ids = (
      select array_agg(distinct x)
      from unnest(coalesce(lp.visited_item_ids, '{}') || coalesce(excluded.visited_item_ids, '{}')) as x
    ),
    last_item_id = case
      when excluded.last_visited_at >= lp.last_visited_at then coalesce(excluded.last_item_id, lp.last_item_id)
      else lp.last_item_id
    end,
    completed = lp.completed or excluded.completed,
    best_quiz_score = greatest(lp.best_quiz_score, excluded.best_quiz_score),
    last_quiz_score = case
      when excluded.last_visited_at >= lp.last_visited_at then coalesce(excluded.last_quiz_score, lp.last_quiz_score)
      else lp.last_quiz_score
    end,
    first_try_score = greatest(lp.first_try_score, excluded.first_try_score),
    quiz_total = greatest(lp.quiz_total, excluded.quiz_total),
    last_visited_at = greatest(lp.last_visited_at, excluded.last_visited_at),
    updated_at = now(),
    revision = lp.revision + 1
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.merge_lesson_progress(text, text[], text, boolean, integer, integer, integer, integer, timestamptz) from public, anon;
grant execute on function public.merge_lesson_progress(text, text[], text, boolean, integer, integer, integer, integer, timestamptz) to authenticated;

-- Optional least-privilege cleanup (note: verify DELETE on profiles stays revoked)
revoke truncate, references, trigger, delete on table public.profiles from authenticated;
revoke truncate, references, trigger on table public.lesson_progress from authenticated;
