-- FareTarget Phase 3.6: Blog-to-Facebook Scheduled Queue Columns
-- Run this migration in Supabase SQL Editor after 008_social_schedule_rules.sql

alter table public.social_post_queue
  add column if not exists post_type text not null default 'daily_deal'
    check (post_type in ('daily_deal', 'blog_article'));

alter table public.social_post_queue
  add column if not exists scheduled_for timestamptz null;

create index if not exists idx_social_post_queue_status_scheduled
  on public.social_post_queue (status, scheduled_for asc)
  where scheduled_for is not null;

create index if not exists idx_social_post_queue_blog_post
  on public.social_post_queue (blog_post_id, created_at desc)
  where blog_post_id is not null;
