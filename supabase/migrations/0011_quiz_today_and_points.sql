-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0011 Quiz Today & Profile Points
-- Adds quiz_points, quiz_wins, quiz_attempted, quiz_streak on profiles,
-- quiz_attempts history table, submit_quiz_score RPC, and public leaderboard RPC.
-- ============================================================

alter table public.profiles
  add column if not exists quiz_points integer not null default 0 check (quiz_points >= 0),
  add column if not exists quiz_wins integer not null default 0 check (quiz_wins >= 0),
  add column if not exists quiz_attempted integer not null default 0 check (quiz_attempted >= 0),
  add column if not exists quiz_streak integer not null default 0 check (quiz_streak >= 0);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null default 'all',
  correct_count integer not null check (correct_count >= 0),
  total_questions integer not null check (total_questions > 0 and total_questions <= 50),
  points_earned integer not null check (points_earned >= 0 and points_earned <= 500),
  won boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_quiz_attempts_user on public.quiz_attempts(user_id, created_at desc);

alter table public.quiz_attempts enable row level security;

drop policy if exists "quiz_attempts_select_own_or_admin" on public.quiz_attempts;
create policy "quiz_attempts_select_own_or_admin"
  on public.quiz_attempts for select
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
  if (select auth.uid()) is null or current_setting('app.quiz_rpc', true) = 'true' then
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
  end if;

  return new;
end;
$$;

create or replace function public.submit_quiz_score(
  p_category text,
  p_correct integer,
  p_total integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_correct integer;
  v_total integer;
  v_won boolean;
  v_points integer;
  v_profile public.profiles;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_total := least(20, greatest(1, coalesce(p_total, 5)));
  v_correct := least(v_total, greatest(0, coalesce(p_correct, 0)));
  v_won := (v_correct::numeric / v_total::numeric) >= 0.6;
  v_points := (v_correct * 10) + (case when v_won then 25 else 0 end) + (case when v_correct = v_total then 15 else 0 end);

  insert into public.quiz_attempts (user_id, category, correct_count, total_questions, points_earned, won)
  values (v_uid, left(coalesce(p_category, 'all'), 40), v_correct, v_total, v_points, v_won);

  perform set_config('app.quiz_rpc', 'true', true);
  update public.profiles
  set
    quiz_points = quiz_points + v_points,
    quiz_wins = quiz_wins + (case when v_won then 1 else 0 end),
    quiz_attempted = quiz_attempted + 1,
    quiz_streak = case when v_won then quiz_streak + 1 else 0 end
  where id = v_uid
  returning * into v_profile;

  return jsonb_build_object(
    'pointsEarned', v_points,
    'won', v_won,
    'quizPoints', v_profile.quiz_points,
    'quizWins', v_profile.quiz_wins,
    'quizAttempted', v_profile.quiz_attempted,
    'quizStreak', v_profile.quiz_streak
  );
end;
$$;

revoke execute on function public.submit_quiz_score(text, integer, integer) from public, anon;
grant execute on function public.submit_quiz_score(text, integer, integer) to authenticated;

create or replace function public.get_quiz_leaderboard(p_limit integer default 10)
returns table (
  id uuid,
  full_name text,
  role public.user_role,
  quiz_points integer,
  quiz_wins integer,
  quiz_streak integer
)
language sql
stable
security definer
set search_path = public
as $$
  select id, full_name, role, quiz_points, quiz_wins, quiz_streak
  from public.profiles
  where quiz_points > 0
  order by quiz_points desc, quiz_wins desc
  limit least(50, greatest(1, coalesce(p_limit, 10)));
$$;

grant execute on function public.get_quiz_leaderboard(integer) to anon, authenticated;
