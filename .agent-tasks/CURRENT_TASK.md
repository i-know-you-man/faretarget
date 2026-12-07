# Current Task Spec

- **Task ID / Name:** upgrade-blog-infographic-and-cover-dark-navy-brand-seo
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Upgrade the automated blog illustration generators (both the **Price Radar comparison infographic** and the **Blog Cover Image** generator) to a human-crafted **Dark Navy Brand** template matching `faretarget.com` Homepage branding, fixing the FareTarget logo, removing the Travelpayouts attribution in favor of `faretarget.com`, auto-localizing system codes into natural Thai/English text without truncation, and optimizing layout/metadata for SEO and Google Discover.

## 2. Target Files
- Locate and verify the exact relative path(s) of:
  - The blog Price Radar / comparison chart SVG/PNG generator (where `FARETARGET PRICE RADAR` and `ข้อมูลอ้างอิงจาก Travelpayouts` are rendered)
  - The automated Blog Cover Image generator (e.g., `1200x630` cover SVG/image renderer and/or prompt/overlay helper)
  - Any shared airport/country code-to-label mapper used by blog visuals
  - The official Homepage `FareTarget` logo SVG markup (source of truth)
- `.agent-tasks/context/ux-ui.md` (append the Blog Infographic & Cover Brand Standards after implementation)

## 3. Exact Changes
- **Official FareTarget Logo (Exact Homepage Match):**
  - Replace the incomplete blank-circle / all-white logo with the exact Homepage logo geometry: emerald-bordered circular badge (`#36ce66`) containing the crisp white airplane SVG mark, paired with two-tone brand typography: **`FARE`** (`#ffffff`) + **`TARGET`** (`#36ce66`).
- **Dark Navy Brand Template (Price Comparison Infographic — Example 2):**
  - **Background:** Deep brand navy (`#0a192f`) with a subtle, refined emerald-navy radial aura in the top corners (no harsh neon, no raw emojis).
  - **Header:** Left = Official two-tone FareTarget logo; Right = Frosted-glass pill badge `PRICE RADAR` (clean, no redundant brand name).
  - **Headline & Subtitle:** High-contrast bold white headline + light-slate subtitle sized for crisp readability even on mobile thumbnails.
  - **Comparison Rows (Human-Crafted Layout, Zero Truncation):**
    - **Rank #1 (Cheapest):** Highlighted row with subtle emerald glass tint, `#36ce66` border, compact `ถูกที่สุด` (TH) / `Best Deal` (EN) pill badge, vibrant `#36ce66` progress bar, and bold `#36ce66` price.
    - **Ranks #2–#4:** Refined dark slate glass rows with subtle borders, muted cool-slate progress bars (replacing the bright cyan bars), and bold white prices.
    - **No Text Clipping:** Allocate sufficient width / clean layout for airline names and stop counts (e.g., `Air Macau • ต่อเครื่อง 1 ครั้ง` / `Air Macau • 1 stop`) so strings are never cut off mid-word (no `Transit 1 sto`).
  - **Footer Bar:**
    - Left: Crisp emerald SVG checkmark icon + bold white savings summary (e.g., `ตัวเลือกอันดับ 1 ประหยัดสูงสุด ... บาท/ท่าน` or EN equivalent).
    - Right: **Completely remove** `ข้อมูลอ้างอิงจาก Travelpayouts...` and render clean muted **`faretarget.com`** only.
- **Automatic TH / EN Localization (Replace Raw System Codes):**
  - Automatically convert raw origin/destination codes (e.g., `BKK,DMK`, `COUNTRY_JP`, `METRO_TYO`, IATA airport codes) into human-readable Thai or English city/country labels based on the article's language (e.g., TH: `เทียบราคาตั๋ว กรุงเทพฯ → ญี่ปุ่น`, `กรุงเทพฯ → โอซาก้า (KIX)`; EN: `Flight Price Comparison: Bangkok → Japan`, `Bangkok → Osaka (KIX)`).
  - Format dates and transit info naturally in the article's language (TH: `1 ม.ค. 2027`, `บินตรง` / `ต่อเครื่อง 1 ครั้ง`; EN: `1 Jan 2027`, `Nonstop` / `1 stop`).
- **Apply Brand Standards to Auto-Generated Blog Cover Images:**
  - Update the automated Blog Cover Image template/overlay (`1200×630` / `16:9`) to use the same official two-tone FareTarget logo (`FARE` white + `TARGET` `#36ce66`), Dark Navy brand framing/palette, zero raw emojis, zero Travelpayouts attribution, and clean `faretarget.com` footer watermark.
- **SEO & Google Discover Optimization:**
  - Ensure output dimensions meet standard SEO/Discover ratios (`1200×630` or `16:9` at `>= 1200px` wide) with strong contrast and legible typography at small thumbnail sizes.
  - Ensure auto-generated `alt` text and image filenames use clean, natural route/topic wording (no raw tokens like `COUNTRY_JP` or `BKK,DMK`).
- **Update `.agent-tasks/context/ux-ui.md`:**
  - Record the **Blog Visual & Infographic Standards** (Dark Navy Brand `#0a192f` + `#36ce66`, official two-tone logo, `faretarget.com` footer only, zero Travelpayouts attribution, auto TH/EN human-readable labels, `>= 1200px` wide `16:9` / `1200×630`).

## 4. Do Not Touch
- Do NOT modify flight fare fetching/caching APIs, Travelpayouts affiliate links or tracking parameters, Supabase blog schema, or `/admin/blog` layout components unrelated to image generation.

## 5. Verification
- [ ] Both the Price Radar infographic and auto-generated Blog Cover Image render the exact Homepage FareTarget logo (circular airplane icon + `FARE` white + `TARGET` `#36ce66`).
- [ ] Bottom-right shows `faretarget.com` only; zero Travelpayouts attribution appears anywhere on the image.
- [ ] Raw codes (`BKK,DMK`, `COUNTRY_JP`, `Transit 1 stop`) are automatically converted to natural Thai or English labels matching the article's language, with zero mid-word text truncation.
- [ ] Dark Navy Brand template renders cleanly with `#36ce66` highlight + `ถูกที่สุด`/`Best Deal` badge on Rank #1 and cool-slate bars on Ranks #2–#4, with zero raw emojis.
- [ ] Output image dimensions (`>= 1200px` wide, `16:9` or `1200×630`) and auto-generated `alt` text are SEO-ready.
- [ ] `.agent-tasks/context/ux-ui.md` is updated with these standards.
- [ ] Build / Lint passes with zero errors (`npm run build` / `npm run lint`).

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. If the user replies with "Approve & Deploy" (or "Approve, Backup & Deploy"), proceed to implement, validate (`npm run build` / `npm run lint`), back up to GitHub (if requested, verifying zero `.env` leaks), and deploy directly to Cloudflare.
