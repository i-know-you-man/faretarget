-- FareTarget Option B: Smart Deal Alert Email Subscribers
-- Backward-compatible with 005_email_subscribers.sql

create table if not exists public.email_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  email_domain text not null default '',
  preferred_region text not null default 'all',
  source_page text not null default 'home',
  source_path text not null default '/',
  locale text not null default 'th',
  lang text not null default 'th',
  utm_source text,
  utm_medium text,
  utm_campaign text,
  status text not null default 'active',
  visitor_id text not null default '',
  ip_hash text not null default '',
  country_code text not null default '',
  user_city text not null default '',
  device_type text not null default '',
  subscribe_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Upgrade existing table created by 005_email_subscribers.sql if already present
alter table public.email_subscribers
  add column if not exists preferred_region text not null default 'all',
  add column if not exists source_page text not null default 'home',
  add column if not exists locale text not null default 'th',
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text;

-- Backfill locale from lang for existing rows where locale is default
update public.email_subscribers
set locale = lang
where lang in ('th', 'en') and locale <> lang;

create index if not exists idx_email_subscribers_region_status
  on public.email_subscribers (preferred_region, status);

create index if not exists idx_email_subscribers_source_page_created
  on public.email_subscribers (source_page, created_at desc);

-- Protect subscriber PII: only service_role (server API) can read/write
alter table public.email_subscribers enable row level security;

revoke all on table public.email_subscribers from anon, authenticated;
grant all on table public.email_subscribers to service_role;
