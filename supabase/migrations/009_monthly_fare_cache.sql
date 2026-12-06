-- FareTarget: 2-Hour Shared Monthly Flight Fare Cache
-- Uses UPSERT on cache_key so storage stays bounded regardless of user traffic.
-- Run in Supabase SQL Editor.

create table if not exists public.monthly_fare_cache (
  cache_key text primary key,
  origin_code text not null,
  dest_iata text not null,
  month_yyyy_mm text not null,
  trip_type text not null,
  direct_only boolean not null default false,
  tickets_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_monthly_fare_cache_month
  on public.monthly_fare_cache (month_yyyy_mm, updated_at desc);

create index if not exists idx_monthly_fare_cache_updated
  on public.monthly_fare_cache (updated_at desc);

alter table public.monthly_fare_cache enable row level security;

grant all on table public.monthly_fare_cache to service_role;
