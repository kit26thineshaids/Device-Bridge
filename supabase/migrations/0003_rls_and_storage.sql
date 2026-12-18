-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0003 RLS Policies & Private Storage
-- ============================================================

-- Helper functions
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_user_writable(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = uid
      and restriction_status in ('active', 'warned')
  );
$$;

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.laptops enable row level security;
alter table public.borrow_requests enable row level security;
alter table public.borrowing_history enable row level security;
alter table public.handover_messages enable row level security;
alter table public.notifications enable row level security;
alter table public.moderation_logs enable row level security;
alter table public.restrictions enable row level security;
alter table public.appeals enable row level security;
alter table public.reports enable row level security;

-- PROFILES
create policy "profiles_select_self_or_admin_or_verified_owner"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.is_admin()
    or role in ('donor', 'faculty_senior')
  );

create policy "profiles_update_self_or_admin"
  on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- LAPTOPS
create policy "laptops_select_available_or_owner_or_admin"
  on public.laptops for select
  using (
    (status = 'available' and moderation_status = 'approved')
    or owner_id = auth.uid()
    or public.is_admin()
  );

create policy "laptops_insert_donor_faculty_active"
  on public.laptops for insert
  with check (
    owner_id = auth.uid()
    and public.current_user_role() in ('donor', 'faculty_senior', 'admin')
    and public.is_user_writable(auth.uid())
  );

create policy "laptops_update_owner_active_or_admin"
  on public.laptops for update
  using (
    (owner_id = auth.uid() and public.is_user_writable(auth.uid()))
    or public.is_admin()
  )
  with check (
    (owner_id = auth.uid() and public.is_user_writable(auth.uid()))
    or public.is_admin()
  );

create policy "laptops_delete_owner_or_admin"
  on public.laptops for delete
  using (
    (owner_id = auth.uid() and public.is_user_writable(auth.uid()))
    or public.is_admin()
  );

-- BORROW REQUESTS
create policy "requests_select_involved_or_admin"
  on public.borrow_requests for select
  using (
    student_id = auth.uid()
    or owner_id = auth.uid()
    or public.is_admin()
  );

create policy "requests_insert_student_active"
  on public.borrow_requests for insert
  with check (
    student_id = auth.uid()
    and public.current_user_role() = 'student'
    and public.is_user_writable(auth.uid())
  );

create policy "requests_update_parties_active_or_admin"
  on public.borrow_requests for update
  using (
    public.is_admin()
    or ((student_id = auth.uid() or owner_id = auth.uid()) and public.is_user_writable(auth.uid()))
  )
  with check (
    public.is_admin()
    or ((student_id = auth.uid() or owner_id = auth.uid()) and public.is_user_writable(auth.uid()))
  );

-- BORROWING HISTORY
create policy "history_select_parties_or_admin"
  on public.borrowing_history for select
  using (
    student_id = auth.uid()
    or owner_id = auth.uid()
    or public.is_admin()
  );

-- HANDOVER MESSAGES (E2EE)
create policy "handover_messages_select_participants_or_admin"
  on public.handover_messages for select
  using (
    sender_id = auth.uid()
    or recipient_id = auth.uid()
    or public.is_admin()
  );

create policy "handover_messages_insert_participant_active"
  on public.handover_messages for insert
  with check (
    sender_id = auth.uid()
    and public.is_user_writable(auth.uid())
    and exists (
      select 1 from public.borrow_requests r
      where r.id = request_id
        and r.status in ('approved', 'handed_over', 'return_pending', 'overdue')
        and (r.student_id = auth.uid() or r.owner_id = auth.uid())
    )
  );

-- NOTIFICATIONS
create policy "notifications_select_own_or_admin"
  on public.notifications for select
  using (user_id = auth.uid() or public.is_admin());

create policy "notifications_update_own_read"
  on public.notifications for update
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- MODERATION LOGS (Admin only)
create policy "moderation_logs_admin_only"
  on public.moderation_logs for all
  using (public.is_admin())
  with check (public.is_admin());

-- RESTRICTIONS
create policy "restrictions_select_own_or_admin"
  on public.restrictions for select
  using (user_id = auth.uid() or public.is_admin());

create policy "restrictions_admin_write"
  on public.restrictions for all
  using (public.is_admin())
  with check (public.is_admin());

-- APPEALS (restricted users MUST be able to submit & view their appeals)
create policy "appeals_select_own_or_admin"
  on public.appeals for select
  using (user_id = auth.uid() or public.is_admin());

create policy "appeals_insert_own"
  on public.appeals for insert
  with check (user_id = auth.uid());

create policy "appeals_update_admin_only"
  on public.appeals for update
  using (public.is_admin())
  with check (public.is_admin());

-- REPORTS
create policy "reports_select_own_or_admin"
  on public.reports for select
  using (reporter_id = auth.uid() or public.is_admin());

create policy "reports_insert_active_user"
  on public.reports for insert
  with check (reporter_id = auth.uid() and public.is_user_writable(auth.uid()));

create policy "reports_update_admin_only"
  on public.reports for update
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================
-- PRIVATE STORAGE BUCKET FOR LAPTOP IMAGES
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'laptop-images',
  'laptop-images',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Per-user folder isolation: <user_id>/<filename>
create policy "laptop_images_authenticated_read"
  on storage.objects for select
  using (
    bucket_id = 'laptop-images'
    and (
      auth.role() = 'authenticated'
      or public.is_admin()
    )
  );

create policy "laptop_images_owner_upload"
  on storage.objects for insert
  with check (
    bucket_id = 'laptop-images'
    and auth.uid()::text = (storage.foldername(name))[1]
    and public.is_user_writable(auth.uid())
  );

create policy "laptop_images_owner_delete"
  on storage.objects for delete
  using (
    bucket_id = 'laptop-images'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.is_admin()
    )
  );
