# Current Task Spec

- **Task ID / Name:** hero-search-minimal-single-row-and-trust-bar-polish
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
1. ปรับปรุง UI ของ Hero Flight Search Card ให้ดูสะอาดตาและ Minimal มากขึ้น: เพิ่มขนาดฟอนต์ในแถบ Control Bar (`.ta-control-card`) เป็น `14px`, เพิ่มช่องว่างบน-ล่าง (padding/margin), และ **ปิดการเพิ่มแถวเที่ยวบินที่ 2** ให้ค้นหาได้เฉพาะแถวเดียว (Single Row)
2. อัปเกรด **Partner Trust Bar** ใต้กล่องค้นหาให้มีช่องว่างบน-ล่าง (margin/padding) มากขึ้น ขยายขนาดตัวอักษรหัวข้อ `"พาร์ทเนอร์ของเรา"` และขยายขนาดโลโก้พาร์ทเนอร์ทั้ง 6 แบรนด์ให้ชัดเจนสมดุลตามภาพ Mockup

## 2. Target Files
- `src/components/TargetAirApp.tsx` (ปิด/ซ่อนปุ่ม `+ เพิ่มเที่ยวบินอื่น (1/2 แถว)` และล็อกจำนวนแถวเที่ยวบินเหลือ 1 แถว)
- `src/components/PartnerTrustBar.tsx` (ขยายขนาดหัวข้อและปรับโลโก้ 6 แบรนด์ให้ใหญ่และคมชัดขึ้น)
- `src/app/globals.css` (ปรับ `font-size: 14px` ใน `.ta-control-card`, เพิ่ม vertical spacing ของ Search Taskbar และ Trust Bar)

## 3. Exact Changes
### A. Hero Search Control Bar & Single-Row Form (`TargetAirApp.tsx`, `globals.css`)
- **คงตำแหน่ง `ตรงเป๊ะ / ±1 / ±2 / ±3` ไว้ที่ `.ta-control-card` ตามเดิม** (ห้ามย้ายเข้าไปในปฏิทิน)
- **ปรับ Font Size เป็น `14px`:** กำหนดขนาดตัวอักษรของ Control ทั้งหมดใน `.ta-control-card` (`เที่ยวเดียว / ไป-กลับ`, `ตรงเป๊ะ / ±1 / ±2 / ±3`, `ผู้ใหญ่ 1 ท่าน`, `บินตรงเท่านั้น`) เป็น `14px` ให้อ่านง่ายชัดเจนขึ้น
- **เพิ่มความโปร่งและ Minimal (Vertical Spacing):** เพิ่ม `padding-top` / `padding-bottom` และ `margin` บน-ล่างของ `.ta-control-card` และ `.ta-form-card` ให้มีพื้นที่หายใจมากขึ้น ดูโปร่งและ Minimal (คงความสูง Mobile ที่เหมาะสมและไม่ทำให้ปุ่ม `ไป-กลับ` ล้นกรอบบน Android)
- **ปิดการทำงานของการเลือกแถวที่ 2 (Single Row Only):**
  - ลบหรือซ่อนปุ่ม `+ เพิ่มเที่ยวบินอื่น (1/2 แถว)` ออกจาก `.ta-form-card` และจำกัด state/UI ให้แสดงเฉพาะเที่ยวบินแถวเดียว (1 แถว)
  - จัดกลุ่มปุ่ม Action ด้านล่างขวาของ `.ta-form-card` (`แจ้งเตือน` และ `ค้นหาตั๋วเครื่องบิน`) ให้เรียงชิดขวาอย่างสมดุลโดยไม่มีพื้นที่ปุ่มเพิ่มแถวฝั่งซ้าย

### B. อัปเกรด Partner Trust Bar (`PartnerTrustBar.tsx`, `globals.css`)
- **เพิ่ม Margin & Padding บน-ล่าง:** เพิ่ม `padding-top` / `padding-bottom` ภายในกล่อง `.ta-trust-bar` (เช่น `24px–28px`) และเพิ่มช่องว่างระหว่างหัวข้อ `"พาร์ทเนอร์ของเรา"` กับแถวโลโก้ (เช่น `16px–20px`) รวมถึง `margin-top` / `margin-bottom` ของกล่องให้ดูโปร่งสบายตา
- **ขยายขนาดตัวอักษรหัวข้อ:** ขยายฟอนต์ของ `"พาร์ทเนอร์ของเรา"` / `"Our Partners"` ให้ใหญ่และอ่านชัดขึ้น (เช่น `14px`–`15px` สี `var(--ot-muted)` หรือ `var(--ot-charcoal)` ความทึบเหมาะสม)
- **ขยายขนาดโลโก้พาร์ทเนอร์ (6 แบรนด์):**
  - ปรับโลโก้ทั้ง 6 แบรนด์ (`Aviasales`, `Trip.com`, `Agoda`, `Expedia`, `Kiwi.com`, `Klook`) ให้มีขนาดใหญ่ขึ้นอย่างเห็นได้ชัด (ความสูงโลโก้ประมาณ `26px–32px` บน Desktop) และใช้สไตล์ Monochrome SVG Wordmark/Logo ที่คมชัด (ไม่ใช้ไอคอนกลมเล็กคู่กับข้อความธรรมดา)
  - คงสี Monochrome โทน `var(--ot-charcoal)` (`opacity: 0.75` และ `opacity: 1` เมื่อ Hover)
  - **Responsive:** Desktop เรียงแนวนอน 1 แถว 6 โลโก้ (`justify-content: space-between` หรือ `space-evenly`) / Mobile (`< 640px`) เรียง Grid `3 × 2` ขนาดสมดุล ไม่ล้นจอ

## 4. Do Not Touch
- **ห้ามเปลี่ยน Theme ปัจจุบัน** (`--ot-navy`, `--ot-emerald`, `#f4f6f8`, `.ta-hero` 4-Corner Aura Mesh Gradient, ฟอนต์หลัก)
- **ห้ามเปลี่ยน `<TargetAirLogo />` และ Header ด้านบน**
- **ห้ามแก้ `SubAirportPopover.tsx` และ `SmartAirportPicker.tsx`** (คงตำแหน่ง Split Button สนามบินย่อย `#ecfdf5` และปฏิทินเดิมไว้ทั้งหมด)
- **ห้ามใส่ raw emoji** ในทุกจุด (ยึด Mandatory Global Zero-Emoji Rule)
- **ห้ามแตะต้อง** Search API logic, Travelpayouts affiliate links, tracking parameters, SEO headings (`H1`, `H2`), `TravelGearSection.tsx`, `SiteFooter.tsx` และหน้า `/admin/*`

## 5. Verification
- [ ] ฟอนต์ในแถบ Control Bar (`.ta-control-card`) มีขนาด `14px` อ่านง่าย และมีช่องว่างบน-ล่างที่โปร่ง Minimal
- [ ] ปุ่ม `+ เพิ่มเที่ยวบินอื่น (1/2 แถว)` ถูกปิด/นำออกแล้ว ค้นหาได้ 1 แถวอย่างสมบูรณ์ โดยปุ่ม `แจ้งเตือน` และ `ค้นหาตั๋วเครื่องบิน` จัดวางสมดุล
- [ ] `PartnerTrustBar` มี padding/margin บน-ล่างกว้างขึ้น หัวข้อ `"พาร์ทเนอร์ของเรา"` และโลโก้ 6 แบรนด์ใหญ่คมชัดขึ้นทั้ง Desktop (1 แถว) และ Mobile (3×2)
- [ ] Mobile Android: ปุ่ม `ไป-กลับ` ไม่ล้นกรอบ (`inline-flex; width: fit-content; flex-shrink: 0`) และไม่มี horizontal overflow
- [ ] `npm run lint` และ Build ผ่านโดยไม่มี Error

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. Do not run `git commit`, `git push`, or `npm run deploy` until the user explicitly confirms "Deploy ได้เลย".
