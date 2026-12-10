# Context: Marketing, SEO & Affiliate

## Affiliate Integration
- **Primary Partner:** Travelpayouts (`TRAVELPAYOUTS_MARKER: 812067`, `TRAVELPAYOUTS_TRS: 607889`, `TRAVELPAYOUTS_SUBSCRIBED_PROGRAMS: klook:4110:137`)
- **AdSense:** `NEXT_PUBLIC_ADSENSE_CLIENT_ID: ca-pub-3069465509378207`
- **Affiliate Sections & Routes:** ระบบค้นหาตั๋วเครื่องบิน (ส่งต่อ active `currency` = `THB|EUR|CHF|USD` เข้า Aviasales/Google Flights deep links), Travel Gear & Add-ons (`TravelGearSection.tsx`, รวม Klook DACH cards `klook-dach-*` บน `/de` โดยคง `DISABLED_GEAR_MERCHANTS`), Redirect routes (`src/app/go/[code]`, `src/app/go/gear`, `src/app/d/[code]`)
- **Link / Tag Rules:** ห้ามลบหรือแก้พารามิเตอร์ Affiliate ID / Tracking Link เดิมโดยไม่ได้รับอนุญาต

## SEO & Content Structure
- หน้า Popular Route Guides และ FAQ ต้องคงโครงสร้าง Heading (H1-H3) และ Schema เดิมไว้บน TH/EN และขยายคู่ขนานสู่ `/de`, `/de/flights/[slug]` (`FRA->BKK`, `MUC->HKT`, `ZRH->BKK`, `VIE->BKK`, `FRA->TYO`), `/de/blog`, `/de/impressum`, `/de/datenschutz`

## Facebook & Post Scheduler
- **Core Files:** `src/lib/social-scheduler.ts`, `src/lib/facebook-social.ts`, `src/components/AdminFacebookPanel.tsx`, `src/app/api/admin/social/daily-deal/route.ts`
- **Content Strategy:** โพสต์ 4 รอบ/วัน (`09:00` `daily_deal`, `12:30` `split_hack`, `17:30` `airport_compare`, `20:30` `long_haul_deal`) พร้อมลิงก์จอง/สแกนใน First Comment (`utm_source=facebook`)
- **Route & Pillar Rules:** หมุนเวียน 5 โซน (`domestic_th`, `china`, `popular_asia`, `europe`, `americas_other`), คัด 3 Candidate หาดีลที่ถูกกว่า `benchmarkPrice` จริง, และล็อกห้ามโพสต์เมืองปลายทาง (`dest`) ซ้ำภายในวันเดียวกัน

## BLOG ARTICLE SEO RULESET — Universal Standard (2026)

### 1. Frontmatter & Separate Social Metadata
- **SEO Title (`meta_title`):** 50–65 ตัวอักษร (TH) / 50–60 ตัวอักษร (EN) เน้น Search Intent และคีย์เวิร์ดหลักตั้งแต่ต้นประโยค
- **Meta Description (`meta_description`):** 140–160 ตัวอักษร สรุปจุดขายและข้อมูลสำคัญชัดเจนสำหรับ Google SERP
- **Separate OG Title (`og_title`):** 60–90 ตัวอักษร เขียน Hook เพื่อดึงดูดการคลิกบน Facebook / LINE / Social Feed แยกจาก SEO Title
- **Separate OG Description (`og_description`):** 100–200 ตัวอักษร กระตุ้นความสนใจและบริบทความคุ้มค่าบน Social Feed

### 2. URL Slug Standards
- ยาว 3–6 คำ ใช้ `kebab-case` ภาษาอังกฤษ (`a-z`, `0-9`, `-`) เท่านั้น
- **Frozen After Publish:** เมื่อบทความเผยแพร่ (`published`) แล้ว ห้ามเปลี่ยน Slug โดยพลการ เพื่อรักษาอันดับ SEO และลิงก์เดิมที่ถูกแชร์ไปแล้ว

### 3. Heading & Content Structure (REI / Runners Need Editorial Template)
- **H1:** มีเพียง 1 เดียวต่อหน้า (ไม่ซ้ำ `# H1` ในเนื้อหา Markdown) และต้องมี Keyword หลัก
- **H2:** จำนวน 3–8 หัวข้อ ขับเคลื่อนด้วย User-Intent / คำถามตัดสินใจของนักเดินทาง (แต่ละ H2 ต้องมีเนื้อหา >= 2 ย่อหน้าหรือตารางเปรียบเทียบ)
- **H3:** ใช้เฉพาะอยู่ภายใน H2 เท่านั้น (เช่น H3 Comparison Buckets แยกตามสายการบิน/สนามบิน/ช่วงราคา)
- **Word Count:** ความยาวเนื้อหาไม่ต่ำกว่า **800 คำ** (นับคำภาษาไทยแม่นยำด้วย `Intl.Segmenter('th', { granularity: 'word' })`)
- **Required Editorial Sections:**
  1. **Executive Roadmap Intro:** ระบุปัญหาที่พบและผลลัพธ์เฉพาะเจาะจงที่ผู้อ่านจะได้ (เน้นตัวหนาสำหรับ Key Takeaways / เงื่อนไขราคาขาไป-ขากลับ-ไปกลับ)
  2. **Myth-Busting Callouts:** อย่างน้อย 1–2 จุด หักล้างความเชื่อผิดๆ ของการจองตั๋วหรือการเดินทางสนามบินด้วยข้อมูลจริง
  3. **H3 Comparison Buckets & Benchmark Tables:** ตัวเลขเทียบราคา เวลาบิน น้ำหนักกระเป๋า ภาษีสนามบิน (หากยังไม่ประกาศทางการให้ระบุ `"รอประกาศทางการ"`)
  4. **Actionable Summary Checklist:** สรุปเช็กลิสต์ก่อนตัดสินใจจอง
  5. **FAQ Section:** อย่างน้อย 2 คำถาม-คำตอบ (`faqs_json` และ/หรือ `<details>`) พร้อมออก `FAQPage` JSON-LD Schema

### 4. Topic Cluster & Internal Linking
- โครงสร้าง **Hub-and-Spoke**: บทความหนึ่งต้องมี **Internal Link (`[label](/...)`) อย่างน้อย 2 ลิงก์** ชี้ไปยังหน้ารวม/บทความ/Route Guide ที่เกี่ยวข้องใน FareTarget ด้วย Anchor Text ที่สื่อความหมายชัดเจน
- เชื่อมโยงสลับภาษา (`th`, `en`, `de`, `x-default`) ผ่าน `translation_group_id` และ Render `hreflang` + `canonical` ที่ปราศจาก Query Parameters (รวมใน `sitemap.ts`)

### 5. Infographic & Visual Standards (Zero Raw Emojis)
- ห้ามใช้ Raw Emoji ในหัวข้อ เนื้อหา CTA และสเปก Infographic ทุกประเภท ให้ใช้ไอคอน SVG เส้นสีเดียว (`--ot-*`) เท่านั้น
- โทนสี FareTarget (`#0a192f`, `#36ce66`, `#e6f7ed`), ขนาด `1200×630` (หรือ `1200×675` 16:9), รองรับ 3 รูปแบบมาตรฐาน:
  1. **Comparison Grid** (เช่น เทียบสนามบิน BKK vs DMK, Full-Service vs Low-Cost)
  2. **Decision Flowchart** (แผนผังตัดสินใจเลือกเส้นทาง/วันบินทีละขั้น)
  3. **Checklist Card** (เช็กลิสต์เตรียมตัว/ตรวจเงื่อนไขก่อนกดจอง)
