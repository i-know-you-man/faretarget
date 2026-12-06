import type {
  BlogFaqItem,
  BlogPost,
  BlogReferenceItem,
  BlogSeoAudit,
  BlogStatus,
  InfographicSpec,
  UpsertBlogPostInput,
} from "./blog-types";

const g = globalThis as unknown as {
  __ftBlogPosts?: BlogPost[];
  __ftBlogLoadedDisk?: boolean;
};

const SEED_POSTS: BlogPost[] = [
  {
    id: "seed-nrt-vs-hnd",
    slug: "narita-vs-haneda-bkk-guide",
    status: "published",
    lang: "th",
    h1: "นาริตะ (NRT) vs ฮาเนดะ (HND): บินจากกรุงเทพฯ ลงสนามบินไหนคุ้มกว่า?",
    meta_title: "นาริตะ (NRT) vs ฮาเนดะ (HND) เลือกสนามบินไหนคุ้มกว่า | FareTarget",
    meta_description:
      "เปรียบเทียบค่าตั๋วเครื่องบิน ค่ารถไฟ และเวลาเข้าเมืองระหว่างสนามบินนาริตะ (NRT) และฮาเนดะ (HND) สำหรับคนไทยที่บินจากสุวรรณภูมิและดอนเมือง",
    excerpt:
      "เทียบชัดๆ ระหว่างลงนาริตะจากดอนเมืองกับลงฮาเนดะจากสุวรรณภูมิ รวมค่ารถไฟเข้าเมืองแล้วแบบไหนประหยัดกว่า",
    cover_image_url: "/blog-covers/nrt-vs-hnd.svg",
    cover_image_alt:
      "อินโฟกราฟิกเปรียบเทียบสนามบินนาริตะ NRT และฮาเนดะ HND สำหรับเที่ยวบินจากกรุงเทพฯ สู่โตเกียว",
    category: "airport-compare",
    tags: ["โตเกียว", "ญี่ปุ่น", "NRT", "HND", "DMK vs BKK"],
    content_markdown: `การเลือกสนามบินปลายทางในโตเกียวระหว่าง **สนามบินนาริตะ (NRT)** กับ **สนามบินฮาเนดะ (HND)** ส่งผลทั้งต่อราคาตั๋วเครื่องบินและค่าเดินทางเข้าเมืองรวมกว่า 1,500–4,000 บาท

## 1. ภาพรวมความต่างของนาริตะ (NRT) และฮาเนดะ (HND)

- **สนามบินนาริตะ (NRT):** มีสายการบิน Low-Cost บินตรงจาก **ดอนเมือง (DMK)** เยอะกว่า ราคาตั๋วมักเริ่มต้นถูกกว่า แต่ใช้เวลานั่งรถไฟเข้าชินจูกุ/อุเอโนะราว 40–65 นาที
- **สนามบินฮาเนดะ (HND):** อยู่ใกล้ใจกลางโตเกียวมากที่สุด นั่งรถไฟ Keikyu หรือ Tokyo Monorail เข้าเมืองแค่ 15–25 นาที แต่ส่วนใหญ่เป็นสายการบิน Full-Service จาก **สุวรรณภูมิ (BKK)**

![ตารางเปรียบเทียบจุดเด่นของสนามบินนาริตะ NRT และฮาเนดะ HND สำหรับนักท่องเที่ยวไทย](/blog-covers/nrt-vs-hnd.svg "เทียบความคุ้มค่า นาริตะ NRT vs ฮาเนดะ HND")

## 2. ตารางเทียบเวลาและค่ารถไฟเข้าใจกลางโตเกียว

| หัวข้อเปรียบเทียบ | สนามบินนาริตะ (NRT) | สนามบินฮาเนดะ (HND) |
| --- | --- | --- |
| ต้นทางยอดนิยมในไทย | DMK (ดอนเมือง) & BKK | BKK (สุวรรณภูมิ) |
| เวลาเข้าเมือง (โดยประมาณ) | 40 – 65 นาที (Skyliner / N'EX) | 15 – 25 นาที (Monorail / Keikyu) |
| ค่ารถไฟเข้าเมือง (เที่ยวเดียว) | ~1,300 – 3,200 เยน | ~500 – 700 เยน |
| เหมาะกับใคร | ทริป 6 วันขึ้นไป เน้นประหยัดค่าตั๋ว | ทริปสั้น 3–4 วัน ไฟล์ทเช้า/ดึก |

[ad]

## 3. เทคนิคเช็กราคาพร้อมกันทั้ง BKK/DMK ➔ NRT/HND

แทนที่จะกดค้นหาทีละคู่สนามบินถึง 4 รอบ คุณสามารถใช้ **FareTarget** เลือกต้นทางเป็น \`กรุงเทพมหานคร (BKK, DMK)\` และปลายทางเป็น \`โตเกียว (NRT, HND)\` พร้อมเปิดสแกนวันใกล้เคียง **±3 วัน** เพื่อเทียบราคาตั๋วทุกคู่สนามบินในตารางเดียว

[scan origin="BKK,DMK" dest="METRO_TYO" label="สแกนเทียบราคา BKK/DMK ➔ นาริตะ & ฮาเนดะ (±3 วัน)"]

## 4. สรุป: เลือกสนามบินไหนดี?

หากส่วนต่างค่าตั๋วเครื่องบินถูกกว่า **1,500 บาทขึ้นไป** การบินลง **นาริตะ (NRT)** ยังคุ้มค่ากว่าแม้บวกค่ารถไฟ Keisei Skyliner แล้ว แต่ถ้าเจอโปร **ฮาเนดะ (HND)** ในราคาต่างกันไม่เกิน 800–1,000 บาท การลงฮาเนดะจะช่วยประหยัดเวลาเที่ยววันแรกได้มากที่สุดครับ`,
    faqs_json: [
      {
        question: "บินลงนาริตะหรือฮาเนดะ เดินทางเข้าชินจูกุสะดวกกว่ากัน?",
        answer:
          "ฮาเนดะสะดวกและเร็วกว่า ใช้เวลาราว 20–30 นาทีถึงสถานีหลักในโตเกียว ส่วนนาริตะใช้เวลาราว 40–75 นาทีขึ้นอยู่กับสายรถไฟ (Skyliner หรือ Narita Express)",
      },
      {
        question: "ถ้าบินจากดอนเมือง (DMK) มีเที่ยวบินตรงลงฮาเนดะไหม?",
        answer:
          "โดยส่วนใหญ่เที่ยวบิน Low-Cost จากดอนเมืองจะบินลงสนามบินนาริตะ (NRT) เป็นหลัก ส่วนฮาเนดะจะออกเดินทางจากสุวรรณภูมิ (BKK)",
      },
    ],
    references_json: [
      {
        title: "Narita International Airport Access Guide",
        url: "https://www.narita-airport.jp/en/access/",
      },
      {
        title: "Haneda Airport Official Railway Access",
        url: "https://tokyo-haneda.com/en/access/train/index.html",
      },
    ],
    cta_origin: "BKK,DMK",
    cta_dest: "METRO_TYO",
    cta_label: "เช็กราคาตั๋วโตเกียว (NRT & HND) ±3 วัน",
    ai_generated: false,
    admin_notes: "",
    author_name: "FareTarget Editorial",
    reading_minutes: 4,
    published_at: "2026-11-26T09:00:00.000Z",
    created_at: "2026-11-26T09:00:00.000Z",
    updated_at: "2026-11-26T09:00:00.000Z",
  },
  {
    id: "seed-smart-scan-3days",
    slug: "smart-scan-plus-minus-3-days-guide",
    status: "published",
    lang: "th",
    h1: "เทคนิคสแกนวันเดินทาง ±3 วัน: ขยับวันบินแค่วันเดียว ประหยัดได้จริงกี่บาท?",
    meta_title: "วิธีสแกนตั๋วเครื่องบิน ±3 วัน หาวันบินถูกที่สุด | FareTarget",
    meta_description:
      "ทำไมตั๋วเครื่องบินวันศุกร์-อาทิตย์ถึงแพงกว่าวันจันทร์-พุธ เรียนรู้วิธีใช้โหมดสแกน ±3 วันบน FareTarget เพื่อเจอวันที่ประหยัดกว่าเดิมหลายพันบาท",
    excerpt:
      "เผยกลยุทธ์การขยับวันออกเดินทางเพียง 1–3 วัน พร้อมวิธีจับจังหวะสแกนหลายเมืองพร้อมกันไม่ให้พลาดดีลถูก",
    cover_image_url: "/blog-covers/smart-scan-3days.svg",
    cover_image_alt:
      "กราฟตัวอย่างส่วนต่างราคาตั๋วเครื่องบินเมื่อขยับวันเดินทาง +1 ถึง +3 วัน จากวันศุกร์ไปวันจันทร์ด้วย FareTarget",
    category: "deals-tips",
    tags: ["ทริคจองตั๋ว", "สแกนวันถูกสุด", "ญี่ปุ่น", "เกาหลีใต้"],
    content_markdown: `นักเดินทางส่วนใหญ่มักพิมพ์ค้นหาวันที่แบบเจาะจงเพียงวันเดียว ทำให้ไม่ทันสังเกตว่า **การเลื่อนวันออกเดินทางออกไปเพียง 1–3 วัน** อาจทำให้ราคาตั๋วต่อท่านถูกลงได้ถึง 20–40%

## 1. ทำไมราคาตั๋วแต่ละวันในสัปดาห์เดียวกันถึงต่างกันมาก?

ระบบตั๋วเครื่องบินใช้การตั้งราคาแบบ Dynamic Pricing ตามอัตราการจองในแต่ละเที่ยวบิน:
- **วันศุกร์เย็น – วันเสาร์เช้า:** ความต้องการเดินทางสูงที่สุดสำหรับคนทำงาน ราคาชั้นประหยัดราคาถูกมักเต็มก่อน
- **วันจันทร์ – วันพุธ:** อัตราผู้โดยสารเบาบางกว่า สายการบินมักเปิด Fare Class ที่ถูกกว่าเพื่อเติมที่นั่งให้เต็ม

![อินโฟกราฟิกแสดงตัวอย่างราคาตั๋วที่ลดลงเมื่อขยับวันเดินทาง +1 ถึง +3 วัน](/blog-covers/smart-scan-3days.svg "ตัวอย่างส่วนต่างราคาตั๋วเมื่อสแกน ±3 วัน")

## 2. วิธีใช้โหมดสแกน ±3 วัน บน FareTarget ให้คุ้มสุด

1. เลือกแถวเส้นทางที่สนใจ **สูงสุด 2 แถว** (เช่น แถว 1 เทียบญี่ปุ่นฮับหลัก และแถว 2 เทียบเกาหลีใต้)
2. กดปุ่ม **\`±3 วัน\`** ที่แถบควบคุมมุมขวาบน ระบบจะดึงข้อมูลทั้งช่วงเดือนและคัดวันที่ถูกที่สุดในช่วง \`วันตั้งต้น ถึง +3 วัน\` มาเรียงลำดับให้อัตโนมัติ
3. เมื่อเจอวันที่ถูกที่สุดแล้ว กดปุ่ม **\`เช็กราคาสดบน Aviasales\`** หรือเทียบกับ **\`Google Flights\`** เพื่อเช็กที่นั่งว่างจริงก่อนชำระเงิน

[ad]

[scan origin="BKK,DMK" dest="COUNTRY_JP" label="ลองสแกนญี่ปุ่น 7 ฮับหลัก พร้อมเทียบวัน ±3 วัน"]

## 3. เช็กลิสต์ก่อนกดจองจริง

- ตรวจดูประเภทเที่ยวบินบนการ์ดว่าเป็น **บินตรง** หรือ **ต่อเครื่อง** และเช็กชั่วโมงเดินทางรวม
- เทียบราคาเมื่อรวมน้ำหนักกระเป๋า 20 กก. กรณีต้องเลือกระหว่าง Low-Cost กับ Full-Service`,
    faqs_json: [
      {
        question: "สแกน ±3 วันบน FareTarget ค้นหาช่วงวันไหนบ้าง?",
        answer:
          "ระบบจะสแกนตั้งแต่วันเดินทางที่เลือกเป็นฐาน (+0 วัน) ไปจนถึงอีก 3 วันถัดไป (+1, +2, +3 วัน) เพื่อหาจุดที่มีราคาคุ้มที่สุด",
      },
    ],
    references_json: [
      {
        title: "Travelpayouts Aviasales Flight Price Trends",
        url: "https://www.aviasales.com/",
      },
    ],
    cta_origin: "BKK,DMK",
    cta_dest: "COUNTRY_JP",
    cta_label: "เริ่มสแกน ±3 วัน ไปญี่ปุ่น",
    ai_generated: false,
    admin_notes: "",
    author_name: "FareTarget Editorial",
    reading_minutes: 3,
    published_at: "2026-11-27T08:00:00.000Z",
    created_at: "2026-11-27T08:00:00.000Z",
    updated_at: "2026-11-27T08:00:00.000Z",
  },
  {
    id: "seed-rt-vs-ow-draft",
    slug: "roundtrip-vs-two-oneways-thailand",
    status: "pending_review",
    lang: "th",
    h1: "จองตั๋วไป-กลับรวม vs ซื้อตั๋วแยกขา: แบบไหนคุ้มกว่าสำหรับคนไทย?",
    meta_title: "จองตั๋วไป-กลับ vs แยกขา เลือกแบบไหนประหยัดกว่า | FareTarget",
    meta_description:
      "เปรียบเทียบข้อดีข้อเสียของการจองตั๋วเครื่องบินไป-กลับในบุ๊กกิ้งเดียว กับการซื้อตั๋วขาไป-ขากลับแยกกัน ทั้งสายการบิน Full-Service และ Low-Cost",
    excerpt:
      "(ตัวอย่างร่างบทความในคิวรอ Admin อนุมัติ) วิเคราะห์โครงสร้างราคาตั๋วไป-กลับกับซื้อแยกขา เพื่อการวางแผนงบที่แม่นยำ",
    cover_image_url: "/blog-covers/roundtrip-vs-oneway.svg",
    cover_image_alt:
      "ภาพสรุปความแตกต่างระหว่างการจองตั๋วไป-กลับสายการบิน Full-Service กับการจับคู่ตั๋วแยกขาสายการบิน Low-Cost",
    category: "deals-tips",
    tags: ["ไป-กลับ", "แยกขา", "Full-Service", "Low-Cost"],
    content_markdown: `เวลาจองตั๋วต่างประเทศ คำถามยอดฮิตคือควร **กดจองไป-กลับในบุ๊กกิ้งเดียว** หรือ **แยกซื้อขาไป-ขากลับคนละสายการบิน** แบบไหนถูกกว่ากัน?

## 1. สายการบิน Full-Service: จองรวมไป-กลับมักถูกกว่ามาก

สายการบินกลุ่ม Full-Service (เช่น THAI, ANA, Japan Airlines, EVA Air) มักตั้งราคา **ตั๋วเที่ยวเดียวสูงถึง 65–80% ของราคาตั๋วไป-กลับ** ดังนั้นการซื้อแยกขา 2 รอบมักแพงกว่าการกดจองแบบ Round-trip ในครั้งเดียวอย่างชัดเจน

![แผนภาพเปรียบเทียบราคาตั๋วรวมไป-กลับกับตั๋วแยกขาระหว่างสายการบิน Full-Service และ Low-Cost](/blog-covers/roundtrip-vs-oneway.svg "เทียบกลยุทธ์จองรวม vs ซื้อแยกขา")

## 2. สายการบิน Low-Cost: ซื้อแยกขาช่วยจับคู่เวลาบินดีกว่า

สายการบินต้นทุนต่ำ (เช่น AirAsia, Vietjet, ZIPAIR, Scoot) คิดราคาเป็นรายเที่ยวแบบ One-way เป็นหลัก การผสมขาไปกับขากลับคนละสายการบินจึงช่วยให้คุณได้ **เวลาบินที่สวยที่สุดในราคาใกล้เคียงกัน**

[scan origin="BKK,DMK" dest="COUNTRY_KR" label="สแกนตั๋วเกาหลีใต้ เพื่อเทียบราคาเที่ยวเดียวและไป-กลับ"]

## 3. กติกาเช็กความคุ้มก่อนชำระเงิน

- ถ้าเดินทางด้วย Full-Service ➔ ให้เช็กโหมด **ไป-กลับ** ก่อนเสมอ
- ถ้าเดินทางแบบลงเมืองหนึ่ง กลับอีกเมืองหนึ่ง (Open-Jaw) ➔ ให้เช็กแบบแยกขา 2 แถวบน **FareTarget** เพื่อดูส่วนต่างได้ชัดเจน`,
    faqs_json: [
      {
        question: "ซื้อตั๋วแยกขาไป-กลับ มีข้อควรระวังเรื่อง ตม. หรือไม่?",
        answer:
          "ควรเตรียมหลักฐานตั๋วขากลับที่ยืนยันแล้ว (Booking Confirmation) ไว้แสดงต่อสายการบินตอนเช็กอินและเจ้าหน้าที่ตรวจคนเข้าเมืองปลายทางเสมอ",
      },
    ],
    references_json: [
      {
        title: "FareTarget Multi-City Comparison Methodology",
        url: "https://faretarget.com/about",
      },
    ],
    cta_origin: "BKK,DMK",
    cta_dest: "COUNTRY_KR",
    cta_label: "เทียบราคาเกาหลีใต้ตอนนี้",
    ai_generated: true,
    admin_notes:
      "ร่างตัวอย่างสำหรับทดสอบ Admin Review Queue: ตรวจสอบหัวข้อ H1, H2, รูปภาพ, Alt text และปุ่ม [scan] ก่อนกด Approve & Publish",
    author_name: "FareTarget Editorial (Draft Queue)",
    reading_minutes: 3,
    published_at: null,
    created_at: "2026-11-28T02:00:00.000Z",
    updated_at: "2026-11-28T02:00:00.000Z",
  },
];

export function getSupabaseBlogConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || "").trim();
  return {
    url,
    serviceKey,
    anonKey: anonKey || serviceKey,
    readConfigured: Boolean(url && (anonKey || serviceKey)),
    writeConfigured: Boolean(url && serviceKey),
  };
}

export function supabaseHeaders(key: string, json = false): Record<string, string> {
  const h: Record<string, string> = { apikey: key };
  if (key.startsWith("eyJ") && key.split(".").length === 3) {
    h.Authorization = `Bearer ${key}`;
  }
  if (json) h["Content-Type"] = "application/json";
  return h;
}

const getSupabaseConfig = getSupabaseBlogConfig;

export function sanitizeSlug(raw: string): string {
  return (raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

export function estimateReadingMinutes(markdown: string): number {
  const clean = (markdown || "").trim();
  if (!clean) return 1;
  // Thai lacks spaces between words, so character density + English word count blends cleanly
  const thaiChars = (clean.match(/[\u0E00-\u0E7F]/g) || []).length;
  const nonThaiWords = clean.replace(/[\u0E00-\u0E7F]/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const approxUnits = thaiChars / 3.5 + nonThaiWords;
  return Math.max(1, Math.min(30, Math.round(approxUnits / 200) || 1));
}

export function extractInlineImageStats(markdown: string): {
  inlineImageCount: number;
  missingInlineAltCount: number;
} {
  const imgRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  let inlineImageCount = 0;
  let missingInlineAltCount = 0;
  let match: RegExpExecArray | null;
  while ((match = imgRegex.exec(markdown || "")) !== null) {
    inlineImageCount += 1;
    if (!match[1] || !match[1].trim()) {
      missingInlineAltCount += 1;
    }
  }
  return { inlineImageCount, missingInlineAltCount };
}

export function auditBlogPostSeo(post: Partial<BlogPost>): BlogSeoAudit {
  const h1 = (post.h1 || "").trim();
  const slug = sanitizeSlug(post.slug || "");
  const metaTitle = (post.meta_title || "").trim();
  const metaDesc = (post.meta_description || "").trim();
  const markdown = post.content_markdown || "";
  const coverUrl = (post.cover_image_url || "").trim();
  const coverAlt = (post.cover_image_alt || "").trim();
  const tags = Array.isArray(post.tags) ? post.tags.filter((t) => String(t).trim()) : [];
  const refs = Array.isArray(post.references_json)
    ? post.references_json.filter((r) => r && String(r.url || "").trim())
    : [];

  const h2Matches = markdown.match(/^##\s+.+$/gm) || [];
  const h2Count = h2Matches.length;
  const { inlineImageCount, missingInlineAltCount } = extractInlineImageStats(markdown);

  const hasH1 = h1.length >= 8;
  const hasSlug = slug.length >= 3;
  const hasMetaTitle = metaTitle.length >= 10;
  const metaDescriptionLength = metaDesc.length;
  const metaDescriptionOk = metaDescriptionLength >= 80 && metaDescriptionLength <= 165;
  const hasMinH2 = h2Count >= 2;
  const hasCoverImage = coverUrl.length > 0;
  const hasCoverAlt = !hasCoverImage || coverAlt.length >= 5;
  const hasTags = tags.length >= 1;
  const hasReferences = refs.length >= 1;

  const errors: string[] = [];
  const warnings: string[] = [];

  if (!hasSlug) errors.push("ต้องระบุ URL Slug ภาษาอังกฤษอย่างน้อย 3 ตัวอักษร (a-z, 0-9, -)");
  if (!hasH1) errors.push("ต้องระบุหัวข้อหลัก (H1) อย่างน้อย 8 ตัวอักษร");
  if (markdown.trim().length < 80) errors.push("เนื้อหาบทความสั้นเกินไป (ควรอย่างน้อย 80 ตัวอักษร)");
  if (hasCoverImage && coverAlt.length < 3) {
    errors.push("รูปภาพปกต้องระบุ Alt Text สำหรับ SEO");
  }
  if (missingInlineAltCount > 0) {
    errors.push(`พบรูปภาพในเนื้อหา ${missingInlineAltCount} รูปที่ยังไม่มี Alt Text (![alt](url))`);
  }

  if (!hasMetaTitle) warnings.push("ควรตั้ง Meta Title ให้ชัดเจน (25–60 ตัวอักษร)");
  if (!metaDescriptionOk) {
    warnings.push(`Meta Description ตอนนี้ยาว ${metaDescriptionLength} ตัวอักษร (แนะนำ 120–160 ตัวอักษร)`);
  }
  if (!hasMinH2) warnings.push(`ควรมีหัวข้อย่อย H2 อย่างน้อย 2 หัวข้อ (ปัจจุบันมี ${h2Count})`);
  if (!hasCoverImage) warnings.push("แนะนำเพิ่มรูปภาพปก (1200×630) เพื่อใช้เวลาแชร์เข้า LINE / Facebook");
  if (!hasTags) warnings.push("ควรใส่ Tags อย่างน้อย 1 รายการเพื่อช่วย Internal Linking");
  if (!hasReferences) warnings.push("ควรระบุแหล่งอ้างอิง (References) เพื่อเสริมความน่าเชื่อถือ E-E-A-T");

  return {
    hasH1,
    hasSlug,
    hasMetaTitle,
    metaDescriptionLength,
    metaDescriptionOk,
    h2Count,
    hasMinH2,
    hasCoverImage,
    hasCoverAlt,
    inlineImageCount,
    missingInlineAltCount,
    hasTags,
    hasReferences,
    canPublish: errors.length === 0,
    errors,
    warnings,
  };
}

async function loadLocalStore(): Promise<BlogPost[]> {
  if (g.__ftBlogPosts && g.__ftBlogLoadedDisk) {
    return g.__ftBlogPosts;
  }
  const clonedSeed = SEED_POSTS.map((p) => ({
    ...p,
    tags: [...p.tags],
    faqs_json: [...p.faqs_json],
    references_json: [...p.references_json],
  }));

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const filePath = path.join(process.cwd(), ".local-blog-posts.json");
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as BlogPost[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      g.__ftBlogPosts = parsed;
      g.__ftBlogLoadedDisk = true;
      return parsed;
    }
  } catch {
    // Disk read ignored if file does not exist yet or running in Edge runtime without fs
  }

  g.__ftBlogPosts = clonedSeed;
  g.__ftBlogLoadedDisk = true;
  await persistLocalStore(clonedSeed);
  return clonedSeed;
}

async function persistLocalStore(posts: BlogPost[]): Promise<void> {
  g.__ftBlogPosts = posts;
  g.__ftBlogLoadedDisk = true;
  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const filePath = path.join(process.cwd(), ".local-blog-posts.json");
    await fs.writeFile(filePath, JSON.stringify(posts, null, 2), "utf8");
  } catch {
    // Non-fatal in Edge/Workers runtimes without local writable fs
  }
}

function normalizeRowFromDb(r: Record<string, unknown>): BlogPost {
  return {
    id: String(r.id || ""),
    slug: String(r.slug || ""),
    status: (r.status as BlogStatus) || "draft",
    lang: r.lang === "en" ? "en" : "th",
    translation_group_id: r.translation_group_id ? String(r.translation_group_id) : null,
    h1: String(r.h1 || ""),
    meta_title: String(r.meta_title || r.h1 || ""),
    meta_description: String(r.meta_description || ""),
    excerpt: String(r.excerpt || ""),
    cover_image_url: String(r.cover_image_url || ""),
    cover_image_alt: String(r.cover_image_alt || ""),
    category: String(r.category || "guides"),
    tags: Array.isArray(r.tags) ? r.tags.map((t) => String(t)) : [],
    content_markdown: String(r.content_markdown || ""),
    faqs_json: Array.isArray(r.faqs_json) ? (r.faqs_json as BlogFaqItem[]) : [],
    references_json: Array.isArray(r.references_json)
      ? (r.references_json as BlogReferenceItem[])
      : [],
    infographic_json:
      r.infographic_json && typeof r.infographic_json === "object"
        ? (r.infographic_json as InfographicSpec)
        : null,
    cta_origin: String(r.cta_origin || "BKK,DMK"),
    cta_dest: String(r.cta_dest || ""),
    cta_label: String(r.cta_label || ""),
    ai_generated: Boolean(r.ai_generated),
    ai_provider: String(r.ai_provider || ""),
    admin_notes: String(r.admin_notes || ""),
    author_name: String(r.author_name || "FareTarget Editorial"),
    reading_minutes: Number(r.reading_minutes || 3),
    published_at: r.published_at ? String(r.published_at) : null,
    created_at: String(r.created_at || new Date().toISOString()),
    updated_at: String(r.updated_at || new Date().toISOString()),
  };
}

export async function listPublishedBlogPosts(options?: {
  lang?: "th" | "en" | "all";
  category?: string;
  tag?: string;
  limit?: number;
}): Promise<BlogPost[]> {
  const sb = getSupabaseConfig();
  const langFilter = options?.lang || "all";
  let rows: BlogPost[] = [];

  if (sb.readConfigured) {
    try {
      const qs = new URLSearchParams({
        status: "eq.published",
        order: "published_at.desc.nullslast,created_at.desc",
        select: "*",
        limit: String(options?.limit ?? 100),
      });
      if (langFilter === "th" || langFilter === "en") {
        qs.set("lang", `eq.${langFilter}`);
      }
      const resp = await fetch(`${sb.url}/rest/v1/blog_posts?${qs.toString()}`, {
        headers: supabaseHeaders(sb.anonKey),
        cache: "no-store",
      });
      if (resp.ok) {
        const json = (await resp.json()) as Array<Record<string, unknown>>;
        rows = Array.isArray(json) ? json.map(normalizeRowFromDb) : [];
      }
    } catch {
      rows = [];
    }
  } else {
    const local = await loadLocalStore();
    rows = local
      .filter((p) => p.status === "published")
      .sort((a, b) =>
        (b.published_at || b.created_at).localeCompare(a.published_at || a.created_at)
      );
  }

  if (langFilter === "th" || langFilter === "en") {
    rows = rows.filter((p) => p.lang === langFilter);
  }
  if (options?.category && options.category !== "all") {
    rows = rows.filter((p) => p.category === options.category);
  }
  if (options?.tag) {
    const tLow = options.tag.toLowerCase();
    rows = rows.filter((p) => p.tags.some((t) => t.toLowerCase() === tLow));
  }
  if (options?.limit && rows.length > options.limit) {
    rows = rows.slice(0, options.limit);
  }
  return rows;
}

export async function getPublishedBlogPostBySlug(
  slug: string,
  lang?: "th" | "en"
): Promise<BlogPost | null> {
  const clean = sanitizeSlug(slug);
  if (!clean) return null;
  const sb = getSupabaseConfig();

  if (sb.readConfigured) {
    try {
      const qs = new URLSearchParams({
        slug: `eq.${clean}`,
        status: "eq.published",
        select: "*",
        limit: "1",
      });
      if (lang === "th" || lang === "en") {
        qs.set("lang", `eq.${lang}`);
      }
      const resp = await fetch(`${sb.url}/rest/v1/blog_posts?${qs.toString()}`, {
        headers: supabaseHeaders(sb.anonKey),
        cache: "no-store",
      });
      if (!resp.ok) return null;
      const json = (await resp.json()) as Array<Record<string, unknown>>;
      return Array.isArray(json) && json[0] ? normalizeRowFromDb(json[0]) : null;
    } catch {
      return null;
    }
  }

  const local = await loadLocalStore();
  return (
    local.find(
      (p) => p.slug === clean && p.status === "published" && (!lang || p.lang === lang)
    ) || null
  );
}

export async function getAlternateLanguagePost(post: BlogPost): Promise<BlogPost | null> {
  const groupId = (post.translation_group_id || "").trim();
  if (!groupId) return null;
  const targetLang: "th" | "en" = post.lang === "en" ? "th" : "en";
  const sb = getSupabaseConfig();

  if (sb.readConfigured) {
    try {
      const qs = new URLSearchParams({
        translation_group_id: `eq.${groupId}`,
        lang: `eq.${targetLang}`,
        status: "eq.published",
        select: "*",
        limit: "1",
      });
      const resp = await fetch(`${sb.url}/rest/v1/blog_posts?${qs.toString()}`, {
        headers: supabaseHeaders(sb.anonKey),
        cache: "no-store",
      });
      if (!resp.ok) return null;
      const json = (await resp.json()) as Array<Record<string, unknown>>;
      return Array.isArray(json) && json[0] ? normalizeRowFromDb(json[0]) : null;
    } catch {
      return null;
    }
  }

  const local = await loadLocalStore();
  return (
    local.find(
      (p) =>
        p.status === "published" &&
        p.lang === targetLang &&
        p.translation_group_id === groupId
    ) || null
  );
}

export async function listAdminBlogPosts(statusFilter?: string): Promise<BlogPost[]> {
  const sb = getSupabaseConfig();
  let rows: BlogPost[] = [];

  if (sb.writeConfigured) {
    const qs = new URLSearchParams({
      order: "updated_at.desc,created_at.desc",
      select: "*",
      limit: "200",
    });
    if (statusFilter && statusFilter !== "all") {
      qs.set("status", `eq.${statusFilter}`);
    }
    const resp = await fetch(`${sb.url}/rest/v1/blog_posts?${qs.toString()}`, {
      headers: supabaseHeaders(sb.serviceKey),
      cache: "no-store",
    });
    if (!resp.ok) {
      throw new Error(`Supabase blog query failed (${resp.status})`);
    }
    const json = (await resp.json()) as Array<Record<string, unknown>>;
    rows = Array.isArray(json) ? json.map(normalizeRowFromDb) : [];
    return rows;
  }

  const local = await loadLocalStore();
  rows = [...local].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  if (statusFilter && statusFilter !== "all") {
    rows = rows.filter((p) => p.status === statusFilter);
  }
  return rows;
}

export async function getAdminBlogPostById(id: string): Promise<BlogPost | null> {
  const sb = getSupabaseConfig();
  if (sb.writeConfigured) {
    const qs = new URLSearchParams({
      id: `eq.${id}`,
      select: "*",
      limit: "1",
    });
    const resp = await fetch(`${sb.url}/rest/v1/blog_posts?${qs.toString()}`, {
      headers: supabaseHeaders(sb.serviceKey),
      cache: "no-store",
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as Array<Record<string, unknown>>;
    return Array.isArray(json) && json[0] ? normalizeRowFromDb(json[0]) : null;
  }

  const local = await loadLocalStore();
  return local.find((p) => p.id === id) || null;
}

export async function upsertBlogPost(input: UpsertBlogPostInput): Promise<BlogPost> {
  const nowIso = new Date().toISOString();
  const cleanSlug = sanitizeSlug(input.slug || input.h1 || "post");
  const status: BlogStatus = input.status || "draft";

  const candidate: Partial<BlogPost> = {
    slug: cleanSlug,
    h1: (input.h1 || "").trim(),
    meta_title: (input.meta_title || input.h1 || "").trim(),
    meta_description: (input.meta_description || input.excerpt || "").trim(),
    excerpt: (input.excerpt || "").trim(),
    cover_image_url: (input.cover_image_url || "").trim(),
    cover_image_alt: (input.cover_image_alt || "").trim(),
    category: (input.category || "guides").trim() || "guides",
    tags: Array.isArray(input.tags)
      ? input.tags.map((t) => String(t).trim()).filter(Boolean)
      : [],
    content_markdown: input.content_markdown || "",
    faqs_json: Array.isArray(input.faqs_json)
      ? input.faqs_json.filter((f) => f && f.question?.trim() && f.answer?.trim())
      : [],
    references_json: Array.isArray(input.references_json)
      ? input.references_json.filter((r) => r && r.title?.trim() && r.url?.trim())
      : [],
    infographic_json: input.infographic_json ?? null,
    cta_origin: (input.cta_origin || "BKK,DMK").trim(),
    cta_dest: (input.cta_dest || "").trim(),
    cta_label: (input.cta_label || "").trim(),
    ai_generated: Boolean(input.ai_generated),
    ai_provider: (input.ai_provider || "").trim(),
    admin_notes: (input.admin_notes || "").trim(),
    author_name: (input.author_name || "FareTarget Editorial").trim(),
    reading_minutes:
      input.reading_minutes && input.reading_minutes > 0
        ? Math.round(input.reading_minutes)
        : estimateReadingMinutes(input.content_markdown || ""),
  };

  if (status === "published" || status === "approved") {
    const audit = auditBlogPostSeo(candidate);
    if (!audit.canPublish) {
      throw new Error(audit.errors[0] || "SEO checklist failed before publish");
    }
  }

  const sb = getSupabaseConfig();
  const postLang = input.lang === "en" ? "en" : "th";
  const cleanGroupId =
    typeof input.translation_group_id === "string" && input.translation_group_id.trim()
      ? input.translation_group_id.trim()
      : null;

  if (sb.writeConfigured) {
    const existing = input.id ? await getAdminBlogPostById(input.id) : null;
    const publishedAt =
      status === "published"
        ? existing?.published_at || input.published_at || nowIso
        : status === "approved"
          ? input.published_at !== undefined
            ? input.published_at
            : existing?.published_at || null
          : existing?.published_at || null;

    const payload: Record<string, unknown> = {
      ...candidate,
      lang: postLang,
      translation_group_id:
        input.translation_group_id !== undefined
          ? cleanGroupId
          : existing?.translation_group_id ?? null,
      status,
      published_at: publishedAt,
      updated_at: nowIso,
    };

    const isUpdate = Boolean(existing);
    if (payload.infographic_json == null) {
      if (isUpdate) {
        delete payload.infographic_json;
      } else {
        payload.infographic_json = {};
      }
    }
    const endpoint = isUpdate
      ? `${sb.url}/rest/v1/blog_posts?id=eq.${encodeURIComponent(existing!.id)}`
      : `${sb.url}/rest/v1/blog_posts`;

    let resp = await fetch(endpoint, {
      method: isUpdate ? "PATCH" : "POST",
      headers: {
        ...supabaseHeaders(sb.serviceKey, true),
        Prefer: "return=representation",
      },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      const errTxt = await resp.text();
      // Graceful fallback if 003_blog_automation.sql / 006_bilingual_blog.sql hasn't been executed or NOT NULL constraint hits
      if (
        errTxt.includes("infographic_json") ||
        errTxt.includes("ai_provider") ||
        errTxt.includes("translation_group_id")
      ) {
        const legacyPayload = { ...payload };
        if (errTxt.includes("infographic_json")) {
          if (errTxt.includes("23502") && !isUpdate) {
            legacyPayload.infographic_json = {};
          } else {
            delete legacyPayload.infographic_json;
          }
        }
        if (errTxt.includes("ai_provider")) delete legacyPayload.ai_provider;
        if (errTxt.includes("translation_group_id")) delete legacyPayload.translation_group_id;
        resp = await fetch(endpoint, {
          method: isUpdate ? "PATCH" : "POST",
          headers: {
            ...supabaseHeaders(sb.serviceKey, true),
            Prefer: "return=representation",
          },
          body: JSON.stringify(legacyPayload),
        });
        if (!resp.ok) {
          const retryErr = await resp.text();
          throw new Error(`Failed saving blog post (${resp.status}): ${retryErr.slice(0, 180)}`);
        }
      } else {
        throw new Error(`Failed saving blog post (${resp.status}): ${errTxt.slice(0, 180)}`);
      }
    }
    const json = (await resp.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(json) || !json[0]) {
      throw new Error("Supabase returned empty row after save");
    }
    return normalizeRowFromDb(json[0]);
  }

  // Local store fallback
  const posts = await loadLocalStore();
  const idx = input.id ? posts.findIndex((p) => p.id === input.id) : -1;
  const slugConflict = posts.find(
    (p) => p.slug === cleanSlug && p.lang === postLang && p.id !== input.id
  );
  if (slugConflict) {
    throw new Error(`Slug "${cleanSlug}" (${postLang}) ถูกใช้งานแล้ว กรุณาตั้งชื่อ URL Slug ใหม่`);
  }

  const prev = idx >= 0 ? posts[idx] : null;
  const saved: BlogPost = {
    id: prev?.id || crypto.randomUUID(),
    slug: cleanSlug,
    status,
    lang: postLang,
    translation_group_id:
      input.translation_group_id !== undefined
        ? cleanGroupId
        : prev?.translation_group_id ?? null,
    h1: candidate.h1 || "",
    meta_title: candidate.meta_title || candidate.h1 || "",
    meta_description: candidate.meta_description || "",
    excerpt: candidate.excerpt || "",
    cover_image_url: candidate.cover_image_url || "",
    cover_image_alt: candidate.cover_image_alt || "",
    category: candidate.category || "guides",
    tags: candidate.tags || [],
    content_markdown: candidate.content_markdown || "",
    faqs_json: candidate.faqs_json || [],
    references_json: candidate.references_json || [],
    infographic_json:
      input.infographic_json !== undefined
        ? input.infographic_json
        : prev?.infographic_json || null,
    cta_origin: candidate.cta_origin || "BKK,DMK",
    cta_dest: candidate.cta_dest || "",
    cta_label: candidate.cta_label || "",
    ai_generated: Boolean(candidate.ai_generated),
    ai_provider: candidate.ai_provider || prev?.ai_provider || "",
    admin_notes: candidate.admin_notes || "",
    author_name: candidate.author_name || "FareTarget Editorial",
    reading_minutes: candidate.reading_minutes || 3,
    published_at:
      status === "published"
        ? prev?.published_at || input.published_at || nowIso
        : status === "approved"
          ? input.published_at !== undefined
            ? input.published_at
            : prev?.published_at || null
          : prev?.published_at || null,
    created_at: prev?.created_at || nowIso,
    updated_at: nowIso,
  };

  if (idx >= 0) {
    posts[idx] = saved;
  } else {
    posts.unshift(saved);
  }
  await persistLocalStore(posts);
  return saved;
}

export async function deleteBlogPostById(id: string): Promise<boolean> {
  const sb = getSupabaseConfig();
  if (sb.writeConfigured) {
    const resp = await fetch(`${sb.url}/rest/v1/blog_posts?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: supabaseHeaders(sb.serviceKey),
    });
    return resp.ok;
  }

  const posts = await loadLocalStore();
  const next = posts.filter((p) => p.id !== id);
  if (next.length === posts.length) return false;
  await persistLocalStore(next);
  return true;
}

/**
 * Checks all blog posts with status = "approved" and published_at <= now,
 * and promotes them to status = "published".
 */
export async function publishDueScheduledBlogPosts(): Promise<{
  checkedAt: string;
  dueCount: number;
  publishedCount: number;
  publishedSlugs: string[];
}> {
  const nowIso = new Date().toISOString();
  const sb = getSupabaseConfig();
  const publishedSlugs: string[] = [];

  if (sb.writeConfigured) {
    const resp = await fetch(
      `${sb.url}/rest/v1/blog_posts?status=eq.approved&published_at=not.is.null&published_at=lte.${encodeURIComponent(nowIso)}&select=*`,
      { headers: supabaseHeaders(sb.serviceKey) }
    );
    if (!resp.ok) {
      throw new Error(`Failed querying scheduled blog posts (${resp.status})`);
    }
    const rows = (await resp.json()) as Array<Record<string, unknown>>;
    const duePosts = Array.isArray(rows) ? rows.map(normalizeRowFromDb) : [];

    for (const post of duePosts) {
      const patchResp = await fetch(
        `${sb.url}/rest/v1/blog_posts?id=eq.${encodeURIComponent(post.id)}`,
        {
          method: "PATCH",
          headers: supabaseHeaders(sb.serviceKey, true),
          body: JSON.stringify({
            status: "published",
            updated_at: nowIso,
          }),
        }
      );
      if (patchResp.ok) {
        publishedSlugs.push(post.slug);
      }
    }

    return {
      checkedAt: nowIso,
      dueCount: duePosts.length,
      publishedCount: publishedSlugs.length,
      publishedSlugs,
    };
  }

  const posts = await loadLocalStore();
  let changed = false;
  for (const p of posts) {
    if (p.status === "approved" && p.published_at && p.published_at <= nowIso) {
      p.status = "published";
      p.updated_at = nowIso;
      publishedSlugs.push(p.slug);
      changed = true;
    }
  }
  if (changed) await persistLocalStore(posts);

  return {
    checkedAt: nowIso,
    dueCount: publishedSlugs.length,
    publishedCount: publishedSlugs.length,
    publishedSlugs,
  };
}

export function isSupabaseBlogPersistenceEnabled(): boolean {
  return getSupabaseConfig().writeConfigured;
}
