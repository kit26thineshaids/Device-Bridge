-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0006 Faculty Staff ID Card Verification
-- Adds staff_id_card_path column on profiles and private staff-id-cards bucket.
-- ============================================================

alter table public.profiles
  add column if not exists staff_id_card_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'staff-id-cards',
  'staff-id-cards',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists "staff_id_cards_owner_or_admin_read" on storage.objects;
create policy "staff_id_cards_owner_or_admin_read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'staff-id-cards'
    and (
      (select auth.uid())::text = (storage.foldername(name))[1]
      or public.is_admin()
    )
  );

drop policy if exists "staff_id_cards_owner_upload" on storage.objects;
create policy "staff_id_cards_owner_upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'staff-id-cards'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "staff_id_cards_owner_or_admin_delete" on storage.objects;
create policy "staff_id_cards_owner_or_admin_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'staff-id-cards'
    and (
      (select auth.uid())::text = (storage.foldername(name))[1]
      or public.is_admin()
    )
  );
