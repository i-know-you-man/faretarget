-- FareTarget Blog Automation Schema (Phase 2)
-- Run this migration in Supabase SQL Editor after 002_blog_cms.sql

alter table public.blog_posts
  add column if not exists infographic_json jsonb not null default 'null'::jsonb,
  add column if not exists ai_provider text not null default '';

create table if not exists public.blog_topic_queue (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  target_slug text not null default '',
  category text not null default 'guides',
  origin text not null default 'BKK,DMK',
  dest text not null default '',
  reference_urls text[] not null default '{}',
  extra_instructions text not null default '',
  priority integer not null default 10,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'completed', 'failed')),
  generate_infographic boolean not null default true,
  generate_ai_cover boolean not null default true,
  generated_post_id uuid null references public.blog_posts(id) on delete set null,
  ai_provider text not null default '',
  error_message text not null default '',
  last_run_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_blog_topic_queue_status_priority
  on public.blog_topic_queue (status, priority desc, created_at asc);

alter table public.blog_topic_queue enable row level security;
