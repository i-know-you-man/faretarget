# Current Task Spec

- **Task ID / Name:** hero-search-compact-grouping-and-trust-bar
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
1. ปรับปรุงการจัดกลุ่ม (Grouping) และความกะทัดรัด (Compact spacing) ของ Hero Flight Search Card บนหน้าแรกให้ดูเป็นระเบียบและอ่านง่ายขึ้นทั้ง Desktop และ Mobile โดย **คง Theme ปัจจุบัน (`--ot-*`), Logo (`<TargetAirLogo />`), Header, โครงสร้าง 2-Card Elevated Layout (`.ta-control-card` + `.ta-form-card`) และตำแหน่ง Split Button สนามบินย่อยเดิมไว้ 100%**
2. เพิ่ม **Partner Trust Bar** ใต้ Hero Flight Search Card แสดงหัวข้อ `"พาร์ทเนอร์ของเรา"` (EN: `"Our Partners"`) พร้อมโลโก้ 6 พาร์ทเนอร์ในเครือ Travelpayouts

## 2. Target Files
- `src/components/TargetAirApp.tsx`
- `src/components/PartnerTrustBar.tsx`
- `src/app/globals.css`
- `.agent-tasks/context/ux-ui.md`
- `.agent-tasks/HANDOFF.md`

## 3. Exact Changes
### A. ปรับปรุง Grouping & Compact Layout (`TargetAirApp.tsx`, `globals.css`)
- คงโครงสร้าง 2-Card Elevated Layout เดิม (`.ta-control-card` + `.ta-form-card`) และตำแหน่ง Sub-Airport Split Button (`variant="split"` `#ecfdf5`)
- จัดกลุ่ม Control ใน `.ta-control-card` (`Trip Type` + `Date Flex Window`, และ `Passenger` + `Stops Filter`) พร้อมเส้นแบ่งแนวตั้งบาง (`--ot-hairline`) บน Desktop และคง Grid 3 แถว `40px` บน Mobile ด้วย `display: contents`
- ลด padding/gap แนวตั้งของ `.ta-hero`, `.ta-search-stack`, `.ta-control-card`, `.ta-form-card`, `.ta-capsule-stack`, `.ta-bottombar` ให้กระชับ
- แยกโซนตัวเลือกเสริม (`+ เพิ่มเที่ยวบินอื่น`) ออกจากกลุ่ม Action (`แจ้งเตือน` + `Retry` + `ค้นหาตั๋วเครื่องบิน`) ใน `.ta-bottombar`
- Zero raw emojis: ใช้ SVG icon เส้นสีเดียวขนาด `16px–18px` เท่านั้น

### B. เพิ่ม Partner Trust Bar (`PartnerTrustBar.tsx`, `TargetAirApp.tsx`, `globals.css`)
- วางใต้ Hero Flight Search Card ภายในความกว้าง `max-width: 1040px` ก่อนส่วนทริปยอดฮิต / เส้นทางยอดนิยม
- พื้นหลัง `#ffffff`, ขอบ `1px solid var(--ot-hairline)`, หัวข้อสี `var(--ot-muted)` จัดกึ่งกลาง (`พาร์ทเนอร์ของเรา` / `Our Partners`)
- โลโก้ Monochrome SVG/Wordmark 6 แบรนด์เท่านั้น (`Aviasales`, `Trip.com`, `Agoda`, `Expedia`, `Kiwi.com`, `Klook`) สี `var(--ot-charcoal)` opacity `0.65` (hover `1`)
- Desktop 1 แถว 6 โลโก้ / Mobile `< 640px` Grid 3×2 ไม่มี horizontal overflow

## 4. Do Not Touch
- Theme ปัจจุบัน (`--ot-navy`, `--ot-emerald`, `#f4f6f8`, `.ta-hero` 4-Corner Aura Mesh Gradient, ฟอนต์หลัก)
- `<TargetAirLogo />` และเมนูใน Header
- `SubAirportPopover.tsx` และ `SmartAirportPicker.tsx` และ Mobile fixes (`40px` / `68px`, Toggle `ไป-กลับ` บน Android, Modals `100dvh`)
- Search logic, API calls, Travelpayouts affiliate links, tracking parameters, SEO headings (`H1`, `H2`), `TravelGearSection.tsx`, `SiteFooter.tsx`, `/admin/*`

## 5. Verification
- [ ] Hero Search Card กระชับและจัดกลุ่มชัดเจนทั้ง Desktop และ Mobile โดยคงโครงสร้าง/Theme/Header/Logo และ Split Button เดิม
- [ ] Mobile Android: ปุ่ม `ไป-กลับ` ไม่ล้นกรอบ และไม่มี horizontal overflow
- [ ] `PartnerTrustBar` แสดงหัวข้อ `"พาร์ทเนอร์ของเรา"` / `"Our Partners"` และโลโก้ Monochrome 6 แบรนด์ (1 แถว Desktop / 3×2 Mobile) ไม่มี raw emoji
- [ ] `npm run lint` และ `npm run build` ผ่านโดยไม่มี Error

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. Do not run `git commit`, `git push`, or `npm run deploy` until the user explicitly confirms "Deploy ได้เลย".
