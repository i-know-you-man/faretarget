-- FareTarget: Travel Packages & Affiliate Essentials System
-- Supports Travelpayouts partners (Klook, Airalo, EKTA, 12Go) + Shopee/Lazada/Amazon
-- Run in Supabase SQL Editor.

create table if not exists public.affiliate_products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  category text not null default 'klook'
    check (category in ('klook', 'esim', 'insurance', 'transfer', 'gear', 'other')),
  merchant text not null default 'klook'
    check (merchant in ('klook', 'airalo', 'ekta', '12go', 'shopee', 'lazada', 'amazon', 'travelpayouts', 'other')),
  route_mode text not null default 'redirect'
    check (route_mode in ('redirect', 'direct_beacon')),
  title_th text not null,
  title_en text not null default '',
  subtitle_th text not null default '',
  subtitle_en text not null default '',
  badge_th text not null default '',
  badge_en text not null default '',
  cta_th text not null default '',
  cta_en text not null default '',
  image_url text not null default '',
  affiliate_url text not null,
  fallback_url text not null default '',
  price_hint_thb numeric null,
  country_code text not null default 'GLOBAL',
  region_slug text not null default 'GLOBAL',
  province_slugs text[] not null default '{}',
  airport_codes text[] not null default '{}',
  target_lang text not null default 'all'
    check (target_lang in ('th', 'en', 'all')),
  placements text[] not null default '{home,route_guide,blog}',
  priority integer not null default 100,
  is_active boolean not null default true,
  click_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_affiliate_products_active_prio
  on public.affiliate_products (is_active, priority asc, created_at desc);

create index if not exists idx_affiliate_products_country_region
  on public.affiliate_products (country_code, region_slug);

create index if not exists idx_affiliate_products_provinces_gin
  on public.affiliate_products using gin (province_slugs);

create index if not exists idx_affiliate_products_airports_gin
  on public.affiliate_products using gin (airport_codes);

create table if not exists public.affiliate_product_clicks (
  id uuid primary key default gen_random_uuid(),
  product_slug text not null,
  merchant text not null default '',
  category text not null default '',
  placement text not null default 'home',
  context_dest text not null default '',
  region_slug text not null default '',
  province_slug text not null default '',
  lang text not null default 'th',
  target_url text not null default '',
  is_dynamic_fallback boolean not null default false,
  visitor_id text not null default '',
  ip_hash text not null default '',
  country_code text not null default '',
  user_city text not null default '',
  user_region text not null default '',
  device_type text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_affiliate_product_clicks_created_at
  on public.affiliate_product_clicks (created_at desc);

create index if not exists idx_affiliate_product_clicks_slug_created
  on public.affiliate_product_clicks (product_slug, created_at desc);

create or replace function public.increment_gear_click(p_slug text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.affiliate_products
  set click_count = coalesce(click_count, 0) + 1
  where slug = p_slug;
end;
$$;

alter table public.affiliate_products enable row level security;
alter table public.affiliate_product_clicks enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all on table public.affiliate_products, public.affiliate_product_clicks to service_role;
grant execute on function public.increment_gear_click(text) to anon, authenticated, service_role;
