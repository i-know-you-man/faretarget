# Project Handoff (ภาพรวมล่าสุด)

- **Project Name:** FareTarget (faretarget.com)
- **Tech Stack:** Next.js, Cloudflare Workers, Supabase
- **Last Updated:** 2026-12-06

## สถานะล่าสุด (Recent Changes)
- 2026-12-06 [UX/UI]: เก็บงาน UI 3 จุด (`SmartAirportPicker.tsx`, `SubAirportPopover.tsx`, `SeoFlightGuideView.tsx`, `globals.css`) — แก้ `ไป-กลับ` ล้นกรอบบน Android (`inline-flex w-fit shrink-0`), ปรับ Desktop City/Sub-Airport popups เป็น Pill Search `44px` + แทนที่ emoji/สัญลักษณ์ด้วย SVG Icons ทั้งหมด (Instant-update คงเดิม), แก้ Mobile Route Guide Navbar เป็นไอคอน Globe ล้วน + ปุ่ม `Scan`/`สแกน`, และแปลงเวลาบินภาษาอังกฤษ (`12h 15m`)
- 2026-12-06 [UX/UI]: ปรับโฉมหน้า Route Guide (`SeoFlightGuideView.tsx`, `SiteFooter.tsx`, `TravelGearSection.tsx`, `TargetAirApp.tsx`, `globals.css`) — ใช้ CTA `--ot-emerald`/`--ot-navy` ไร้ emoji/neon glow, แปลงวันที่แถบสถานะด้วย `formatThaiShortDateCe`, เพิ่มกราฟแท่ง 12 เดือน + แถบเส้นทางที่เกี่ยวข้อง, ปรับไอคอน `TravelGearSection` เป็นเขียวมินต์อ่อน, และ Reuse Homepage Footer (`SiteFooter`)
- 2026-12-06 [UX/UI]: แก้บั๊ก Mobile Hero Controls และอัปเกรด Mobile Modals (`TargetAirApp.tsx`, `SmartAirportPicker.tsx`, `SubAirportPopover.tsx`, `globals.css`) — แก้ `ไป-กลับ` ล้นขอบ (`inline-flex w-fit`), ใช้ SVG chevron เดียวกันใน `บินตรงเท่านั้น`, ล็อกความสูง `40px` ทั้ง 3 แถวบน Card 1 และ `68px` สำหรับช่อง Route/Date, พร้อม Full-Screen Mobile Modals (`100dvh`, Header `56px`, Pill Search `44px`) ทั้งเลือกเมืองและเลือกสนามบินย่อย
- 2026-12-06 [UX/UI]: ปรับปรุง Hero Flight Search เป็น 2-Card Elevated Layout (`TargetAirApp.tsx`, `SubAirportPopover.tsx`, `globals.css`) — Card 1 แถวเดียวบน Desktop (ตัด prefix `ผู้โดยสาร:`/`สแกนวันใกล้เคียง:`, เพิ่มปุ่มพับ `⌃`), Card 2 ใช้ Split Button สนามบินย่อย (`#ecfdf5`), ตัดกล่องว่างท้ายแถวเมื่อมี 1 แถว, Swap `⇄`/`⇅`, และลบปุ่มย่อซ้ำซ้อน
- 2026-12-06 [UX/UI]: ปรับโฉม Hero Flight Search Card เป็น Unified Elevated White Card (`TargetAirApp.tsx`, `globals.css`) — จัดคอลัมน์ด้วย Fixed CSS Grid ให้แถว 1 และแถว 2 ตรงแนวตั้ง 100%, แยกคอลัมน์วันขากลับชัดเจน, ย้าย Sub-Airport Badge ไว้บนขวาช่อง, ใช้ SVG Swap/Trash, และจัด Mobile stacked layout
- 2026-12-06 [Coding/Logic]: ขยาย `SEO_ROUTE_GUIDES` เป็น 5 โซน (`domestic_th`, `china`, `popular_asia`, `europe`, `americas_other`) รวม 36 เส้นทาง (เพิ่มในประเทศ 9 เมือง จีน 6 เมือง และต่างประเทศ) พร้อมอัปเกรด `social-scheduler.ts` ให้หมุนเวียน 5 โซนไม่ซ้ำโซนติดกัน, Same-Day Destination Lock, True Deal Selection (เทียบ 3 Candidate), และปรับ `weekend_escape` รองรับไทย/เอเชีย (`seo-routes.ts`, `social-scheduler.ts`, `facebook-social.ts`)
- 2026-12-06 [Coding/Logic]: อัปเกรดระบบ Facebook & Post Scheduler (`social-scheduler.ts`, `facebook-social.ts`, `AdminFacebookPanel.tsx`, `daily-deal/route.ts`, `seo-routes.ts`) — เพิ่ม Same-Day Destination Lock, Multi-Region Rotation, True Deal Selection (เทียบ 3 Candidate), และ Pillar ใหม่ (`long_haul_deal`, `weekend_escape` พร้อม Preset 20:30)
- 2026-12-05 [UX/UI]: ปรับปรุงหน้า Travel Packages & Add-ons (`TravelGearSection.tsx`)

## กฎเหล็กของโปรเจกต์ (Global Rules)
- ห้ามแก้ไฟล์หรือฟังก์ชันที่ไม่ได้ระบุใน `CURRENT_TASK.md`
- ก่อนแก้ไฟล์ทุกครั้ง ต้องสรุปแผนและรายชื่อไฟล์ที่จะแก้ให้ตรวจและยืนยันก่อน
- ต้องเช็ก Build / Lint ให้ผ่านก่อนปิดงานทุกครั้ง
