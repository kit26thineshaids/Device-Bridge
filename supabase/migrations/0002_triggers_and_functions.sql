-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0002 Triggers, State Machine & RPCs
-- ============================================================

-- 1. Profile creation on Supabase Auth signup
--    Admin role can NEVER be self-assigned at signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_role public.user_role;
  safe_name text;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'student');

  if requested_role in ('student', 'donor', 'faculty_senior') then
    safe_role := requested_role::public.user_role;
  else
    safe_role := 'student';
  end if;

  safe_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    split_part(coalesce(new.email, 'user@devicebridge.edu'), '@', 1)
  );

  insert into public.profiles (
    id,
    email,
    full_name,
    role,
    department,
    institution,
    student_id,
    is_verified
  )
  values (
    new.id,
    coalesce(new.email, ''),
    safe_name,
    safe_role,
    new.raw_user_meta_data->>'department',
    new.raw_user_meta_data->>'institution',
    new.raw_user_meta_data->>'student_id',
    false
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Prevent non-admins from escalating role, verification, or restriction status
create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role public.user_role;
begin
  -- Allow service_role / postgres migrations
  if auth.uid() is null then
    return new;
  end if;

  select role into caller_role from public.profiles where id = auth.uid();

  if caller_role is distinct from 'admin' then
    new.role := old.role;
    new.is_verified := old.is_verified;
    new.restriction_status := old.restriction_status;
    new.restriction_reason := old.restriction_reason;
    new.restricted_until := old.restricted_until;
    new.warning_count := old.warning_count;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_columns on public.profiles;
create trigger trg_protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_sensitive_columns();

-- 3. Enforce legal borrow_requests state transitions and sync laptop status
create or replace function public.handle_request_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_listing_type public.listing_type;
begin
  if new.status = old.status then
    return new;
  end if;

  -- Validate allowed transitions
  if old.status = 'pending' and new.status not in ('approved', 'rejected', 'cancelled') then
    raise exception 'Invalid transition from pending to %', new.status;
  elsif old.status = 'approved' and new.status not in ('handed_over', 'cancelled') then
    raise exception 'Invalid transition from approved to %', new.status;
  elsif old.status = 'handed_over' and new.status not in ('return_pending', 'returned', 'overdue') then
    raise exception 'Invalid transition from handed_over to %', new.status;
  elsif old.status = 'overdue' and new.status not in ('return_pending', 'returned') then
    raise exception 'Invalid transition from overdue to %', new.status;
  elsif old.status = 'return_pending' and new.status not in ('returned') then
    raise exception 'Invalid transition from return_pending to %', new.status;
  elsif old.status in ('rejected', 'returned', 'cancelled') then
    raise exception 'Terminal status % cannot transition to %', old.status, new.status;
  end if;

  select listing_type into v_listing_type from public.laptops where id = new.laptop_id;

  if new.status = 'approved' then
    update public.laptops set status = 'reserved' where id = new.laptop_id;
  elsif new.status = 'handed_over' then
    new.handover_at := coalesce(new.handover_at, now());
    if v_listing_type = 'donation' then
      update public.laptops set status = 'donated' where id = new.laptop_id;
      new.due_at := null;
    else
      new.due_at := coalesce(new.due_at, now() + make_interval(days => greatest(new.requested_days, 1)));
      update public.laptops set status = 'borrowed' where id = new.laptop_id;
    end if;
  elsif new.status in ('rejected', 'cancelled') then
    update public.laptops
    set status = 'available'
    where id = new.laptop_id and status = 'reserved';
  elsif new.status = 'returned' then
    new.returned_at := coalesce(new.returned_at, now());
    new.owner_confirmed_return := true;
    update public.laptops set status = 'available' where id = new.laptop_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_borrow_request_transition on public.borrow_requests;
create trigger trg_borrow_request_transition
  before update on public.borrow_requests
  for each row execute function public.handle_request_transition();

-- 4. Borrowing History Audit Logging
create or replace function public.log_borrowing_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.borrowing_history (request_id, laptop_id, student_id, owner_id, event_type, notes)
    values (new.id, new.laptop_id, new.student_id, new.owner_id, 'requested', left(new.purpose, 200));
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.borrowing_history (request_id, laptop_id, student_id, owner_id, event_type, notes)
    values (new.id, new.laptop_id, new.student_id, new.owner_id, new.status::text, new.decision_note);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_log_borrowing_history on public.borrow_requests;
create trigger trg_log_borrowing_history
  after insert or update on public.borrow_requests
  for each row execute function public.log_borrowing_history();

-- 5. Sync restriction to profile
create or replace function public.sync_restriction_to_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_active then
    update public.profiles
    set
      restriction_status = new.status_applied,
      restriction_reason = new.reason,
      restricted_until = new.expires_at,
      warning_count = case when new.severity = 'low' then warning_count + 1 else warning_count end
    where id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_restriction_to_profile on public.restrictions;
create trigger trg_sync_restriction_to_profile
  after insert on public.restrictions
  for each row execute function public.sync_restriction_to_profile();

-- 6. Public aggregate statistics RPC (safe for landing page)
create or replace function public.get_platform_stats()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'studentsSupported', (
      select count(distinct student_id)
      from public.borrow_requests
      where status in ('approved', 'handed_over', 'return_pending', 'returned')
    ),
    'laptopsAvailable', (
      select count(*)
      from public.laptops
      where status = 'available' and moderation_status = 'approved'
    ),
    'laptopsDonated', (
      select count(*)
      from public.laptops
      where listing_type = 'donation' and status in ('available', 'reserved', 'donated')
    ),
    'successfulReturns', (
      select count(*)
      from public.borrow_requests
      where status = 'returned'
    )
  );
$$;
