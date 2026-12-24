-- ============================================================
-- DEVICE BRIDGE PLATFORM - 0014 Bio Today News Table
-- Stores real-world biology & medical tech news analyzed by the AI Bot.
-- ============================================================

create table if not exists public.bio_news (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null,
  ai_analysis text not null,
  source_name text not null,
  source_url text not null unique,
  category text not null default 'general' check (
    category in ('genetics', 'medicine', 'neuroscience', 'biotech', 'ecology', 'general')
  ),
  published_at timestamptz not null default now(),
  fetched_at timestamptz not null default now(),
  image_url text
);

create index if not exists idx_bio_news_published on public.bio_news(published_at desc);

alter table public.bio_news enable row level security;

drop policy if exists "bio_news_public_read" on public.bio_news;
create policy "bio_news_public_read"
  on public.bio_news for select
  to anon, authenticated
  using (true);

drop policy if exists "bio_news_admin_write" on public.bio_news;
create policy "bio_news_admin_write"
  on public.bio_news for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
