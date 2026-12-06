-- FareTarget Phase 1: Blog CMS Schema + Admin Approval Queue
-- Apply in Supabase SQL Editor when moving from localhost store to persistent production DB.

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  status text not null default 'draft'
    check (status in ('draft', 'pending_review', 'published', 'archived')),
  lang text not null default 'th' check (lang in ('th', 'en')),
  h1 text not null,
  meta_title text not null,
  meta_description text not null default '',
  excerpt text not null default '',
  cover_image_url text not null default '',
  cover_image_alt text not null default '',
  category text not null default 'guides',
  tags text[] not null default '{}',
  content_markdown text not null default '',
  faqs_json jsonb not null default '[]'::jsonb,
  references_json jsonb not null default '[]'::jsonb,
  cta_origin text not null default 'BKK,DMK',
  cta_dest text not null default '',
  cta_label text not null default '',
  ai_generated boolean not null default false,
  admin_notes text not null default '',
  author_name text not null default 'FareTarget Editorial',
  reading_minutes integer not null default 4,
  published_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_blog_posts_status_pub
  on public.blog_posts (status, published_at desc);

create index if not exists idx_blog_posts_category
  on public.blog_posts (category, published_at desc);

alter table public.blog_posts enable row level security;

drop policy if exists "Public can read published blog posts" on public.blog_posts;
create policy "Public can read published blog posts"
  on public.blog_posts
  for select
  using (status = 'published');

-- Optional: Create public Supabase Storage bucket `blog-media` for blog images & infographics
insert into storage.buckets (id, name, public)
values ('blog-media', 'blog-media', true)
on conflict (id) do nothing;
