-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0009 Overdue Auto-Block & 2-Day Return Warning
-- Automatically:
--   1. Sends return warning notifications 2 days BEFORE due_at to student & admin
--   2. Marks past-due unreturned laptops as overdue, BLOCKS the student account,
--      and notifies student, donor, and admins
-- Scheduled hourly via pg_cron (also callable by admins via /api/cron/return-reminders).
-- ============================================================

create or replace function public.process_return_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  adm record;
  v_count integer := 0;
  v_due_str text;
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    raise exception 'Forbidden: Admin privileges required';
  end if;

  -- 1. Overdue laptops not confirmed returned by donor -> mark overdue, block student, alert admin & donor
  for rec in
    select
      r.id as request_id,
      r.student_id,
      r.owner_id,
      r.due_at,
      r.status,
      l.brand || ' ' || l.model as laptop_name,
      p.full_name as student_name,
      p.email as student_email,
      p.restriction_status as student_status
    from public.borrow_requests r
    join public.laptops l on l.id = r.laptop_id
    join public.profiles p on p.id = r.student_id
    where r.status in ('handed_over', 'overdue')
      and r.owner_confirmed_return = false
      and r.due_at is not null
      and r.due_at < now()
  loop
    v_due_str := to_char(rec.due_at, 'Mon DD, YYYY');

    if rec.status <> 'overdue' then
      update public.borrow_requests
      set status = 'overdue'
      where id = rec.request_id;
    end if;

    if rec.student_status is distinct from 'permanently_blocked' then
      insert into public.restrictions (
        user_id,
        issued_by,
        severity,
        status_applied,
        reason,
        expires_at,
        is_active
      )
      values (
        rec.student_id,
        null,
        'critical',
        'permanently_blocked',
        format(
          'Laptop %s was not returned to the donor by the due date (%s). Your account is blocked until the donor confirms return or an admin unblocks it.',
          rec.laptop_name,
          v_due_str
        ),
        null,
        true
      );

      insert into public.notifications (user_id, title, message, type, link)
      values (
        rec.student_id,
        'Account Blocked: Overdue Laptop Return',
        format(
          'Your borrowed %s was due on %s and has not been confirmed returned by the donor. Your account is now blocked until return is confirmed.',
          rec.laptop_name,
          v_due_str
        ),
        'restriction',
        '/restrictions'
      );

      insert into public.notifications (user_id, title, message, type, link)
      values (
        rec.owner_id,
        'Borrower Account Blocked (Overdue)',
        format(
          '%s has not returned your %s (due %s). Their account has been automatically blocked and admins were notified.',
          coalesce(rec.student_name, rec.student_email),
          rec.laptop_name,
          v_due_str
        ),
        'return_reminder',
        '/dashboard/donor'
      );

      for adm in select id from public.profiles where role = 'admin'
      loop
        insert into public.notifications (user_id, title, message, type, link)
        values (
          adm.id,
          'OVERDUE & BLOCKED: ' || rec.laptop_name,
          format(
            '%s (%s) missed the %s return deadline for %s. Their account has been automatically blocked.',
            coalesce(rec.student_name, 'Student'),
            rec.student_email,
            v_due_str,
            rec.laptop_name
          ),
          'admin_alert',
          '/admin'
        );
      end loop;

      v_count := v_count + 1;
    end if;
  end loop;

  -- 2. Return warning 2 days BEFORE due date -> notify student & update admins
  for rec in
    select
      r.id as request_id,
      r.student_id,
      r.due_at,
      l.brand || ' ' || l.model as laptop_name,
      p.full_name as student_name,
      p.email as student_email
    from public.borrow_requests r
    join public.laptops l on l.id = r.laptop_id
    join public.profiles p on p.id = r.student_id
    where r.status = 'handed_over'
      and r.owner_confirmed_return = false
      and r.due_at is not null
      and r.due_at >= now()
      and r.due_at <= now() + interval '2 days'
      and not exists (
        select 1
        from public.notifications n
        where n.user_id = r.student_id
          and n.type = 'return_reminder'
          and n.created_at > now() - interval '24 hours'
          and n.message like '%' || l.brand || ' ' || l.model || '%'
      )
  loop
    v_due_str := to_char(rec.due_at, 'Mon DD, YYYY');

    insert into public.notifications (user_id, title, message, type, link)
    values (
      rec.student_id,
      'Return Warning: 2 Days Remaining',
      format(
        'WARNING: Your borrowed %s is due on %s (within 2 days). Please return it to the donor before the deadline to avoid your account being blocked automatically.',
        rec.laptop_name,
        v_due_str
      ),
      'return_reminder',
      '/dashboard/student'
    );

    for adm in select id from public.profiles where role = 'admin'
    loop
      insert into public.notifications (user_id, title, message, type, link)
      values (
        adm.id,
        '2-Day Return Warning Sent',
        format(
          '%s (%s) must return %s by %s. Warning sent to student.',
          coalesce(rec.student_name, 'Student'),
          rec.student_email,
          rec.laptop_name,
          v_due_str
        ),
        'admin_alert',
        '/admin'
      );
    end loop;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.process_return_reminders() from public, anon;
grant execute on function public.process_return_reminders() to authenticated, service_role;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule('device-bridge-overdue-check')
  where exists (select 1 from cron.job where jobname = 'device-bridge-overdue-check');
  perform cron.schedule(
    'device-bridge-overdue-check',
    '0 * * * *',
    $cron$select public.process_return_reminders();$cron$
  );
exception
  when others then
    raise notice 'pg_cron scheduling skipped: %', sqlerrm;
end;
$$;
