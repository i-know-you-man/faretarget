# Context: Marketing, SEO & Affiliate

## Affiliate Integration
- **Primary Partner:** Travelpayouts (`TRAVELPAYOUTS_MARKER: 812067`, `TRAVELPAYOUTS_TRS: 607889`, `TRAVELPAYOUTS_SUBSCRIBED_PROGRAMS: klook:4110:137`)
- **AdSense:** `NEXT_PUBLIC_ADSENSE_CLIENT_ID: ca-pub-3069465509378207`
- **Affiliate Sections & Routes:** ระบบค้นหาตั๋วเครื่องบิน, Travel Gear & Add-ons (`TravelGearSection.tsx`), Redirect routes (`src/app/go/[code]`, `src/app/go/gear`, `src/app/d/[code]`)
- **Link / Tag Rules:** ห้ามลบหรือแก้พารามิเตอร์ Affiliate ID / Tracking Link เดิมโดยไม่ได้รับอนุญาต

## SEO & Content Structure
- หน้า Popular Route Guides และ FAQ ต้องคงโครงสร้าง Heading (H1-H3) และ Schema เดิมไว้

## Facebook & Post Scheduler
- **Core Files:** `src/lib/social-scheduler.ts`, `src/lib/facebook-social.ts`, `src/components/AdminFacebookPanel.tsx`, `src/app/api/admin/social/daily-deal/route.ts`
- **Content Strategy:** โพสต์ 4 รอบ/วัน (`09:00` `daily_deal`, `12:30` `split_hack`, `17:30` `airport_compare`, `20:30` `long_haul_deal`) พร้อมลิงก์จอง/สแกนใน First Comment (`utm_source=facebook`)
- **Route & Pillar Rules:** หมุนเวียน 5 โซน (`domestic_th`, `china`, `popular_asia`, `europe`, `americas_other`), คัด 3 Candidate หาดีลที่ถูกกว่า `benchmarkPrice` จริง, และล็อกห้ามโพสต์เมืองปลายทาง (`dest`) ซ้ำภายในวันเดียวกัน
