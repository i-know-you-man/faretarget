import type { LangCode } from "./types";

export interface HomepageFaqItem {
  id: string;
  questionTh: string;
  questionEn: string;
  leadTh: string;
  leadEn: string;
  bodyTh: string;
  bodyEn: string;
  bulletsTh?: string[];
  bulletsEn?: string[];
  chipsTh?: string[];
  chipsEn?: string[];
}

export const HOMEPAGE_FAQ_ITEMS: HomepageFaqItem[] = [
  {
    id: "what-is-faretarget",
    questionTh: "1. FareTarget (faretarget.com) คืออะไร และทำงานอย่างไร?",
    questionEn: "1. What is FareTarget (faretarget.com) and how does it work?",
    leadTh:
      "FareTarget (faretarget.com) คือเรดาร์ค้นหาและเปรียบเทียบราคาตั๋วเครื่องบินหลายเมืองและหลายวันพร้อมกัน ออกแบบมาเพื่อนักเดินทางไทยโดยเฉพาะ",
    leadEn:
      "FareTarget (faretarget.com) is a multi-city and flexible-date flight fare radar built specifically for travelers departing Thailand.",
    bodyTh:
      "ระบบช่วยสแกนราคาข้ามหลายสนามบินต้นทาง (เช่น สุวรรณภูมิ BKK + ดอนเมือง DMK) ไปยังหลายสนามบินปลายทางในเมืองหรือประเทศเดียวกันได้พร้อมกันสูงสุด 2 เส้นทาง (รวมสูงสุด 16 สนามบิน) ในคลิกเดียว เพื่อหาวันเดินทางและสนามบินที่คุ้มที่สุด",
    bodyEn:
      "It scans multiple departure hubs (such as Bangkok Suvarnabhumi BKK + Don Mueang DMK) across up to 2 route rows and 16 destination airports simultaneously in one click to pinpoint the best-value dates and airports.",
    chipsTh: [
      "✓ เทียบวันใกล้เคียง ±1 ถึง ±3 วัน",
      "✓ เทียบจองรวมไป-กลับ vs แยกขา",
      "✓ ฟรี 100% รองรับ 6 สกุลเงิน",
    ],
    chipsEn: [
      "✓ ±1 to ±3 Day Smart Scan",
      "✓ Bundled RT vs Separate One-Way",
      "✓ 100% Free • 6 Currencies",
    ],
  },
  {
    id: "faretarget-vs-others",
    questionTh: "2. FareTarget แตกต่างจาก Skyscanner หรือ Google Flights อย่างไร?",
    questionEn: "2. How is FareTarget different from Skyscanner or Google Flights?",
    leadTh:
      "จุดเด่นของ FareTarget คือการออกแบบฟีเจอร์มาแก้ Pain Point ของคนไทยที่แพลตฟอร์มทั่วไปมักไม่ได้โชว์ให้เห็นครบในหน้าเดียว",
    leadEn:
      "FareTarget focuses on practical comparisons for Thailand-based travelers that traditional search engines rarely show side by side on one screen.",
    bodyTh: "ฟีเจอร์ที่ช่วยให้เปรียบเทียบได้เร็วกว่าในหน้าเดียว ได้แก่:",
    bodyEn: "Key differences built directly into the single-screen radar include:",
    bulletsTh: [
      "สแกนข้ามหลายสนามบินในประเทศเดียวกันทันที: เลือกดูราคาทุกสนามบินในประเทศเดียว (เช่น โตเกียว NRT/HND + โอซาก้า KIX + ฟุกุโอกะ FUK) พร้อมเทียบออกจาก BKK vs DMK ในตารางเดียว",
      "เทียบ “จองรวมไป-กลับ” vs “ซื้อแยกขา” ชัดเจน: เห็นทันทีว่าทริปนั้นควรซื้อตั๋วรวมหรือจองแยกเที่ยวจะประหยัดกว่า",
      "สแกนวันใกล้เคียง ±1 ถึง ±3 วันแบบระบุกรอบ: ตรวจจับทันทีว่าขยับวันบิน 1–3 วันช่วยลดค่าตั๋วได้กี่บาท",
      "เครื่องมือแชร์ให้ครอบครัว/กลุ่มเพื่อน: คัดลอกสรุปราคาส่งเข้าแชท LINE, สร้างลิงก์ดีลถาวร (/d/...) และดาวน์โหลดการ์ด Boarding Pass PNG ได้ทันที",
    ],
    bulletsEn: [
      "Instant country-wide & multi-airport matrix: compare BKK vs DMK departures against NRT/HND/KIX/FUK in one table.",
      "Bundled round-trip vs separate one-way price check: spot whether booking together or splitting airlines saves more.",
      "±1 to ±3 day smart scan: see exact savings from shifting dates by 1–3 days.",
      "One-click sharing for groups: copy LINE chat summaries, permanent /d/... deal links, and Boarding Pass PNG cards.",
    ],
  },
  {
    id: "how-to-find-cheapest",
    questionTh: "3. วิธีค้นหาตั๋วเครื่องบินราคาถูกที่สุดด้วย FareTarget ทำอย่างไร?",
    questionEn: "3. How can I find the cheapest flight using FareTarget?",
    leadTh:
      "ให้เริ่มต้นจากการเลือกต้นทางแบบรวมสนามบิน (BKK, DMK) ควบคู่กับปลายทางแบบกลุ่มเมือง (Metro) หรือทั้งประเทศ (All Airports) และเปิดโหมดสแกน ±3 วัน",
    leadEn:
      "Start by selecting combined Bangkok origins (BKK, DMK), pick a Metro or All-Airports destination, and enable ±3 Days Smart Scan.",
    bodyTh:
      "วิธีนี้ช่วยให้ระบบเทียบราคาครบทุกช่วงวันและสนามบินใกล้เคียง จากนั้นคุณสามารถใช้ตัวกรอง “บินตรงเท่านั้น / ต่อเครื่อง” และเลื่อนแถบงบประมาณ (Budget Slider) เพื่อคัดเฉพาะไฟล์ทที่ตรงกับงบและเวลาที่สะดวกที่สุด",
    bodyEn:
      "This surfaces cheaper nearby airports and off-peak mid-week dates automatically. Then use the Nonstop/Transit filter and Budget Slider to narrow down the best schedule within your target budget.",
  },
  {
    id: "roundtrip-vs-oneway",
    questionTh:
      "4. การ “จองรวมไป-กลับ” กับ “ซื้อแยกขา” แบบไหนประหยัดกว่า และ FareTarget เทียบให้อย่างไร?",
    questionEn:
      "4. Is booking a bundled round-trip or two separate one-ways cheaper, and how does FareTarget compare them?",
    leadTh:
      "สายการบิน Full-Service มักให้ราคา “จองรวมไป-กลับ” ถูกกว่าซื้อแยกขาเกิน 20–30% ในขณะที่สายการบิน Low-Cost มักยืดหยุ่นให้ “ซื้อแยกขา” หรือจับคู่ต่างสายการบินได้คุ้มกว่า",
    leadEn:
      "Full-service airlines frequently price bundled round-trips 20–30%+ lower than two separate one-ways, whereas low-cost carriers often reward mixing separate one-way legs or airports (e.g., DMK→NRT out, HND→BKK back).",
    bodyTh:
      "เมื่อคุณเลือกค้นหาแบบไป-กลับ (Round-trip) บน FareTarget ระบบจะแสดงราคาเปรียบเทียบแยกขา vs ราคารวมให้ดูเคียงข้างกัน เพื่อช่วยให้ตัดสินใจเลือกวิธีจองที่จ่ายน้อยที่สุด",
    bodyEn:
      "When searching Round-trip on FareTarget, results display both the bundled reference fare and separate leg estimates side by side so you can pick whichever structure costs less.",
  },
  {
    id: "bkk-vs-dmk-hubs",
    questionTh:
      "5. บินไปญี่ปุ่น เกาหลี หรือไต้หวัน เลือกออกสุวรรณภูมิ (BKK) หรือดอนเมือง (DMK) และลงสนามบินไหนดี?",
    questionEn:
      "5. For Japan, South Korea, or Taiwan, should I fly from BKK or DMK, and which destination airport is best?",
    leadTh:
      "ไม่มีคำตอบเดียวตายตัว เพราะส่วนต่างราคาอาจต่างกันได้ 2,000–5,000 บาทขึ้นอยู่กับช่วงเดือนและสายการบิน",
    leadEn:
      "The cheaper option varies by season and carrier—fare gaps between BKK and DMK or secondary hubs commonly reach 2,000–5,000 THB.",
    bodyTh:
      "เที่ยวบิน Low-Cost จากดอนเมือง (DMK) มักทำราคาได้ดีไปยังนาริตะ (NRT), คันไซ (KIX) หรืออินชอน (ICN) ส่วนสายการบิน Full-Service จากสุวรรณภูมิ (BKK) อย่าง THAI, ANA, EVA Air หรือ STARLUX เมื่อรวมน้ำหนักกระเป๋าและเวลาลงฮาเนดะ (HND) หรือเถาหยวน (TPE) อาจคุ้มค่ากว่า การเลือกค้นหา BKK, DMK พร้อมกันบน FareTarget จึงช่วยให้เช็กความต่างของจริงได้ในครั้งเดียว",
    bodyEn:
      "Low-cost flights out of DMK often lead on base fares to NRT, KIX, or ICN, while full-service carriers out of BKK (THAI, ANA, EVA Air, STARLUX) can beat total cost once checked baggage is included. Searching BKK and DMK together on FareTarget reveals the real gap immediately.",
  },
  {
    id: "booking-and-fees",
    questionTh: "6. ต้องจองตั๋วและชำระเงินผ่าน FareTarget โดยตรงหรือไม่ และมีค่าบริการเพิ่มไหม?",
    questionEn: "6. Do I book and pay directly on FareTarget, and are there any hidden fees?",
    leadTh:
      "ไม่ต้องชำระเงินผ่าน FareTarget และไม่มีค่าธรรมเนียมบวกเพิ่มใด ๆ บริการค้นหาบนเว็บเปิดให้ใช้งานฟรี 100% โดยไม่ต้องสมัครสมาชิก",
    leadEn:
      "No—you never pay FareTarget, and the search tool is 100% free with zero markup and no sign-up required.",
    bodyTh:
      "FareTarget ทำหน้าที่เป็นเครื่องมือค้นหาและเปรียบเทียบราคา (Metasearch) เมื่อคุณเลือกเที่ยวบินที่ถูกใจ ระบบจะพาไปยังหน้าของพาร์ทเนอร์และแพลตฟอร์มจองตั๋วชั้นนำ (เช่น Aviasales / Travelpayouts, Google Flights หรือ Skyscanner) เพื่อให้คุณตรวจสอบที่นั่งว่างจริงและชำระเงินตรงกับสายการบินหรือตัวแทนจำหน่ายอย่างปลอดภัย",
    bodyEn:
      "FareTarget is an independent flight metasearch comparator. When you click a deal, you are forwarded to trusted external booking partners (such as Aviasales / Travelpayouts, Google Flights, or Skyscanner) to verify live seat availability and pay securely.",
  },
  {
    id: "live-price-accuracy",
    questionTh:
      "7. ราคาตั๋วที่แสดงบน FareTarget เป็นราคาจริงล่าสุดหรือไม่ และเหตุใดราคาหน้าจองจึงอาจเปลี่ยนได้?",
    questionEn:
      "7. Are the prices shown on FareTarget live, and why might the final checkout price differ slightly?",
    leadTh:
      "ราคาตั๋วและหน้า “เส้นทางยอดนิยม” บน FareTarget อัปเดตจากเรดาร์ข้อมูลตลาดจริง (Travelpayouts Cache & ประวัติการสแกนล่าสุด) พร้อมรองรับการแสดงผล 6 สกุลเงิน (THB, USD, CNY, JPY, EUR, SGD)",
    leadEn:
      "Fares and the Popular Route Guides on FareTarget update dynamically from live market cache (Travelpayouts) and verified recent scans across 6 currencies (THB, USD, CNY, JPY, EUR, SGD).",
    bodyTh:
      "อย่างไรก็ตาม ราคาตั๋วเครื่องบินจริงมีการเปลี่ยนแปลงตลอดเวลาตามจำนวนที่นั่งคงเหลือของสายการบิน อัตราแลกเปลี่ยน หรือค่าบริการเสริม (เช่น น้ำหนักสัมภาระและเลือกที่นั่ง) ซึ่งราคาสุทธิสุดท้ายจะยืนยันอีกครั้งบนหน้าเช็คเอาต์ของแพลตฟอร์มที่คุณกดจอง",
    bodyEn:
      "Because airline seat inventory and exchange rates shift continuously—and optional add-ons like checked baggage or seat selection vary by fare class—the exact final price is always confirmed on the partner checkout page.",
  },
  {
    id: "after-booking-support",
    questionTh:
      "8. หลังกดจองตั๋วเสร็จแล้ว หากต้องการเปลี่ยนเที่ยวบิน ขอคืนเงิน หรือเช็กสถานะบุ๊กกิ้งต้องทำอย่างไร?",
    questionEn:
      "8. What happens after I book my flight, and who do I contact for changes or refunds?",
    leadTh:
      "เนื่องจากรายการจองและการออกบัตรโดยสารดำเนินการโดยสายการบินหรือตัวแทนจำหน่าย (OTA) ที่คุณเลือกชำระเงินในขั้นตอนสุดท้าย คุณจึงต้องติดต่อฝ่ายบริการลูกค้าของสายการบินหรือผู้ให้บริการนั้นโดยตรงตามอีเมลยืนยันการจอง (E-Ticket)",
    leadEn:
      "Because your booking and e-ticket are issued directly by the airline or travel agency (OTA) you paid at checkout, you should contact their customer support using the confirmation email and booking reference.",
    bodyTh:
      "ทั้งนี้ FareTarget ไม่ได้เก็บข้อมูลบัตรเครดิตหรือรหัสบุ๊กกิ้งของผู้ใช้งาน เพื่อความปลอดภัยและความเป็นส่วนตัวสูงสุดของข้อมูลการเดินทางคุณ",
    bodyEn:
      "FareTarget does not store your payment details or booking PNR, protecting your privacy while keeping you directly connected to the issuing provider.",
  },
  {
    id: "share-and-save-deals",
    questionTh: "9. จะเก็บลิงก์ราคาดีลหรือแชร์ผลสแกนให้เพื่อนและครอบครัวทาง LINE ได้อย่างไร?",
    questionEn: "9. How can I save a flight deal or share scan results with friends and family on LINE?",
    leadTh:
      "ในทุกผลลัพธ์การค้นหาบน FareTarget มีปุ่มแชร์ดีลที่ออกแบบมาสำหรับคนไทยโดยเฉพาะ",
    leadEn:
      "Every search result on FareTarget includes built-in sharing tools tailored for group trip planning.",
    bodyTh: "คุณสามารถเลือกใช้งานได้ 3 รูปแบบทันที:",
    bodyEn: "You can save or share results in three ways:",
    bulletsTh: [
      "สร้างลิงก์ดีลถาวร (/d/...) เพื่อให้เพื่อนเปิดดูรายละเอียดเที่ยวบินและราคาย้อนหลังได้",
      "คัดลอกข้อความสรุปสำหรับส่งเข้ากลุ่ม LINE ซึ่งจัดรูปแบบวันที่ เวลาบิน และราคาต่อคน/ราคารวมหลายคนให้อ่านง่าย",
      "ดาวน์โหลดการ์ด Boarding Pass (PNG) เก็บไว้เปรียบเทียบหรือส่งต่อในแชท",
    ],
    bulletsEn: [
      "Generate a permanent deal link (/d/...) so friends can review the flight details anytime.",
      "Copy a clean LINE chat summary formatted with dates, flight times, and per-person or group totals.",
      "Download a Boarding Pass PNG card for quick visual comparison.",
    ],
  },
  {
    id: "alerts-and-travel-guides",
    questionTh:
      "10. FareTarget มีบริการแจ้งเตือนดีลราคาพิเศษและคู่มือเตรียมตัวเดินทาง (เช่น กฎเข้าเมือง/TDAC) หรือไม่?",
    questionEn:
      "10. Does FareTarget offer flight deal alerts and travel preparation guides (such as entry rules / TDAC)?",
    leadTh:
      "มีครบทั้งช่องทางแจ้งเตือนดีลและคลังบทความข้อมูลการบินอัปเดตสำหรับคนไทย",
    leadEn:
      "Yes—FareTarget provides both free deal notifications and continuously updated travel & aviation guides.",
    bodyTh:
      "คุณสามารถติดตามโปรโมชั่นตั๋วถูกและสอบถามการใช้งานผ่าน LINE Official Account (@463fiumb) หรือฝากอีเมลรับสรุปดีลราคาคุ้มค่าฟรี รวมถึงอ่านคู่มือเส้นทางยอดนิยม (/flights/...) และบทความข่าวสารการบิน กฎเข้าเมืองดิจิทัลอย่าง TDAC ในหมวดบทความ FareTarget (/blog) ได้ตลอด 24 ชั่วโมง",
    bodyEn:
      "You can follow deal alerts and reach us via LINE Official Account (@463fiumb), subscribe for free email deal summaries, or read popular route guides (/flights/...) and digital entry-rule articles such as TDAC in the FareTarget Blog (/blog).",
  },
];

export function buildHomepageFaqJsonLd(lang: LangCode = "th"): Record<string, unknown> {
  const isEn = lang === "en";
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: HOMEPAGE_FAQ_ITEMS.map((item) => {
      const lead = isEn ? item.leadEn : item.leadTh;
      const body = isEn ? item.bodyEn : item.bodyTh;
      const bullets = isEn ? item.bulletsEn : item.bulletsTh;
      const fullAnswer = [lead, body, ...(bullets || [])].filter(Boolean).join(" ");
      return {
        "@type": "Question",
        name: isEn ? item.questionEn : item.questionTh,
        acceptedAnswer: {
          "@type": "Answer",
          text: fullAnswer,
        },
      };
    }),
  };
}
