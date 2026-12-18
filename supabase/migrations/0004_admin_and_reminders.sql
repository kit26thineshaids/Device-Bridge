-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0004 Return Reminders & Admin Helper
-- ============================================================

-- Marks overdue requests and generates return reminder notifications.
-- Can be scheduled via pg_cron or called by /api/cron/return-reminders.
create or replace function public.process_return_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  sent_count integer := 0;
begin
  -- 1. Mark past-due handed_over requests as overdue
  update public.borrow_requests
  set status = 'overdue'
  where status = 'handed_over'
    and due_at is not null
    and due_at < now();

  -- 2. Notify students with laptops due in <= 3 days or already overdue
  for rec in
    select
      r.id as request_id,
      r.student_id,
      r.due_at,
      r.status,
      l.brand || ' ' || l.model as laptop_name
    from public.borrow_requests r
    join public.laptops l on l.id = r.laptop_id
    where r.status in ('handed_over', 'overdue')
      and r.due_at is not null
      and r.due_at <= now() + interval '3 days'
      and not exists (
        select 1
        from public.notifications n
        where n.user_id = r.student_id
          and n.type = 'return_reminder'
          and n.created_at > now() - interval '24 hours'
          and n.link = '/dashboard/student'
      )
  loop
    insert into public.notifications (user_id, title, message, type, link)
    values (
      rec.student_id,
      case when rec.status = 'overdue' then 'Laptop Return Overdue' else 'Upcoming Laptop Return Reminder' end,
      case
        when rec.status = 'overdue' then
          format('Your borrowed %s was due on %s. Please confirm return immediately.', rec.laptop_name, to_char(rec.due_at, 'Mon DD, YYYY'))
        else
          format('Your borrowed %s is due on %s. Please prepare to hand it back.', rec.laptop_name, to_char(rec.due_at, 'Mon DD, YYYY'))
      end,
      'return_reminder',
      '/dashboard/student'
    );
    sent_count := sent_count + 1;
  end loop;

  return sent_count;
end;
$$;

-- To promote the FIRST admin user after they sign up via Supabase Auth, run in SQL Editor:
-- update public.profiles
-- set role = 'admin', is_verified = true
-- where email = 'admin@devicebridge.edu';
