import type { LangCode } from "./types";

export type GearCategory = "klook" | "esim" | "insurance" | "transfer" | "gear" | "other";

export type GearMerchant =
  | "klook"
  | "airalo"
  | "ekta"
  | "12go"
  | "shopee"
  | "lazada"
  | "amazon"
  | "travelpayouts"
  | "other";

/** Merchants temporarily disabled until affiliate program approval is active. */
export const DISABLED_GEAR_MERCHANTS = new Set<GearMerchant>(["12go", "airalo", "ekta"]);

export type GearRouteMode = "redirect" | "direct_beacon";

export type GearPlacement = "home" | "route_guide" | "blog";

export interface GearProduct {
  id?: string;
  slug: string;
  category: GearCategory;
  merchant: GearMerchant;
  route_mode: GearRouteMode;
  title_th: string;
  title_en: string;
  title_de?: string;
  subtitle_th: string;
  subtitle_en: string;
  subtitle_de?: string;
  badge_th: string;
  badge_en: string;
  badge_de?: string;
  cta_th: string;
  cta_en: string;
  cta_de?: string;
  image_url: string;
  affiliate_url: string;
  fallback_url: string;
  price_hint_thb: number | null;
  country_code: string;
  region_slug: string;
  province_slugs: string[];
  airport_codes: string[];
  target_lang: "th" | "en" | "de" | "all";
  placements: string[];
  priority: number;
  is_active: boolean;
  click_count: number;
  created_at?: string;
  updated_at?: string;
}

export interface GearResolvedCard extends GearProduct {
  matchTier: "province" | "dynamic_fallback" | "region" | "global";
  matchLabelTh: string;
  matchLabelEn: string;
  matchLabelDe?: string;
  isDynamicFallback: boolean;
  dynamicMerchant?: "klook" | "12go";
  dynamicQuery?: string;
}

export interface GearProvinceOption {
  slug: string;
  nameTh: string;
  nameEn: string;
  iata: string;
  countryCode: string;
  regionSlug: string;
  regionNameTh: string;
  regionNameEn: string;
  emoji: string;
  keywords: string;
}

export interface GearRegionGroup {
  slug: string;
  countryCode: string;
  nameTh: string;
  nameEn: string;
  emoji: string;
  provinces: GearProvinceOption[];
}

export const GEAR_MERCHANT_META: Record<
  GearMerchant,
  { label: string; color: string }
> = {
  klook: { label: "Klook", color: "#FF5B00" },
  airalo: { label: "Airalo", color: "#0EA5E9" },
  ekta: { label: "EKTA", color: "#059669" },
  "12go": { label: "12Go", color: "#0284C7" },
  shopee: { label: "Shopee", color: "#EE4D2D" },
  lazada: { label: "Lazada", color: "#0F146D" },
  amazon: { label: "Amazon", color: "#D97706" },
  travelpayouts: { label: "Travelpayouts", color: "#0A192F" },
  other: { label: "Partner", color: "#475569" },
};

export const GEAR_REGIONS: GearRegionGroup[] = [
  {
    slug: "th-south",
    countryCode: "TH",
    nameTh: "ภาคใต้",
    nameEn: "Southern Thailand",
    emoji: "🏝️",
    provinces: [
      {
        slug: "phuket",
        nameTh: "ภูเก็ต",
        nameEn: "Phuket",
        iata: "HKT",
        countryCode: "TH",
        regionSlug: "th-south",
        regionNameTh: "ภาคใต้",
        regionNameEn: "Southern Thailand",
        emoji: "🏝️",
        keywords: "ภูเก็ต phuket hkt ป่าตอง พีพี กะตะ กะรน",
      },
      {
        slug: "krabi",
        nameTh: "กระบี่",
        nameEn: "Krabi",
        iata: "KBV",
        countryCode: "TH",
        regionSlug: "th-south",
        regionNameTh: "ภาคใต้",
        regionNameEn: "Southern Thailand",
        emoji: "🏝️",
        keywords: "กระบี่ krabi kbv อ่าวนาง ไร่เลย์ เกาะลันตา",
      },
      {
        slug: "samui",
        nameTh: "สุราษฎร์ฯ / เกาะสมุย",
        nameEn: "Koh Samui",
        iata: "USM",
        countryCode: "TH",
        regionSlug: "th-south",
        regionNameTh: "ภาคใต้",
        regionNameEn: "Southern Thailand",
        emoji: "🏝️",
        keywords: "สุราษฎร์ธานี สมุย พะงัน เต่า เขาสก samui surat thani usm urt",
      },
      {
        slug: "trang",
        nameTh: "ตรัง",
        nameEn: "Trang",
        iata: "TST",
        countryCode: "TH",
        regionSlug: "th-south",
        regionNameTh: "ภาคใต้",
        regionNameEn: "Southern Thailand",
        emoji: "🚤",
        keywords: "ตรัง trang tst เกาะมุก เกาะกระดาน ถ้ำมรกต",
      },
      {
        slug: "phang-nga",
        nameTh: "พังงา",
        nameEn: "Phang Nga",
        iata: "HKT",
        countryCode: "TH",
        regionSlug: "th-south",
        regionNameTh: "ภาคใต้",
        regionNameEn: "Southern Thailand",
        emoji: "🏝️",
        keywords: "พังงา เขาหลัก สิมิลัน เกาะยาว phang nga khao lak similans",
      },
      {
        slug: "hat-yai",
        nameTh: "สงขลา / หาดใหญ่ / หลีเป๊ะ",
        nameEn: "Hat Yai & Lipe",
        iata: "HDY",
        countryCode: "TH",
        regionSlug: "th-south",
        regionNameTh: "ภาคใต้",
        regionNameEn: "Southern Thailand",
        emoji: "🏝️",
        keywords: "หาดใหญ่ สงขลา สตูล หลีเป๊ะ hat yai songkhla lipe hdy",
      },
    ],
  },
  {
    slug: "th-north",
    countryCode: "TH",
    nameTh: "ภาคเหนือ",
    nameEn: "Northern Thailand",
    emoji: "🏔️",
    provinces: [
      {
        slug: "chiang-mai",
        nameTh: "เชียงใหม่",
        nameEn: "Chiang Mai",
        iata: "CNX",
        countryCode: "TH",
        regionSlug: "th-north",
        regionNameTh: "ภาคเหนือ",
        regionNameEn: "Northern Thailand",
        emoji: "🏔️",
        keywords: "เชียงใหม่ chiang mai cnx ดอยอินทนนท์ นิมมาน แม่ริม",
      },
      {
        slug: "chiang-rai",
        nameTh: "เชียงราย",
        nameEn: "Chiang Rai",
        iata: "CEI",
        countryCode: "TH",
        regionSlug: "th-north",
        regionNameTh: "ภาคเหนือ",
        regionNameEn: "Northern Thailand",
        emoji: "🏔️",
        keywords: "เชียงราย chiang rai cei วัดร่องขุ่น ภูชี้ฟ้า ดอยตุง",
      },
      {
        slug: "nan",
        nameTh: "น่าน",
        nameEn: "Nan",
        iata: "NNT",
        countryCode: "TH",
        regionSlug: "th-north",
        regionNameTh: "ภาคเหนือ",
        regionNameEn: "Northern Thailand",
        emoji: "🌿",
        keywords: "น่าน nan nnt สะปัน ปัว บ่อเกลือ ดอยเสมอดาว",
      },
      {
        slug: "mae-hong-son",
        nameTh: "แม่ฮ่องสอน / ปาย",
        nameEn: "Mae Hong Son & Pai",
        iata: "HGN",
        countryCode: "TH",
        regionSlug: "th-north",
        regionNameTh: "ภาคเหนือ",
        regionNameEn: "Northern Thailand",
        emoji: "🏔️",
        keywords: "แม่ฮ่องสอน ปาย ปางอุ๋ง บ้านรักไทย mae hong son pai hgn",
      },
    ],
  },
  {
    slug: "th-central",
    countryCode: "TH",
    nameTh: "กลาง & ตะวันออก",
    nameEn: "Central & Eastern",
    emoji: "🏙️",
    provinces: [
      {
        slug: "bangkok",
        nameTh: "กรุงเทพฯ",
        nameEn: "Bangkok",
        iata: "BKK",
        countryCode: "TH",
        regionSlug: "th-central",
        regionNameTh: "กลาง & ตะวันออก",
        regionNameEn: "Central & Eastern",
        emoji: "🏙️",
        keywords: "กรุงเทพ กรุงเทพมหานคร bangkok bkk dmk เจ้าพระยา อยุธยา",
      },
      {
        slug: "pattaya",
        nameTh: "พัทยา / ชลบุรี",
        nameEn: "Pattaya & Chonburi",
        iata: "UTP",
        countryCode: "TH",
        regionSlug: "th-central",
        regionNameTh: "กลาง & ตะวันออก",
        regionNameEn: "Central & Eastern",
        emoji: "🏖️",
        keywords: "พัทยา ชลบุรี เกาะล้าน ศรีราชา pattaya chonburi utp",
      },
      {
        slug: "hua-hin",
        nameTh: "หัวหิน / ประจวบฯ",
        nameEn: "Hua Hin",
        iata: "HHQ",
        countryCode: "TH",
        regionSlug: "th-central",
        regionNameTh: "กลาง & ตะวันออก",
        regionNameEn: "Central & Eastern",
        emoji: "🏖️",
        keywords: "หัวหิน ชะอำ ประจวบคีรีขันธ์ hua hin cha am hhq",
      },
      {
        slug: "kanchanaburi",
        nameTh: "กาญจนบุรี",
        nameEn: "Kanchanaburi",
        iata: "BKK",
        countryCode: "TH",
        regionSlug: "th-central",
        regionNameTh: "กลาง & ตะวันออก",
        regionNameEn: "Central & Eastern",
        emoji: "🌿",
        keywords: "กาญจนบุรี สังขละบุรี น้ำตกเอราวัณ kanchanaburi",
      },
      {
        slug: "koh-chang",
        nameTh: "ตราด / เกาะช้าง / เกาะกูด",
        nameEn: "Koh Chang & Trat",
        iata: "TDX",
        countryCode: "TH",
        regionSlug: "th-central",
        regionNameTh: "กลาง & ตะวันออก",
        regionNameEn: "Central & Eastern",
        emoji: "🏝️",
        keywords: "ตราด เกาะช้าง เกาะกูด เกาะหมาก trat koh chang koh kood tdx",
      },
    ],
  },
  {
    slug: "th-isan",
    countryCode: "TH",
    nameTh: "ภาคอีสาน",
    nameEn: "Northeastern Thailand",
    emoji: "🌿",
    provinces: [
      {
        slug: "khao-yai",
        nameTh: "เขาใหญ่ / โคราช",
        nameEn: "Khao Yai & Korat",
        iata: "BKK",
        countryCode: "TH",
        regionSlug: "th-isan",
        regionNameTh: "ภาคอีสาน",
        regionNameEn: "Northeastern Thailand",
        emoji: "🌿",
        keywords: "เขาใหญ่ ปากช่อง โคราช นครราชสีมา khao yai korat",
      },
      {
        slug: "khon-kaen",
        nameTh: "ขอนแก่น",
        nameEn: "Khon Kaen",
        iata: "KKC",
        countryCode: "TH",
        regionSlug: "th-isan",
        regionNameTh: "ภาคอีสาน",
        regionNameEn: "Northeastern Thailand",
        emoji: "🌿",
        keywords: "ขอนแก่น khon kaen kkc",
      },
      {
        slug: "udon-thani",
        nameTh: "อุดรธานี",
        nameEn: "Udon Thani",
        iata: "UTH",
        countryCode: "TH",
        regionSlug: "th-isan",
        regionNameTh: "ภาคอีสาน",
        regionNameEn: "Northeastern Thailand",
        emoji: "🌿",
        keywords: "อุดรธานี ทะเลบัวแดง คำชะโนด หนองคาย udon thani uth",
      },
      {
        slug: "ubon",
        nameTh: "อุบลราชธานี",
        nameEn: "Ubon Ratchathani",
        iata: "UBP",
        countryCode: "TH",
        regionSlug: "th-isan",
        regionNameTh: "ภาคอีสาน",
        regionNameEn: "Northeastern Thailand",
        emoji: "🌿",
        keywords: "อุบลราชธานี สามพันโบก ปากเซ ubon ubp",
      },
    ],
  },
  {
    slug: "jp",
    countryCode: "JP",
    nameTh: "ญี่ปุ่น",
    nameEn: "Japan",
    emoji: "🇯🇵",
    provinces: [
      {
        slug: "tokyo",
        nameTh: "โตเกียว",
        nameEn: "Tokyo",
        iata: "NRT",
        countryCode: "JP",
        regionSlug: "jp",
        regionNameTh: "ญี่ปุ่น",
        regionNameEn: "Japan",
        emoji: "🗼",
        keywords: "โตเกียว tokyo nrt hnd นาริตะ ฮาเนดะ ดิสนีย์ ฟูจิ",
      },
      {
        slug: "osaka",
        nameTh: "โอซาก้า / เกียวโต",
        nameEn: "Osaka & Kyoto",
        iata: "KIX",
        countryCode: "JP",
        regionSlug: "jp",
        regionNameTh: "ญี่ปุ่น",
        regionNameEn: "Japan",
        emoji: "🏯",
        keywords: "โอซาก้า เกียวโต นารา คันไซ osaka kyoto kix itm usj",
      },
      {
        slug: "hokkaido",
        nameTh: "ฮอกไกโด / ซัปโปโร",
        nameEn: "Hokkaido & Sapporo",
        iata: "CTS",
        countryCode: "JP",
        regionSlug: "jp",
        regionNameTh: "ญี่ปุ่น",
        regionNameEn: "Japan",
        emoji: "❄️",
        keywords: "ฮอกไกโด ซัปโปโร โอตารุ hokkaido sapporo cts",
      },
      {
        slug: "fukuoka",
        nameTh: "ฟุกุโอกะ / คิวชู",
        nameEn: "Fukuoka & Kyushu",
        iata: "FUK",
        countryCode: "JP",
        regionSlug: "jp",
        regionNameTh: "ญี่ปุ่น",
        regionNameEn: "Japan",
        emoji: "⛩️",
        keywords: "ฟุกุโอกะ ยูฟุอิน คิวชู fukuoka kyushu fuk",
      },
    ],
  },
  {
    slug: "kr",
    countryCode: "KR",
    nameTh: "เกาหลีใต้",
    nameEn: "South Korea",
    emoji: "🇰🇷",
    provinces: [
      {
        slug: "seoul",
        nameTh: "โซล",
        nameEn: "Seoul",
        iata: "ICN",
        countryCode: "KR",
        regionSlug: "kr",
        regionNameTh: "เกาหลีใต้",
        regionNameEn: "South Korea",
        emoji: "🇰🇷",
        keywords: "โซล อินชอน เกาหลี seoul incheon icn gmp arex",
      },
      {
        slug: "busan",
        nameTh: "ปูซาน",
        nameEn: "Busan",
        iata: "PUS",
        countryCode: "KR",
        regionSlug: "kr",
        regionNameTh: "เกาหลีใต้",
        regionNameEn: "South Korea",
        emoji: "🌊",
        keywords: "ปูซาน แฮอุนแด busan pus",
      },
      {
        slug: "jeju",
        nameTh: "เชจู",
        nameEn: "Jeju Island",
        iata: "CJU",
        countryCode: "KR",
        regionSlug: "kr",
        regionNameTh: "เกาหลีใต้",
        regionNameEn: "South Korea",
        emoji: "🍊",
        keywords: "เชจู jeju cju",
      },
    ],
  },
  {
    slug: "vn",
    countryCode: "VN",
    nameTh: "เวียดนาม",
    nameEn: "Vietnam",
    emoji: "🇻🇳",
    provinces: [
      {
        slug: "da-nang",
        nameTh: "ดานัง / ฮอยอัน",
        nameEn: "Da Nang & Hoi An",
        iata: "DAD",
        countryCode: "VN",
        regionSlug: "vn",
        regionNameTh: "เวียดนาม",
        regionNameEn: "Vietnam",
        emoji: "🌉",
        keywords: "ดานัง บาน่าฮิลล์ ฮอยอัน da nang hoi an ba na hills dad",
      },
      {
        slug: "hanoi",
        nameTh: "ฮานอย / ซาปา",
        nameEn: "Hanoi & Sapa",
        iata: "HAN",
        countryCode: "VN",
        regionSlug: "vn",
        regionNameTh: "เวียดนาม",
        regionNameEn: "Vietnam",
        emoji: "⛰️",
        keywords: "ฮานอย ซาปา ฮาลอง hanoi sapa ha long han",
      },
      {
        slug: "phu-quoc",
        nameTh: "ฟูก๊วก",
        nameEn: "Phu Quoc",
        iata: "PQC",
        countryCode: "VN",
        regionSlug: "vn",
        regionNameTh: "เวียดนาม",
        regionNameEn: "Vietnam",
        emoji: "🏝️",
        keywords: "ฟูก๊วก เกาะฟูก๊วก phu quoc pqc",
      },
      {
        slug: "ho-chi-minh",
        nameTh: "โฮจิมินห์ / ดาลัด",
        nameEn: "Ho Chi Minh City",
        iata: "SGN",
        countryCode: "VN",
        regionSlug: "vn",
        regionNameTh: "เวียดนาม",
        regionNameEn: "Vietnam",
        emoji: "🏙️",
        keywords: "โฮจิมินห์ ไซ่ง่อน ดาลัด มุยเน่ ho chi minh saigon dalat sgn",
      },
    ],
  },
  {
    slug: "asia-other",
    countryCode: "OTHER",
    nameTh: "ไต้หวัน / สิงคโปร์ / ฮ่องกง / ยุโรป",
    nameEn: "Taiwan, SG, HK & Europe",
    emoji: "🌏",
    provinces: [
      {
        slug: "taipei",
        nameTh: "ไทเป (ไต้หวัน)",
        nameEn: "Taipei",
        iata: "TPE",
        countryCode: "TW",
        regionSlug: "asia-other",
        regionNameTh: "เอเชีย & ยุโรป",
        regionNameEn: "Asia & Europe",
        emoji: "🇹🇼",
        keywords: "ไทเป ไต้หวัน จิ่วเฟิ่น taipei taiwan tpe",
      },
      {
        slug: "singapore",
        nameTh: "สิงคโปร์",
        nameEn: "Singapore",
        iata: "SIN",
        countryCode: "SG",
        regionSlug: "asia-other",
        regionNameTh: "เอเชีย & ยุโรป",
        regionNameEn: "Asia & Europe",
        emoji: "🇸🇬",
        keywords: "สิงคโปร์ ยูนิเวอร์แซล singapore sin uss",
      },
      {
        slug: "hong-kong",
        nameTh: "ฮ่องกง",
        nameEn: "Hong Kong",
        iata: "HKG",
        countryCode: "HK",
        regionSlug: "asia-other",
        regionNameTh: "เอเชีย & ยุโรป",
        regionNameEn: "Asia & Europe",
        emoji: "🇭🇰",
        keywords: "ฮ่องกง ดิสนีย์แลนด์ hong kong hkg",
      },
      {
        slug: "paris",
        nameTh: "ปารีส (ฝรั่งเศส)",
        nameEn: "Paris",
        iata: "CDG",
        countryCode: "FR",
        regionSlug: "asia-other",
        regionNameTh: "เอเชีย & ยุโรป",
        regionNameEn: "Asia & Europe",
        emoji: "🇫🇷",
        keywords: "ปารีส ฝรั่งเศส ยุโรป paris france cdg ory",
      },
    ],
  },
];

export const ALL_GEAR_PROVINCES: GearProvinceOption[] = GEAR_REGIONS.flatMap(
  (r) => r.provinces
);

export const DEFAULT_GEAR_PRODUCTS: GearProduct[] = [
  {
    slug: "klook-phuket-phi-phi",
    category: "klook",
    merchant: "klook",
    route_mode: "redirect",
    title_th: "ทัวร์เกาะพีพี & อ่าวมาหยา สปีดโบ๊ต (ภูเก็ต / กระบี่)",
    title_en: "Phi Phi & Maya Bay Speedboat Day Tour",
    subtitle_th: "รวมรถรับส่งโรงแรม + อาหารกลางวัน + ดำน้ำตื้น ยืนยันตั๋วทันที",
    subtitle_en: "Hotel pickup, lunch & snorkeling included with instant mobile voucher.",
    badge_th: "ขายดีภาคใต้",
    badge_en: "South TH Top Pick",
    cta_th: "เช็กดีล Klook ↗",
    cta_en: "View on Klook ↗",
    image_url: "/images/gear/klook-thailand.jpg",
    affiliate_url: "https://www.klook.com/th/search/result/?query=Phi%20Phi",
    fallback_url: "https://www.klook.com/th/city/22-phuket-things-to-do/",
    price_hint_thb: 1450,
    country_code: "TH",
    region_slug: "th-south",
    province_slugs: ["phuket", "krabi"],
    airport_codes: ["HKT", "KBV"],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 10,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "12go-south-island-transfer",
    category: "transfer",
    merchant: "12go",
    route_mode: "redirect",
    title_th: "รถรับส่งสนามบิน & เรือเฟอร์รี่ข้ามเกาะอันดามัน/สมุย",
    title_en: "Southern Thailand Airport Vans & Island Ferries",
    subtitle_th: "เชื่อมสนามบินภูเก็ต กระบี่ สุราษฎร์ฯ ไปท่าเรือหรือเกาะในใบเดียว",
    subtitle_en: "Book Phuket, Krabi & Samui airport vans, speedboats & ferries.",
    badge_th: "รถตู้ + เรือเฟอร์รี่",
    badge_en: "Vans & Ferries",
    cta_th: "เช็กตารางรถ/เรือ ↗",
    cta_en: "Check Routes ↗",
    image_url: "/images/gear/12go-transfer.jpg",
    affiliate_url: "https://12go.asia/en/thailand",
    fallback_url: "https://12go.asia/en",
    price_hint_thb: 250,
    country_code: "TH",
    region_slug: "th-south",
    province_slugs: ["phuket", "krabi", "samui"],
    airport_codes: ["HKT", "KBV", "USM", "URT"],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 20,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "klook-chiang-mai-doi-inthanon",
    category: "klook",
    merchant: "klook",
    route_mode: "redirect",
    title_th: "วันเดย์ทริปดอยอินทนนท์ / วัดร่องขุ่น (CNX-CEI)",
    title_en: "Doi Inthanon & Chiang Rai Day Tours (CNX/CEI)",
    subtitle_th: "ไม่ต้องขับรถขึ้นเขาเอง มีรถตู้รับส่งที่พักพร้อมไกด์ท้องถิ่น",
    subtitle_en: "Guided full-day trips from Chiang Mai & Chiang Rai with hotel pickup.",
    badge_th: "ยอดนิยมภาคเหนือ",
    badge_en: "North TH Favorite",
    cta_th: "ดูแพ็กเกจ Klook ↗",
    cta_en: "View on Klook ↗",
    image_url: "/images/gear/klook-thailand.jpg",
    affiliate_url: "https://www.klook.com/th/city/6-chiang-mai-things-to-do/",
    fallback_url: "https://www.klook.com/th/search/result/?query=Chiang%20Mai",
    price_hint_thb: 1190,
    country_code: "TH",
    region_slug: "th-north",
    province_slugs: ["chiang-mai", "chiang-rai"],
    airport_codes: ["CNX", "CEI"],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 15,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "12go-north-van-transfer",
    category: "transfer",
    merchant: "12go",
    route_mode: "redirect",
    title_th: "รถตู้เชียงใหม่–เชียงราย–ปาย & รถรับส่งสนามบิน CNX",
    title_en: "Chiang Mai–Chiang Rai–Pai Vans & CNX Transfers",
    subtitle_th: "จองที่นั่งรถบัส รถตู้ และรถไฟภาคเหนือล่วงหน้าพร้อมตั๋ว QR",
    subtitle_en: "Reserve Northern Thailand buses, minivans & trains with instant QR tickets.",
    badge_th: "รถรับส่งภาคเหนือ",
    badge_en: "North Transfers",
    cta_th: "เช็กตารางเดินทาง ↗",
    cta_en: "Check Schedules ↗",
    image_url: "/images/gear/12go-transfer.jpg",
    affiliate_url: "https://12go.asia/en/travel/chiang-mai/chiang-rai",
    fallback_url: "https://12go.asia/en/thailand",
    price_hint_thb: 220,
    country_code: "TH",
    region_slug: "th-north",
    province_slugs: ["chiang-mai", "chiang-rai", "mae-hong-son"],
    airport_codes: ["CNX", "CEI", "HGN"],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 25,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "klook-bkk-pattaya-attractions",
    category: "klook",
    merchant: "klook",
    route_mode: "redirect",
    title_th: "ล่องเรือเจ้าพระยา & บัตรเที่ยวพัทยา-กรุงเทพฯ",
    title_en: "Bangkok Chao Phraya Cruise & Pattaya Passes",
    subtitle_th: "ดีลบัตรเข้าสถานที่ สวนน้ำ และบุฟเฟ่ต์ดินเนอร์ราคาคุ้มกว่าหน้าเคาน์เตอร์",
    subtitle_en: "Discounted attraction passes, waterparks & river cruises in BKK/Pattaya.",
    badge_th: "ภาคกลาง & ตะวันออก",
    badge_en: "Central & East",
    cta_th: "เช็กโปรบน Klook ↗",
    cta_en: "Explore Klook ↗",
    image_url: "/images/gear/klook-thailand.jpg",
    affiliate_url: "https://www.klook.com/th/city/4-bangkok-things-to-do/",
    fallback_url: "https://www.klook.com/th/city/5-pattaya-things-to-do/",
    price_hint_thb: 590,
    country_code: "TH",
    region_slug: "th-central",
    province_slugs: ["bangkok", "pattaya"],
    airport_codes: ["BKK", "DMK", "UTP"],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 18,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "airalo-japan-5g-esim",
    category: "esim",
    merchant: "airalo",
    route_mode: "redirect",
    title_th: "eSIM ญี่ปุ่น 5G (สแกน QR ใช้ได้ทันที)",
    title_en: "Japan 5G eSIM (Moshi Moshi) — Instant QR",
    subtitle_th: "ไม่ต้องเปลี่ยนซิม ไม่ต้องพก Pocket WiFi ใช้งานได้ตั้งแต่ลงเครื่อง",
    subtitle_en: "Zero physical SIM wait. Fast 5G across Tokyo, Osaka & Hokkaido.",
    badge_th: "ขายดีทริปญี่ปุ่น",
    badge_en: "Japan Best eSIM",
    cta_th: "เลือกแพ็กเกจ eSIM ↗",
    cta_en: "Get Japan eSIM ↗",
    image_url: "/images/gear/airalo-esim.jpg",
    affiliate_url: "https://www.airalo.com/japan-esim",
    fallback_url: "https://www.airalo.com/",
    price_hint_thb: 160,
    country_code: "JP",
    region_slug: "jp",
    province_slugs: ["tokyo", "osaka", "hokkaido", "fukuoka"],
    airport_codes: ["NRT", "HND", "KIX", "ITM", "CTS", "FUK"],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 10,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "klook-japan-shinkansen-usj",
    category: "klook",
    merchant: "klook",
    route_mode: "redirect",
    title_th: "ตั๋วรถไฟ Shinkansen, JR Pass, Skyliner & USJ",
    title_en: "Shinkansen, JR Pass, Airport Express & USJ Tickets",
    subtitle_th: "จองตั๋วรถไฟเข้าเมือง และบัตรสวนสนุกล่วงหน้า ไม่ต้องต่อคิว",
    subtitle_en: "Skip ticket lines for airport express trains, USJ & Tokyo Disney.",
    badge_th: "รถไฟ & สวนสนุก",
    badge_en: "Rail & Parks",
    cta_th: "ดูแพ็กเกจ ↗",
    cta_en: "View Packages ↗",
    image_url: "/images/gear/klook-japan.jpg",
    affiliate_url: "https://www.klook.com/th/country/1-japan-things-to-do/",
    fallback_url: "https://www.klook.com/country/1-japan/",
    price_hint_thb: 540,
    country_code: "JP",
    region_slug: "jp",
    province_slugs: ["tokyo", "osaka"],
    airport_codes: ["NRT", "HND", "KIX", "ITM"],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 12,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "airalo-korea-5g-esim",
    category: "esim",
    merchant: "airalo",
    route_mode: "redirect",
    title_th: "eSIM เกาหลีใต้ LG U+ / KT เน็ต 5G ไม่จำกัด",
    title_en: "South Korea 5G Unlimited eSIM (LG U+ / KT)",
    subtitle_th: "เปิดใช้งาน Naver Map / KakaoT ได้ทันทีที่สนามบินอินชอน-ปูซาน",
    subtitle_en: "Instant data at Incheon & Busan airports for Naver Map & KakaoT.",
    badge_th: "เน็ตแรงเกาหลี",
    badge_en: "Korea 5G eSIM",
    cta_th: "เลือกแพ็กเกจ eSIM ↗",
    cta_en: "Get Korea eSIM ↗",
    image_url: "/images/gear/airalo-esim.jpg",
    affiliate_url: "https://www.airalo.com/south-korea-esim",
    fallback_url: "https://www.airalo.com/",
    price_hint_thb: 290,
    country_code: "KR",
    region_slug: "kr",
    province_slugs: ["seoul", "busan", "jeju"],
    airport_codes: ["ICN", "GMP", "PUS", "CJU"],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 12,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "airalo-asia-thailand-esim",
    category: "esim",
    merchant: "airalo",
    route_mode: "redirect",
    title_th: "eSIM เอเชีย & ทั่วโลก (เวียดนาม/ไต้หวัน/สิงคโปร์/ไทย)",
    title_en: "Asia & Thailand 5G eSIM (Airalo) — 100+ Countries",
    subtitle_th: "เหมาะทั้งทริปเอเชียและนักท่องเที่ยวต่างชาติที่บินเข้าไทย ไม่ต้องสลับซิม",
    subtitle_en: "Install before landing in Thailand, Vietnam, Taiwan, Singapore or Europe.",
    badge_th: "eSIM หลายประเทศ",
    badge_en: "Global / Asia eSIM",
    cta_th: "เช็กแพ็กเกจ eSIM ↗",
    cta_en: "Browse Airalo eSIM ↗",
    image_url: "/images/gear/airalo-esim.jpg",
    affiliate_url: "https://www.airalo.com/asia-esim",
    fallback_url: "https://www.airalo.com/thailand-esim",
    price_hint_thb: 180,
    country_code: "GLOBAL",
    region_slug: "GLOBAL",
    province_slugs: ["GLOBAL"],
    airport_codes: [],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 50,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "ekta-travel-insurance",
    category: "insurance",
    merchant: "ekta",
    route_mode: "redirect",
    title_th: "ประกันเดินทาง & คุ้มครองเที่ยวบินดีเลย์ (EKTA)",
    title_en: "Travel & Flight Delay Insurance (EKTA)",
    subtitle_th: "คุ้มครองค่ารักษา กระเป๋าหาย ไฟลต์ล่าช้า รับกรมธรรม์ PDF ใน 2 นาที",
    subtitle_en: "Covers medical emergencies, baggage loss & flight delays with instant PDF.",
    badge_th: "แนะนำทุกทริป",
    badge_en: "2-Min Digital Policy",
    cta_th: "เช็กเบี้ยประกัน ↗",
    cta_en: "Get Instant Quote ↗",
    image_url: "/images/gear/ekta-insurance.jpg",
    affiliate_url: "https://ektatraveling.com/",
    fallback_url: "https://ektatraveling.com/",
    price_hint_thb: 35,
    country_code: "GLOBAL",
    region_slug: "GLOBAL",
    province_slugs: ["GLOBAL"],
    airport_codes: [],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 40,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "gear-universal-gan-adapter",
    category: "gear",
    merchant: "travelpayouts",
    route_mode: "redirect",
    title_th: "เช็กรวมอุปกรณ์เดินทาง (Klook WiFi / Power / Lounge)",
    title_en: "Airport Lounge Passes, Pocket WiFi & Travel Gear",
    subtitle_th: "รวม Pocket WiFi สนามบิน ห้องรับรอง Miracle/Coral Lounge และอุปกรณ์พกพา",
    subtitle_en: "Airport Pocket WiFi rentals, lounge passes & portable travel essentials.",
    badge_th: "อุปกรณ์ & เลานจ์",
    badge_en: "WiFi & Lounges",
    cta_th: "ดูบริการทั้งหมด ↗",
    cta_en: "View Essentials ↗",
    image_url: "/images/gear/gear-adapter.jpg",
    affiliate_url: "https://www.klook.com/th/wifi-sim-card/",
    fallback_url: "https://www.klook.com/wifi-sim-card/",
    price_hint_thb: 290,
    country_code: "GLOBAL",
    region_slug: "GLOBAL",
    province_slugs: ["GLOBAL"],
    airport_codes: [],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 70,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "klook-dach-thailand-esim",
    category: "esim",
    merchant: "klook",
    route_mode: "redirect",
    title_th: "eSIM ไทย & เอเชีย 5G (Klook QR พร้อมใช้ทันที)",
    title_en: "Thailand & Asia 5G eSIM (Klook Instant QR)",
    title_de: "Thailand & Asien 5G eSIM (Sofort-QR)",
    subtitle_th: "สแกน QR ก่อนขึ้นเครื่อง ใช้งานได้ทันทีเมื่อลงสนามบินสุวรรณภูมิหรือภูเก็ต ไม่เสียค่าโรมมิ่ง",
    subtitle_en: "Instant high-speed 5G data on landing at BKK or Phuket without EU/Swiss roaming fees.",
    subtitle_de:
      "Sofort Highspeed-5G nach Landung in Bangkok oder Phuket – ohne teure EU-/Schweizer Roaming-Gebühren.",
    badge_th: "eSIM ยอดนิยม",
    badge_en: "Top eSIM",
    badge_de: "eSIM Bestseller",
    cta_th: "ดูแพ็กเกจ eSIM ↗",
    cta_en: "View eSIM Plans ↗",
    cta_de: "eSIM-Tarife prüfen ↗",
    image_url: "/images/gear/airalo-esim.jpg",
    affiliate_url: "https://www.klook.com/search/result/?query=Thailand%20eSIM",
    fallback_url: "https://www.klook.com/wifi-sim-card/",
    price_hint_thb: 180,
    country_code: "GLOBAL",
    region_slug: "GLOBAL",
    province_slugs: ["GLOBAL"],
    airport_codes: ["BKK", "DMK", "HKT"],
    target_lang: "de",
    placements: ["home", "route_guide", "blog"],
    priority: 4,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "klook-dach-thailand-transfers",
    category: "transfer",
    merchant: "klook",
    route_mode: "redirect",
    title_th: "รถรับส่งสนามบิน BKK/HKT และเรือเฟอร์รี่ข้ามเกาะไทย",
    title_en: "Thailand Airport Transfers & Island Ferries (BKK / HKT)",
    title_de: "Flughafen-Transfer & Insel-Fähren Thailand",
    subtitle_th: "จองรถรับส่งส่วนตัวหรือ Airport Rail Link และเรือเฟอร์รี่ไปเกาะสมุย/พีพีล่วงหน้าราคาคงที่",
    subtitle_en: "Pre-book fixed-price private transfers from Suvarnabhumi & Phuket airports plus island ferries.",
    subtitle_de:
      "Privater Flughafentransfer (BKK, Phuket) sowie Schnellboote & Fähren nach Koh Samui oder Koh Phi Phi zum Festpreis.",
    badge_th: "รับส่ง & เฟอร์รี่",
    badge_en: "Transfer & Ferry",
    badge_de: "Transfer & Fähre",
    cta_th: "เช็กราคารับส่ง ↗",
    cta_en: "Check Transfers ↗",
    cta_de: "Transfers ansehen ↗",
    image_url: "/images/gear/12go-transfer.jpg",
    affiliate_url: "https://www.klook.com/search/result/?query=Bangkok%20Airport%20Transfer",
    fallback_url: "https://www.klook.com/city/4-bangkok-things-to-do/",
    price_hint_thb: 450,
    country_code: "GLOBAL",
    region_slug: "GLOBAL",
    province_slugs: ["GLOBAL"],
    airport_codes: ["BKK", "HKT", "USM", "KBV"],
    target_lang: "de",
    placements: ["home", "route_guide", "blog"],
    priority: 5,
    is_active: true,
    click_count: 0,
  },
  {
    slug: "klook-dach-bkk-lounge-fasttrack",
    category: "klook",
    merchant: "klook",
    route_mode: "redirect",
    title_th: "บัตร Fast-Track ด่านตรวจคนเข้าเมือง BKK & Miracle/Coral Lounge",
    title_en: "Bangkok Airport VIP Fast-Track & Lounge Access",
    title_de: "Thailand Lounge-Zugang & Reise-Schutz-Extras",
    subtitle_th: "เข้าเลานจ์สนามบิน BKK/HKT และบริการ VIP Fast-Track หลังบินยาว 11 ชม. จากยุโรป",
    subtitle_en: "Skip immigration queues after an 11-hour flight and relax in BKK or Phuket airport lounges.",
    subtitle_de:
      "Entspannt nach 11 Stunden Langstrecke: VIP-Fast-Track, Lounge-Zugang (BKK/HKT) und Reiseschutz-Extras vorab sichern.",
    badge_th: "VIP สนามบิน",
    badge_en: "Lounge & VIP",
    badge_de: "Komfort & Schutz",
    cta_th: "ดูบัตรเลานจ์ ↗",
    cta_en: "View Passes ↗",
    cta_de: "Vorteile ansehen ↗",
    image_url: "/images/gear/ekta-insurance.jpg",
    affiliate_url: "https://www.klook.com/search/result/?query=Bangkok%20Airport%20Lounge%20Fast%20Track",
    fallback_url: "https://www.klook.com/city/4-bangkok-things-to-do/",
    price_hint_thb: 650,
    country_code: "GLOBAL",
    region_slug: "GLOBAL",
    province_slugs: ["GLOBAL"],
    airport_codes: ["BKK", "HKT"],
    target_lang: "de",
    placements: ["home", "route_guide", "blog"],
    priority: 6,
    is_active: true,
    click_count: 0,
  },
];

export const GEAR_DE_COPY_FALLBACKS: Record<
  string,
  { titleDe: string; subtitleDe: string; badgeDe: string; ctaDe: string }
> = {
  "klook-phuket-phi-phi": {
    titleDe: "Phi Phi & Maya Bay Schnellboot-Tagestour",
    subtitleDe: "Inklusive Hoteltransfer ab Phuket/Krabi, Mittagessen & Schnorchel-Stopps mit Sofortticket.",
    badgeDe: "Top in Südthailand",
    ctaDe: "Tour auf Klook ansehen ↗",
  },
  "klook-chiang-mai-doi-inthanon": {
    titleDe: "Doi Inthanon & Chiang Rai Tagestouren (CNX)",
    subtitleDe: "Geführte Ausflüge ab Chiang Mai mit Hotelabholung und englischsprachigem Guide.",
    badgeDe: "Nordthailand-Favorit",
    ctaDe: "Touren entdecken ↗",
  },
  "klook-bkk-pattaya-attractions": {
    titleDe: "Bangkok Chao Phraya Bootstour & Highlights",
    subtitleDe: "Kombi-Tickets für Königspalast, Dinner-Cruises und Sehenswürdigkeiten in Bangkok.",
    badgeDe: "Bangkok Highlights",
    ctaDe: "Tickets ansehen ↗",
  },
  "klook-japan-shinkansen-usj": {
    titleDe: "Shinkansen, JR Pass, Skyliner & Freizeitparks",
    subtitleDe: "Zugtickets ab Narita/Haneda sowie Pässe für Universal Studios & Disney vorab buchen.",
    badgeDe: "Bahn & Parks",
    ctaDe: "Pakete prüfen ↗",
  },
  "gear-universal-gan-adapter": {
    titleDe: "Asien Pocket-WiFi, Reiseadapter & Airport-Lounges",
    subtitleDe: "Weltweite Reiseadapter, mobile WLAN-Router und Lounge-Pässe bequem für die Reise sichern.",
    badgeDe: "Reise-Essentials",
    ctaDe: "Essentials ansehen ↗",
  },
};

export function getLocalizedGearText(card: GearProduct, lang: LangCode) {
  if (lang === "th") {
    return {
      title: card.title_th,
      subtitle: card.subtitle_th,
      badge: card.badge_th,
      cta: card.cta_th,
    };
  }
  if (lang === "de") {
    const deFb = GEAR_DE_COPY_FALLBACKS[card.slug];
    return {
      title: card.title_de || deFb?.titleDe || card.title_en || card.title_th,
      subtitle: card.subtitle_de || deFb?.subtitleDe || card.subtitle_en || card.subtitle_th,
      badge: card.badge_de || deFb?.badgeDe || card.badge_en || card.badge_th,
      cta: card.cta_de || deFb?.ctaDe || card.cta_en || card.cta_th,
    };
  }
  return {
    title: card.title_en || card.title_th,
    subtitle: card.subtitle_en || card.subtitle_th,
    badge: card.badge_en || card.badge_th,
    cta: card.cta_en || card.cta_th,
  };
}

export function findGearProvinceBySlug(slug?: string | null): GearProvinceOption | null {
  const clean = (slug || "").trim().toLowerCase();
  if (!clean) return null;
  return ALL_GEAR_PROVINCES.find((p) => p.slug === clean) || null;
}

export function searchGearProvinces(query: string, countryFilter?: string): GearProvinceOption[] {
  const q = query.trim().toLowerCase();
  const base = countryFilter && countryFilter !== "ALL"
    ? ALL_GEAR_PROVINCES.filter((p) =>
        countryFilter === "OTHER"
          ? !["TH", "JP", "KR", "VN"].includes(p.countryCode)
          : p.countryCode === countryFilter
      )
    : ALL_GEAR_PROVINCES;

  if (!q) return base.slice(0, 10);

  return ALL_GEAR_PROVINCES.filter(
    (p) =>
      p.nameTh.toLowerCase().includes(q) ||
      p.nameEn.toLowerCase().includes(q) ||
      p.iata.toLowerCase().includes(q) ||
      p.keywords.toLowerCase().includes(q)
  ).slice(0, 10);
}

export function resolveGearContextFromFlightCode(destCode?: string | null): {
  countryCode: string;
  regionSlug: string;
  provinceSlug: string;
} {
  const raw = (destCode || "").trim().toUpperCase();
  if (!raw) {
    return { countryCode: "TH", regionSlug: "th-south", provinceSlug: "phuket" };
  }

  const firstToken = raw.split(/[\s,]+/)[0] || raw;

  // Macro / Country codes
  if (firstToken === "METRO_TYO") {
    return { countryCode: "JP", regionSlug: "jp", provinceSlug: "tokyo" };
  }
  if (firstToken === "METRO_OSA") {
    return { countryCode: "JP", regionSlug: "jp", provinceSlug: "osaka" };
  }
  if (firstToken === "COUNTRY_JP") {
    return { countryCode: "JP", regionSlug: "jp", provinceSlug: "tokyo" };
  }
  if (firstToken === "COUNTRY_KR") {
    return { countryCode: "KR", regionSlug: "kr", provinceSlug: "seoul" };
  }
  if (firstToken === "COUNTRY_VN") {
    return { countryCode: "VN", regionSlug: "vn", provinceSlug: "da-nang" };
  }
  if (firstToken === "COUNTRY_TW") {
    return { countryCode: "OTHER", regionSlug: "asia-other", provinceSlug: "taipei" };
  }
  if (firstToken === "COUNTRY_FR") {
    return { countryCode: "OTHER", regionSlug: "asia-other", provinceSlug: "paris" };
  }
  if (firstToken === "COUNTRY_TH") {
    return { countryCode: "TH", regionSlug: "th-south", provinceSlug: "phuket" };
  }

  // Direct IATA code lookup
  const iataAliases: Record<string, string> = {
    DMK: "bangkok",
    BKK: "bangkok",
    HND: "tokyo",
    NRT: "tokyo",
    ITM: "osaka",
    KIX: "osaka",
    URT: "samui",
    USM: "samui",
    GMP: "seoul",
    ORY: "paris",
  };

  const aliasSlug = iataAliases[firstToken];
  if (aliasSlug) {
    const prov = findGearProvinceBySlug(aliasSlug);
    if (prov) {
      return {
        countryCode: ["TH", "JP", "KR", "VN"].includes(prov.countryCode)
          ? prov.countryCode
          : "OTHER",
        regionSlug: prov.regionSlug,
        provinceSlug: prov.slug,
      };
    }
  }

  const matchedProv = ALL_GEAR_PROVINCES.find(
    (p) => p.iata.toUpperCase() === firstToken
  );
  if (matchedProv) {
    return {
      countryCode: ["TH", "JP", "KR", "VN"].includes(matchedProv.countryCode)
        ? matchedProv.countryCode
        : "OTHER",
      regionSlug: matchedProv.regionSlug,
      provinceSlug: matchedProv.slug,
    };
  }

  return { countryCode: "TH", regionSlug: "th-south", provinceSlug: "phuket" };
}

export function buildDynamicFallbackCards(
  prov: GearProvinceOption,
  lang: LangCode
): GearResolvedCard[] {
  const isTh = lang === "th";
  const heroImg =
    prov.countryCode === "JP"
      ? "/images/gear/klook-japan.jpg"
      : "/images/gear/klook-thailand.jpg";

  const klookCard: GearResolvedCard = {
    slug: `dyn-klook-${prov.slug}`,
    category: "klook",
    merchant: "klook",
    route_mode: "redirect",
    title_th: `แพ็กเกจทัวร์ & กิจกรรมทั้งหมดใน "${prov.nameTh}"`,
    title_en: `All Tours & Activities in ${prov.nameEn}`,
    subtitle_th: `รวมทัวร์วันเดียว บัตรเข้าสถานที่ และดีลท่องเที่ยวใน${prov.nameTh}บน Klook`,
    subtitle_en: `Browse curated day trips, attraction tickets & experiences in ${prov.nameEn}.`,
    badge_th: "Auto • 77 จังหวัด",
    badge_en: "Auto Destination",
    badge_de: "Klook Ziel-Guide",
    cta_th: `ค้นหา ${prov.nameTh} บน Klook ↗`,
    cta_en: `Explore ${prov.nameEn} ↗`,
    cta_de: `${prov.nameEn} auf Klook entdecken ↗`,
    title_de: `Touren & Aktivitäten in ${prov.nameEn}`,
    subtitle_de: `Ausflüge, Transfers und Erlebnisse in ${prov.nameEn} direkt auf Klook vergleichen.`,
    image_url: heroImg,
    affiliate_url: `https://www.klook.com/search/result/?query=${encodeURIComponent(prov.nameEn)}`,
    fallback_url: "",
    price_hint_thb: null,
    country_code: prov.countryCode,
    region_slug: prov.regionSlug,
    province_slugs: [prov.slug],
    airport_codes: [prov.iata],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 200,
    is_active: true,
    click_count: 0,
    matchTier: "dynamic_fallback",
    matchLabelTh: `ค้นหาตรงพื้นที่ • ${prov.nameTh}`,
    matchLabelEn: `Direct Search • ${prov.nameEn}`,
    matchLabelDe: `Passend für • ${prov.nameEn}`,
    isDynamicFallback: true,
    dynamicMerchant: "klook",
    dynamicQuery: prov.nameEn,
  };

  const transferCard: GearResolvedCard = {
    slug: `dyn-12go-${prov.slug}`,
    category: "transfer",
    merchant: "12go",
    route_mode: "redirect",
    title_th: `รถรับส่ง รถตู้ รถไฟ และเรือไป "${prov.nameTh}"`,
    title_en: `Airport Transfers, Buses & Trains to ${prov.nameEn}`,
    subtitle_th: `เช็กตารางรถรับส่งเชื่อมต่อสนามบิน (${prov.iata}) เข้าตัวเมือง${prov.nameTh}อัตโนมัติ`,
    subtitle_en: `Check vans, trains & ferries connecting ${prov.iata} airport to ${prov.nameEn}.`,
    badge_th: "Auto • รถ/เรือ",
    badge_en: "Auto Transfers",
    cta_th: `ดูเส้นทางไป ${prov.nameTh} ↗`,
    cta_en: `Check ${prov.nameEn} Routes ↗`,
    image_url: "/images/gear/12go-transfer.jpg",
    affiliate_url: `https://12go.asia/en/travel/bangkok/${encodeURIComponent(prov.slug)}`,
    fallback_url: "https://12go.asia/en/thailand",
    price_hint_thb: null,
    country_code: prov.countryCode,
    region_slug: prov.regionSlug,
    province_slugs: [prov.slug],
    airport_codes: [prov.iata],
    target_lang: "all",
    placements: ["home", "route_guide", "blog"],
    priority: 210,
    is_active: true,
    click_count: 0,
    matchTier: "dynamic_fallback",
    matchLabelTh: `Auto Fallback • เส้นทาง ${prov.iata}`,
    matchLabelEn: `Auto Fallback • ${prov.iata} Transfers`,
    isDynamicFallback: true,
    dynamicMerchant: "12go",
    dynamicQuery: prov.slug,
  };

  // Only include 12Go transfer fallback when 12Go affiliate is enabled
  if (!DISABLED_GEAR_MERCHANTS.has("12go") && (prov.countryCode === "TH" || prov.countryCode === "VN")) {
    return isTh ? [klookCard, transferCard] : [klookCard, transferCard];
  }
  return [klookCard];
}

export function resolveWaterfallGearCards(params: {
  products: GearProduct[];
  countryCode: string;
  regionSlug: string;
  provinceSlug: string;
  category: GearCategory | "all";
  lang: LangCode;
  placement?: GearPlacement;
  limit?: number;
}): GearResolvedCard[] {
  const {
    products,
    countryCode,
    regionSlug,
    provinceSlug,
    category,
    lang,
    placement = "home",
    limit = 4,
  } = params;

  const provObj = findGearProvinceBySlug(provinceSlug);
  const activeList = products
    .filter((p) => p.is_active)
    .filter((p) => !DISABLED_GEAR_MERCHANTS.has(p.merchant))
    .filter((p) => p.target_lang === "all" || p.target_lang === lang)
    .filter((p) => !p.placements?.length || p.placements.includes(placement))
    .sort((a, b) => (a.priority || 100) - (b.priority || 100));

  const seen = new Set<string>();
  const out: GearResolvedCard[] = [];

  const pushProduct = (
    p: GearProduct,
    tier: GearResolvedCard["matchTier"],
    labelTh: string,
    labelEn: string,
    labelDe: string
  ) => {
    if (seen.has(p.slug)) return;
    if (category !== "all" && p.category !== category) return;
    seen.add(p.slug);
    out.push({
      ...p,
      matchTier: tier,
      matchLabelTh: labelTh,
      matchLabelEn: labelEn,
      matchLabelDe: labelDe,
      isDynamicFallback: false,
    });
  };

  // Layer 1: Exact Province or Airport match
  if (provObj) {
    for (const p of activeList) {
      const provMatch = (p.province_slugs || []).includes(provObj.slug);
      const iataMatch = (p.airport_codes || []).includes(provObj.iata);
      if (provMatch || iataMatch) {
        pushProduct(
          p,
          "province",
          `ตรงพื้นที่ • ${provObj.nameTh}`,
          `Matched • ${provObj.nameEn}`,
          `Passend • ${provObj.nameEn}`
        );
      }
    }
  }

  // Layer 2: Dynamic Search Deep-Link Fallback when < 2 exact province curated cards
  if (provObj && out.length < 2) {
    const fallbacks = buildDynamicFallbackCards(provObj, lang);
    for (const fb of fallbacks) {
      if (category !== "all" && fb.category !== category) continue;
      if (!seen.has(fb.slug)) {
        seen.add(fb.slug);
        out.push(fb);
      }
    }
  }

  // Layer 3: Same Region or Country nearby deals
  const targetRegion = provObj ? provObj.regionSlug : regionSlug;
  const targetCountry = provObj
    ? provObj.countryCode
    : countryCode === "OTHER"
      ? ""
      : countryCode;

  for (const p of activeList) {
    if (out.length >= limit) break;
    if (targetRegion && targetRegion !== "ALL" && p.region_slug === targetRegion) {
      pushProduct(
        p,
        "region",
        `ใกล้เคียงใน${provObj ? provObj.regionNameTh : "ภูมิภาค"}`,
        "Nearby in Region",
        "Beliebt in der Region"
      );
    }
  }

  if (targetCountry) {
    for (const p of activeList) {
      if (out.length >= limit) break;
      const sameOrWildcardRegion =
        !targetRegion ||
        targetRegion === "ALL" ||
        p.region_slug === targetRegion ||
        p.region_slug === "ALL" ||
        p.region_slug === "GLOBAL";
      if (p.country_code === targetCountry && sameOrWildcardRegion) {
        pushProduct(p, "region", "ยอดนิยมในประเทศนี้", "Popular in Country", "Top im Zielland");
      }
    }
  }

  // Layer 4: Universal Global Essentials (Insurance, Multi-country eSIM, Gear)
  for (const p of activeList) {
    if (out.length >= limit) break;
    if (p.country_code === "GLOBAL" || p.region_slug === "GLOBAL") {
      pushProduct(p, "global", "บริการเสริมทุกเส้นทาง", "Trip Essential", "Reise-Essential");
    }
  }

  return out.slice(0, limit);
}
