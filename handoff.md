# FareTarget (`faretarget.com`) — Project Handoff

> **Last Updated:** 2026-12-05  
> **Project Root:** `C:\Users\airo_\.gemini\antigravity\scratch\targetair-web`  
> **Production URL:** https://faretarget.com  
> **Admin Dashboard:** https://faretarget.com/admin/blog  
> **Hosting:** Cloudflare Workers (`@opennextjs/cloudflare` + `worker.ts` + `wrangler.jsonc`)

---

## 1. Core Architecture, Bindings & Environment

* **Framework:** Next.js `15.5.29` (App Router, React `19`, TypeScript) deployed via `@opennextjs/cloudflare` (`1.20.19`) and `wrangler` (`4.168.0`).
* **Worker Entry (`worker.ts`) & Cron (`wrangler.jsonc`):**
  * Custom entry `worker.ts` handles `fetch` and `scheduled` Cron (`*/15 * * * *`) triggering:
    * `POST https://faretarget.com/api/admin/social/tick`
    * `POST https://faretarget.com/api/admin/posts/publish-due`
  * Active Wrangler bindings: `ASSETS`, `WORKER_SELF_REFERENCE`, `MYBROWSER` (Browser Rendering), `AI` (Workers AI), `observability: { enabled: true }`, `compatibility_date: "2026-11-25"`.
* **Database & Storage:** Supabase (`https://ubxhizsbzjfndnfszuix.supabase.co`), Storage bucket `blog-media` (`blog/`), plus in-memory Worker isolate cache (`src/lib/cache.ts`).
  * Migrations (`supabase/migrations/`): `001`–`010` (`009_monthly_fare_cache.sql`, `010_affiliate_products.sql`).
* **Flight & Affiliate Vars (`wrangler.jsonc`):**
  * `TRAVELPAYOUTS_MARKER=812067`
  * `TRAVELPAYOUTS_TRS=607889`
  * `TRAVELPAYOUTS_SUBSCRIBED_PROGRAMS=klook:4110:137`
* **Configured Secrets (names only — never commit values):**
  * `.env.local` & Cloudflare Worker Secrets include `TRAVELPAYOUTS_API_TOKEN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_API_SECRET`, `CRON_SECRET`, `GEMINI_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN`, `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_ADMIN_USER_ID`, `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_ADSENSE_CLIENT_ID`, `NEXT_PUBLIC_LINE_OA_ID`, `NEXT_PUBLIC_LINE_OA_URL`.
  * Currently empty in `.env.local`: `NEXT_PUBLIC_ADSENSE_SLOT_MID`, `NEXT_PUBLIC_ADSENSE_SLOT_SEO`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`.
* **Windows Build Tip:** If `next build` hits `ENOTEMPTY` on `.next\export` or missing `.next\types\cache-life.d.ts`, clear `.next` and `tsconfig.tsbuildinfo`, run `npx next typegen`, then `npm run deploy`.

---

## 2. Analytics, Marketing & Email Routing

* **Google Analytics 4 (`shooterkku@yahoo.com`):**
  * Account: `FareTarget` (`417634900`) | Property: `FareTarget (faretarget.com)` (`566160761`)
  * Measurement ID: `G-2W63FR23E0` | Key Events: `affiliate_click`, `flight_search`
* **Google Tag Manager:**
  * Account: `FareTarget` (`6408941943`) | Container: `GTM-KZMZTM7B` (`289368438`)
  * Live Published Version: **Version 3** (`v1.1 - Add LINE OA & Email Subscribe Events`, 14 Tags / 13 Triggers / 40 User-Defined Variables + 5 Built-in)
  * Container Export: `analytics/gtm-container-faretarget.json`
  * Single-loader code (skips `/admin` routes): `src/components/AnalyticsTags.tsx`, `src/app/layout.tsx`, `src/lib/analytics.ts`
* **Google AdSense:** `NEXT_PUBLIC_ADSENSE_CLIENT_ID=ca-pub-3069465509378207`
* **Cloudflare Email Routing (`faretarget.com`):**
  * Inbound forwarding (`Enabled: true`, `Status: ready`): `support@faretarget.com`, `contact@faretarget.com`, `info@faretarget.com` -> `shooterkku@yahoo.com` (inbound only; outbound replies from Yahoo Mail show `shooterkku@yahoo.com`).

---

## 3. LINE Official Account (`FareTarget`)

* **Basic ID:** `@463fiumb` | **Channel ID:** `2012859910` | **Add Friend URL:** https://lin.ee/ZDP8erz
* **Messaging API:** Enabled and wired to `src/lib/line-notify.ts`.
* **Branding Assets (`page.line.biz`):**
  * Profile (`640 × 640`): `analytics/brand/faretarget-line-profile-640x640.png`
  * Cover (`1080 × 720`): `analytics/brand/faretarget-line-cover-1080x720.png`
* **Greeting Message:** Option 1 (`Executive Single Bubble`, `418/500` chars, `[User's display name]` dynamic tag, UTM link `utm_source=line_oa&utm_medium=greeting&utm_campaign=welcome`, `Only send for first-time friends` enabled).
* **Active Rich Menu:** `FareTarget v3 - Swiss Sapphire` (ID `20743933`, `2500 × 1686 px`, Large `2 × 2` Grid, `11/30/2026 00:00 - 12/31/2027 23:59`, chat bar `สแกนตั๋วถูก`, `Shown`):
  * Top-Left (A): Link -> `https://faretarget.com/?utm_source=line_oa&utm_medium=rich_menu&utm_campaign=v3_opt3_home`
  * Top-Right (B): Link -> `https://faretarget.com/?origin=BKK%2CDMK&dest=COUNTRY_JP&auto=1&utm_source=line_oa&utm_medium=rich_menu&utm_campaign=v3_opt3_jp`
  * Bottom-Left (C): Link -> `https://faretarget.com/blog?utm_source=line_oa&utm_medium=rich_menu&utm_campaign=v3_opt3_blog`
  * Bottom-Right (D): Text -> `ติดต่อทีมงาน FareTarget`
  * *(Note: `Chat : Off` on `@463fiumb` currently.)*

---

## 4. Key Features Implemented

### A. Dynamic Popular Route Guides (`✈️ เส้นทางยอดนิยมและคู่มือเช็กราคาตั๋วเครื่องบิน`)
* **Files:** `src/lib/route-guides-live.ts`, `src/app/api/route-guides/route.ts`, `src/lib/seo-routes.ts`, `src/components/TargetAirApp.tsx`, `src/components/SeoFlightGuideView.tsx`, `src/app/flights/[slug]/page.tsx`, `src/app/en/flights/[slug]/page.tsx`
* **Behavior:** Blends Travelpayouts `v3/prices_for_dates` + Supabase `search_results` (`provider=travelpayouts`, `origin_iata in (BKK,DMK)`, last 30 days, future `dep_date`) for the 8 routes in `SEO_ROUTE_GUIDES` (covering sub-airports like `PQC` for Vietnam, `HND`/`NRT` for Tokyo), with static fallback.
* **Caching:** `2 hours` in isolate memory (`ROUTE_GUIDES_TTL_MS`) + `Cache-Control: public, max-age=1800, s-maxage=3600, stale-while-revalidate=21600` on `/api/route-guides`.

### B. Homepage FAQ Section (Option 1 — SEO & GEO)
* **Files:** `src/lib/homepage-faq.ts`, `src/components/HomepageFaqSection.tsx`, `src/app/page.tsx`, `src/components/TargetAirApp.tsx`
* **Behavior:** 10 bilingual (`TH / EN`) answer-first Q&As in a Clean Editorial Accordion (Question 1 expanded by default), firing `faq_toggle` on expand, plus `FAQPage` JSON-LD injected into SSR HTML in `src/app/page.tsx`.

### C. 2-Tier Monthly Shared Fare Cache
* **Files:** `supabase/migrations/009_monthly_fare_cache.sql`, `src/lib/monthly-fare-cache.ts`, `src/lib/flight-provider.ts`
* **Behavior:** Groups Travelpayouts `v3/prices_for_dates` queries by `YYYY-MM` using 2-tier caching:
  1. Worker isolate RAM (`20 minutes`)
  2. Supabase `monthly_fare_cache` (`2 hours`, `UPSERT` on `cache_key` with RLS enabled for `service_role`)
  * Falls back to exact `YYYY-MM-DD` lookup when a date is missing from the monthly top-100; frontend `±1` to `±3` day smart scan UI remains unchanged.

### D. Travel Gear & Affiliate Essentials System
* **Files:** `supabase/migrations/010_affiliate_products.sql`, `src/lib/gear-store.ts`, `src/lib/gear-catalog.ts`, `src/components/TravelGearSection.tsx`, `src/components/AdminGearPanel.tsx`, `src/app/api/gear/route.ts`, `src/app/api/gear/click/route.ts`, `src/app/go/gear/[slug]/route.ts`, `src/app/api/admin/gear/route.ts`, `src/app/api/admin/gear/[id]/route.ts`, `src/app/api/admin/gear/generate-image/route.ts`, `public/images/gear/*.jpg`
* **Behavior:** Dynamic affiliate product cards (Klook, Airalo, EKTA, 12Go, Shopee, Lazada, Amazon, Travelpayouts) targeted by `country_code`, `region_slug`, `province_slugs`, `airport_codes`, and `placements` (`home`, `route_guide`, `blog`), with click tracking (`affiliate_product_clicks` + `increment_gear_click` RPC) and `/admin/blog` management UI.

### E. AI Blog, Image Generation & Media Studio
* **Files:** `src/lib/gemini-blog-ai.ts`, `src/lib/blog-fact-check.ts`, `src/lib/media-storage.ts`, `src/lib/og-png-renderer.tsx`, `src/components/AdminBlogStudio.tsx`, `src/components/AdminMediaPanel.tsx`, `src/app/api/admin/media/route.ts`, `src/app/api/admin/posts/ai-assist/route.ts`, `src/app/api/admin/posts/fact-check/route.ts`, `docs/HANDOFF_IMAGE_API.md`
* **Behavior:**
  * Text drafting & AI-Assist use Gemini (`gemini-3.5-flash-lite` default).
  * Image generation (`generateCoverImageWithGemini()`) uses **Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`)** via `env.AI` binding on Cloudflare Workers (or `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` REST API on localhost), saving validated `PNG`/`JPEG`/`WEBP`/`AVIF` assets (`<= 5 MB`) to Supabase Storage (`blog-media/blog/`).

### F. Comparison Table Disabled (Desktop & Mobile)
* **File:** `src/components/TargetAirApp.tsx`
* **Behavior:** `{/* Sorted Comparison Table */}` section is disabled via `{false && (...)}` for both desktop and mobile. Boarding Pass cards, filters, AdSlot, Travel Gear, Popular Route Guides, and FAQ remain active.

### G. Optional Google Flights Browser Fallback Prototype
* **Files:** `scripts/gf_fallback_worker.py` (Python Asyncio + Playwright, 1 browser / 3 concurrent tabs), `src/lib/google-flights-browser.ts`
* **Behavior:** Supports optional `GF_FALLBACK_WORKER_URL` before Cloudflare `MYBROWSER` binding (`@cloudflare/playwright`) when Travelpayouts returns no price.

---

## 5. Pending / Recommended Next Steps

1. **LINE OA Chat / Auto-Reply:** Turn on `Chat` or configure auto-response on `@463fiumb` if handling `ติดต่อทีมงาน FareTarget` taps from the Rich Menu.
2. **Analytics Verification & Custom Dimensions:** Test GTM v3 events (`line_oa_click` on `/about`, `email_subscribe_*`, `faq_toggle`, `share_deal`, `download_boarding_pass`, `seo_cta_click`, plus gear click events) and register event-scoped Custom Dimensions in GA4.
3. **Database Hygiene (as traffic scales):** Add scheduled cleanup for old `search_logs`, `search_results` (>60–90 days with `share_clicks = 0`), and expired past months in `monthly_fare_cache`.
4. **Optional Future Enhancements:** Add a Monthly Price Calendar UI strip powered by `monthly_fare_cache`, or request Travelpayouts Live Search API approval once traffic qualifies.
