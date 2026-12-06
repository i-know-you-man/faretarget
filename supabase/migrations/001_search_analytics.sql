-- FareTarget Phase 1: Search Execution, Typeahead Intent & Affiliate Click Analytics
-- Apply in Supabase SQL Editor BEFORE (or alongside) 002_blog_cms.sql

-- 1. Search Execution Logs (บันทึกทุกครั้งที่มีการกดค้นหาตั๋วเครื่องบิน)
create table if not exists public.search_logs (
  id uuid primary key default gen_random_uuid(),
  session_id text not null default 'web',
  lang text not null default 'th',
  currency text not null default 'THB',
  trip_type text not null default 'One-way',
  origins_raw text not null default '',
  dest_query_raw text not null default '',
  route_rows_json jsonb not null default '[]'::jsonb,
  dep_date date null,
  ret_date date null,
  lead_time_days integer null,
  smart_plus_days integer not null default 0,
  adults integer not null default 1,
  children integer not null default 0,
  stop_filter text not null default 'All Flights',
  found_count integer not null default 0,
  no_direct_count integer not null default 0,
  failed_count integer not null default 0,
  cheapest_route text null,
  cheapest_price numeric null,
  cheapest_airline text null,
  cheapest_day_offset integer null,
  provider text not null default 'demo',
  cache_hit boolean not null default false,
  scan_duration_sec numeric not null default 0,
  country_code text not null default '',
  device_type text not null default '',
  trigger_source text not null default 'manual',
  utm_source text not null default '',
  utm_medium text not null default '',
  utm_campaign text not null default '',
  created_at timestamptz not null default now()
);

alter table public.search_logs
  add column if not exists session_id text not null default 'web',
  add column if not exists lang text not null default 'th',
  add column if not exists currency text not null default 'THB',
  add column if not exists trip_type text not null default 'One-way',
  add column if not exists origins_raw text not null default '',
  add column if not exists dest_query_raw text not null default '',
  add column if not exists route_rows_json jsonb not null default '[]'::jsonb,
  add column if not exists dep_date date null,
  add column if not exists ret_date date null,
  add column if not exists lead_time_days integer null,
  add column if not exists smart_plus_days integer not null default 0,
  add column if not exists adults integer not null default 1,
  add column if not exists children integer not null default 0,
  add column if not exists stop_filter text not null default 'All Flights',
  add column if not exists found_count integer not null default 0,
  add column if not exists no_direct_count integer not null default 0,
  add column if not exists failed_count integer not null default 0,
  add column if not exists cheapest_route text null,
  add column if not exists cheapest_price numeric null,
  add column if not exists cheapest_airline text null,
  add column if not exists cheapest_day_offset integer null,
  add column if not exists provider text not null default 'demo',
  add column if not exists cache_hit boolean not null default false,
  add column if not exists scan_duration_sec numeric not null default 0,
  add column if not exists country_code text not null default '',
  add column if not exists device_type text not null default '',
  add column if not exists trigger_source text not null default 'manual',
  add column if not exists utm_source text not null default '',
  add column if not exists utm_medium text not null default '',
  add column if not exists utm_campaign text not null default '',
  add column if not exists created_at timestamptz not null default now();

create index if not exists idx_search_logs_created_at
  on public.search_logs (created_at desc);

create index if not exists idx_search_logs_dest_created
  on public.search_logs (dest_query_raw, created_at desc);

create index if not exists idx_search_logs_session
  on public.search_logs (session_id, created_at desc);

-- 2. Search Results & Shareable Deals (ผลลัพธ์ราคาตั๋วแต่ละเที่ยวบินและ share_code สำหรับ /d/[code])
create table if not exists public.search_results (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.search_logs(id) on delete cascade,
  share_code text unique not null,
  rank integer null,
  status text not null default 'Priced',
  origin_iata text not null,
  dest_iata text not null,
  city_name text not null default '',
  country_name text not null default '',
  dep_date date not null,
  ret_date date null,
  day_offset integer not null default 0,
  stops_label text not null default '',
  price_per_pax numeric null,
  family_total_price numeric null,
  outbound_price numeric null,
  return_price numeric null,
  bundled_price numeric null,
  airline_summary text not null default '',
  times_summary text not null default '',
  skyscanner_url text not null default '',
  google_flights_url text not null default '',
  aviasales_url text not null default '',
  share_clicks integer not null default 0,
  affiliate_clicks integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.search_results
  add column if not exists share_code text,
  add column if not exists rank integer null,
  add column if not exists status text not null default 'Priced',
  add column if not exists origin_iata text not null default '',
  add column if not exists dest_iata text not null default '',
  add column if not exists city_name text not null default '',
  add column if not exists country_name text not null default '',
  add column if not exists dep_date date null,
  add column if not exists ret_date date null,
  add column if not exists day_offset integer not null default 0,
  add column if not exists stops_label text not null default '',
  add column if not exists price_per_pax numeric null,
  add column if not exists family_total_price numeric null,
  add column if not exists outbound_price numeric null,
  add column if not exists return_price numeric null,
  add column if not exists bundled_price numeric null,
  add column if not exists airline_summary text not null default '',
  add column if not exists times_summary text not null default '',
  add column if not exists skyscanner_url text not null default '',
  add column if not exists google_flights_url text not null default '',
  add column if not exists aviasales_url text not null default '',
  add column if not exists share_clicks integer not null default 0,
  add column if not exists affiliate_clicks integer not null default 0,
  add column if not exists created_at timestamptz not null default now();

create index if not exists idx_search_results_search_id
  on public.search_results (search_id);

create index if not exists idx_search_results_route_price
  on public.search_results (origin_iata, dest_iata, dep_date, price_per_pax);

create index if not exists idx_search_results_created_at
  on public.search_results (created_at desc);

-- 3. Affiliate Outbound Click Logs (เก็บประวัติการกดออกไปจองที่ Aviasales / Skyscanner / Google)
create table if not exists public.affiliate_clicks (
  id text primary key,
  share_code text not null,
  provider text not null,
  source text not null default 'card',
  route text not null default '',
  target_url text not null,
  country_code text not null default '',
  device_type text not null default '',
  created_at timestamptz not null default now()
);

alter table public.affiliate_clicks
  add column if not exists country_code text not null default '',
  add column if not exists device_type text not null default '';

create index if not exists idx_affiliate_clicks_created_at
  on public.affiliate_clicks (created_at desc);

create index if not exists idx_affiliate_clicks_route
  on public.affiliate_clicks (route, provider, created_at desc);

-- 4. Typeahead / Search Intent Events (เก็บพฤติกรรมตอนผู้ใช้พิมพ์ในช่องค้นหา + คำที่ค้นแล้วไม่เจอ)
create table if not exists public.search_type_events (
  id uuid primary key default gen_random_uuid(),
  session_id text not null default 'web',
  event_type text not null
    check (event_type in ('type_query', 'zero_match', 'select_item', 'preset_click')),
  input_slot text not null
    check (input_slot in ('orig', 'dest', 'preset')),
  raw_query text not null default '',
  matched_count integer not null default 0,
  selected_code text not null default '',
  selected_label text not null default '',
  lang text not null default 'th',
  country_code text not null default '',
  device_type text not null default '',
  page_path text not null default '/',
  created_at timestamptz not null default now()
);

create index if not exists idx_search_type_events_created_at
  on public.search_type_events (created_at desc);

create index if not exists idx_search_type_events_type_query
  on public.search_type_events (event_type, raw_query, created_at desc);

create index if not exists idx_search_type_events_selected
  on public.search_type_events (selected_code, created_at desc);

-- 5. Enable Row Level Security (ปลอดภัย: ให้เฉพาะ Server ที่ถือ Service Role Key อ่าน/เขียน Analytics ได้)
alter table public.search_logs enable row level security;
alter table public.search_results enable row level security;
alter table public.affiliate_clicks enable row level security;
alter table public.search_type_events enable row level security;

-- Public read policy ONLY for shared deal pages (/d/[code]) if accessed with anon key
drop policy if exists "Public can read shared deal results by share_code" on public.search_results;
create policy "Public can read shared deal results by share_code"
  on public.search_results
  for select
  using (share_code is not null and length(share_code) > 0);

-- 6. RPC Function for atomic click increment (called by /go/[code])
create or replace function public.increment_share_click(p_share_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.search_results
  set
    share_clicks = coalesce(share_clicks, 0) + 1,
    affiliate_clicks = coalesce(affiliate_clicks, 0) + 1
  where share_code = p_share_code;
end;
$$;

grant execute on function public.increment_share_click(text) to anon, authenticated, service_role;

-- Explicit table/schema grants (required when Supabase project default grants are restricted)
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.search_logs, public.search_results, public.affiliate_clicks, public.search_type_events to service_role;
grant all on all sequences in schema public to service_role;
grant select on table public.search_results to anon, authenticated;

-- 7. Useful Analytics Views for Supabase Dashboard
-- Top searched destinations & average cheapest price
drop view if exists public.v_top_searched_destinations;
create view public.v_top_searched_destinations as
select
  dest_query_raw as destination,
  count(*) as total_searches,
  round(avg(cheapest_price)) as avg_cheapest_price_thb,
  min(cheapest_price) as lowest_seen_price_thb,
  round(avg(lead_time_days)) as avg_days_booked_ahead,
  max(created_at) as last_searched_at
from public.search_logs
where dest_query_raw <> ''
group by dest_query_raw
order by total_searches desc;

-- Zero-match typed queries (คำที่คนพิมพ์หาแล้วระบบหาไม่เจอ -> เอาไปเพิ่มคำค้นหาหรือทำ SEO!)
drop view if exists public.v_zero_match_queries;
create view public.v_zero_match_queries as
select
  lower(trim(raw_query)) as query_text,
  input_slot,
  lang,
  count(*) as miss_count,
  max(created_at) as last_seen_at
from public.search_type_events
where event_type = 'zero_match'
  and trim(raw_query) <> ''
group by lower(trim(raw_query)), input_slot, lang
order by miss_count desc, last_seen_at desc;

-- Daily search & conversion summary (Bangkok time)
drop view if exists public.v_daily_search_summary;
create view public.v_daily_search_summary as
select
  (created_at at time zone 'Asia/Bangkok')::date as bkk_date,
  count(*) as total_searches,
  count(distinct session_id) as unique_sessions,
  count(*) filter (where cheapest_day_offset > 0) as smart_scan_saved_count,
  round(avg(cheapest_price)) as avg_cheapest_price_thb,
  round(avg(scan_duration_sec), 2) as avg_scan_sec
from public.search_logs
group by (created_at at time zone 'Asia/Bangkok')::date
order by bkk_date desc;

grant select on table
  public.v_top_searched_destinations,
  public.v_zero_match_queries,
  public.v_daily_search_summary
to service_role;
