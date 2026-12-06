# FareTarget — Handoff Context สำหรับเชื่อมต่อระบบสร้างรูปภาพ (Image API)

เอกสารนี้สรุปโครงสร้างโปรเจกต์ ไฟล์สำคัญ API ที่มีอยู่ และข้อจำกัดปัจจุบัน เพื่อให้ **Gemini** หรือนักพัฒนาสามารถนำไปต่อยอดเชื่อมต่อ/อัปเกรดระบบสร้างรูปภาพได้ทันที

---

## 1. ข้อมูลโปรเจกต์และสภาพแวดล้อม (Environment)

- **Workspace (Localhost):** `C:\Users\airo_\.gemini\antigravity\scratch\targetair-web`
- **Production URL:** `https://faretarget.com`
- **Admin Dashboard:** `/admin/blog` (`http://localhost:3000/admin/blog` หรือ `https://faretarget.com/admin/blog`)
- **Framework:** Next.js 15 (`App Router`, `React 19`, `TypeScript`)
- **Hosting:** Cloudflare Workers ผ่าน `@opennextjs/cloudflare`
  - Build & Deploy: `npm run deploy` (`opennextjs-cloudflare build && opennextjs-cloudflare deploy`)
  - Local Dev: `npm run dev`
  - Typecheck: `npx tsc --noEmit`
  - Worker Entry & Cron: `worker.ts` + `wrangler.jsonc` (รัน Cron Trigger `*/15 * * * *`)
- **Database & Storage:** Supabase (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`)
  - เก็บรูปภาพทั้งหมดใน Bucket: `blog-media` โฟลเดอร์ `blog/` (Public URL)

---

## 2. โครงสร้างไฟล์ที่เกี่ยวข้องกับรูปภาพ & AI

### Core Libraries (`src/lib/`)
- **`src/lib/gemini-blog-ai.ts`**
  - `GEMINI_TEXT_MODEL` (default: `gemini-3.5-flash-lite`)
  - `GEMINI_IMAGE_MODEL` (default: `gemini-2.5-flash-image`)
  - `generateBlogDraftPipeline(...)` — ร่างบทความ SEO + `cover_image_prompt` + `infographic_spec`
  - `buildStockInspiredImagePrompt(...)` — ค้นหาแรงบันดาลใจจาก `pexels.com` / `gettyimages.com` (ผ่าน Google Search Grounding)
  - `generateCoverImageWithGemini({ prompt, slugPrefix })` — **จุดหลักสำหรับต่อ Image API** (ปัจจุบันเรียก `generativelanguage.googleapis.com/v1beta/models/${imageModel}:generateContent` ด้วย `responseModalities: ["TEXT", "IMAGE"]` แล้วส่ง `Uint8Array` ไปเก็บที่ `saveBlogImageBuffer`)
- **`src/lib/media-storage.ts`**
  - `saveBlogImageBuffer({ bytes, mimeType, slugPrefix })` — ตรวจ Magic Bytes (`PNG`, `JPEG`, `WEBP`, `AVIF`, ไม่เกิน `5 MB`) แล้วอัปโหลดลง Supabase Storage (`blog-media/blog/`) หรือ `.local-uploads/` บน Localhost
  - `listBlogMediaImages(limit)` — ดึงรายการรูปทั้งหมดจาก `blog-media/blog/`
  - `deleteBlogMediaImage(fileName)` — ลบรูปจาก Supabase Storage
- **`src/lib/og-png-renderer.tsx`**
  - เรนเดอร์การ์ดราคาตั๋ว PNG: ค่าเริ่มต้น `1200×630` (OpenGraph) และ `1080×1080` (`?ratio=1:1` สำหรับ Facebook Page/Group)

### API Routes (`src/app/api/admin/`)
- **`POST /api/admin/automation/run`** (`src/app/api/admin/automation/run/route.ts`)
  - สั่ง AI วิจัยบทความใหม่ + เรียก `generateCoverImageWithGemini()` อัตโนมัติเมื่อ `generateAiCover: true`
- **`POST /api/admin/posts/ai-assist`** (`src/app/api/admin/posts/ai-assist/route.ts`)
  - `action: "rewrite"` | `"image_prompt"` | `"generate_cover"` (เรียก `generateCoverImageWithGemini()`)
- **`POST /api/admin/gear/generate-image`** (`src/app/api/admin/gear/generate-image/route.ts`)
  - สร้างรูปสินค้า/ดีล Travel Gear ผ่าน `generateCoverImageWithGemini()`
- **`GET | POST | DELETE /api/admin/media`** (`src/app/api/admin/media/route.ts`)
  - ดึงคลังรูปภาพ, อัปโหลดรูปใหม่, และลบรูปใน Supabase Storage

### Admin UI Components (`src/components/`)
- `AdminBlogStudio.tsx` — หน้าหลัก `/admin/blog` (สไตล์ Notion, มีปุ่ม `🤖 AI แก้ไข / Prompt รูป`, `🛡️ AI Fact-Check`, `⏰ ตั้งเวลา Publish`)
- `AdminAutomationPanel.tsx` — หน้าสั่ง AI วิจัยบทความใหม่
- `AdminGearPanel.tsx` — หน้าจัดการ Travel Gear & Affiliates (มีปุ่ม `✨ เจนรูปด้วย AI (Nano Banana)` และ `🔄 เจนใหม่ (Regenerate)` พร้อม `imgFeedback`)
- `AdminMediaPanel.tsx` — แท็บ `🖼️ คลังรูปภาพ` แสดงรูปทั้งหมดใน Supabase Storage

---

## 3. Environment Variables ที่มีอยู่แล้ว (ห้ามเผยแพร่ค่า Secret)

อยู่ใน `.env.local` และ Cloudflare Worker Secrets (`npx wrangler secret list`):
- `ADMIN_API_SECRET`, `CRON_SECRET`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY` (ตั้งค่าแล้วทั้งใน `.env.local` และ Cloudflare Secrets)
- `TRAVELPAYOUTS_API_TOKEN`, `TRAVELPAYOUTS_MARKER`
- `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN`
- `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_ADMIN_USER_ID`

---

## 4. สถานะและจุดที่ต้องรู้ก่อนเชื่อมต่อ Image API

1. **สถานะ `GEMINI_API_KEY` ปัจจุบัน (Free Tier):**
   - โมเดลข้อความ **`gemini-3.5-flash-lite`** ใช้งานได้ปกติ (`HTTP 200`)
   - โมเดลรูปภาพ (`gemini-2.5-flash-image`, `gemini-3.1-flash-image`, `gemini-3.1-flash-lite-image`, `gemini-nano-banana-2.1`) และ `google_search` tool ตอบกลับ **`429 (check your plan and billing details)`** เพราะ Google ปิดโควตาฟรีของ Image API
2. **แนวทางเชื่อมต่อ Image API ต่อยอด:**
   - **ทางเลือก A (ใช้ Gemini Nano Banana เดิม):** เปิด Billing (Pay-as-you-go) ใน Google AI Studio แล้วใช้งาน `generateCoverImageWithGemini()` ได้ทันทีโดยไม่ต้องแก้โค้ด (~1.30–1.40 บาท/รูป สำหรับ `gemini-2.5-flash-image`)
   - **ทางเลือก B (ต่อ API เจ้าอื่น/ฟรีแทน หรือเป็น Fallback):** แก้ไขเฉพาะฟังก์ชัน `generateCoverImageWithGemini()` ใน `src/lib/gemini-blog-ai.ts` ให้เรียก Provider อื่น (เช่น Cloudflare Workers AI `@cf/black-forest-labs/flux-1-schnell`, Pexels Stock API, fal.ai, Replicate) แล้วส่ง `Uint8Array` เข้า `saveBlogImageBuffer()` เดิมได้เลย — **ทุก API Route และหน้า UI ทั้งหมดจะทำงานต่อได้ทันทีโดยไม่ต้องแก้จุดอื่น**

---

## 5. แนวทางมาตรฐานภาพของ FareTarget (อ้างอิง `docs/AI_BLOG_IMAGE_BRIEF.md`)

- **รูปปก / รูปแทรกบทความ:** `16:9` (`1200×675` หรือ `1200×630`), กว้างอย่างน้อย `1200 px`, สไตล์ Editorial Travel Photography, **ห้ามมีตัวอักษร/โลโก้/ลายน้ำในรูป**
- **รูปการ์ดแชร์ Facebook:** ใช้ `/api/og/[code].png?ratio=1:1` (`1080×1080`) แยกจาก OG Link Preview (`1200×630`)
