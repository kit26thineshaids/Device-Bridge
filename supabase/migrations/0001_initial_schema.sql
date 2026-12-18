-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0001 Initial Schema
-- Team: DEVICE BRIDGE TEAM | Department: CSE & AIDS
-- Supports SDG 10 (Reduced Inequalities) & SDG 12 (Responsible Consumption)
-- ============================================================

create extension if not exists "pgcrypto";

-- Enums
create type public.user_role as enum ('student', 'donor', 'faculty_senior', 'admin');
create type public.laptop_condition as enum ('like_new', 'good', 'fair', 'needs_minor_repair');
create type public.listing_type as enum ('lending', 'donation');
create type public.listing_status as enum (
  'pending_review',
  'available',
  'reserved',
  'borrowed',
  'donated',
  'rejected',
  'removed'
);
create type public.request_status as enum (
  'pending',
  'approved',
  'rejected',
  'handed_over',
  'return_pending',
  'returned',
  'cancelled',
  'overdue'
);
create type public.violation_severity as enum ('low', 'medium', 'high', 'critical');
create type public.restriction_status as enum (
  'active',
  'warned',
  'temporarily_restricted',
  'suspended',
  'permanently_blocked'
);
create type public.appeal_status as enum ('pending', 'approved', 'rejected');
create type public.report_status as enum ('open', 'investigating', 'resolved', 'dismissed');

-- Updated_at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  role public.user_role not null default 'student',
  department text,
  institution text,
  student_id text,
  phone text,
  bio text,
  is_verified boolean not null default false,
  restriction_status public.restriction_status not null default 'active',
  restriction_reason text,
  restricted_until timestamptz,
  warning_count integer not null default 0 check (warning_count >= 0),
  e2ee_public_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_profiles_role on public.profiles(role);
create index idx_profiles_restriction on public.profiles(restriction_status);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2. Laptops
create table public.laptops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 3 and char_length(title) <= 140),
  brand text not null check (char_length(trim(brand)) >= 2),
  model text not null check (char_length(trim(model)) >= 1),
  processor text not null,
  ram_gb integer not null check (ram_gb > 0 and ram_gb <= 512),
  storage_gb integer not null check (storage_gb > 0 and storage_gb <= 16384),
  storage_type text not null default 'SSD' check (storage_type in ('SSD', 'HDD', 'NVMe')),
  condition public.laptop_condition not null,
  listing_type public.listing_type not null,
  status public.listing_status not null default 'pending_review',
  description text not null check (char_length(trim(description)) >= 10),
  image_path text,
  max_borrow_days integer not null default 90 check (max_borrow_days >= 0 and max_borrow_days <= 365),
  location text,
  moderation_status text not null default 'pending' check (moderation_status in ('pending', 'approved', 'flagged')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_laptops_owner on public.laptops(owner_id);
create index idx_laptops_status on public.laptops(status);
create index idx_laptops_type_cond on public.laptops(listing_type, condition);
create index idx_laptops_ram on public.laptops(ram_gb);

create trigger trg_laptops_updated_at
  before update on public.laptops
  for each row execute function public.set_updated_at();

-- 3. Borrow Requests
create table public.borrow_requests (
  id uuid primary key default gen_random_uuid(),
  laptop_id uuid not null references public.laptops(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  purpose text not null check (char_length(trim(purpose)) >= 10),
  course_or_need text not null check (char_length(trim(course_or_need)) >= 2),
  requested_days integer not null default 60 check (requested_days >= 0 and requested_days <= 365),
  status public.request_status not null default 'pending',
  decision_note text,
  handover_at timestamptz,
  due_at timestamptz,
  returned_at timestamptz,
  student_confirmed_return boolean not null default false,
  owner_confirmed_return boolean not null default false,
  encrypted_handover_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_different_parties check (student_id <> owner_id)
);

create index idx_requests_student on public.borrow_requests(student_id);
create index idx_requests_owner on public.borrow_requests(owner_id);
create index idx_requests_laptop on public.borrow_requests(laptop_id);
create index idx_requests_status on public.borrow_requests(status);
create index idx_requests_due_at on public.borrow_requests(due_at);

create trigger trg_borrow_requests_updated_at
  before update on public.borrow_requests
  for each row execute function public.set_updated_at();

-- 4. Borrowing History (immutable audit log)
create table public.borrowing_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.borrow_requests(id) on delete cascade,
  laptop_id uuid not null references public.laptops(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null,
  notes text,
  created_at timestamptz not null default now()
);

create index idx_history_request on public.borrowing_history(request_id);
create index idx_history_student on public.borrowing_history(student_id);

-- 5. E2EE Handover Messages (ciphertext stored server-side)
create table public.handover_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.borrow_requests(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  sender_public_key text not null,
  is_e2ee boolean not null default true,
  created_at timestamptz not null default now()
);

create index idx_handover_messages_req on public.handover_messages(request_id, created_at);

-- 6. Notifications (Realtime enabled)
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null check (
    type in (
      'request_new',
      'request_approved',
      'request_rejected',
      'handover',
      'return_reminder',
      'return_confirmed',
      'warning',
      'restriction',
      'appeal_decision',
      'admin_alert'
    )
  ),
  is_read boolean not null default false,
  link text,
  created_at timestamptz not null default now()
);

create index idx_notifications_user_read on public.notifications(user_id, is_read, created_at desc);

alter publication supabase_realtime add table public.notifications;

-- 7. AI Moderation Logs
create table public.moderation_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  content_type text not null check (content_type in ('listing', 'image', 'request', 'report', 'appeal', 'chat')),
  content_ref text,
  content_preview text not null,
  flagged boolean not null default false,
  category text not null default 'safe',
  confidence numeric(4,3) not null default 0 check (confidence >= 0 and confidence <= 1),
  severity public.violation_severity not null default 'low',
  model_output jsonb not null default '{}'::jsonb,
  admin_reviewed boolean not null default false,
  admin_decision text not null default 'pending' check (admin_decision in ('pending', 'confirmed', 'overturned')),
  created_at timestamptz not null default now()
);

create index idx_moderation_flagged on public.moderation_logs(flagged, admin_reviewed, created_at desc);
create index idx_moderation_user on public.moderation_logs(user_id);

-- 8. Restrictions
create table public.restrictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  issued_by uuid references public.profiles(id) on delete set null,
  severity public.violation_severity not null,
  status_applied public.restriction_status not null,
  reason text not null,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index idx_restrictions_user on public.restrictions(user_id, is_active);

-- 9. Appeals
create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  restriction_id uuid references public.restrictions(id) on delete set null,
  reason text not null check (char_length(trim(reason)) >= 15),
  evidence text,
  status public.appeal_status not null default 'pending',
  admin_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_appeals_user_status on public.appeals(user_id, status);

-- 10. Reports & Complaints
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_user_id uuid references public.profiles(id) on delete set null,
  laptop_id uuid references public.laptops(id) on delete set null,
  category text not null,
  description text not null check (char_length(trim(description)) >= 10),
  status public.report_status not null default 'open',
  admin_note text,
  created_at timestamptz not null default now()
);

create index idx_reports_status on public.reports(status, created_at desc);
