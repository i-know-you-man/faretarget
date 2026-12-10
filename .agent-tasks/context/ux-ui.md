# Context: UX/UI & Design System

## Design Tokens
- **Primary / Accent Colors:**
  - Navy: `#0a192f` (`--ot-navy`)
  - Charcoal: `#3b4249` (`--ot-charcoal`)
  - Muted: `#8a939e` (`--ot-muted`)
  - Hairline: `#dde1e4` (`--ot-hairline`)
  - Emerald: `#36ce66` (`--ot-emerald`), Hover: `#1a6e35` (`--ot-emerald-hover`)
  - Link Blue: `#0284c7` (`--ot-link-blue`)
  - Red: `#e74c3c` (`--ot-red`), Bg: `#fff5f5` (`--ot-red-bg`)
  - Page Background: `#f4f6f8`
- **Typography:** `var(--font-open-sans)`, `var(--font-prompt)`, `var(--font-noto-thai)`, `"Segoe UI"`, `system-ui`, `-apple-system`, `sans-serif` (`src/app/globals.css`)
- **Spacing & Layout Rules:**
  - Container หลัก `.ta-container` และ `.ta-main-content`: `max-width: 1040px`, `margin: 0 auto`
  - `.ta-main-content`: `padding: 0 18px 104px`
  - Hero Banner (`.ta-hero`): 4-Corner Aura Mesh Gradient

## Key UI Sections & Components
- **Hero Flight Search Card & Partner Trust Bar:** `src/components/TargetAirApp.tsx` + `src/components/SmartDateRangePicker.tsx` + `src/components/PartnerTrustBar.tsx` + `src/components/SmartAirportPicker.tsx` + `src/components/SubAirportPopover.tsx` + `src/app/globals.css` — ใช้ 2-Card Elevated Layout แบบ Minimal Single-Row (`.ta-control-card` ฟอนต์ `14px` แถวเดียวจัดกลุ่มเฉพาะ `เที่ยวเดียว/ไป-กลับ` | `ผู้โดยสาร` + `เงื่อนไขต่อเครื่อง` + ปุ่มพับ `⌃` โดยนำตัวเลือกวันยืดหยุ่นเดิมออกจากแถบบนแล้ว, `.ta-form-card` ค้นหาเฉพาะแถวเดียว, `.ta-bottombar` จัดกลุ่ม Action `แจ้งเตือน` + `ค้นหาตั๋วเครื่องบิน` ชิดขวาสมดุล), ช่องวันเดินทางแสดงช่วงวันที่อ่านง่าย TH/EN (`7 – 8 ม.ค. 2027` / `7 – 8 Jan 2027` และข้ามเดือน `30 ม.ค. – 2 ก.พ. 2027`) คู่ badge `+1 วัน` / `+1 day`, ปฏิทิน `<SmartDateRangePicker />` (Desktop Dual-Month Popover / Mobile Bottom Sheet `< 768px` ความสูงปุ่ม `>= 40px` + safe-area) ไฮไลต์วันหลักด้วย `#0a192f` และวันสแกนล่วงหน้า `+1..+3` ด้วย `#36ce66/20` พร้อม Linked Mode 1 Footer (`ตรงเป๊ะ | +1 วัน | +2 วัน | +3 วัน`) ที่อัปเดตทั้งขาไป-ขากลับพร้อมกันและสแกนเฉพาะวันเดินหน้า (`selectedDate .. selectedDate + N`), Toggle `เที่ยวเดียว/ไป-กลับ` บน Mobile ใช้ `inline-flex; width: fit-content; flex-shrink: 0` + `padding: 6px 16px`, Split Button สำหรับเลือกสนามบินย่อย (`variant="split"` พื้นเขียวมินต์ `#ecfdf5`), และ `<PartnerTrustBar />` ใต้กล่องค้นหา
- **Route Guide Pages:** `src/components/SeoFlightGuideView.tsx` + `src/components/SiteFooter.tsx` + `src/app/globals.css` — ใช้ CTA `--ot-emerald` ตัวอักษร `--ot-navy` (ไม่มี raw emoji / neon glow), Top Navbar บน Mobile (`< 640px`) แสดงปุ่ม Globe SVG อย่างเดียว (`36px`) ข้างปุ่ม `Scan` / `สแกน`, แปลงเวลาบินภาษาอังกฤษ (`formatFlightTime` เช่น `12h 15m`), วันที่ภาษาไทย/อังกฤษ (`formatThaiShortDateCe`), กราฟแท่งราคาเฉลี่ย 12 เดือน, แถบเส้นทางที่เกี่ยวข้อง, และ `<SiteFooter />` เดียวกับหน้าแรก
- **Travel Packages & Add-ons:** `TravelGearSection.tsx` (เน้นความสะอาดตา ลด sub-label / tag ที่รกสายตา, ไอคอนหัวข้อ `.ta-gear-brand-box` ใช้พื้นเขียวมินต์อ่อน `#ecfdf5` ขอบ `#a7f3d0` กับ SVG สี `--ot-navy`)
- **Admin Blog Editorial Workspace (`/admin/blog`):** `src/components/AdminBlogStudio.tsx` + `src/components/AdminEditorialIcons.tsx` + `src/components/BrandIcons.tsx` (`surface="light"`) + `src/app/globals.css` (`.ta-ed-*`) — ปรับโฉมเป็น WordPress Gutenberg + Notion workspace ใช้โลโก้ FareTarget เดียวกับหน้าแรกและไอคอน SVG ล้วน (`AdminIcon`, ไม่มี raw emoji), Desktop 3 คอลัมน์ (`250px` Collapsible Left Rail + Focus Mode, Notion-style Center Canvas + sticky Block Insert Toolbar + โหมด `Split` ซ่อนทั้ง Left Rail และ Right Inspector อัตโนมัติแล้วคืนค่าเดิมเมื่อออกจาก Split, `320px` Right Inspector 4 Accordions), และ Mobile Single-Column Canvas + Slide-Over Drawers + Sticky Bottom Action Bar (`>= 56px`)

## Mandatory Global Rule — Zero Raw Emojis Everywhere
- **ห้ามใช้ raw / random emojis ในทุกหน้าและทุก UI element ของ FareTarget** ทั้งหน้า Public Pages และ `/admin/*` Workspaces (ครอบคลุม ปุ่ม, แท็บ, หัวข้อ, badge, checklist, alert, modal, และ tooltip)
- ให้ใช้ไอคอน SVG เส้นสีเดียวที่สม่ำเสมอ (เช่น Lucide / `AdminIcon` ขนาด `16px–18px`) และกำหนดสีตาม `--ot-*` Design Tokens เสมอ

## Admin Workspace UI Guidelines (Standardized Rules for All Admin Tabs)
ใช้มาตรฐานนี้เป็นแนวทางบังคับสำหรับ Admin Tabs ทั้งหมด (`บทความ`, `AI วิจัยบทความ`, `Facebook & ตารางโพสต์`, `Travel Gear`, `คลังรูปภาพ`):
- **Brand Identity:** ใช้ `<TargetAirLogo surface="light" />` จาก `src/components/BrandIcons.tsx` ที่มุมซ้ายบนของ Top Sticky Bar (`FARE` สี `--ot-navy`, `TARGET` สี `--ot-emerald` บนพื้นสว่าง via `.ta-ed-brand`)
- **Zero Raw Emojis:** ยึดตาม Mandatory Global Rule — ห้ามใช้ raw emoji ในทุก UI element ของแอดมิน (Header, Sub-tabs, Toast, Alert, Placeholder, Button, List Item) ใช้ไอคอน SVG เส้นสีเดียว `16px–18px` (`AdminIcon` ใน `src/components/AdminEditorialIcons.tsx`) เสมอ
- **Surface Palette & Hairlines:** พื้นหลังหลัก `#f4f6f8`, พื้นผิวการ์ด/Toolbar `#ffffff`, เส้นคั่นบาง `#e5e7eb` (และ `--ot-hairline`), ปุ่ม Primary CTA ใช้ `--ot-emerald` (`#36ce66`) ตัวอักษร `--ot-navy` (`#0a192f`) แบบตัวหนา
- **Desktop Workspace Pattern (`>= 1024px`):**
  - Top Sticky Bar (`position: sticky; top: 0; z-index: 30`): ฝั่งซ้ายใช้ `<TargetAirLogo surface="light" />` + `/` + **Breadcrumb Switcher Dropdown** (ไม่มีข้อความ `Blog Workspace` และไม่มีป้าย `Supabase`/`Local`), เมนูแบ่งกลุ่ม `CONTENT` (`บทความ`, `AI วิจัย`, `คลังรูปภาพ`) และ `GROWTH & AFFILIATE` (`Facebook & ตารางโพสต์`, `Travel Gear`) พร้อมปิดด้วย click-outside / `Escape` และบันทึกแท็บ/แท็บย่อยปัจจุบันลง URL Query (`?tab=articles|research|media|facebook|gear` และ `&sub=scanner|deals|schedule`) เพื่อให้ Refresh แล้วคงอยู่หน้าเดิม; ฝั่งขวาเรียงปุ่มตามลำดับ `+ เขียนใหม่` → `บันทึก Draft` → `ดู blog` → `Approve & Publish` → Logout
  - Collapsible Left Sidebar (`~250px`) พร้อมปุ่มพับเก็บเข้า Focus Mode
  - Center Canvas + Sticky Action/Block Toolbar; เมื่อเปิดโหมด `Split` ให้ซ่อน **ทั้ง Left Rail และ Right Inspector** อัตโนมัติ (`.is-focus.is-no-inspector`) เพื่อให้ Editor + Preview กว้างเต็ม Viewport 50/50 และคืนค่าเปิด/พับเดิมของทั้งสองแถบเมื่อสลับกลับ (พร้อมปุ่ม Toggle เพื่อเปิด/ปิดเองได้ตลอดเวลา)
  - WordPress-style Right Inspector (`~320px`) แบ่งกลุ่มเป็น 4 Accordions (หมวดสำคัญ `เผยแพร่ & ตั้งเวลา` + `SEO & ภาษา` เปิดเริ่มต้น, หมวดรอง `Conversion & E-E-A-T` + `บันทึกทีม` พับเริ่มต้น)
- **Facebook & Workspace Sub-Tabs Standard:**
  - ใช้ Header การ์ดพื้นขาว `#ffffff` (`.ta-ed-subtabs-card`) แทนกล่องสีทึบเข้ม พร้อมแท็บย่อยแบบเส้นขีดล่าง (**Underline Segmented Tabs**: `.ta-ed-subtabs-bar` / `.ta-ed-subtab`)
  - จัดวาง Input และ Preview ในโครง 2 คอลัมน์การ์ด `#ffffff` ขอบ `#e5e7eb` ที่สม่ำเสมอกันทุกแท็บ (`AI วิจัย`, `Facebook`, `Travel Gear`, `คลังรูปภาพ`)
  - กล่อง `"สรุปโจทย์ที่ระบบเข้าใจก่อนสแกน"` ใช้โทนเทามินต์สะอาด `.ta-ed-summary-panel` และกล่องคำแนะนำเสริมเช่น `"วิธีหาโพสต์..."` ต้องพับเก็บใน Accordion ที่ปิดเริ่มต้น (`.ta-ed-collapse-box`) เพื่อลดความยาวหน้าจอ
- **Mobile Workspace Pattern (`< 1024px`):**
  - Top Sticky Bar แบบ **Single-Row** (ไม่มีข้อความ `Blog Workspace`/`Supabase` และไม่ตัดล้นขอบ): ฝั่งซ้ายใช้โลโก้ + Breadcrumb Switcher Dropdown (กางเต็มขอบปลอดภัย `left: 12px; right: 12px`), ฝั่งขวาแสดง `+ เขียนใหม่`, `ดู blog`, และ Logout เป็นปุ่ม **icon-only SVG** (`min-width: 36px; min-height: 36px`)
  - Single-Column Canvas เต็มความกว้าง พร้อมปุ่มเปิด **Slide-Over Drawers** (`คิวบทความ`, `ตั้งค่า & SEO` พร้อมจุดสีส้ม `.ta-ed-amber-dot` เมื่อยังไม่ครบเกณฑ์)
  - แถบคำสั่งบนมือถือเลื่อนแนวนอนได้ (`overflow-x: auto`) และมี **Sticky Bottom Action Bar** ความสูง `>= 56px` รองรับ `env(safe-area-inset-bottom)` (`บันทึก Draft` + `Approve & Publish`)
- **AI Grounded Rewrite Drawer & Preview Modal (`AdminBlogStudio.tsx`, `globals.css`):**
  - Drawer ข้างขวา (`.ta-ed-ai-drawer` กว้าง `min(520px, 100vw)`, สูง `100dvh`) ต้องใช้ `.ta-ed-ai-tabs` (`flex-shrink: 0; margin-top: 0; border-bottom: 1px solid #E5E7EB`) ร่วมกับ `.ta-ed-ai-drawer-body` (`min-height: 0; overflow-y: auto`) และสไตล์ `.ta-ed-seg` / `.ta-ed-seg-btn` เพื่อให้ปุ่ม Scope Selector (`ทั้งบทความ` / `เฉพาะหัวข้อ H2`) มองเห็นครบไม่ถูกซ้อนทับ
  - กล่องผลลัพธ์จาก AI (`.ta-ed-ai-proposal`) มีปุ่ม **`พรีวิว`** (`AdminIcon name="eye"`) เพื่อเปิด **Preview Modal** (`.ta-ed-preview-modal`, `z-index: 80`, Desktop `900px × 85vh` / Mobile `100vw × 100dvh`) พร้อม Segmented Toggle สลับระหว่าง **`ฉบับใหม่ (AI แก้ไข)`** กับ **`ฉบับเดิม (ปัจจุบัน)`** เรนเดอร์ผ่าน `<BlogArticleRenderer />`, แสดงแหล่งอ้างอิงที่จะเพิ่มเข้า `References`, และ Sticky Footer (`นำไปใช้ในบทความ (Apply)` + `ปิด`)

## Blog Visual & Infographic Standards (Price Radar & Auto Blog Covers)
ใช้มาตรฐานนี้สำหรับตัวสร้างภาพบทความทั้งหมด (`src/lib/infographic-generator.ts`, `src/lib/infographic-canvas.ts`, `src/lib/blog-cover-generator.ts`, `src/lib/blog-visual-labels.ts`):
- **Dark Navy Brand Palette:** พื้นหลังหลัก `#0a192f` พร้อมรัศมีเงามุมบนแบบนุ่มนวล (`#0284c7` / `#36ce66` ความทึบต่ำ ห้ามใช้ neon ม่วง/ฉูดฉาด และห้ามใส่ raw emoji)
- **Official Homepage Two-Tone Logo:** ใช้ไอคอนวงกลมขอบเขียว `#36ce66` ที่มีเส้นประและเครื่องบินสีขาวเอียง 45° คู่กับคำว่า `FARE` (`#ffffff`) + `TARGET` (`#36ce66`) เสมอ (ทั้ง SVG และ Canvas PNG)
- **Price Radar Layout (`1200×675`, `16:9`):**
  - หัวมุมขวาบนใช้ frosted pill เช่น `PRICE RADAR` (ไม่ใส่คำซ้ำกับโลโก้)
  - อันดับ #1 ไฮไลต์พื้น emerald โปร่งแสง + ขอบ `#36ce66` + badge `ถูกที่สุด` / `Best Deal` + แถบและราคาสี `#36ce66`
  - อันดับ #2–#4 ใช้พื้น dark slate โปร่งแสง + แถบสี cool-slate (`#64748b`) + ราคาสีขาว `#ffffff`
  - เผื่อความกว้างคอลัมน์ชื่อเส้นทาง/สายการบินไม่ให้ข้อความถูกตัดกลางคำ (`>= 420px`)
- **Footer & Zero Attribution Leak:** ด้านล่างซ้ายใช้ไอคอนวงกลมติ๊กถูก SVG `#36ce66` + ข้อความสรุปส่วนต่างราคาสีขาว ด้านล่างขวาแสดงเฉพาะ `faretarget.com` เท่านั้น (ห้ามแสดงเครดิต Travelpayouts บนภาพ)
- **Route Arrow & Auto Caption Standards:** ทุกแถวเส้นทางบน Price Radar ต้องมีลูกศร `→` ที่มองเห็นได้ชัดเจนระหว่างต้นทางกับปลายทาง (แยกวาดด้วย vector arrow บน Canvas และ `<tspan>` font-safe `#36ce66` บน SVG พร้อมย่อข้อความไม่ให้ทับ badge) และคำบรรยายใต้ภาพ (`<figcaption>`) ต้องใช้ข้อความสรุปภาษาเดียวกับบทความพร้อมชื่อต้นทาง-ปลายทาง ราคาเริ่มต้นจริง และ `faretarget.com` (ห้ามใช้ `"FareTarget Infographic Summary"`)
- **Cover Preview & `[scan ...]` CTA Banner (`BlogArticleRenderer.tsx`, `blog-markdown.ts`, `AdminBlogStudio.tsx`):**
  - รูปตัวอย่างปกใน `รูปปก & อัปโหลดสื่อ` (`.ta-ed-cover-thumb`) ต้องอยู่ใน normal flow ภายในกรอบ `overflow: hidden` อัตราส่วน `16:9` (`144×80px` บน Desktop) และจำกัด `<img>` ด้วย `width: 100%; height: 100%; object-fit: cover; display: block;` ห้ามใช้ `absolute` หรือล้นเป็นพื้นหลัง
  - Shortcode `[scan origin="..." dest="..." label="..."]` (ทั้งแบบแยกบรรทัดเดี่ยวและแบบแทรกท้ายย่อหน้า) ต้องถูกแปลงเป็น Scan CTA Banner Box เต็มความกว้างโทน `--ot-navy` (`#0A192F`) + ปุ่ม `--ot-emerald` (`#36CE66`) พร้อม SVG icon ล้วน (zero raw emojis)
- **Auto TH/EN/DE Localization:** แปลงรหัสระบบ (`BKK,DMK`, `FRA`, `MUC`, `ZRH`, `VIE`, `COUNTRY_JP`, `METRO_TYO`, `Transit 1 stop`, วันที่ ISO) เป็นชื่อเมือง/ประเทศและข้อความภาษาไทย อังกฤษ หรือเยอรมันอัตโนมัติตามภาษาบทความ (`src/lib/blog-visual-labels.ts`) พร้อมแสดงสกุลเงิน `EUR` (`€`) สำหรับบทความภาษา `de`
- **SEO & Google Discover (`1200×630` Cover / `1200×675` Infographic):** ความกว้าง `>= 1200px`, ชื่อไฟล์ PNG และ `alt` text ใช้คำเรียกเส้นทางที่เป็นธรรมชาติ ปราศจากรหัสระบบดิบ

## UI Notes / Recent Decisions
- ยึดตาม Mockup/Screenshot ที่มีเครื่องหมายกำกับเป็นหลัก ห้ามปรับสไตล์ส่วนอื่นนอกเหนือจากที่สั่ง
- **Currency & Language Switcher Decoupled (`2026-12-11`):** `<CurrencySwitcher />` (`THB / EUR / CHF / USD`) แยกอิสระจาก `<LanguageSwitcher />` (`TH / EN / DE`) บน Desktop Navbar และใช้ `.ta-globe-lang-grid` (3 คอลัมน์) + `.ta-globe-curr-grid` (4 คอลัมน์) ใน Mobile Globe Drawer รวมถึง `.ta-curr-light-select` บนหน้านอก Hero
- **German DACH Experience (`/de/*`):** หน้า `/de` ใช้ Copy ภาษาเยอรมัน (ปลอด raw emoji), ตั้ง origin เริ่มต้นตาม DACH (`FRA`/`ZRH`/`VIE`), แสดง Klook DACH Travel Gear Cards (คง `DISABLED_GEAR_MERCHANTS`), จัดลำดับคู่มือเส้นทาง DACH (`FRA-BKK`, `MUC-HKT`, `ZRH-BKK`, `VIE-BKK`, `FRA-TYO`) ขึ้นก่อน และเชื่อม Footer ไปยัง `/de/impressum` และ `/de/datenschutz`
