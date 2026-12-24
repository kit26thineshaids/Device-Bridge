-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0013 Solve Bridge & Profile Points
-- Adds solve_points, solve_completed, solve_attempted, solve_streak on profiles,
-- solve_attempts history table, submit_solve_score RPC, and leaderboard RPC.
-- ============================================================

alter table public.profiles
  add column if not exists solve_points integer not null default 0 check (solve_points >= 0),
  add column if not exists solve_completed integer not null default 0 check (solve_completed >= 0),
  add column if not exists solve_attempted integer not null default 0 check (solve_attempted >= 0),
  add column if not exists solve_streak integer not null default 0 check (solve_streak >= 0);

create table if not exists public.solve_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  language text not null default 'python',
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced', 'expert')),
  problem_title text not null,
  passed boolean not null default false,
  score integer not null default 0 check (score >= 0 and score <= 100),
  used_ai_hint boolean not null default false,
  points_earned integer not null check (points_earned >= 0 and points_earned <= 120),
  created_at timestamptz not null default now()
);

create index if not exists idx_solve_attempts_user on public.solve_attempts(user_id, created_at desc);

alter table public.solve_attempts enable row level security;

drop policy if exists "solve_attempts_select_own_or_admin" on public.solve_attempts;
create policy "solve_attempts_select_own_or_admin"
  on public.solve_attempts for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role public.user_role;
begin
  if (select auth.uid()) is null
     or current_setting('app.quiz_rpc', true) = 'true'
     or current_setting('app.debug_rpc', true) = 'true'
     or current_setting('app.solve_rpc', true) = 'true' then
    return new;
  end if;

  select role into caller_role from public.profiles where id = (select auth.uid());

  if caller_role is distinct from 'admin' then
    new.role := old.role;
    new.is_verified := old.is_verified;
    new.restriction_status := old.restriction_status;
    new.restriction_reason := old.restriction_reason;
    new.restricted_until := old.restricted_until;
    new.warning_count := old.warning_count;
    new.quiz_points := old.quiz_points;
    new.quiz_wins := old.quiz_wins;
    new.quiz_attempted := old.quiz_attempted;
    new.quiz_streak := old.quiz_streak;
    new.debug_points := old.debug_points;
    new.debug_solved := old.debug_solved;
    new.debug_attempted := old.debug_attempted;
    new.debug_streak := old.debug_streak;
    new.solve_points := old.solve_points;
    new.solve_completed := old.solve_completed;
    new.solve_attempted := old.solve_attempted;
    new.solve_streak := old.solve_streak;
  end if;

  return new;
end;
$$;

create or replace function public.submit_solve_score(
  p_language text,
  p_level text,
  p_problem_title text,
  p_passed boolean,
  p_score integer,
  p_used_ai_hint boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_level text;
  v_passed boolean := coalesce(p_passed, false);
  v_score integer := least(100, greatest(0, coalesce(p_score, 0)));
  v_used_hint boolean := coalesce(p_used_ai_hint, false);
  v_base integer := 0;
  v_no_hint_bonus integer := 0;
  v_streak_bonus integer := 0;
  v_next_streak integer := 0;
  v_points integer := 0;
  v_current_streak integer := 0;
  v_profile public.profiles;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_level := case
    when p_level in ('beginner', 'intermediate', 'advanced', 'expert') then p_level
    else 'beginner'
  end;

  select solve_streak into v_current_streak
  from public.profiles
  where id = v_uid;

  if v_passed then
    v_base := case v_level
      when 'expert' then 80
      when 'advanced' then 55
      when 'intermediate' then 35
      else 20
    end;
    v_no_hint_bonus := case when not v_used_hint then 10 else 0 end;
    v_next_streak := coalesce(v_current_streak, 0) + 1;
    v_streak_bonus := case when (v_next_streak % 3) = 0 then 20 else 0 end;
    v_points := v_base + v_no_hint_bonus + v_streak_bonus;
  else
    v_next_streak := 0;
    v_points := 0;
  end if;

  insert into public.solve_attempts (
    user_id, language, level, problem_title, passed, score, used_ai_hint, points_earned
  )
  values (
    v_uid,
    left(coalesce(p_language, 'python'), 24),
    v_level,
    left(coalesce(p_problem_title, 'Coding Challenge'), 140),
    v_passed,
    v_score,
    v_used_hint,
    v_points
  );

  perform set_config('app.solve_rpc', 'true', true);
  update public.profiles
  set
    solve_points = solve_points + v_points,
    solve_completed = solve_completed + (case when v_passed then 1 else 0 end),
    solve_attempted = solve_attempted + 1,
    solve_streak = v_next_streak
  where id = v_uid
  returning * into v_profile;

  return jsonb_build_object(
    'pointsEarned', v_points,
    'passed', v_passed,
    'noHintBonus', v_no_hint_bonus,
    'streakBonus', v_streak_bonus,
    'solvePoints', v_profile.solve_points,
    'solveCompleted', v_profile.solve_completed,
    'solveAttempted', v_profile.solve_attempted,
    'solveStreak', v_profile.solve_streak,
    'totalPoints', v_profile.quiz_points + v_profile.debug_points + v_profile.solve_points
  );
end;
$$;

revoke execute on function public.submit_solve_score(text, text, text, boolean, integer, boolean) from public, anon;
grant execute on function public.submit_solve_score(text, text, text, boolean, integer, boolean) to authenticated;

create or replace function public.get_solve_leaderboard(p_limit integer default 10)
returns table (
  id uuid,
  full_name text,
  role public.user_role,
  solve_points integer,
  solve_completed integer,
  solve_streak integer,
  total_points integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    id,
    full_name,
    role,
    solve_points,
    solve_completed,
    solve_streak,
    (quiz_points + debug_points + solve_points) as total_points
  from public.profiles
  where solve_points > 0
  order by solve_points desc, solve_completed desc
  limit least(50, greatest(1, coalesce(p_limit, 10)));
$$;

grant execute on function public.get_solve_leaderboard(integer) to anon, authenticated;
