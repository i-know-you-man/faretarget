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
