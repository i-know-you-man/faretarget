# Context: Coding, Architecture & Logic

## Architecture & Hosting
- **Frontend / App:** Next.js `^15.5.29` (React `^19.1.0`), TypeScript `^5.9.3`
- **Edge / Deployment:** Cloudflare Workers (`@opennextjs/cloudflare` `^1.20.19`, `wrangler` `^4.168.0`)
- **Database / Backend:** Supabase

## Key Modules
- ระบบค้นหาและเปรียบเทียบราคาตั๋วเครื่องบิน
- ระบบ Popular Route Guides และ FAQ
- ระบบ Travel Gear & Add-ons (`TravelGearSection.tsx`)

## Technical Constraints
- `wrangler.jsonc`: `compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]`, Cron trigger `*/15 * * * *`, bindings: `ASSETS`, `WORKER_SELF_REFERENCE`, `MYBROWSER` (`@cloudflare/playwright`), `AI`
- `next.config.ts`: `images.unoptimized: true`, `serverExternalPackages: ["@cloudflare/playwright"]`
- Scripts สำหรับตรวจรับงาน: `npm run typecheck` (`tsc --noEmit`), `npm run build` (`next build`)

## Facebook & Post Scheduler
- **Core Files:**
  - `src/lib/social-scheduler.ts` — ดึง/บันทึก `social_schedule_rules` (Supabase), รันตามเวลาไทย `Asia/Bangkok` (`runScheduleTick`), และเลือกเส้นทาง (`pickNonRepeatingRouteGuide`)
  - `src/lib/facebook-social.ts` — `generateDailyFacebookPostDraft` สแกนราคาตั๋ว, คัดดีลถูกสุด, และสร้าง Caption/รูป PNG ตาม Pillar
  - `src/components/AdminFacebookPanel.tsx` — หน้า UI จัดการ Content Pillars, ปุ่มสร้างโพสต์, และตารางโพสต์ (Preset 4 รอบ/วัน)
  - `src/app/api/admin/social/daily-deal/route.ts` — API Endpoint สำหรับสร้าง/โพสต์ Daily Deal
- **Scheduler Logic:**
  - Same-Day Destination Lock: ห้ามโพสต์ปลายทาง (`dest`) ซ้ำในวันเดียวกัน (เวลาไทย `Asia/Bangkok`)
  - Multi-Region Rotation: หมุนเวียน 5 โซนจาก `SEO_ROUTE_GUIDES` (`domestic_th`, `china`, `popular_asia`, `europe`, `americas_other`) ไม่ให้ซ้ำโซนเดิมติดกัน และคัด 3 Candidate มาสแกนเทียบความคุ้มค่ากับ `benchmarkPrice` ก่อนเลือก 1 เมืองที่คุ้มที่สุด
  - Content Pillars: `daily_deal`, `split_hack`, `airport_compare`, `long_haul_deal`, `weekend_escape`

## Admin Workspace (`/admin/blog`) Component Rules
- **Rules of Hooks (React 19):** `AdminBlogStudio.tsx` มี early return สำหรับ `if (authLoading)` และ `if (!authenticated)` — React Hook ทุกตัว (`useState`, `useRef`, `useEffect`, `useMemo`, `useCallback`) ต้องประกาศไว้ด้านบนสุดของ Component **ก่อน** early return เสมอ เพื่อป้องกัน `React error #310`
- **AI Deep Research & Google Search Grounding (`gemini-blog-ai.ts`, `ai-assist/route.ts`, `research-fetcher.ts`, `blog-fact-check.ts`):**
  - เมื่อเรียก Gemini API พร้อม `tools: [{ google_search: {} }]` **ห้าม** ส่ง `responseMimeType: "application/json"` พร้อมกัน (ป้องกัน HTTP 400 จาก API) ให้ใช้ `extractJsonObject` / `parseGroundedRewriteOutput` พร้อม fallback เป็น `gemini_only` เมื่อจำเป็น
  - ทุกตัวเลขราคาตั๋วใน `FlightBenchmarkSummary`, `generateBlogDraftPipeline`, และ `ai-assist` ต้องระบุบริบทชัดเจนว่าเป็น **ราคาเที่ยวเดียว (ขาไป)**, **ราคาเที่ยวเดียว (ขากลับ)**, หรือ **ราคาไป-กลับ (ทั้งสองขา)** พร้อมขอบเขตภาษี/สัมภาระและช่วงวันที่สำรวจ
  - **Anti-Hallucination Guard:** ข้อมูลอนาคตที่ยังไม่มีประกาศทางการ (เช่น Fuel Surcharge ปี 2027) ต้องระบุ `"รอประกาศทางการ"` / `"Pending official announcement"` ห้ามแต่งตัวเลขขึ้นมาเอง
  - Drawer แก้ไข AI (`AdminBlogStudio.tsx`) รองรับ Scope `full` vs `section` (ผ่าน `extractMarkdownH2Sections` / `replaceMarkdownH2Section` ใน `blog-markdown.ts`), Multi-Turn Chat, Preview ก่อนแก้จริง, และ Auto-Citation ลงใน `references_json` แบบ Deduplicated

## Blog-to-Facebook Auto-Queue (`facebook-social.ts`, `social-scheduler.ts`, `api/admin/social/blog-queue/route.ts`)
- **Schema & Safe Fallback:** Migration `supabase/migrations/011_social_queue_blog_scheduling.sql` เพิ่มคอลัมน์ `post_type` (`'daily_deal' | 'blog_article'`) และ `scheduled_for` (`timestamptz null`) บน `public.social_post_queue` พร้อม partial indexes; `saveSocialQueueItemDetailed` และ `normalizeSocialQueueRow` ใน `facebook-social.ts` มี Safe Fallback เก็บ `scheduled_for` สำรองใน `dep_date` และอนุมาน `post_type: "blog_article"` จาก `blog_post_id` หากยังไม่ได้รัน Migration 011
- **Smart Conflict-Free Slot (`computeNextConflictFreeFacebookSlot`):** สแกนล่วงหน้า 21 วัน (Asia/Bangkok UTC+7) โดยคำนวณระยะห่างขั้นต่ำ `180 นาที` (3 ชั่วโมง) จากทั้ง `social_schedule_rules` ที่เปิดใช้งานและรายการใน `social_post_queue` (`approved` / `pending_review`) เลือกช่วง Prime Slot ที่ว่าง (`11:30`, `18:30`, `20:00` ก่อน ตามด้วย `10:00`, `14:30`, `21:30`)
- **Auto-Posting + First Comment Link:** แคปชันโพสต์ห้ามใส่ URL ดิบเพื่อรักษา Reach และส่ง URL บทความพร้อม UTM (`utm_source=facebook&utm_medium=social&utm_campaign=blog_auto`) ใน `/{post_id}/comments` ทันทีหลังโพสต์รูปปก PNG สำเร็จ ทั้งแบบ `post_now` และผ่าน Cron 15 นาที (`runScheduleTick` -> `processDueQueuedSocialPosts`)
- **SVG-to-PNG Guard:** `ensureFacebookPngCover` บนหน้า Admin (`AdminBlogStudio.tsx`) จะแปลงภาพปกที่ไม่มีไฟล์หรือเป็น `.svg` ด้วย `renderBlogCoverToPngBlob` -> `/api/admin/media` เป็น PNG ก่อนเข้าคิว และ Backend (`blog-queue/route.ts` / `processDueQueuedSocialPosts`) ปฏิเสธ URL `.svg` เพื่อป้องกัน Facebook Graph API Error

## Gemini Integration & Hybrid Group Question Parser (`gemini-text.ts`, `group-question-parser.ts`, `facebook-social.ts`, `AdminFacebookPanel.tsx`)
- **Unified Gemini `v1beta` Client (`src/lib/gemini-text.ts`):** การเรียกข้อความ Gemini ทั้งหมด (`facebook-social.ts`, `ai-assist/route.ts`, `gemini-blog-ai.ts`, `blog-fact-check.ts`) ใช้ `callGeminiGenerateContent` กับ endpoint `?key=...` บนโมเดล `gemini-2.5-flash` (fallback อัตโนมัติเป็น `gemini-2.0-flash` เมื่อได้ HTTP 404/400 พร้อมกรองค่า env ที่ล้าสมัยเช่น `gemini-1.5-*` / `gemini-3.5-flash-lite`) และแสดง Inline Error Alert ภายใน Drawer ทันทีเมื่อเกิด error
- **Hybrid Group Question Parser (`group-question-parser.ts`, `facebook-social.ts`, `api/admin/social/parse-question/route.ts`, `AdminFacebookPanel.tsx`):**
  - **Multi-line Regex + Year Rollover:** `parseGroupFlightQuestionDeterministic` รองรับโจทย์หลายบรรทัดและคำบอกทิศทาง (`ไป >`, `ขาไป:`, `ออกเดินทาง`, `กลับ >`, `ขากลับ:`, `วันกลับ`) และวันหยุดไทยเช่น `"หลังสงกรานต์"` (→ `16–20 เม.ย.` + `suggestedPlusDays: 3`) พร้อมทบปีข้ามปีอัตโนมัติ
  - **Hybrid AI Fallback & Auto-Sync:** `parseGroupFlightQuestionDetailed` และ `/api/admin/social/parse-question` (ใช้ `callGeminiGenerateContent`) ทำงานอัตโนมัติแบบ debounced เมื่อ `needsAiFallback === true` หรือเมื่อกดปุ่ม **`ให้ AI แกะโจทย์`**; หน้า UI ใช้ `manualDatesDirtyRef` เพื่อ auto-sync วันที่ลงช่อง `วันไป` / `วันกลับ` โดยไม่เขียนทับค่าที่แอดมินแก้เอง

## Multi-Currency Native API & 2-Tier Cache (THB / EUR / CHF / USD)
- **Core Helpers (`src/lib/currency.ts`, `src/lib/currency-server.ts`, `src/lib/fx-rates.ts`, `src/components/CurrencyContext.tsx`):**
  - รองรับ 4 สกุลเงิน: `THB`, `EUR`, `CHF`, `USD` จัดรูปแบบด้วย `Intl.NumberFormat` ตามสกุลเงิน (`th-TH`, `de-DE`, `en-US`) และตั้งค่าเริ่มต้นจาก `CF-IPCountry` เมื่อไม่มีคุกกี้/ความชอบเดิม (`TH -> THB`, `DE/AT -> EUR`, `CH -> CHF`, fallback `EUR` บน `/de`, `THB` บน `/`, `USD` บน `/en` และ API)
  - Cookie & Storage key `ft_curr` overrides geo-default เมื่อผู้ใช้เลือกจาก `<CurrencySwitcher />`
  - **Double-Conversion Guard:** ค่าโดยสารจาก API แต่ละชิ้นเก็บ `item.currency` (และ `guide.currency` ใน `DynamicSeoRouteGuide`) ทุกจุดที่เรียก `formatPrice(...)` ต้องส่ง `sourceCurrency` (เช่น `item.currency || "THB"`) เพื่อไม่ให้แปลงค่าซ้ำซ้อน
- **Cache Isolation (`monthly-fare-cache.ts`, `flight-provider.ts`, `api/search/route.ts`, `route-guides-live.ts`, `api/route-guides/route.ts`):**
  - `buildMonthlyCacheKey` และ key ใน Worker isolate RAM + Supabase `monthly_fare_cache` รวม `currency` (`thb`/`eur`/`chf`/`usd`) ไว้ในคีย์เสมอ ป้องกันข้อมูลข้ามสกุลเงินทับกัน
  - Travelpayouts `v3/prices_for_dates`, `/api/search`, `/api/route-guides?currency=...`, `deals-store.ts`, `/go/[code]`, `/d/[code]`, และ `/api/og/[code]` ส่งและบันทึก `currency` พร้อมแนบเข้า Deep Links (คง `TRAVELPAYOUTS_MARKER=812067` และ `TRAVELPAYOUTS_TRS=607889`)

## German Localization (`/de/`) & Blog Locale Schema (`013_german_blog_locale.sql`)
- **Routes & Hreflang:** เพิ่ม `/de`, `/de/flights/[slug]`, `/de/blog`, `/de/blog/[slug]`, `/de/impressum` (`FareTarget` + `support@faretarget.com`), `/de/datenschutz` พร้อม `alternates.languages` (`th`, `en`, `de`, `x-default`) และ `sitemap.ts`
- **Database Schema:** Migration `supabase/migrations/013_german_blog_locale.sql` ขยาย `CHECK (lang in ('th', 'en'))` บน `public.blog_posts` และ `public.blog_topic_queue` ให้รองรับ `('th', 'en', 'de')`
- **Admin Studio & AI:** `AdminBlogStudio.tsx`, `AdminAutomationPanel.tsx`, `gemini-blog-ai.ts`, `ai-assist/route.ts`, `automation/run/route.ts`, `blog-visual-labels.ts`, `infographic-generator.ts`, `infographic-canvas.ts`, `blog-cover-generator.ts`, `facebook-social.ts`, และ `subscribe-store.ts` รองรับภาษา `de` ครบทั้งการเขียนบทความ, Infographic/Cover, Facebook copy, และ Newsletter subscription
