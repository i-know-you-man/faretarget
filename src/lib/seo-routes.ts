import type { CurrencyCode, LangCode } from "./types";

export type RouteRegion =
  | "domestic_th"
  | "china"
  | "popular_asia"
  | "europe"
  | "americas_other";

export interface SeoRouteGuide {
  slug: string;
  origin: string;
  destCode: string;
  destMacro?: string;
  region?: RouteRegion;
  localePriority?: "th" | "de";
  benchmarkPrice?: number;
  titleTh: string;
  titleEn: string;
  titleDe?: string;
  subtitleTh: string;
  subtitleEn: string;
  subtitleDe?: string;
  avgOneWayThb: number;
  avgRoundTripThb: number;
  flightTimeStr: string;
  bestMonthsTh: string;
  bestMonthsEn: string;
  bestMonthsDe?: string;
  airlines: string[];
  tipsTh: string[];
  tipsEn: string[];
  tipsDe?: string[];
}

export type RoutePriceSource = "travelpayouts" | "supabase" | "hybrid" | "static";

export interface DynamicSeoRouteGuide extends SeoRouteGuide {
  currency?: CurrencyCode;
  baselineOneWayThb: number;
  baselineRoundTripThb: number;
  minRoundTripThb: number | null;
  minOneWayThb: number | null;
  sampleOriginIata: string | null;
  sampleDestIata: string | null;
  sampleDepDate: string | null;
  sampleRetDate: string | null;
  sampleAirline: string | null;
  sampleCount: number;
  priceSource: RoutePriceSource;
  updatedAt: string | null;
}

export function toStaticDynamicGuide(guide: SeoRouteGuide): DynamicSeoRouteGuide {
  return {
    ...guide,
    currency: "THB",
    baselineOneWayThb: guide.avgOneWayThb,
    baselineRoundTripThb: guide.avgRoundTripThb,
    minRoundTripThb: null,
    minOneWayThb: null,
    sampleOriginIata: null,
    sampleDestIata: null,
    sampleDepDate: null,
    sampleRetDate: null,
    sampleAirline: null,
    sampleCount: 0,
    priceSource: "static",
    updatedAt: null,
  };
}

export function toStaticDynamicGuides(): DynamicSeoRouteGuide[] {
  return SEO_ROUTE_GUIDES.map(toStaticDynamicGuide);
}

export const SEO_ROUTE_GUIDES: SeoRouteGuide[] = [
  {
    slug: "bkk-to-tyo",
    origin: "BKK, DMK",
    destCode: "METRO_TYO",
    region: "popular_asia",
    benchmarkPrice: 14900,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → โตเกียว (NRT, HND)",
    titleEn: "Flights from Bangkok to Tokyo (NRT & HND)",
    subtitleTh: "เทียบราคาสุวรรณภูมิ (BKK) และดอนเมือง (DMK) ลงนาริตะ/ฮาเนดะ พร้อมเช็กจองรวม vs แยกขา",
    subtitleEn: "Compare BKK & DMK departures to Narita and Haneda, including bundled vs one-way savings.",
    avgOneWayThb: 6500,
    avgRoundTripThb: 14900,
    flightTimeStr: "6 ชม. 10 นาที",
    bestMonthsTh: "พ.ค. – ก.ย. (โลว์ซีซั่นราคาถูกสุด), พ.ย. & มี.ค.-เม.ย. (ใบไม้เปลี่ยนสี/ซากุระ ควรจองล่วงหน้า 3–5 เดือน)",
    bestMonthsEn: "May–Sep for lowest fares; book 3–5 months ahead for Nov foliage and Mar–Apr cherry blossoms.",
    airlines: ["Thai AirAsia X", "THAI", "ANA", "Japan Airlines", "ZIPAIR"],
    tipsTh: [
      "ลองเทียบสนามบินดอนเมือง (DMK → NRT) กับสุวรรณภูมิ (BKK → HND) มักต่างกันได้ 2,000–5,000 บาท",
      "สายการบิน Full-Service เช่น THAI หรือ ANA มักออกโปรจองรวมไป-กลับถูกกว่าซื้อแยกขาเกิน 30%",
      "ใช้โหมดสแกน ±3 วัน เพื่อหลีกเลี่ยงวันศุกร์–อาทิตย์ที่ราคาดีดตัวสูง",
    ],
    tipsEn: [
      "Compare DMK→NRT budget carriers against BKK→HND full-service airlines for potential 2,000–5,000 THB differences.",
      "Full-service round-trip fares often undercut two separate one-ways by over 30%.",
      "Use ±3 Day Smart Scan to shift around weekend peak departures.",
    ],
  },
  {
    slug: "bkk-to-osa",
    origin: "BKK, DMK",
    destCode: "METRO_OSA",
    region: "popular_asia",
    benchmarkPrice: 14200,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → โอซาก้า (KIX, ITM)",
    titleEn: "Flights from Bangkok to Osaka (KIX & ITM)",
    subtitleTh: "สแกนตั๋วบินตรงและต่อเครื่องไปคันไซ โอซาก้า เกียวโต เทียบราคาทุกวันในรอบสัปดาห์",
    subtitleEn: "Scan direct and 1-stop fares to Osaka Kansai for Kyoto and Nara trips.",
    avgOneWayThb: 6200,
    avgRoundTripThb: 14200,
    flightTimeStr: "5 ชม. 45 นาที",
    bestMonthsTh: "มิ.ย. – ก.ย. ราคาดีที่สุดในรอบปี",
    bestMonthsEn: "June to September typically offers the lowest round-trip fares.",
    airlines: ["Thai AirAsia X", "THAI", "Peach Aviation", "EVA Air"],
    tipsTh: [
      "ถ้าวางแผนเที่ยวคันไซ-โตเกียว แนะนำเช็กทั้ง NRT และ KIX ในแถวค้นหาหลายเมืองพร้อมกัน",
      "ไฟล์ทดึกถึงเช้าที่ KIX ช่วยประหยัดค่าโรงแรมคืนแรกและต่อรถไฟเข้าเกียวโต/นัมบะได้ทันที",
    ],
    tipsEn: [
      "Add both Tokyo and Osaka rows in Multi-City Search to see which gateway is cheaper for your dates.",
      "Overnight flights arriving morning at Kansai maximize day-1 sightseeing.",
    ],
  },
  {
    slug: "bkk-to-icn",
    origin: "BKK, DMK",
    destCode: "COUNTRY_KR",
    region: "popular_asia",
    benchmarkPrice: 11800,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → โซล เกาหลีใต้ (ICN, PUS)",
    titleEn: "Flights from Bangkok to Seoul & South Korea",
    subtitleTh: "เปรียบเทียบราคาลงอินชอน กิมโป ปูซาน และเชจู จากทุกสายการบิน",
    subtitleEn: "Compare Bangkok flights to Incheon, Gimpo, Busan, and Jeju.",
    avgOneWayThb: 4900,
    avgRoundTripThb: 11800,
    flightTimeStr: "5 ชม. 30 นาที",
    bestMonthsTh: "มิ.ย. – ส.ค. และ ม.ค. หลังปีใหม่",
    bestMonthsEn: "June–August and late January right after New Year holidays.",
    airlines: ["Thai AirAsia X", "Korean Air", "Asiana Airlines", "Jeju Air", "THAI"],
    tipsTh: [
      "สายการบิน Low-Cost เกาหลีมักปล่อยโปรรอบดึกจากสุวรรณภูมิและดอนเมือง",
      "ลองเทียบลงปูซาน (PUS) แล้วนั่ง KTX ขึ้นโซล บางช่วงถูกกว่าบินตรงอินชอน",
    ],
    tipsEn: [
      "Korean LCCs often discount midnight departures from both BKK and DMK.",
      "Checking Busan (PUS) alongside Seoul (ICN) can uncover cheaper peak-season seats.",
    ],
  },
  {
    slug: "bkk-to-tpe",
    origin: "BKK, DMK",
    destCode: "COUNTRY_TW",
    region: "popular_asia",
    benchmarkPrice: 8900,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ไทเป ไต้หวัน (TPE, KHH)",
    titleEn: "Flights from Bangkok to Taipei & Taiwan",
    subtitleTh: "สแกนราคาตั๋วบินตรงไต้หวัน เถาหยวน ซงซาน และเกาสง เทียบโปรสายการบินครบ",
    subtitleEn: "Scan direct flights to Taoyuan, Songshan, and Kaohsiung.",
    avgOneWayThb: 3800,
    avgRoundTripThb: 8900,
    flightTimeStr: "3 ชม. 45 นาที",
    bestMonthsTh: "พ.ค. – ก.ย. และ พ.ย. (อากาศเย็นสบายและราคาไม่แรง)",
    bestMonthsEn: "May–September and November for mild weather and good fares.",
    airlines: ["EVA Air", "China Airlines", "STARLUX Airlines", "THAI", "Thai Lion Air", "Tigerair Taiwan"],
    tipsTh: [
      "ไต้หวันมีสายการบิน Full-Service แข่งขันสูงมาก ทำให้ราคาไป-กลับมักใกล้เคียง Low-Cost เมื่อรวมน้ำหนักกระเป๋า",
      "เช็กสนามบินเกาสง (KHH) เพิ่มเติมหากต้องการเที่ยวภาคใต้ของไต้หวัน",
    ],
    tipsEn: [
      "Strong full-service competition (EVA, China Airlines, STARLUX) often narrows the gap with LCCs once baggage is added.",
      "Compare TPE with Kaohsiung (KHH) if exploring southern Taiwan.",
    ],
  },
  {
    slug: "bkk-to-sin",
    origin: "BKK, DMK",
    destCode: "SIN",
    region: "popular_asia",
    benchmarkPrice: 5200,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → สิงคโปร์ (SIN)",
    titleEn: "Flights from Bangkok to Singapore (SIN)",
    subtitleTh: "เที่ยวบินตรงทุกชั่วโมงจากสุวรรณภูมิและดอนเมือง เทียบสายการบินสุดคุ้ม",
    subtitleEn: "Hourly direct flights from BKK & DMK to Singapore Changi.",
    avgOneWayThb: 2200,
    avgRoundTripThb: 5200,
    flightTimeStr: "2 ชม. 25 นาที",
    bestMonthsTh: "ราคาโปรโมชั่นมีตลอดทั้งปี ยกเว้นช่วงวันหยุดยาวไทยและช่วง F1",
    bestMonthsEn: "Frequent deals year-round except Thai long weekends and Singapore Grand Prix.",
    airlines: ["Scoot", "Thai AirAsia", "Singapore Airlines", "THAI", "Jetstar"],
    tipsTh: [
      "เลือกบินเช้ากลับค่ำวันอังคาร–พฤหัส มักได้ราคาถูกกว่าศุกร์–อาทิตย์เกือบเท่าตัว",
      "Singapore Airlines มักมีโปรรวมกระเป๋าและอาหารที่คุ้มกว่า Low-Cost ช่วงวันหยุด",
    ],
    tipsEn: [
      "Mid-week flights (Tue–Thu) are frequently up to 40% cheaper than Fri–Sun.",
      "Check Singapore Airlines bundled round-trip fares on holiday weekends.",
    ],
  },
  {
    slug: "bkk-to-hkg",
    origin: "BKK, DMK",
    destCode: "HKG",
    region: "popular_asia",
    benchmarkPrice: 6500,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ฮ่องกง (HKG)",
    titleEn: "Flights from Bangkok to Hong Kong (HKG)",
    subtitleTh: "เทียบราคาตั๋วบินตรงฮ่องกงจาก BKK และ DMK พร้อมสแกนวันถูกที่สุด",
    subtitleEn: "Compare BKK & DMK direct fares to Hong Kong.",
    avgOneWayThb: 2800,
    avgRoundTripThb: 6500,
    flightTimeStr: "2 ชม. 50 นาที",
    bestMonthsTh: "ก.พ. – พ.ค. และ ก.ย. – พ.ย.",
    bestMonthsEn: "Feb–May and Sep–Nov offer great value and pleasant weather.",
    airlines: ["HK Express", "Cathay Pacific", "Hong Kong Airlines", "Thai AirAsia", "THAI"],
    tipsTh: [
      "ลองเทียบสนามบินปลายทางมาเก๊า (MFM) เพิ่มเติม บางช่วงบินลงมาเก๊าถูกกว่าและนั่งเรือ/รถข้ามไปฮ่องกงได้",
    ],
    tipsEn: [
      "Check Macau (MFM) as a nearby gateway via bridge or ferry during Hong Kong peak dates.",
    ],
  },
  {
    slug: "bkk-to-cdg",
    origin: "BKK, DMK",
    destCode: "COUNTRY_FR",
    region: "europe",
    benchmarkPrice: 26500,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ปารีส ฝรั่งเศส (CDG, ORY)",
    titleEn: "Flights from Bangkok to Paris & France",
    subtitleTh: "เทียบตั๋วบินตรงปารีส vs ต่อเครื่องตะวันออกกลาง และเช็กสนามบินอื่นในฝรั่งเศส",
    subtitleEn: "Compare nonstop THAI/Air France fares against Middle East 1-stop deals.",
    avgOneWayThb: 14500,
    avgRoundTripThb: 26500,
    flightTimeStr: "12 ชม. 15 นาที",
    bestMonthsTh: "พ.ย. – มี.ค. (ยกเว้นคริสต์มาส-ปีใหม่) และ พ.ค.",
    bestMonthsEn: "Nov–Mar (excluding Christmas/New Year) and May.",
    airlines: ["THAI", "Air France", "Qatar Airways", "Emirates", "Etihad Airways"],
    tipsTh: [
      "เส้นทางยุโรปการจองรวมไป-กลับมักถูกกว่าซื้อแยกขามาก กดเลือกไป-กลับเพื่อเทียบตัวเลขแยกขา vs จองรวมได้เลย",
      "ลองเทียบสนามบินใกล้เคียงอย่างลอนดอน (LHR) หรือแฟรงก์เฟิร์ต (FRA) ในการค้นหาหลายเมืองพร้อมกัน",
    ],
    tipsEn: [
      "Long-haul European round-trips are almost always much cheaper bundled than two one-ways.",
      "Compare nearby European gateways like LHR or FRA in Multi-City Search.",
    ],
  },
  {
    slug: "bkk-to-dad",
    origin: "BKK, DMK",
    destCode: "COUNTRY_VN",
    region: "popular_asia",
    benchmarkPrice: 4200,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → เวียดนาม (ฮานอย ดานัง โฮจิมินห์ ฟูก๊วก)",
    titleEn: "Flights from Bangkok to Vietnam (DAD, HAN, SGN, PQC)",
    subtitleTh: "สแกนทุกเมืองเที่ยวยอดฮิตในเวียดนามพร้อมกันในครั้งเดียว",
    subtitleEn: "Scan Da Nang, Hanoi, Ho Chi Minh City, and Phu Quoc simultaneously.",
    avgOneWayThb: 1850,
    avgRoundTripThb: 4200,
    flightTimeStr: "1 ชม. 45 นาที",
    bestMonthsTh: "ตลอดทั้งปี",
    bestMonthsEn: "Affordable deals available year-round.",
    airlines: ["Thai AirAsia", "Thai Vietjet Air", "Vietnam Airlines", "Bangkok Airways"],
    tipsTh: [
      "เลือก 'VN เวียดนาม ทุกสนามบิน' เพื่อดูว่าดานัง ฮานอย โฮจิมินห์ หรือฟูก๊วก เมืองไหนราคาตกแรงสุดในวันหยุดของคุณ",
    ],
    tipsEn: [
      "Search 'Vietnam All Airports' to spot which Vietnamese destination dropped lowest for your weekend.",
    ],
  },
  // --- DOMESTIC THAILAND (domestic_th) ---
  {
    slug: "bkk-to-cnx",
    origin: "BKK, DMK",
    destCode: "CNX",
    region: "domestic_th",
    benchmarkPrice: 1850,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → เชียงใหม่ (CNX)",
    titleEn: "Flights from Bangkok to Chiang Mai (CNX)",
    subtitleTh: "เทียบราคาบินตรงสุวรรณภูมิ (BKK) และดอนเมือง (DMK) ไปเชียงใหม่ครบทุกสายการบิน",
    subtitleEn: "Compare direct BKK & DMK fares to Chiang Mai across all airlines.",
    avgOneWayThb: 950,
    avgRoundTripThb: 1850,
    flightTimeStr: "1 ชม. 15 นาที",
    bestMonthsTh: "พ.ค. – ก.ย. ราคาโปรเริ่มต้นหลักร้อย, พ.ย. – ก.พ. ควรจองล่วงหน้า 1–2 เดือน",
    bestMonthsEn: "May–Sep for lowest fares; book 1–2 months ahead for Nov–Feb cool season.",
    airlines: ["Thai AirAsia", "Nok Air", "Thai Vietjet Air", "Thai Lion Air", "THAI", "Bangkok Airways"],
    tipsTh: [
      "เช็กทั้ง BKK (เวียตเจ็ท/บางกอกแอร์เวย์ส/การบินไทย) และ DMK (แอร์เอเชีย/นกแอร์/ไลอ้อนแอร์) มักต่างกัน 300–700 บาท",
      "เลือกบินวันอังคาร–พฤหัสช่วยประหยัดกว่าศุกร์เย็นและอาทิตย์ค่ำได้มาก",
    ],
    tipsEn: [
      "Compare BKK and DMK departures to save 300–700 THB per round-trip.",
      "Mid-week flights (Tue–Thu) are significantly cheaper than Fri–Sun peaks.",
    ],
  },
  {
    slug: "bkk-to-hkt",
    origin: "BKK, DMK",
    destCode: "HKT",
    region: "domestic_th",
    benchmarkPrice: 2100,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ภูเก็ต (HKT)",
    titleEn: "Flights from Bangkok to Phuket (HKT)",
    subtitleTh: "สแกนตั๋วบินตรงไปภูเก็ตจากทั้งสุวรรณภูมิและดอนเมือง พร้อมเทียบวันเดินทาง ±3 วัน",
    subtitleEn: "Scan direct flights from BKK & DMK to Phuket with ±3 day flexible dates.",
    avgOneWayThb: 1090,
    avgRoundTripThb: 2100,
    flightTimeStr: "1 ชม. 25 นาที",
    bestMonthsTh: "พ.ค. – ต.ค. ราคาถูกสุดของปี, พ.ย. – เม.ย. ไฮซีซั่นทะเลอันดามัน",
    bestMonthsEn: "May–Oct for lowest prices; Nov–Apr is peak Andaman beach season.",
    airlines: ["Thai AirAsia", "Thai Vietjet Air", "Nok Air", "Thai Lion Air", "Bangkok Airways", "THAI"],
    tipsTh: [
      "ไฟลท์เช้าตรู่และดึกจาก DMK มักมีราคาโปรต่ำกว่า 1,000 บาทต่อเที่ยว",
      "ลองเทียบซื้อแยกขาคนละสายการบินระหว่างไปและกลับเพื่อหาคู่เวลาที่ดีที่สุด",
    ],
    tipsEn: [
      "Early morning and late-night DMK flights often drop below 1,000 THB one-way.",
      "Mix-and-match airlines across outbound and return legs for better timing and price.",
    ],
  },
  {
    slug: "bkk-to-cei",
    origin: "BKK, DMK",
    destCode: "CEI",
    region: "domestic_th",
    benchmarkPrice: 1950,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → เชียงราย (CEI)",
    titleEn: "Flights from Bangkok to Chiang Rai (CEI)",
    subtitleTh: "เปรียบเทียบราคาตั๋วบินตรงแม่ฟ้าหลวง เชียงราย จากสุวรรณภูมิและดอนเมือง",
    subtitleEn: "Compare direct flights from Bangkok (BKK & DMK) to Chiang Rai.",
    avgOneWayThb: 990,
    avgRoundTripThb: 1950,
    flightTimeStr: "1 ชม. 25 นาที",
    bestMonthsTh: "พ.ค. – ต.ค. ราคาประหยัด, พ.ย. – ม.ค. ฤดูหนาวและดอกไม้บาน",
    bestMonthsEn: "May–Oct for budget fares; Nov–Jan for cool winter weather.",
    airlines: ["Thai AirAsia", "Thai Vietjet Air", "Nok Air", "Thai Lion Air", "THAI"],
    tipsTh: [
      "เทียบราคาลงเชียงราย (CEI) กับเชียงใหม่ (CNX) หากวางแผนเที่ยวโซนภาคเหนือตอนบน",
    ],
    tipsEn: [
      "Compare CEI and CNX fares when planning an upper northern Thailand itinerary.",
    ],
  },
  {
    slug: "bkk-to-kbv",
    origin: "BKK, DMK",
    destCode: "KBV",
    region: "domestic_th",
    benchmarkPrice: 2050,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → กระบี่ (KBV)",
    titleEn: "Flights from Bangkok to Krabi (KBV)",
    subtitleTh: "สแกนตั๋วเครื่องบินไปกระบี่ อ่าวนาง เกาะลันตา เทียบโปรทุกสายการบิน",
    subtitleEn: "Scan Bangkok to Krabi flights for Ao Nang, Railay, and Koh Lanta.",
    avgOneWayThb: 1050,
    avgRoundTripThb: 2050,
    flightTimeStr: "1 ชม. 20 นาที",
    bestMonthsTh: "พ.ค. – ต.ค. ราคาต่ำสุด, พ.ย. – เม.ย. คลื่นลมสงบ",
    bestMonthsEn: "May–Oct for lowest fares; Nov–Apr for calm Andaman seas.",
    airlines: ["Thai AirAsia", "Thai Vietjet Air", "Thai Lion Air", "Bangkok Airways", "THAI"],
    tipsTh: [
      "ช่วงวันหยุดยาวลองเทียบลงภูเก็ต (HKT) หรือตรังเพิ่มเติม บางช่วงราคาต่างกันเกินเท่าตัว",
    ],
    tipsEn: [
      "During long weekends, compare KBV against HKT for potential savings.",
    ],
  },
  {
    slug: "bkk-to-hdy",
    origin: "BKK, DMK",
    destCode: "HDY",
    region: "domestic_th",
    benchmarkPrice: 1990,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → หาดใหญ่ (HDY)",
    titleEn: "Flights from Bangkok to Hat Yai (HDY)",
    subtitleTh: "เทียบตั๋วบินตรงกรุงเทพฯ–หาดใหญ่ จากทั้งดอนเมืองและสุวรรณภูมิ",
    subtitleEn: "Compare direct Bangkok to Hat Yai flights from DMK & BKK.",
    avgOneWayThb: 990,
    avgRoundTripThb: 1990,
    flightTimeStr: "1 ชม. 30 นาที",
    bestMonthsTh: "ราคาโปรมีตลอดปี ยกเว้นช่วงเทศกาลสงกรานต์และปีใหม่",
    bestMonthsEn: "Steady promo fares year-round outside Songkran and New Year.",
    airlines: ["Thai AirAsia", "Nok Air", "Thai Lion Air", "Thai Vietjet Air", "THAI"],
    tipsTh: [
      "เส้นทาง DMK–HDY มีความถี่สูงมาก กดสแกน ±3 วันเพื่อเลี่ยงไฟลท์วันศุกร์–อาทิตย์",
    ],
    tipsEn: [
      "High flight frequency from DMK makes ±3 day scanning very effective on this route.",
    ],
  },
  {
    slug: "bkk-to-usm",
    origin: "BKK, DMK",
    destCode: "USM",
    region: "domestic_th",
    benchmarkPrice: 6800,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → เกาะสมุย (USM)",
    titleEn: "Flights from Bangkok to Koh Samui (USM)",
    subtitleTh: "เช็กราคาบินตรงลงสนามบินสมุย พร้อมเทียบทางเลือกลงสุราษฎร์ธานี (URT)",
    subtitleEn: "Check direct Koh Samui fares and compare against Surat Thani (URT).",
    avgOneWayThb: 3500,
    avgRoundTripThb: 6800,
    flightTimeStr: "1 ชม. 10 นาที",
    bestMonthsTh: "พ.ค. – มิ.ย. และ ก.ย. – ต.ค.",
    bestMonthsEn: "May–June and September–October.",
    airlines: ["Bangkok Airways"],
    tipsTh: [
      "หากต้องการประหยัดงบ ลองเทียบตั๋วลงสุราษฎร์ธานี (URT) แล้วต่อเรือเฟอร์รี่ข้ามไปสมุย",
    ],
    tipsEn: [
      "For budget trips, compare flying into Surat Thani (URT) plus ferry transfer.",
    ],
  },
  {
    slug: "bkk-to-kkc",
    origin: "BKK, DMK",
    destCode: "KKC",
    region: "domestic_th",
    benchmarkPrice: 1750,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ขอนแก่น (KKC)",
    titleEn: "Flights from Bangkok to Khon Kaen (KKC)",
    subtitleTh: "เปรียบเทียบตั๋วบินตรงกรุงเทพฯ–ขอนแก่น จากสุวรรณภูมิและดอนเมือง",
    subtitleEn: "Compare direct Bangkok to Khon Kaen fares from BKK and DMK.",
    avgOneWayThb: 890,
    avgRoundTripThb: 1750,
    flightTimeStr: "1 ชม. 05 นาที",
    bestMonthsTh: "ตลอดทั้งปี (จองล่วงหน้า 2–4 สัปดาห์ได้ราคาดีที่สุด)",
    bestMonthsEn: "Year-round value when booked 2–4 weeks ahead.",
    airlines: ["Thai AirAsia", "Thai Vietjet Air", "Thai Lion Air", "THAI"],
    tipsTh: [
      "เช็กโปรจากสุวรรณภูมิ (BKK) เทียบกับดอนเมือง (DMK) เพราะช่วงกลางสัปดาห์ราคามักลงต่ำมาก",
    ],
    tipsEn: [
      "Compare BKK and DMK mid-week fares for sub-1,000 THB one-way deals.",
    ],
  },
  {
    slug: "bkk-to-uth",
    origin: "BKK, DMK",
    destCode: "UTH",
    region: "domestic_th",
    benchmarkPrice: 1790,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → อุดรธานี (UTH)",
    titleEn: "Flights from Bangkok to Udon Thani (UTH)",
    subtitleTh: "สแกนราคาตั๋วไปอุดรธานีและต่อรถข้ามไปเวียงจันทน์ สปป.ลาว",
    subtitleEn: "Scan Bangkok to Udon Thani flights for Udon and Vientiane gateway trips.",
    avgOneWayThb: 900,
    avgRoundTripThb: 1790,
    flightTimeStr: "1 ชม. 10 นาที",
    bestMonthsTh: "ตลอดทั้งปี ยกเว้นช่วงเทศกาลสงกรานต์และปีใหม่",
    bestMonthsEn: "Affordable year-round except Songkran and New Year holidays.",
    airlines: ["Thai AirAsia", "Nok Air", "Thai Lion Air", "Thai Vietjet Air", "THAI"],
    tipsTh: [
      "บินลงอุดรธานี (UTH) มักถูกกว่าบินตรงไปเวียงจันทน์ (VTE) แล้วนั่งรถข้ามด่านหนองคายได้สะดวก",
    ],
    tipsEn: [
      "Flying into UTH is often much cheaper than direct VTE flights when visiting Vientiane.",
    ],
  },
  {
    slug: "bkk-to-urt",
    origin: "BKK, DMK",
    destCode: "URT",
    region: "domestic_th",
    benchmarkPrice: 1890,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → สุราษฎร์ธานี (URT)",
    titleEn: "Flights from Bangkok to Surat Thani (URT)",
    subtitleTh: "ประตูสู่เขาสก เกาะสมุย เกาะพะงัน และเกาะเต่า เทียบโปรทุกสายการบิน",
    subtitleEn: "Gateway to Khao Sok, Koh Samui, Koh Phangan, and Koh Tao.",
    avgOneWayThb: 950,
    avgRoundTripThb: 1890,
    flightTimeStr: "1 ชม. 15 นาที",
    bestMonthsTh: "พ.ค. – พ.ย. ราคาโปรดีที่สุด",
    bestMonthsEn: "May–November offers the lowest airfares.",
    airlines: ["Thai AirAsia", "Nok Air", "Thai Lion Air", "Thai Vietjet Air"],
    tipsTh: [
      "เหมาะสำหรับคนไปสมุย/พะงันที่อยากประหยัดค่าตั๋วเครื่องบินกว่าครึ่งเมื่อเทียบกับบินลง USM",
    ],
    tipsEn: [
      "Saves over 50% compared to direct USM flights for Samui and Phangan travelers.",
    ],
  },
  // --- CHINA (china) ---
  {
    slug: "bkk-to-pvg",
    origin: "BKK, DMK",
    destCode: "PVG",
    region: "china",
    benchmarkPrice: 9200,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → เซี่ยงไฮ้ (PVG)",
    titleEn: "Flights from Bangkok to Shanghai (PVG)",
    subtitleTh: "เทียบราคาตั๋วบินตรงเซี่ยงไฮ้ ผู่ตง จากสุวรรณภูมิและดอนเมือง",
    subtitleEn: "Compare direct BKK & DMK fares to Shanghai Pudong (PVG).",
    avgOneWayThb: 4800,
    avgRoundTripThb: 9200,
    flightTimeStr: "4 ชม. 25 นาที",
    bestMonthsTh: "มี.ค. – พ.ค. และ ก.ย. – พ.ย.",
    bestMonthsEn: "March–May and September–November.",
    airlines: ["Spring Airlines", "China Eastern", "Juneyao Air", "Thai AirAsia X", "THAI"],
    tipsTh: [
      "สายการบินจีนอย่าง Spring Airlines และ Juneyao Air มักออกโปรบินตรงราคาประหยัดรวมสัมภาระ",
    ],
    tipsEn: [
      "Check Spring Airlines and Juneyao Air for competitive nonstop fares.",
    ],
  },
  {
    slug: "bkk-to-pek",
    origin: "BKK, DMK",
    destCode: "PEK",
    region: "china",
    benchmarkPrice: 10500,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ปักกิ่ง (PEK)",
    titleEn: "Flights from Bangkok to Beijing (PEK)",
    subtitleTh: "สแกนตั๋วบินตรงและต่อเครื่องไปปักกิ่ง เทียบราคาทุกสายการบิน",
    subtitleEn: "Scan direct and 1-stop fares from Bangkok to Beijing.",
    avgOneWayThb: 5400,
    avgRoundTripThb: 10500,
    flightTimeStr: "4 ชม. 50 นาที",
    bestMonthsTh: "เม.ย. – พ.ค. และ ก.ย. – พ.ย.",
    bestMonthsEn: "April–May and September–November.",
    airlines: ["Air China", "THAI", "China Southern", "China Eastern"],
    tipsTh: [
      "ลองเทียบสนามบินต้าซิง (PKX) กับปักกิ่งแคปิตอล (PEK) เพื่อหาโปรสายการบินจีนราคาถูก",
    ],
    tipsEn: [
      "Compare Beijing Capital (PEK) and Daxing (PKX) for full-service Chinese carrier deals.",
    ],
  },
  {
    slug: "bkk-to-tfu",
    origin: "BKK, DMK",
    destCode: "TFU",
    region: "china",
    benchmarkPrice: 7800,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → เฉิงตู (TFU)",
    titleEn: "Flights from Bangkok to Chengdu Tianfu (TFU)",
    subtitleTh: "ประตูสู่จิ่วจ้ายโกวและเสฉวน เทียบราคาตั๋วบินตรงจาก BKK และ DMK",
    subtitleEn: "Direct flights from Bangkok to Chengdu Tianfu for Sichuan & Jiuzhaigou.",
    avgOneWayThb: 3900,
    avgRoundTripThb: 7800,
    flightTimeStr: "3 ชม. 15 นาที",
    bestMonthsTh: "พ.ค. – ก.ย. และ ต.ค. (ใบไม้เปลี่ยนสีจิ่วจ้ายโกว)",
    bestMonthsEn: "May–Sep for lowest fares; Oct for Jiuzhaigou autumn colors.",
    airlines: ["Sichuan Airlines", "Air China", "Thai Vietjet Air", "THAI"],
    tipsTh: [
      "เฉิงตูเป็นฮับต่อเครื่องราคาประหยัดไปทิเบต ซินเจียง และยุโรปด้วย",
    ],
    tipsEn: [
      "Chengdu Tianfu also serves as a great value connecting hub across western China.",
    ],
  },
  {
    slug: "bkk-to-can",
    origin: "BKK, DMK",
    destCode: "CAN",
    region: "china",
    benchmarkPrice: 6900,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → กวางโจว (CAN)",
    titleEn: "Flights from Bangkok to Guangzhou (CAN)",
    subtitleTh: "เทียบราคาตั๋วบินตรงกรุงเทพฯ–กวางโจว สำหรับท่องเที่ยวและติดต่อธุรกิจ",
    subtitleEn: "Compare direct BKK & DMK flights to Guangzhou Baiyun.",
    avgOneWayThb: 3500,
    avgRoundTripThb: 6900,
    flightTimeStr: "2 ชม. 55 นาที",
    bestMonthsTh: "ตลอดทั้งปี (ยกเว้นช่วงงาน Canton Fair เม.ย. & ต.ค.)",
    bestMonthsEn: "Great fares year-round outside Canton Fair peaks in Apr and Oct.",
    airlines: ["China Southern", "Thai AirAsia", "Spring Airlines", "THAI"],
    tipsTh: [
      "หลีกเลี่ยงช่วงงาน Canton Fair หากต้องการราคาตั๋วต่ำกว่า 7,000 บาทไป-กลับ",
    ],
    tipsEn: [
      "Avoid Canton Fair weeks for sub-7,000 THB round-trip fares.",
    ],
  },
  {
    slug: "bkk-to-ckg",
    origin: "BKK, DMK",
    destCode: "CKG",
    region: "china",
    benchmarkPrice: 7400,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ฉงชิ่ง (CKG)",
    titleEn: "Flights from Bangkok to Chongqing (CKG)",
    subtitleTh: "สแกนราคาตั๋วบินตรงเมืองภูเขามหานครฉงชิ่ง จากทั้งดอนเมืองและสุวรรณภูมิ",
    subtitleEn: "Scan direct Bangkok to Chongqing fares from DMK & BKK.",
    avgOneWayThb: 3700,
    avgRoundTripThb: 7400,
    flightTimeStr: "3 ชม. 20 นาที",
    bestMonthsTh: "มี.ค. – มิ.ย. และ ก.ย. – พ.ย.",
    bestMonthsEn: "March–June and September–November.",
    airlines: ["Thai AirAsia", "Chongqing Airlines", "Air China", "West Air"],
    tipsTh: [
      "เช็กตั๋วไป-กลับฉงชิ่ง (CKG) เทียบกับเฉิงตู (TFU) เพราะนั่งรถไฟความเร็วสูงเชื่อมกันเพียง 1 ชม.",
    ],
    tipsEn: [
      "Compare CKG and TFU since both cities are linked by 1-hour high-speed rail.",
    ],
  },
  {
    slug: "bkk-to-kmg",
    origin: "BKK, DMK",
    destCode: "KMG",
    region: "china",
    benchmarkPrice: 6800,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → คุนหมิง (KMG)",
    titleEn: "Flights from Bangkok to Kunming (KMG)",
    subtitleTh: "ประตูสู่ยูนนาน ต้าหลี่ ลี่เจียง และแชงกรีล่า เทียบราคาบินตรงครบ",
    subtitleEn: "Gateway to Yunnan, Dali, Lijiang, and Shangri-La.",
    avgOneWayThb: 3400,
    avgRoundTripThb: 6800,
    flightTimeStr: "2 ชม. 20 นาที",
    bestMonthsTh: "ตลอดทั้งปี อากาศเย็นสบาย 15–22°C",
    bestMonthsEn: "Pleasant spring-like weather and steady fares year-round.",
    airlines: ["China Eastern", "Thai AirAsia", "Lucky Air", "THAI"],
    tipsTh: [
      "บินตรงลงคุนหมิง (KMG) ใช้เวลาแค่ 2 ชม. กว่าๆ แล้วต่อรถไฟความเร็วสูงไปลี่เจียงได้สะดวก",
    ],
    tipsEn: [
      "Just over 2 hours nonstop from Bangkok with high-speed rail links to Dali & Lijiang.",
    ],
  },
  // --- POPULAR ASIA ADDITIONS (popular_asia) ---
  {
    slug: "bkk-to-fuk",
    origin: "BKK, DMK",
    destCode: "FUK",
    region: "popular_asia",
    benchmarkPrice: 12900,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ฟุกุโอกะ คิวชู (FUK)",
    titleEn: "Flights from Bangkok to Fukuoka (FUK)",
    subtitleTh: "เทียบราคาบินตรงฟุกุโอกะจากทั้งสุวรรณภูมิและดอนเมือง เที่ยวคิวชูสบาย",
    subtitleEn: "Compare direct BKK & DMK flights to Fukuoka and Kyushu.",
    avgOneWayThb: 6100,
    avgRoundTripThb: 12900,
    flightTimeStr: "5 ชม. 20 นาที",
    bestMonthsTh: "พ.ค. – ก.ย. และ ม.ค. – ก.พ.",
    bestMonthsEn: "May–September and January–February.",
    airlines: ["Thai AirAsia", "Thai Vietjet Air", "THAI"],
    tipsTh: [
      "ฟุกุโอกะมักมีโปรบินตรงจากดอนเมืองและสุวรรณภูมิถูกกว่าโตเกียวและโอซาก้า",
    ],
    tipsEn: [
      "Fukuoka direct fares often undercut Tokyo and Osaka during peak seasons.",
    ],
  },
  {
    slug: "bkk-to-han",
    origin: "BKK, DMK",
    destCode: "HAN",
    region: "popular_asia",
    benchmarkPrice: 4100,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ฮานอย (HAN)",
    titleEn: "Flights from Bangkok to Hanoi (HAN)",
    subtitleTh: "สแกนตั๋วบินตรงไปฮานอย ซาปา ฮาลองเบย์ เทียบราคาทุกวันในรอบสัปดาห์",
    subtitleEn: "Scan direct Bangkok to Hanoi flights for Sapa and Ha Long Bay.",
    avgOneWayThb: 1950,
    avgRoundTripThb: 4100,
    flightTimeStr: "1 ชม. 50 นาที",
    bestMonthsTh: "ต.ค. – เม.ย. อากาศเย็นสบาย, พ.ค. – ก.ย. ราคาตั๋วถูกสุด",
    bestMonthsEn: "Oct–Apr for cool weather; May–Sep for lowest fares.",
    airlines: ["Thai AirAsia", "Thai Vietjet Air", "Vietnam Airlines", "THAI"],
    tipsTh: [
      "เลือกบินเช้ากลับค่ำวันธรรมดาเพื่อเก็บทริปฮานอย–ซาปา 4 วัน 3 คืนในงบประหยัด",
    ],
    tipsEn: [
      "Weekday departures often drop below 4,000 THB round-trip.",
    ],
  },
  // --- EUROPE ADDITIONS (europe) ---
  {
    slug: "bkk-to-lhr",
    origin: "BKK, DMK",
    destCode: "LHR",
    region: "europe",
    benchmarkPrice: 28500,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ลอนดอน (LHR)",
    titleEn: "Flights from Bangkok to London (LHR)",
    subtitleTh: "เทียบตั๋วบินตรงการบินไทย/EVA Air vs ต่อเครื่องตะวันออกกลางไปลอนดอน",
    subtitleEn: "Compare nonstop and 1-stop Middle East/Asia fares to London Heathrow.",
    avgOneWayThb: 15500,
    avgRoundTripThb: 28500,
    flightTimeStr: "12 ชม. 30 นาที",
    bestMonthsTh: "พ.ย. – มี.ค. (ยกเว้นคริสต์มาส-ปีใหม่) และ พ.ค.",
    bestMonthsEn: "Nov–Mar (excluding Christmas/New Year) and May.",
    airlines: ["THAI", "EVA Air", "British Airways", "Qatar Airways", "Emirates"],
    tipsTh: [
      "เช็กตั๋วต่อเครื่องตะวันออกกลาง (DOH/DXB) หรือเอเชียเทียบกับบินตรงช่วยประหยัดได้ 5,000–12,000 บาท",
    ],
    tipsEn: [
      "1-stop Middle East or East Asia connections can save 5,000–12,000 THB vs nonstop.",
    ],
  },
  {
    slug: "bkk-to-zrh",
    origin: "BKK, DMK",
    destCode: "ZRH",
    region: "europe",
    benchmarkPrice: 29500,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ซูริก สวิตเซอร์แลนด์ (ZRH)",
    titleEn: "Flights from Bangkok to Zurich (ZRH)",
    subtitleTh: "สแกนตั๋วบินตรง SWISS/THAI และต่อเครื่องไปสวิตเซอร์แลนด์",
    subtitleEn: "Scan nonstop SWISS/THAI and 1-stop flights to Zurich.",
    avgOneWayThb: 16200,
    avgRoundTripThb: 29500,
    flightTimeStr: "11 ชม. 55 นาที",
    bestMonthsTh: "พ.ย. – มี.ค. และ พ.ค. – มิ.ย.",
    bestMonthsEn: "Nov–Mar and May–Jun.",
    airlines: ["SWISS", "THAI", "Qatar Airways", "Emirates", "Turkish Airlines"],
    tipsTh: [
      "ลองเทียบลงมิลาน (MXP) หรือแฟรงก์เฟิร์ต (FRA) แล้วต่อรถไฟเข้าสวิตเซอร์แลนด์ บางช่วงถูกกว่ามาก",
    ],
    tipsEn: [
      "Compare MXP or FRA arrivals with rail transfers into Switzerland for lower peak fares.",
    ],
  },
  {
    slug: "bkk-to-mxp",
    origin: "BKK, DMK",
    destCode: "MXP",
    region: "europe",
    benchmarkPrice: 25800,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → มิลาน อิตาลี (MXP)",
    titleEn: "Flights from Bangkok to Milan (MXP)",
    subtitleTh: "เทียบตั๋วบินตรงและต่อเครื่องไปมิลาน โดโลไมต์ และสวิตเซอร์แลนด์ตอนใต้",
    subtitleEn: "Compare nonstop and 1-stop flights to Milan for northern Italy & Dolomites.",
    avgOneWayThb: 13900,
    avgRoundTripThb: 25800,
    flightTimeStr: "11 ชม. 45 นาที",
    bestMonthsTh: "พ.ย. – มี.ค. และ พ.ค.",
    bestMonthsEn: "November–March and May.",
    airlines: ["THAI", "Qatar Airways", "Emirates", "Etihad Airways", "Turkish Airlines"],
    tipsTh: [
      "มิลานมักเป็นสนามบินยุโรปที่ราคาตั๋วถูกที่สุด เหมาะเป็นจุดเริ่มต้นทริปอิตาลี–สวิส",
    ],
    tipsEn: [
      "Milan is frequently one of the best-value European gateways from Bangkok.",
    ],
  },
  {
    slug: "bkk-to-fra",
    origin: "BKK, DMK",
    destCode: "FRA",
    region: "europe",
    benchmarkPrice: 27500,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → แฟรงก์เฟิร์ต เยอรมนี (FRA)",
    titleEn: "Flights from Bangkok to Frankfurt (FRA)",
    subtitleTh: "เช็กราคาบินตรง Lufthansa/THAI และต่อเครื่องสู่ใจกลางยุโรป",
    subtitleEn: "Check nonstop Lufthansa/THAI and 1-stop fares to Frankfurt.",
    avgOneWayThb: 14800,
    avgRoundTripThb: 27500,
    flightTimeStr: "11 ชม. 50 นาที",
    bestMonthsTh: "พ.ย. – มี.ค. และ พ.ค.",
    bestMonthsEn: "November–March and May.",
    airlines: ["THAI", "Lufthansa", "Qatar Airways", "Emirates", "Singapore Airlines"],
    tipsTh: [
      "แฟรงก์เฟิร์ตมีเครือข่ายรถไฟ ICE เชื่อมต่อเมืองทั่วยุโรปและมีไฟลท์โปรจากสายการบินตะวันออกกลางบ่อย",
    ],
    tipsEn: [
      "Frankfurt connects easily via ICE rail across Germany and neighboring countries.",
    ],
  },
  {
    slug: "bkk-to-ams",
    origin: "BKK, DMK",
    destCode: "AMS",
    region: "europe",
    benchmarkPrice: 27200,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → อัมสเตอร์ดัม (AMS)",
    titleEn: "Flights from Bangkok to Amsterdam (AMS)",
    subtitleTh: "สแกนตั๋วบินตรง KLM/EVA Air และต่อเครื่องไปเนเธอร์แลนด์",
    subtitleEn: "Scan nonstop KLM/EVA Air and 1-stop fares to Amsterdam Schiphol.",
    avgOneWayThb: 14500,
    avgRoundTripThb: 27200,
    flightTimeStr: "12 ชม. 10 นาที",
    bestMonthsTh: "พ.ย. – มี.ค. (โลว์ซีซั่น) และ เม.ย. (เทศกาลทิวลิป จองล่วงหน้า)",
    bestMonthsEn: "Nov–Mar for lowest fares; book early for April tulip season.",
    airlines: ["KLM", "EVA Air", "Qatar Airways", "Emirates", "China Southern"],
    tipsTh: [
      "เช็กโปรต่อเครื่องจากกวางโจว/ปักกิ่ง หรือตะวันออกกลางเทียบกับบินตรง KLM",
    ],
    tipsEn: [
      "Compare 1-stop Asian or Middle East carriers against KLM nonstop deals.",
    ],
  },
  // --- AMERICAS & OTHER (americas_other) ---
  {
    slug: "bkk-to-lax",
    origin: "BKK, DMK",
    destCode: "LAX",
    region: "americas_other",
    benchmarkPrice: 31000,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ลอสแอนเจลิส (LAX)",
    titleEn: "Flights from Bangkok to Los Angeles (LAX)",
    subtitleTh: "เทียบราคาตั๋วไปอเมริกาฝั่งตะวันตก ต่อเครื่องญี่ปุ่น เกาหลี ไต้หวัน",
    subtitleEn: "Compare Bangkok to Los Angeles flights via Tokyo, Seoul, or Taipei.",
    avgOneWayThb: 17500,
    avgRoundTripThb: 31000,
    flightTimeStr: "17 ชม. 30 นาที+",
    bestMonthsTh: "ก.พ. – พ.ค. และ ก.ย. – พ.ย.",
    bestMonthsEn: "February–May and September–November.",
    airlines: ["EVA Air", "ANA", "JAL", "Korean Air", "STARLUX Airlines", "ZIPAIR"],
    tipsTh: [
      "สายการบินไต้หวัน (EVA Air / China Airlines) และญี่ปุ่น-เกาหลีมักมีราคาดีและต่อเครื่องสั้น",
    ],
    tipsEn: [
      "Taipei, Tokyo, and Seoul hubs offer the shortest and best-value US West Coast connections.",
    ],
  },
  {
    slug: "bkk-to-jfk",
    origin: "BKK, DMK",
    destCode: "JFK",
    region: "americas_other",
    benchmarkPrice: 34000,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → นิวยอร์ก (JFK)",
    titleEn: "Flights from Bangkok to New York (JFK)",
    subtitleTh: "สแกนตั๋วเครื่องบินไปนิวยอร์กเทียบทั้งฝั่งตะวันออกกลางและเอเชียตะวันออก",
    subtitleEn: "Scan Bangkok to New York JFK via Middle East or East Asia hubs.",
    avgOneWayThb: 19200,
    avgRoundTripThb: 34000,
    flightTimeStr: "20 ชม.+",
    bestMonthsTh: "ม.ค. – เม.ย. และ ก.ย. – พ.ย.",
    bestMonthsEn: "January–April and September–November.",
    airlines: ["Qatar Airways", "Emirates", "EVA Air", "Korean Air", "Cathay Pacific", "ANA"],
    tipsTh: [
      "เทียบเส้นทางบินข้ามแอตแลนติก (Qatar/Emirates) กับข้ามแปซิฟิก (EVA/Korean/Cathay) มักมีส่วนต่างหลายพันบาท",
    ],
    tipsEn: [
      "Compare transatlantic (DOH/DXB) vs transpacific (TPE/ICN/HKG) routings for big savings.",
    ],
  },
  {
    slug: "bkk-to-sfo",
    origin: "BKK, DMK",
    destCode: "SFO",
    region: "americas_other",
    benchmarkPrice: 31500,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ซานฟรานซิสโก (SFO)",
    titleEn: "Flights from Bangkok to San Francisco (SFO)",
    subtitleTh: "เปรียบเทียบราคาตั๋วกรุงเทพฯ–ซานฟรานซิสโก ต่อเครื่องเอเชียและตะวันออกกลาง",
    subtitleEn: "Compare Bangkok to San Francisco fares via Asian hubs.",
    avgOneWayThb: 17800,
    avgRoundTripThb: 31500,
    flightTimeStr: "17 ชม.+",
    bestMonthsTh: "ก.พ. – พ.ค. และ ก.ย. – พ.ย.",
    bestMonthsEn: "February–May and September–November.",
    airlines: ["EVA Air", "STARLUX Airlines", "ANA", "United Airlines", "Korean Air"],
    tipsTh: [
      "เช็กทั้ง SFO และ LAX ในการค้นหาหลายเมืองพร้อมกัน เพราะบินภายในแคลิฟอร์เนียต่อกันง่ายมาก",
    ],
    tipsEn: [
      "Compare SFO and LAX in Multi-City Search for the best California gateway deal.",
    ],
  },
  {
    slug: "bkk-to-syd",
    origin: "BKK, DMK",
    destCode: "SYD",
    region: "americas_other",
    benchmarkPrice: 21500,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ซิดนีย์ (SYD)",
    titleEn: "Flights from Bangkok to Sydney (SYD)",
    subtitleTh: "เทียบตั๋วบินตรง THAI/Qantas และต่อเครื่องสิงคโปร์/มาเลเซียไปซิดนีย์",
    subtitleEn: "Compare nonstop THAI/Qantas vs 1-stop Singapore/KL fares to Sydney.",
    avgOneWayThb: 11200,
    avgRoundTripThb: 21500,
    flightTimeStr: "9 ชม. 10 นาที",
    bestMonthsTh: "พ.ค. – มิ.ย. และ ส.ค. – พ.ย.",
    bestMonthsEn: "May–June and August–November.",
    airlines: ["THAI", "Qantas", "Singapore Airlines", "Scoot", "Malaysia Airlines"],
    tipsTh: [
      "สายการบิน Scoot และ Malaysia Airlines มักออกโปรไปซิดนีย์ราคาต่ำกว่า 16,000–18,000 บาทไป-กลับ",
    ],
    tipsEn: [
      "Scoot and Malaysia Airlines frequently discount Sydney round-trips below 18,000 THB.",
    ],
  },
  {
    slug: "bkk-to-mel",
    origin: "BKK, DMK",
    destCode: "MEL",
    region: "americas_other",
    benchmarkPrice: 21000,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → เมลเบิร์น (MEL)",
    titleEn: "Flights from Bangkok to Melbourne (MEL)",
    subtitleTh: "สแกนตั๋วบินตรงและต่อเครื่องไปเมลเบิร์น ออสเตรเลีย ครบทุกสายการบิน",
    subtitleEn: "Scan nonstop and 1-stop flights from Bangkok to Melbourne.",
    avgOneWayThb: 10900,
    avgRoundTripThb: 21000,
    flightTimeStr: "9 ชม. 15 นาที",
    bestMonthsTh: "พ.ค. – มิ.ย. และ ส.ค. – พ.ย.",
    bestMonthsEn: "May–June and August–November.",
    airlines: ["THAI", "Jetstar", "Scoot", "Singapore Airlines", "Malaysia Airlines"],
    tipsTh: [
      "เมลเบิร์นมีทั้งบินตรง Jetstar/THAI และต่อเครื่องผ่านสิงคโปร์หรือกัวลาลัมเปอร์ให้เลือกเทียบ",
    ],
    tipsEn: [
      "Compare Jetstar/THAI nonstops with Scoot or Malaysia Airlines 1-stop promos.",
    ],
  },
  {
    slug: "bkk-to-dxb",
    origin: "BKK, DMK",
    destCode: "DXB",
    region: "americas_other",
    benchmarkPrice: 17500,
    titleTh: "ตั๋วเครื่องบิน กรุงเทพฯ → ดูไบ (DXB)",
    titleEn: "Flights from Bangkok to Dubai (DXB)",
    subtitleTh: "เทียบตั๋วบินตรง Emirates และต่อเครื่องไปดูไบ สหรัฐอาหรับเอมิเรตส์",
    subtitleEn: "Compare nonstop Emirates and 1-stop fares from Bangkok to Dubai.",
    avgOneWayThb: 9200,
    avgRoundTripThb: 17500,
    flightTimeStr: "6 ชม. 30 นาที",
    bestMonthsTh: "พ.ค. – ก.ย. (ราคาตั๋วถูกสุด), พ.ย. – มี.ค. (อากาศเย็นน่าเที่ยว)",
    bestMonthsEn: "May–Sep for lowest fares; Nov–Mar for pleasant desert weather.",
    airlines: ["Emirates", "Gulf Air", "Oman Air", "Air India", "IndiGo"],
    tipsTh: [
      "สายการบินโอมานแอร์ (Oman Air) และกัลฟ์แอร์ (Gulf Air) มักทำราคาต่ำกว่าบินตรงได้ 4,000–7,000 บาท",
    ],
    tipsEn: [
      "Oman Air and Gulf Air 1-stop fares often undercut nonstop Emirates by 4,000–7,000 THB.",
    ],
  },
  {
    slug: "frankfurt-bangkok",
    origin: "FRA",
    destCode: "BKK",
    region: "popular_asia",
    localePriority: "de",
    benchmarkPrice: 23500,
    titleTh: "ตั๋วเครื่องบิน แฟรงก์เฟิร์ต → กรุงเทพฯ (FRA → BKK)",
    titleEn: "Flights from Frankfurt to Bangkok (FRA → BKK)",
    titleDe: "Flüge Frankfurt → Bangkok (FRA → BKK)",
    subtitleTh: "เทียบตั๋วบินตรง Lufthansa / THAI และต่อเครื่อง 1 จุดจากแฟรงก์เฟิร์ตไปกรุงเทพฯ",
    subtitleEn: "Compare nonstop Lufthansa/THAI and 1-stop Middle East/Asia fares from Frankfurt to Bangkok.",
    subtitleDe:
      "Direktflüge mit Lufthansa & THAI sowie günstige 1-Stopp-Tarife ab Frankfurt nach Bangkok im flexiblen ±3-Tage-Vergleich.",
    avgOneWayThb: 13200,
    avgRoundTripThb: 23500,
    flightTimeStr: "11 ชม. 15 นาที",
    bestMonthsTh: "พ.ค. – มิ.ย. และ ก.ย. – พ.ย. (โลว์ซีซั่นราคาดีที่สุด), ธ.ค. – ก.พ. ควรจองล่วงหน้า 4 เดือน",
    bestMonthsEn: "May–Jun & Sep–Nov for lowest fares; book 4+ months ahead for Dec–Feb peak season.",
    bestMonthsDe:
      "Mai – Jun. & Sep. – Nov. (günstigste Nebensaison); für Dez. – Feb. idealerweise 3–5 Monate im Voraus scannen.",
    airlines: ["Lufthansa", "THAI", "Condor", "Emirates", "Qatar Airways", "EVA Air"],
    tipsTh: [
      "บินจาก FRA ไป BKK หากขยับวันออกเดินทางช่วงกลางสัปดาห์ (±3 วัน) มักประหยัดได้หลายพันบาท",
      "เทียบราคาสายการบินตะวันออกกลาง (Qatar/Emirates/Oman Air) กับบินตรง Lufthansa/THAI ได้ทันที",
    ],
    tipsEn: [
      "Shifting mid-week departures by ±3 days from Frankfurt frequently saves 100–250 EUR.",
      "Compare nonstop THAI/Lufthansa/Condor against 1-stop Qatar Airways, Emirates, or Oman Air fares.",
    ],
    tipsDe: [
      "Ein Abflug unter der Woche (Di–Do statt Fr/Sa) senkt den Hin- und Rückflugpreis ab FRA oft um 100–250 €.",
      "Vergleiche Direktflüge (THAI, Lufthansa, Condor) mit 1-Stopp-Verbindungen über Doha, Dubai oder Taipeh.",
      "Nutze den ±3-Tage-Scan, um Schulferien-Peaks in Hessen und Nachbarländern elegant zu umgehen.",
    ],
  },
  {
    slug: "muenchen-phuket",
    origin: "MUC",
    destCode: "HKT",
    region: "popular_asia",
    localePriority: "de",
    benchmarkPrice: 25500,
    titleTh: "ตั๋วเครื่องบิน มิวนิก → ภูเก็ต (MUC → HKT)",
    titleEn: "Flights from Munich to Phuket (MUC → HKT)",
    titleDe: "Flüge München → Phuket (MUC → HKT)",
    subtitleTh: "สแกนตั๋วจากมิวนิกไปภูเก็ต ทั้งบินต่อเครื่องตะวันออกกลาง สิงคโปร์ หรือผ่านกรุงเทพฯ",
    subtitleEn: "Compare Munich to Phuket fares via Middle East hubs, Singapore, or domestic Bangkok connections.",
    subtitleDe:
      "Die besten Flugverbindungen ab München (MUC) nach Phuket (HKT) – 1-Stopp über Golf-Hubs, Singapur oder Bangkok.",
    avgOneWayThb: 14500,
    avgRoundTripThb: 25500,
    flightTimeStr: "12 ชม. 30 นาที",
    bestMonthsTh: "พ.ค. – ต.ค. ราคาตั๋วต่ำสุด, พ.ย. – มี.ค. อากาศทะเลอันดามันดีที่สุด",
    bestMonthsEn: "May–Oct for lowest fares; Nov–Mar for dry Andaman coast season.",
    bestMonthsDe:
      "Mai – Okt. (beste Preise); Nov. – Mär. für sonniges Trockenzeit-Klima an der Andamanensee.",
    airlines: ["Qatar Airways", "Emirates", "Etihad Airways", "Singapore Airlines", "Lufthansa"],
    tipsTh: [
      "เช็กทั้ง MUC → HKT และ MUC → BKK ใน 2 แถวพร้อมกัน เพราะบางช่วงต่อตั๋วเข้าภูเก็ตเองถูกกว่า",
    ],
    tipsEn: [
      "Search MUC → HKT alongside MUC → BKK on row 2; separate domestic BKK–HKT legs sometimes save significantly.",
    ],
    tipsDe: [
      "Prüfe in Zeile 2 zusätzlich MUC → BKK: Ein Gabelflug oder separates Inlands-Leg nach Phuket spart oft über 120 €.",
      "Qatar Airways und Etihad bieten ab München oft schnelle Umstiege unter 2,5 Stunden direkt bis HKT.",
      "Mit flexiblen ±3 Tagen findest du zwischen Mitte Januar und März deutliche Preissprünge nach unten.",
    ],
  },
  {
    slug: "zuerich-bangkok",
    origin: "ZRH",
    destCode: "BKK",
    region: "popular_asia",
    localePriority: "de",
    benchmarkPrice: 24500,
    titleTh: "ตั๋วเครื่องบิน ซูริก → กรุงเทพฯ (ZRH → BKK)",
    titleEn: "Flights from Zurich to Bangkok (ZRH → BKK)",
    titleDe: "Flüge Zürich → Bangkok (ZRH → BKK)",
    subtitleTh: "เทียบราคาบินตรง SWISS / THAI และสายการบินต่อเครื่องจากสวิตเซอร์แลนด์ในสกุลเงิน CHF",
    subtitleEn: "Compare nonstop SWISS/THAI and 1-stop fares from Zurich Airport (ZRH) to Bangkok in CHF.",
    subtitleDe:
      "Direktflüge mit SWISS & THAI ab Zürich (ZRH) nach Bangkok sowie günstige Alternativen in CHF vergleichen.",
    avgOneWayThb: 13800,
    avgRoundTripThb: 24500,
    flightTimeStr: "11 ชม. 05 นาที",
    bestMonthsTh: "พ.ค. – มิ.ย. และ ก.ย. – พ.ย. ราคาดีที่สุดในสกุลเงิน CHF",
    bestMonthsEn: "May–Jun & Sep–Nov offer the lowest CHF round-trip fares out of Zurich.",
    bestMonthsDe:
      "Mai – Jun. sowie Sep. – Nov. bieten die günstigsten CHF-Tarife; über Weihnachten frühzeitig buchen.",
    airlines: ["SWISS", "THAI", "Qatar Airways", "Emirates", "Turkish Airlines"],
    tipsTh: [
      "สวิตเซอร์แลนด์มีบินตรงวันละหลายเที่ยวด้วย SWISS และ THAI และสามารถเทียบต่อเครื่องผ่านยุโรป/ตะวันออกกลางได้",
    ],
    tipsEn: [
      "Both SWISS and THAI fly nonstop ZRH–BKK; compare them against Turkish Airlines or Emirates for off-peak savings.",
    ],
    tipsDe: [
      "SWISS und THAI fliegen nonstop ab Zürich – im ±3-Tage-Radar liegen Hin- und Rückflüge außerhalb der Ferien deutlich tiefer.",
      "Für Reisende aus Basel oder der Ostschweiz lohnt sich in Zeile 2 auch der Vergleich mit MUC oder FRA.",
      "Schalte die Währung oben direkt auf CHF, um reale Endpreise ohne Umrechnungsaufschlag zu sehen.",
    ],
  },
  {
    slug: "wien-bangkok",
    origin: "VIE",
    destCode: "BKK",
    region: "popular_asia",
    localePriority: "de",
    benchmarkPrice: 22900,
    titleTh: "ตั๋วเครื่องบิน เวียนนา → กรุงเทพฯ (VIE → BKK)",
    titleEn: "Flights from Vienna to Bangkok (VIE → BKK)",
    titleDe: "Flüge Wien → Bangkok (VIE → BKK)",
    subtitleTh: "เทียบตั๋วบินตรง Austrian Airlines / EVA Air และสายการบินต่อเครื่องจากเวียนนา",
    subtitleEn: "Compare nonstop Austrian Airlines & EVA Air flights from Vienna (VIE) to Bangkok.",
    subtitleDe:
      "Nonstop mit Austrian Airlines & EVA Air ab Wien (VIE) nach Bangkok oder günstige 1-Stopp-Deals finden.",
    avgOneWayThb: 12900,
    avgRoundTripThb: 22900,
    flightTimeStr: "10 ชม. 45 นาที",
    bestMonthsTh: "พ.ค. – มิ.ย. และ ก.ย. – พ.ย. ราคาประหยัดที่สุดจากเวียนนา",
    bestMonthsEn: "May–Jun & Sep–Nov for best EVA Air/Austrian round-trip promos.",
    bestMonthsDe:
      "Mai – Jun. & Sep. – Nov. (besonders starke Promos bei EVA Air, Austrian und Turkish Airlines).",
    airlines: ["Austrian Airlines", "EVA Air", "Qatar Airways", "Emirates", "Turkish Airlines"],
    tipsTh: [
      "EVA Air มีเส้นทางบินตรง VIE–BKK ที่คุ้มค่าและมักให้ราคาดีหากเลือกเดินทางช่วงกลางสัปดาห์",
    ],
    tipsEn: [
      "EVA Air operates competitive nonstop VIE–BKK flights that frequently beat 1-stop rivals mid-week.",
    ],
    tipsDe: [
      "EVA Air bedient Wien–Bangkok nonstop und kombiniert oft attraktive Economy-Tarife mit großzügigem Freigepäck.",
      "Turkish Airlines und Qatar Airways unterbieten Direktflüge ab VIE besonders in der Nebensaison.",
      "Teste getrennte Oneway-Tickets vs. Kombi-Tarif bei Buchungen ab 2 Wochen Reisedauer.",
    ],
  },
  {
    slug: "frankfurt-tokyo",
    origin: "FRA",
    destCode: "METRO_TYO",
    region: "popular_asia",
    localePriority: "de",
    benchmarkPrice: 28500,
    titleTh: "ตั๋วเครื่องบิน แฟรงก์เฟิร์ต → โตเกียว (FRA → NRT, HND)",
    titleEn: "Flights from Frankfurt to Tokyo (FRA → NRT & HND)",
    titleDe: "Flüge Frankfurt → Tokio (FRA → NRT & HND)",
    subtitleTh: "เทียบราคาบินตรง Lufthansa / ANA / JAL ลงนาริตะและฮาเนดะ รวมถึงต่อเครื่องเอเชีย",
    subtitleEn: "Compare nonstop Lufthansa, ANA & JAL to Tokyo Haneda/Narita vs 1-stop Asian hubs.",
    subtitleDe:
      "Nonstop mit ANA, JAL & Lufthansa nach Tokio Haneda/Narita oder günstige 1-Stopp-Flüge ab Frankfurt vergleichen.",
    avgOneWayThb: 16200,
    avgRoundTripThb: 28500,
    flightTimeStr: "13 ชม. 20 นาที",
    bestMonthsTh: "พ.ค. – มิ.ย. และ พ.ย. (ใบไม้เปลี่ยนสี) หรือ ม.ค. – ก.พ. ราคาประหยัดสุด",
    bestMonthsEn: "Jan–Feb & May–Jun for lowest fares; book 4–6 months ahead for Mar–Apr cherry blossoms.",
    bestMonthsDe:
      "Jan. – Feb. & Mai – Jun. für Bestpreise; für die Kirschblüte (Mär.–Apr.) & Herbstlaub (Nov.) 4–6 Monate vorab scannen.",
    airlines: ["ANA", "Japan Airlines", "Lufthansa", "Turkish Airlines", "Cathay Pacific", "Qatar Airways"],
    tipsTh: [
      "เลือกปลายทางแบบ METRO_TYO เพื่อสแกนทั้ง Narita (NRT) และ Haneda (HND) พร้อมกัน",
    ],
    tipsEn: [
      "Target METRO_TYO to check both Haneda (HND) and Narita (NRT) arrival airports in one scan.",
    ],
    tipsDe: [
      "Mit Ziel METRO_TYO scannst du automatisch sowohl Tokio-Haneda (HND) als auch Narita (NRT) im direkten Vergleich.",
      "Ein Zwischenstopp in Istanbul, Doha oder Hongkong drückt den Preis ab FRA oft um über 200 € gegenüber Direktflügen.",
      "Vergleiche in Zeile 2 auch Osaka (KIX) – Gabelflüge Tokio hin / Osaka zurück sparen oft Zeit und Geld.",
    ],
  },
];

export function getLocalizedRouteTitle(guide: SeoRouteGuide, lang: LangCode): string {
  if (lang === "th") return guide.titleTh;
  if (lang === "de") {
    if (guide.titleDe) return guide.titleDe;
    return guide.titleEn
      .replace(/^Flights from Bangkok to /i, "Flüge Bangkok → ")
      .replace(/^Flights from /i, "Flüge ");
  }
  return guide.titleEn;
}

export function getLocalizedRouteSubtitle(guide: SeoRouteGuide, lang: LangCode): string {
  if (lang === "th") return guide.subtitleTh;
  if (lang === "de") {
    return guide.subtitleDe || guide.subtitleEn;
  }
  return guide.subtitleEn;
}

export function sortRouteGuidesForLocale<T extends SeoRouteGuide>(guides: T[], lang: LangCode): T[] {
  if (lang !== "de") {
    return guides;
  }
  return [...guides].sort((a, b) => {
    const priA = a.localePriority === "de" ? 0 : 1;
    const priB = b.localePriority === "de" ? 0 : 1;
    return priA - priB;
  });
}

export function getSeoRouteBySlug(slug: string): SeoRouteGuide | undefined {
  return SEO_ROUTE_GUIDES.find((r) => r.slug.toLowerCase() === slug.toLowerCase());
}
