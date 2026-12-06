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
- **Hero Flight Search Card:** `src/components/TargetAirApp.tsx` + `src/components/SmartAirportPicker.tsx` + `src/components/SubAirportPopover.tsx` + `src/app/globals.css` — ใช้ 2-Card Elevated Layout (`.ta-control-card` แถวเดียวบน Desktop / 3 แถวสูง `40px` เท่ากันบน Mobile + `.ta-form-card` พับได้ด้วยปุ่ม `⌃`), Toggle `เที่ยวเดียว/ไป-กลับ` บน Mobile ใช้ `inline-flex; width: fit-content; flex-shrink: 0` + `padding: 6px 16px` รองรับฟอนต์ไทยบน Android ไม่ล้นกรอบ, Split Button สำหรับเลือกสนามบินย่อย (`variant="split"` พื้นเขียวมินต์ `#ecfdf5`), Fixed CSS Grid, ช่อง Route/Date บน Mobile สูง `68px` เท่ากัน, Full-Screen Mobile Modals (`100dvh`, Header `56px`, Pill Search `44px`), และ Desktop City/Sub-Airport Popups ใช้ Pill Search `44px` + SVG Icons ทั้งหมด (Instant-update ไม่มีปุ่ม Confirm บน Desktop)
- **Route Guide Pages:** `src/components/SeoFlightGuideView.tsx` + `src/components/SiteFooter.tsx` + `src/app/globals.css` — ใช้ CTA `--ot-emerald` ตัวอักษร `--ot-navy` (ไม่มี raw emoji / neon glow), Top Navbar บน Mobile (`< 640px`) แสดงปุ่ม Globe SVG อย่างเดียว (`36px`) ข้างปุ่ม `Scan` / `สแกน`, แปลงเวลาบินภาษาอังกฤษ (`formatFlightTime` เช่น `12h 15m`), วันที่ภาษาไทย/อังกฤษ (`formatThaiShortDateCe`), กราฟแท่งราคาเฉลี่ย 12 เดือน, แถบเส้นทางที่เกี่ยวข้อง, และ `<SiteFooter />` เดียวกับหน้าแรก
- **Travel Packages & Add-ons:** `TravelGearSection.tsx` (เน้นความสะอาดตา ลด sub-label / tag ที่รกสายตา, ไอคอนหัวข้อ `.ta-gear-brand-box` ใช้พื้นเขียวมินต์อ่อน `#ecfdf5` ขอบ `#a7f3d0` กับ SVG สี `--ot-navy`)

## UI Notes / Recent Decisions
- ยึดตาม Mockup/Screenshot ที่มีเครื่องหมายกำกับเป็นหลัก ห้ามปรับสไตล์ส่วนอื่นนอกเหนือจากที่สั่ง
