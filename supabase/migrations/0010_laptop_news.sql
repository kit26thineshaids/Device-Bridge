-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0010 Laptop Today News Table
-- Stores real-world laptop news analyzed by the AI News Bot.
-- ============================================================

create table if not exists public.laptop_news (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null,
  ai_analysis text not null,
  source_name text not null,
  source_url text not null unique,
  category text not null default 'general' check (
    category in ('launch', 'student_tech', 'sustainability', 'price_drop', 'security', 'general')
  ),
  published_at timestamptz not null default now(),
  fetched_at timestamptz not null default now(),
  image_url text
);

create index if not exists idx_laptop_news_published on public.laptop_news(published_at desc);

alter table public.laptop_news enable row level security;

drop policy if exists "laptop_news_public_read" on public.laptop_news;
create policy "laptop_news_public_read"
  on public.laptop_news for select
  to anon, authenticated
  using (true);

drop policy if exists "laptop_news_admin_write" on public.laptop_news;
create policy "laptop_news_admin_write"
  on public.laptop_news for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
