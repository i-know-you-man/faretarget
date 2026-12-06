-- FareTarget Phase 3.5: Dynamic Facebook Auto-Post Schedule Rules
-- Run this migration in Supabase SQL Editor after 007_facebook_social_queue.sql

create table if not exists public.social_schedule_rules (
  id uuid primary key default gen_random_uuid(),
  label text not null default '',
  enabled boolean not null default true,
  -- -1 = Everyday, 0 = Sunday, 1 = Monday, ..., 6 = Saturday (Asia/Bangkok)
  day_of_week integer not null default -1
    check (day_of_week >= -1 and day_of_week <= 6),
  -- 24-hour HH:MM format in Asia/Bangkok (e.g. '09:00', '15:00', '16:30')
  post_time text not null default '09:00',
  pillar text not null default 'daily_deal'
    check (pillar in ('daily_deal', 'split_hack', 'airport_compare')),
  origin text not null default 'BKK,DMK',
  -- Empty string '' means auto-pick a popular route with anti-repeat cooldown
  dest text not null default '',
  cooldown_days integer not null default 7
    check (cooldown_days >= 0 and cooldown_days <= 60),
  auto_publish boolean not null default true,
  -- YYYY-MM-DD in Asia/Bangkok to guarantee at most 1 run per day per rule
  last_run_date text null,
  last_run_at timestamptz null,
  last_status text not null default '',
  last_post_id text not null default '',
  last_error text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_social_schedule_rules_enabled_day_time
  on public.social_schedule_rules (enabled, day_of_week, post_time);

alter table public.social_schedule_rules enable row level security;

grant all on table public.social_schedule_rules to service_role;
