-- FareTarget Phase 3: Persistent Visitor ID, One-Way IP Hash & Cloudflare City Telemetry
-- Apply in Supabase SQL Editor after 001_search_analytics.sql

-- 1. Add privacy-safe visitor & location telemetry columns
alter table public.search_logs
  add column if not exists visitor_id text not null default '',
  add column if not exists ip_hash text not null default '',
  add column if not exists user_city text not null default '',
  add column if not exists user_region text not null default '';

alter table public.search_type_events
  add column if not exists visitor_id text not null default '',
  add column if not exists ip_hash text not null default '',
  add column if not exists user_city text not null default '',
  add column if not exists user_region text not null default '';

alter table public.affiliate_clicks
  add column if not exists visitor_id text not null default '',
  add column if not exists ip_hash text not null default '',
  add column if not exists user_city text not null default '',
  add column if not exists user_region text not null default '';

-- 2. Indexes for returning-visitor and geo analytics
create index if not exists idx_search_logs_visitor_created
  on public.search_logs (visitor_id, created_at desc);

create index if not exists idx_search_logs_ip_hash_created
  on public.search_logs (ip_hash, created_at desc);

create index if not exists idx_search_type_events_visitor
  on public.search_type_events (visitor_id, created_at desc);

create index if not exists idx_affiliate_clicks_visitor
  on public.affiliate_clicks (visitor_id, created_at desc);

-- 3. Views for returning visitors & geographic traffic breakdown
drop view if exists public.v_returning_visitors;
create view public.v_returning_visitors as
select
  visitor_id,
  count(*) as total_searches,
  count(distinct session_id) as total_sessions,
  count(distinct ip_hash) filter (where ip_hash <> '') as distinct_ip_hashes,
  max(country_code) as latest_country,
  max(user_city) as latest_city,
  max(device_type) as latest_device,
  min(created_at) as first_seen_at,
  max(created_at) as last_seen_at
from public.search_logs
where visitor_id <> ''
group by visitor_id
order by total_searches desc, last_seen_at desc;

drop view if exists public.v_traffic_by_location;
create view public.v_traffic_by_location as
select
  coalesce(nullif(country_code, ''), 'UNKNOWN') as country_code,
  coalesce(nullif(user_city, ''), 'Unknown') as user_city,
  coalesce(nullif(device_type, ''), 'desktop') as device_type,
  count(*) as total_searches,
  count(distinct visitor_id) filter (where visitor_id <> '') as unique_visitors,
  round(avg(cheapest_price)) as avg_cheapest_price_thb,
  max(created_at) as last_seen_at
from public.search_logs
group by
  coalesce(nullif(country_code, ''), 'UNKNOWN'),
  coalesce(nullif(user_city, ''), 'Unknown'),
  coalesce(nullif(device_type, ''), 'desktop')
order by total_searches desc;

-- 4. Grant view access to service_role
grant select on table
  public.v_returning_visitors,
  public.v_traffic_by_location
to service_role;
