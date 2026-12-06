-- FareTarget Phase 4: Email Subscribers (3-Minute Idle Deal-Alert Modal)
-- Apply in Supabase SQL Editor after 001_search_analytics.sql

create table if not exists public.email_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  email_domain text not null default '',
  status text not null default 'active',
  lang text not null default 'th',
  source_path text not null default '/',
  visitor_id text not null default '',
  ip_hash text not null default '',
  country_code text not null default '',
  user_city text not null default '',
  device_type text not null default '',
  subscribe_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_email_subscribers_created_at
  on public.email_subscribers (created_at desc);

create index if not exists idx_email_subscribers_ip_hash_created
  on public.email_subscribers (ip_hash, created_at desc);

create index if not exists idx_email_subscribers_status_created
  on public.email_subscribers (status, created_at desc);

-- Protect subscriber PII: only service_role (server API) can read/write
alter table public.email_subscribers enable row level security;

revoke all on table public.email_subscribers from anon, authenticated;
grant all on table public.email_subscribers to service_role;

-- Daily subscriber signup summary view (Bangkok time)
drop view if exists public.v_daily_subscribers;
create view public.v_daily_subscribers as
select
  (created_at at time zone 'Asia/Bangkok')::date as bkk_date,
  count(*) as total_subscribers,
  count(*) filter (where status = 'active') as active_subscribers,
  count(*) filter (where lang = 'th') as th_subscribers,
  count(*) filter (where lang = 'en') as en_subscribers
from public.email_subscribers
group by (created_at at time zone 'Asia/Bangkok')::date
order by bkk_date desc;

grant select on table public.v_daily_subscribers to service_role;
