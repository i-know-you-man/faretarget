-- FareTarget Phase 3: Facebook Auto-Post & Group Reply Copilot Schema
-- Run this migration in Supabase SQL Editor after 006_bilingual_blog.sql

create table if not exists public.social_post_queue (
  id uuid primary key default gen_random_uuid(),
  pillar text not null default 'daily_deal'
    check (pillar in ('daily_deal', 'split_hack', 'airport_compare', 'travel_news', 'group_reply')),
  status text not null default 'pending_review'
    check (status in ('draft', 'pending_review', 'approved', 'published', 'failed')),
  title text not null default '',
  origin text not null default 'BKK,DMK',
  dest text not null default '',
  dep_date text null,
  ret_date text null,
  lowest_price_thb integer null,
  airline_summary text not null default '',
  share_code text not null default '',
  blog_post_id uuid null references public.blog_posts(id) on delete set null,
  image_url text not null default '',
  caption_text text not null default '',
  first_comment_text text not null default '',
  fb_page_id text not null default '',
  fb_post_id text not null default '',
  fb_comment_id text not null default '',
  error_message text not null default '',
  published_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_social_post_queue_status_created
  on public.social_post_queue (status, created_at desc);

alter table public.social_post_queue enable row level security;
