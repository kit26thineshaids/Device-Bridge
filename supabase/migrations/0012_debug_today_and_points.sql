-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0012 Debug Today & Profile Points
-- Adds debug_points, debug_solved, debug_attempted, debug_streak on profiles,
-- debug_attempts history table, submit_debug_score RPC, and leaderboard RPC.
-- ============================================================

alter table public.profiles
  add column if not exists debug_points integer not null default 0 check (debug_points >= 0),
  add column if not exists debug_solved integer not null default 0 check (debug_solved >= 0),
  add column if not exists debug_attempted integer not null default 0 check (debug_attempted >= 0),
  add column if not exists debug_streak integer not null default 0 check (debug_streak >= 0);

create table if not exists public.debug_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  language text not null default 'all',
  difficulty text not null default 'easy' check (difficulty in ('easy', 'medium', 'hard')),
  challenge_title text not null,
  solved boolean not null default false,
  used_hint boolean not null default false,
  solve_mode text not null default 'patch' check (solve_mode in ('code', 'patch')),
  points_earned integer not null check (points_earned >= 0 and points_earned <= 100),
  created_at timestamptz not null default now()
);

create index if not exists idx_debug_attempts_user on public.debug_attempts(user_id, created_at desc);

alter table public.debug_attempts enable row level security;

drop policy if exists "debug_attempts_select_own_or_admin" on public.debug_attempts;
create policy "debug_attempts_select_own_or_admin"
  on public.debug_attempts for select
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
     or current_setting('app.debug_rpc', true) = 'true' then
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
  end if;

  return new;
end;
$$;

create or replace function public.submit_debug_score(
  p_language text,
  p_difficulty text,
  p_challenge_title text,
  p_solved boolean,
  p_used_hint boolean,
  p_solve_mode text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_diff text;
  v_mode text;
  v_solved boolean := coalesce(p_solved, false);
  v_used_hint boolean := coalesce(p_used_hint, false);
  v_base integer := 0;
  v_no_hint_bonus integer := 0;
  v_code_bonus integer := 0;
  v_streak_bonus integer := 0;
  v_next_streak integer := 0;
  v_points integer := 0;
  v_current_streak integer := 0;
  v_profile public.profiles;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_diff := case
    when p_difficulty in ('easy', 'medium', 'hard') then p_difficulty
    else 'easy'
  end;

  v_mode := case
    when p_solve_mode in ('code', 'patch') then p_solve_mode
    else 'patch'
  end;

  select debug_streak into v_current_streak
  from public.profiles
  where id = v_uid;

  if v_solved then
    v_base := case v_diff
      when 'hard' then 40
      when 'medium' then 25
      else 15
    end;
    v_no_hint_bonus := case when not v_used_hint then 10 else 0 end;
    v_code_bonus := case when v_mode = 'code' then 10 else 0 end;
    v_next_streak := coalesce(v_current_streak, 0) + 1;
    v_streak_bonus := case when (v_next_streak % 3) = 0 then 15 else 0 end;
    v_points := v_base + v_no_hint_bonus + v_code_bonus + v_streak_bonus;
  else
    v_next_streak := 0;
    v_points := 0;
  end if;

  insert into public.debug_attempts (
    user_id, language, difficulty, challenge_title, solved, used_hint, solve_mode, points_earned
  )
  values (
    v_uid,
    left(coalesce(p_language, 'python'), 24),
    v_diff,
    left(coalesce(p_challenge_title, 'Debug Challenge'), 120),
    v_solved,
    v_used_hint,
    v_mode,
    v_points
  );

  perform set_config('app.debug_rpc', 'true', true);
  update public.profiles
  set
    debug_points = debug_points + v_points,
    debug_solved = debug_solved + (case when v_solved then 1 else 0 end),
    debug_attempted = debug_attempted + 1,
    debug_streak = v_next_streak
  where id = v_uid
  returning * into v_profile;

  return jsonb_build_object(
    'pointsEarned', v_points,
    'solved', v_solved,
    'streakBonus', v_streak_bonus,
    'noHintBonus', v_no_hint_bonus,
    'codeBonus', v_code_bonus,
    'debugPoints', v_profile.debug_points,
    'debugSolved', v_profile.debug_solved,
    'debugAttempted', v_profile.debug_attempted,
    'debugStreak', v_profile.debug_streak,
    'totalPoints', v_profile.quiz_points + v_profile.debug_points
  );
end;
$$;

revoke execute on function public.submit_debug_score(text, text, text, boolean, boolean, text) from public, anon;
grant execute on function public.submit_debug_score(text, text, text, boolean, boolean, text) to authenticated;

create or replace function public.get_debug_leaderboard(p_limit integer default 10)
returns table (
  id uuid,
  full_name text,
  role public.user_role,
  debug_points integer,
  debug_solved integer,
  debug_streak integer,
  quiz_points integer,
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
    debug_points,
    debug_solved,
    debug_streak,
    quiz_points,
    (quiz_points + debug_points) as total_points
  from public.profiles
  where debug_points > 0
  order by debug_points desc, debug_solved desc
  limit least(50, greatest(1, coalesce(p_limit, 10)));
$$;

grant execute on function public.get_debug_leaderboard(integer) to anon, authenticated;
