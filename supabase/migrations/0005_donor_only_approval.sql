-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0005 Donor-Only Listings & Admin Approval
-- Only accounts with role = 'donor' can insert laptops.
-- Every new listing starts as pending_review / pending until an admin approves it.
-- ============================================================

drop policy if exists "laptops_insert_donor_faculty_active" on public.laptops;
drop policy if exists "laptops_insert_donor_only_active" on public.laptops;

create policy "laptops_insert_donor_only_active"
  on public.laptops for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and public.current_user_role() = 'donor'
    and status = 'pending_review'
    and moderation_status = 'pending'
    and public.is_user_writable((select auth.uid()))
  );

drop policy if exists "laptops_update_owner_active_or_admin" on public.laptops;

create policy "laptops_update_owner_active_or_admin"
  on public.laptops for update
  to authenticated
  using (
    (owner_id = (select auth.uid()) and public.is_user_writable((select auth.uid())))
    or public.is_admin()
  )
  with check (
    public.is_admin()
    or (
      owner_id = (select auth.uid())
      and public.current_user_role() = 'donor'
      and public.is_user_writable((select auth.uid()))
      and status in ('pending_review', 'removed')
      and moderation_status in ('pending', 'flagged')
    )
  );
