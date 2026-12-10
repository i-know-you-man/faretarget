import type { AirportCatalogBundle, AirportInfo, CatalogItem, LangCode } from "./types";

export const ORIGIN_MULTI_BANGKOK = "BKK, DMK";
export const MAX_ROUTE_ROWS = 2;
export const MAX_DEST_AIRPORTS = 16;
export const MAX_API_SUBREQUESTS = 42;

export const QUICK_TRIP_PRESETS: Array<{
  id: string;
  labelTh: string;
  labelEn: string;
  labelDe?: string;
  origin: string;
  dest: string;
}> = [
  {
    id: "jp_tokyo",
    labelTh: "🇯🇵 โตเกียว (NRT, HND)",
    labelEn: "🇯🇵 Tokyo (NRT, HND)",
    labelDe: "Tokio (NRT, HND)",
    origin: ORIGIN_MULTI_BANGKOK,
    dest: "METRO_TYO",
  },
  {
    id: "jp_all_hubs",
    labelTh: "🇯🇵 ญี่ปุ่น ฮับหลัก (7 เมือง)",
    labelEn: "🇯🇵 Japan Main Hubs (7)",
    labelDe: "Japan Hauptstädte (7)",
    origin: ORIGIN_MULTI_BANGKOK,
    dest: "COUNTRY_JP",
  },
  {
    id: "kr_seoul",
    labelTh: "🇰🇷 เกาหลีใต้ (ICN, PUS)",
    labelEn: "🇰🇷 South Korea",
    labelDe: "Südkorea (ICN, PUS)",
    origin: ORIGIN_MULTI_BANGKOK,
    dest: "COUNTRY_KR",
  },
  {
    id: "tw_taipei",
    labelTh: "🇹🇼 ไต้หวัน",
    labelEn: "🇹🇼 Taiwan",
    labelDe: "Taiwan (TPE)",
    origin: ORIGIN_MULTI_BANGKOK,
    dest: "COUNTRY_TW",
  },
  {
    id: "vn_asean",
    labelTh: "🇻🇳 เวียดนาม (ฮานอย/ดานัง/ฟูก๊วก)",
    labelEn: "🇻🇳 Vietnam",
    labelDe: "Vietnam (HAN, DAD, SGN)",
    origin: ORIGIN_MULTI_BANGKOK,
    dest: "COUNTRY_VN",
  },
];

export function getDefaultDeOriginForCountry(countryCode?: string | null): string {
  const cc = (countryCode || "").trim().toUpperCase();
  if (cc === "CH") return "ZRH";
  if (cc === "AT") return "VIE";
  return "FRA";
}

export function getQuickTripPresets(lang: LangCode, deOrigin = "FRA") {
  if (lang === "de") {
    return [
      { id: "de_bkk", label: `Bangkok (${deOrigin} ➔ BKK)`, origin: deOrigin, dest: "BKK" },
      { id: "de_hkt", label: `Phuket (${deOrigin} ➔ HKT)`, origin: deOrigin, dest: "HKT" },
      { id: "de_th_all", label: "Thailand (Alle Flughäfen)", origin: deOrigin, dest: "COUNTRY_TH" },
      { id: "de_tyo", label: "Tokio (NRT, HND)", origin: deOrigin, dest: "METRO_TYO" },
      { id: "de_vn", label: "Vietnam (HAN, DAD, SGN)", origin: deOrigin, dest: "COUNTRY_VN" },
    ];
  }
  return QUICK_TRIP_PRESETS.map((p) => ({
    id: p.id,
    label: lang === "th" ? p.labelTh : p.labelEn,
    origin: p.origin,
    dest: p.dest,
  }));
}

export const INSTANT_FALLBACK_CATALOG: CatalogItem[] = [
  {
    code: "BKK, DMK",
    badge: "BKK",
    kind: "origin_bkk",
    side: "orig",
    th_title: "กรุงเทพมหานคร (BKK, DMK)",
    th_sub: "ประเทศไทย • สุวรรณภูมิ (BKK) และ ดอนเมือง (DMK)",
    en_title: "Bangkok (BKK, DMK)",
    en_sub: "Thailand • Suvarnabhumi (BKK) & Don Mueang (DMK)",
    th_sel: "กรุงเทพมหานคร (BKK, DMK)",
    en_sel: "Bangkok (BKK, DMK)",
    count: 9,
    pop: 1000,
    q: "bkk dmk bangkok thailand กรุงเทพ กรุงเทพมหานคร สุวรรณภูมิ ดอนเมือง ไทย",
  },
  {
    code: "COUNTRY_JP",
    badge: "JP",
    kind: "country",
    side: "both",
    th_title: "ญี่ปุ่น ทุกสนามบิน",
    th_sub: "ประเทศญี่ปุ่น • 24 สนามบินนานาชาติ",
    en_title: "Japan All Airports",
    en_sub: "Japan • 24 international airports",
    th_sel: "JP ญี่ปุ่น ทุกสนามบิน",
    en_sel: "JP Japan All Airports",
    count: 24,
    pop: 200,
    q: "jp japan ญี่ปุ่น tokyo osaka fukuoka sapporo nrt hnd kix cts fuk",
  },
  {
    code: "COUNTRY_KR",
    badge: "KR",
    kind: "country",
    side: "both",
    th_title: "เกาหลีใต้ ทุกสนามบิน",
    th_sub: "ประเทศเกาหลีใต้ • 8 สนามบินนานาชาติ",
    en_title: "South Korea All Airports",
    en_sub: "South Korea • 8 international airports",
    th_sel: "KR เกาหลีใต้ ทุกสนามบิน",
    en_sel: "KR South Korea All Airports",
    count: 8,
    pop: 199,
    q: "kr south korea korea เกาหลี เกาหลีใต้ seoul busan jeju icn gmp pus cju",
  },
  {
    code: "COUNTRY_TW",
    badge: "TW",
    kind: "country",
    side: "both",
    th_title: "ไต้หวัน ทุกสนามบิน",
    th_sub: "ประเทศไต้หวัน • 5 สนามบินนานาชาติ",
    en_title: "Taiwan All Airports",
    en_sub: "Taiwan • 5 international airports",
    th_sel: "TW ไต้หวัน ทุกสนามบิน",
    en_sel: "TW Taiwan All Airports",
    count: 5,
    pop: 198,
    q: "tw taiwan ไต้หวัน taipei kaohsiung tpe tsa khh",
  },
  {
    code: "COUNTRY_VN",
    badge: "VN",
    kind: "country",
    side: "both",
    th_title: "เวียดนาม ทุกสนามบิน",
    th_sub: "ประเทศเวียดนาม • 10 สนามบินนานาชาติ",
    en_title: "Vietnam All Airports",
    en_sub: "Vietnam • 10 international airports",
    th_sel: "VN เวียดนาม ทุกสนามบิน",
    en_sel: "VN Vietnam All Airports",
    count: 10,
    pop: 197,
    q: "vn vietnam เวียดนาม hanoi danang saigon phu quoc sgn han dad pqc",
  },
  {
    code: "COUNTRY_SG",
    badge: "SG",
    kind: "country",
    side: "both",
    th_title: "สิงคโปร์ ทุกสนามบิน",
    th_sub: "ประเทศสิงคโปร์ • 1 สนามบินนานาชาติ",
    en_title: "Singapore All Airports",
    en_sub: "Singapore • 1 international airports",
    th_sel: "SG สิงคโปร์ ทุกสนามบิน",
    en_sel: "SG Singapore All Airports",
    count: 1,
    pop: 196,
    q: "sg singapore สิงคโปร์ changi sin",
  },
  {
    code: "COUNTRY_HK",
    badge: "HK",
    kind: "country",
    side: "both",
    th_title: "ฮ่องกง ทุกสนามบิน",
    th_sub: "ประเทศฮ่องกง • 1 สนามบินนานาชาติ",
    en_title: "Hong Kong All Airports",
    en_sub: "Hong Kong • 1 international airports",
    th_sel: "HK ฮ่องกง ทุกสนามบิน",
    en_sel: "HK Hong Kong All Airports",
    count: 1,
    pop: 195,
    q: "hk hong kong ฮ่องกง hkg",
  },
  {
    code: "COUNTRY_CN",
    badge: "CN",
    kind: "country",
    side: "both",
    th_title: "จีน ทุกสนามบิน",
    th_sub: "ประเทศจีน • 28 สนามบินนานาชาติ",
    en_title: "China All Airports",
    en_sub: "China • 28 international airports",
    th_sel: "CN จีน ทุกสนามบิน",
    en_sel: "CN China All Airports",
    count: 28,
    pop: 194,
    q: "cn china จีน shanghai beijing guangzhou shenzhen chengdu pvg pek can szx",
  },
  {
    code: "COUNTRY_TH",
    badge: "TH",
    kind: "country",
    side: "both",
    th_title: "ไทย ทุกสนามบิน",
    th_sub: "ประเทศไทย • 9 สนามบินนานาชาติ",
    en_title: "Thailand All Airports",
    en_sub: "Thailand • 9 international airports",
    th_sel: "TH ไทย ทุกสนามบิน",
    en_sel: "TH Thailand All Airports",
    count: 9,
    pop: 192,
    q: "th thailand ไทย bkk dmk cnx hkt hdy kbv usm cei utp",
  },
  {
    code: "COUNTRY_FR",
    badge: "FR",
    kind: "country",
    side: "both",
    th_title: "ฝรั่งเศส ทุกสนามบิน",
    th_sub: "ประเทศฝรั่งเศส • 9 สนามบินนานาชาติ",
    en_title: "France All Airports",
    en_sub: "France • 9 international airports",
    th_sel: "FR ฝรั่งเศส ทุกสนามบิน",
    en_sel: "FR France All Airports",
    count: 9,
    pop: 188,
    q: "fr france ฝรั่งเศส paris cdg ory nice nce lyon lys",
  },
  {
    code: "METRO_TYO",
    badge: "TYO",
    kind: "metro",
    side: "both",
    th_title: "โตเกียว ทุกสนามบิน",
    th_sub: "ญี่ปุ่น • รวม NRT, HND",
    en_title: "Tokyo All Airports",
    en_sub: "Japan • NRT, HND",
    th_sel: "TYO โตเกียว ทุกสนามบิน (NRT, HND)",
    en_sel: "TYO Tokyo All Airports (NRT, HND)",
    count: 2,
    pop: 140,
    q: "tyo tokyo โตเกียว นาริตะ ฮาเนดะ nrt hnd japan ญี่ปุ่น",
  },
  {
    code: "METRO_OSA",
    badge: "OSA",
    kind: "metro",
    side: "both",
    th_title: "โอซาก้า ทุกสนามบิน",
    th_sub: "ญี่ปุ่น • รวม KIX, ITM",
    en_title: "Osaka All Airports",
    en_sub: "Japan • KIX, ITM",
    th_sel: "OSA โอซาก้า ทุกสนามบิน (KIX, ITM)",
    en_sel: "OSA Osaka All Airports (KIX, ITM)",
    count: 2,
    pop: 140,
    q: "osa osaka โอซาก้า คันไซ อิตามิ kix itm japan ญี่ปุ่น",
  },
  {
    code: "METRO_SEL",
    badge: "SEL",
    kind: "metro",
    side: "both",
    th_title: "โซล ทุกสนามบิน",
    th_sub: "เกาหลีใต้ • รวม ICN, GMP",
    en_title: "Seoul All Airports",
    en_sub: "South Korea • ICN, GMP",
    th_sel: "SEL โซล ทุกสนามบิน (ICN, GMP)",
    en_sel: "SEL Seoul All Airports (ICN, GMP)",
    count: 2,
    pop: 140,
    q: "sel seoul โซล อินชอน กิมโป icn gmp korea เกาหลี",
  },
  {
    code: "BKK",
    badge: "BKK",
    kind: "airport",
    side: "both",
    th_title: "สุวรรณภูมิ, กรุงเทพฯ",
    th_sub: "ไทย",
    en_title: "Suvarnabhumi",
    en_sub: "Bangkok, Thailand",
    th_sel: "BKK - สุวรรณภูมิ, กรุงเทพฯ",
    en_sel: "BKK - Suvarnabhumi, Bangkok",
    count: 1,
    pop: 142,
    q: "bkk suvarnabhumi bangkok thailand สุวรรณภูมิ กรุงเทพ ไทย",
  },
  {
    code: "DMK",
    badge: "DMK",
    kind: "airport",
    side: "both",
    th_title: "ดอนเมือง, กรุงเทพฯ",
    th_sub: "ไทย",
    en_title: "Don Mueang",
    en_sub: "Bangkok, Thailand",
    th_sel: "DMK - ดอนเมือง, กรุงเทพฯ",
    en_sel: "DMK - Don Mueang, Bangkok",
    count: 1,
    pop: 142,
    q: "dmk don mueang bangkok thailand ดอนเมือง กรุงเทพ ไทย",
  },
  {
    code: "NRT",
    badge: "NRT",
    kind: "airport",
    side: "both",
    th_title: "นาริตะ, โตเกียว",
    th_sub: "ญี่ปุ่น",
    en_title: "Narita",
    en_sub: "Tokyo, Japan",
    th_sel: "NRT - นาริตะ, โตเกียว",
    en_sel: "NRT - Narita, Tokyo",
    count: 1,
    pop: 150,
    q: "nrt narita tokyo japan นาริตะ โตเกียว ญี่ปุ่น",
  },
  {
    code: "HND",
    badge: "HND",
    kind: "airport",
    side: "both",
    th_title: "ฮาเนดะ, โตเกียว",
    th_sub: "ญี่ปุ่น",
    en_title: "Tokyo (Haneda)",
    en_sub: "Tokyo, Japan",
    th_sel: "HND - ฮาเนดะ, โตเกียว",
    en_sel: "HND - Tokyo (Haneda)",
    count: 1,
    pop: 150,
    q: "hnd haneda tokyo japan ฮาเนดะ โตเกียว ญี่ปุ่น",
  },
  {
    code: "KIX",
    badge: "KIX",
    kind: "airport",
    side: "both",
    th_title: "คันไซ, โอซาก้า",
    th_sub: "ญี่ปุ่น",
    en_title: "Kansai",
    en_sub: "Osaka, Japan",
    th_sel: "KIX - คันไซ, โอซาก้า",
    en_sel: "KIX - Kansai, Osaka",
    count: 1,
    pop: 150,
    q: "kix kansai osaka japan คันไซ โอซาก้า ญี่ปุ่น",
  },
  {
    code: "ICN",
    badge: "ICN",
    kind: "airport",
    side: "both",
    th_title: "อินชอน, โซล",
    th_sub: "เกาหลีใต้",
    en_title: "Incheon",
    en_sub: "Seoul, South Korea",
    th_sel: "ICN - อินชอน, โซล",
    en_sel: "ICN - Incheon, Seoul",
    count: 1,
    pop: 149,
    q: "icn incheon seoul korea อินชอน โซล เกาหลี",
  },
  {
    code: "TPE",
    badge: "TPE",
    kind: "airport",
    side: "both",
    th_title: "เถาหยวน, ไทเป",
    th_sub: "ไต้หวัน",
    en_title: "Taiwan Taoyuan",
    en_sub: "Taipei, Taiwan",
    th_sel: "TPE - เถาหยวน, ไทเป",
    en_sel: "TPE - Taiwan Taoyuan, Taipei",
    count: 1,
    pop: 148,
    q: "tpe taoyuan taipei taiwan เถาหยวน ไทเป ไต้หวัน",
  },
  {
    code: "SIN",
    badge: "SIN",
    kind: "airport",
    side: "both",
    th_title: "ชางงี, สิงคโปร์",
    th_sub: "สิงคโปร์",
    en_title: "Singapore Changi",
    en_sub: "Singapore",
    th_sel: "SIN - ชางงี, สิงคโปร์",
    en_sel: "SIN - Singapore Changi",
    count: 1,
    pop: 145,
    q: "sin changi singapore สิงคโปร์ ชางงี",
  },
  {
    code: "HKG",
    badge: "HKG",
    kind: "airport",
    side: "both",
    th_title: "ฮ่องกง",
    th_sub: "ฮ่องกง",
    en_title: "Hong Kong",
    en_sub: "Hong Kong",
    th_sel: "HKG - ฮ่องกง",
    en_sel: "HKG - Hong Kong",
    count: 1,
    pop: 145,
    q: "hkg hong kong ฮ่องกง",
  },
  {
    code: "CDG",
    badge: "CDG",
    kind: "airport",
    side: "both",
    th_title: "ชาร์ล เดอ โกล, ปารีส",
    th_sub: "ฝรั่งเศส",
    en_title: "Charles de Gaulle",
    en_sub: "Paris, France",
    th_sel: "CDG - ชาร์ล เดอ โกล, ปารีส",
    en_sel: "CDG - Charles de Gaulle, Paris",
    count: 1,
    pop: 137,
    q: "cdg paris france ปารีส ฝรั่งเศส",
  },
  {
    code: "COUNTRY_DE",
    badge: "DE",
    kind: "country",
    side: "both",
    th_title: "เยอรมนี ทุกสนามบิน",
    th_sub: "ประเทศเยอรมนี • FRA, MUC, BER และอื่นๆ",
    en_title: "Germany All Airports",
    en_sub: "Germany • FRA, MUC, BER, DUS, HAM",
    th_sel: "DE เยอรมนี ทุกสนามบิน",
    en_sel: "DE Germany All Airports",
    count: 9,
    pop: 186,
    q: "de germany deutschland frankfurt muenchen munich berlin fra muc ber dus",
  },
  {
    code: "COUNTRY_AT",
    badge: "AT",
    kind: "country",
    side: "both",
    th_title: "ออสเตรีย ทุกสนามบิน",
    th_sub: "ประเทศออสเตรีย • VIE, SZG, INN",
    en_title: "Austria All Airports",
    en_sub: "Austria • VIE, SZG, INN",
    th_sel: "AT ออสเตรีย ทุกสนามบิน",
    en_sel: "AT Austria All Airports",
    count: 7,
    pop: 170,
    q: "at austria oesterreich wien vienna salzburg vie szg inn",
  },
  {
    code: "COUNTRY_CH",
    badge: "CH",
    kind: "country",
    side: "both",
    th_title: "สวิตเซอร์แลนด์ ทุกสนามบิน",
    th_sub: "ประเทศสวิตเซอร์แลนด์ • ZRH, GVA, BSL",
    en_title: "Switzerland All Airports",
    en_sub: "Switzerland • ZRH, GVA, BSL",
    th_sel: "CH สวิตเซอร์แลนด์ ทุกสนามบิน",
    en_sel: "CH Switzerland All Airports",
    count: 3,
    pop: 175,
    q: "ch switzerland schweiz zuerich zurich genf basel zrh gva bsl",
  },
  {
    code: "FRA",
    badge: "FRA",
    kind: "airport",
    side: "both",
    th_title: "แฟรงก์เฟิร์ต (FRA)",
    th_sub: "เยอรมนี",
    en_title: "Frankfurt Airport",
    en_sub: "Frankfurt, Germany",
    th_sel: "FRA - แฟรงก์เฟิร์ต, เยอรมนี",
    en_sel: "FRA - Frankfurt, Germany",
    count: 1,
    pop: 145,
    q: "fra frankfurt am main germany deutschland แฟรงก์เฟิร์ต",
  },
  {
    code: "MUC",
    badge: "MUC",
    kind: "airport",
    side: "both",
    th_title: "มิวนิก (MUC)",
    th_sub: "เยอรมนี",
    en_title: "Munich Airport",
    en_sub: "Munich, Germany",
    th_sel: "MUC - มิวนิก, เยอรมนี",
    en_sel: "MUC - Munich, Germany",
    count: 1,
    pop: 142,
    q: "muc munich muenchen münchen germany deutschland มิวนิก",
  },
  {
    code: "ZRH",
    badge: "ZRH",
    kind: "airport",
    side: "both",
    th_title: "ซูริก (ZRH)",
    th_sub: "สวิตเซอร์แลนด์",
    en_title: "Zurich Airport",
    en_sub: "Zurich, Switzerland",
    th_sel: "ZRH - ซูริก, สวิตเซอร์แลนด์",
    en_sel: "ZRH - Zurich, Switzerland",
    count: 1,
    pop: 140,
    q: "zrh zurich zuerich zürich switzerland schweiz ซูริก",
  },
  {
    code: "VIE",
    badge: "VIE",
    kind: "airport",
    side: "both",
    th_title: "เวียนนา (VIE)",
    th_sub: "ออสเตรีย",
    en_title: "Vienna International",
    en_sub: "Vienna, Austria",
    th_sel: "VIE - เวียนนา, ออสเตรีย",
    en_sel: "VIE - Vienna, Austria",
    count: 1,
    pop: 138,
    q: "vie vienna wien schwechat austria österreich เวียนนา",
  },
  {
    code: "HKT",
    badge: "HKT",
    kind: "airport",
    side: "both",
    th_title: "ภูเก็ต (HKT)",
    th_sub: "ไทย",
    en_title: "Phuket International",
    en_sub: "Phuket, Thailand",
    th_sel: "HKT - ภูเก็ต, ไทย",
    en_sel: "HKT - Phuket, Thailand",
    count: 1,
    pop: 141,
    q: "hkt phuket thailand ภูเก็ต ไทย",
  },
];

export const FALLBACK_MACROS: Record<string, string[]> = {
  COUNTRY_TH: ["BKK", "DMK", "CNX", "HKT", "UTP", "HDY", "KBV", "USM", "CEI"],
  COUNTRY_DE: ["FRA", "MUC", "BER", "DUS", "HAM", "STR", "CGN", "HAJ", "NUE"],
  COUNTRY_AT: ["VIE", "SZG", "INN", "GRZ", "LNZ", "KLU"],
  COUNTRY_CH: ["ZRH", "GVA", "BSL"],
  COUNTRY_JP: [
    "NRT", "HND", "KIX", "CTS", "FUK", "NGO", "OKA", "SDJ",
    "HIJ", "KOJ", "KMJ", "TAK", "OKJ", "KIJ", "FSZ", "MYJ",
    "OIT", "NGS", "HKD", "AKJ", "KMQ", "IBR", "KKJ", "ISG",
  ],
  COUNTRY_KR: ["ICN", "GMP", "PUS", "CJU", "TAE", "CJJ", "MWX", "YNY"],
  COUNTRY_TW: ["TPE", "TSA", "KHH", "RMQ", "HUN"],
  COUNTRY_VN: ["SGN", "HAN", "DAD", "CXR", "PQC", "HPH", "DLI", "HUI", "VCA", "VDO"],
  COUNTRY_SG: ["SIN"],
  COUNTRY_HK: ["HKG"],
  COUNTRY_CN: ["PVG", "SHA", "PEK", "PKX", "CAN", "SZX", "TFU", "CTU", "KMG", "HGH", "XIY"],
  COUNTRY_FR: ["CDG", "ORY", "NCE", "LYS", "MRS", "TLS", "BOD", "NTE", "BSL"],
  METRO_TYO: ["NRT", "HND"],
  METRO_OSA: ["KIX", "ITM"],
  METRO_SEL: ["ICN", "GMP"],
};

export const FALLBACK_PRIMARY_HUBS: Record<string, string[]> = {
  "BKK, DMK": ["BKK", "DMK"],
  COUNTRY_TH: ["BKK", "DMK"],
  COUNTRY_DE: ["FRA", "MUC", "BER", "DUS", "HAM"],
  COUNTRY_AT: ["VIE", "SZG", "INN"],
  COUNTRY_CH: ["ZRH", "GVA", "BSL"],
  COUNTRY_JP: ["NRT", "HND", "KIX", "CTS", "FUK", "NGO", "OKA"],
  COUNTRY_KR: ["ICN", "GMP", "PUS", "CJU"],
  COUNTRY_TW: ["TPE", "TSA", "KHH"],
  COUNTRY_VN: ["SGN", "HAN", "DAD", "CXR", "PQC"],
  COUNTRY_CN: ["PVG", "SHA", "PEK", "PKX", "CAN", "SZX", "TFU", "CTU", "KMG", "HGH", "XIY"],
  COUNTRY_FR: ["CDG", "ORY", "NCE"],
  METRO_TYO: ["NRT", "HND"],
  METRO_OSA: ["KIX", "ITM"],
  METRO_SEL: ["ICN", "GMP"],
};

export function getMacroHubs(
  code: string | null | undefined,
  macros: Record<string, string[]> = FALLBACK_MACROS
): string[] {
  const raw = (code || "").trim().toUpperCase();
  if (!raw) return [];
  if (raw === ORIGIN_MULTI_BANGKOK.toUpperCase() || raw === "ORIGIN_MULTI_BANGKOK") {
    return [...(macros["COUNTRY_TH"] || FALLBACK_MACROS.COUNTRY_TH)];
  }
  return [...(macros[raw] || [])];
}

/**
 * Defaults to PRIMARY HUBS on BOTH origin and destination sides so country scans
 * never accidentally explode into 24 domestic airports unless user selects All Airports.
 */
export function getDefaultSubAirports(
  code: string | null | undefined,
  side: "orig" | "dest",
  macros: Record<string, string[]> = FALLBACK_MACROS,
  primaryHubs: Record<string, string[]> = FALLBACK_PRIMARY_HUBS
): string[] {
  const raw = (code || "").trim().toUpperCase();
  if (!raw) return [];
  if (raw === ORIGIN_MULTI_BANGKOK.toUpperCase() || raw === "ORIGIN_MULTI_BANGKOK") {
    return ["BKK", "DMK"];
  }
  if (side === "orig" && raw === "COUNTRY_TH") {
    return ["BKK", "DMK"];
  }
  const allHubs = getMacroHubs(raw, macros);
  if (allHubs.length === 0) return [];
  const prim = primaryHubs[raw];
  if (Array.isArray(prim) && prim.length > 0) {
    const filtered = prim.filter((c) => allHubs.includes(c));
    if (filtered.length > 0) return filtered;
  }
  return allHubs.slice(0, 7);
}

const DE_COUNTRY_NAMES: Record<string, string> = {
  COUNTRY_TH: "Thailand Alle Flughäfen",
  COUNTRY_JP: "Japan Alle Flughäfen",
  COUNTRY_KR: "Südkorea Alle Flughäfen",
  COUNTRY_TW: "Taiwan Alle Flughäfen",
  COUNTRY_VN: "Vietnam Alle Flughäfen",
  COUNTRY_SG: "Singapur Alle Flughäfen",
  COUNTRY_HK: "Hongkong Alle Flughäfen",
  COUNTRY_CN: "China Alle Flughäfen",
  COUNTRY_FR: "Frankreich Alle Flughäfen",
  COUNTRY_DE: "Deutschland Alle Flughäfen",
  COUNTRY_AT: "Österreich Alle Flughäfen",
  COUNTRY_CH: "Schweiz Alle Flughäfen",
  METRO_TYO: "Tokio Alle Flughäfen",
  METRO_OSA: "Osaka Alle Flughäfen",
  METRO_SEL: "Seoul Alle Flughäfen",
  FRA: "FRA - Frankfurt am Main, Deutschland",
  MUC: "MUC - München, Deutschland",
  ZRH: "ZRH - Zürich, Schweiz",
  VIE: "VIE - Wien, Österreich",
  HKT: "HKT - Phuket, Thailand",
  BKK: "BKK - Suvarnabhumi, Bangkok",
};

export function getCatalogDisplayLabel(
  code: string,
  catalog: CatalogItem[],
  lang: LangCode
): string {
  if (!code) return "";
  const norm = code.trim().toUpperCase();
  if (lang === "de" && DE_COUNTRY_NAMES[norm]) {
    return DE_COUNTRY_NAMES[norm];
  }
  const hit = catalog.find((it) => it.code.toUpperCase() === norm);
  if (hit) {
    return lang === "th" ? hit.th_sel : hit.en_sel;
  }
  return code;
}

export function getCompactCodeSummaryLabel(
  code: string,
  selectedSubs: string[] | undefined,
  catalog: CatalogItem[],
  macros: Record<string, string[]>,
  primaryHubs: Record<string, string[]>,
  airports: Record<string, AirportInfo>,
  side: "orig" | "dest",
  lang: LangCode
): string {
  const norm = (code || "").trim().toUpperCase();
  if (!norm) {
    if (lang === "th") return "ยังไม่ได้เลือก";
    if (lang === "de") return "Nicht gewählt";
    return "Not selected";
  }

  const subs =
    selectedSubs && selectedSubs.length > 0
      ? selectedSubs
      : getDefaultSubAirports(norm, side, macros, primaryHubs);

  if (norm === ORIGIN_MULTI_BANGKOK.toUpperCase() || norm === "COUNTRY_TH") {
    if (subs.length === 2 && subs.includes("BKK") && subs.includes("DMK")) {
      return lang === "th" ? "กรุงเทพฯ (BKK, DMK)" : "Bangkok (BKK, DMK)";
    }
    const unit = lang === "th" ? "สนามบิน" : lang === "de" ? "Flughäfen" : "airports";
    const cLabel = lang === "th" ? "TH ไทย" : "Thailand";
    return `${cLabel} (${subs.length} ${unit})`;
  }

  const macroHubs = getMacroHubs(norm, macros);
  if (macroHubs.length > 0) {
    const item = catalog.find((c) => c.code.toUpperCase() === norm);
    const title =
      lang === "de" && DE_COUNTRY_NAMES[norm]
        ? DE_COUNTRY_NAMES[norm].replace(" Alle Flughäfen", "")
        : item
          ? (lang === "th" ? item.th_title : item.en_title)
              .replace(" ทุกสนามบิน", "")
              .replace(" All Airports", "")
          : norm;
    const prefix = norm.startsWith("COUNTRY_") ? `${norm.replace("COUNTRY_", "")} ` : "";
    const unit = lang === "th" ? "สนามบิน" : lang === "de" ? "Flughäfen" : "airports";
    return `${prefix}${title} (${subs.length} ${unit})`;
  }

  const info = airports[norm];
  if (info) {
    const city = lang === "th" ? info.th_city || info.th_name || info.city : info.city;
    return city && city.toUpperCase() !== norm ? `${city} (${norm})` : norm;
  }
  return norm;
}

export function scoreCatalogItem(
  item: CatalogItem,
  rawQuery: string,
  side: "orig" | "dest"
): number {
  if (item.side === "orig" && side !== "orig") return -1;
  const q = rawQuery.trim().toLowerCase();
  const codeL = (item.code || "").toLowerCase();
  const badgeL = (item.badge || "").toLowerCase();
  const thT = (item.th_title || "").toLowerCase();
  const enT = (item.en_title || "").toLowerCase();
  const qBlob = item.q || "";

  if (!q) {
    if (side === "orig") {
      if (item.kind === "origin_bkk") return 2000;
      if (item.code === "COUNTRY_TH") return 1900;
      if (["BKK", "DMK", "CNX", "HKT", "HDY", "KBV", "USM", "UTP"].includes(item.code)) {
        return 1600 + (item.pop || 0);
      }
      if (item.kind === "country" && (item.pop || 0) >= 180) {
        return 1200 + (item.pop || 0);
      }
      return -1;
    }
    if (item.kind === "country" && (item.pop || 0) >= 180) {
      return 1800 + (item.pop || 0);
    }
    if (item.kind === "metro") return 1500 + (item.pop || 0);
    if (
      item.kind === "airport" &&
      ["NRT", "KIX", "ICN", "TPE", "SIN", "HKG", "LHR", "FRA"].includes(item.code)
    ) {
      return 1300 + (item.pop || 0);
    }
    return -1;
  }

  let s = 0;
  if (badgeL === q || codeL === q || codeL === `country_${q}`) {
    s = item.kind === "country" ? 1200 : 1100;
  } else if (thT.startsWith(q) || enT.startsWith(q)) {
    s = item.kind === "country" ? 1050 : item.kind === "metro" ? 940 : 880;
  } else {
    const tokens = qBlob.split(/\s+/);
    let matchedWordPrefix = false;
    let matchedExactToken = false;
    for (const tk of tokens) {
      if (tk === q) {
        matchedExactToken = true;
        break;
      }
      if (tk.startsWith(q)) {
        matchedWordPrefix = true;
      }
    }
    if (matchedExactToken) {
      s = item.kind === "country" ? 1020 : item.kind === "metro" ? 910 : 820;
    } else if (matchedWordPrefix) {
      s = item.kind === "country" ? 970 : item.kind === "metro" ? 870 : 770;
    } else if (qBlob.includes(q)) {
      s = item.kind === "country" ? 900 : item.kind === "metro" ? 800 : 700;
    } else {
      return -1;
    }
  }
  return s + (item.pop || 0) * 0.25;
}

export function getCardAirportShortName(
  iata: string,
  airports: Record<string, AirportInfo>,
  lang: LangCode
): string {
  const code = (iata || "").trim().toUpperCase();
  const info = airports[code];
  if (lang === "th") {
    if (info?.th_airport_full) {
      return info.th_airport_full.replace(` (${code})`, "").trim();
    }
    if (info?.th_name) {
      return info.th_name.startsWith("สนามบิน") ? info.th_name : `สนามบิน${info.th_name}`;
    }
    if (info?.th_city) {
      return info.th_city.startsWith("สนามบิน") ? info.th_city : `สนามบิน${info.th_city}`;
    }
    if (info?.city) return `สนามบิน${info.city}`;
    return code;
  }
  return info?.name || info?.city || code;
}

export function getThaiCityName(
  iata: string,
  airports: Record<string, AirportInfo>,
  fallbackCity = ""
): string {
  const code = (iata || "").trim().toUpperCase();
  const info = airports[code];
  return info?.th_city || fallbackCity || info?.city || code;
}

export function resolveAirlineIata(
  airlineName: string,
  airlineIataMap: Record<string, string>
): string {
  const raw = (airlineName || "").trim();
  if (!raw || ["N/A", "NONE", "FAILED"].includes(raw.toUpperCase())) return "";
  const primary = raw.replace(/^out:\s*/i, "").split(/\s*[/,+]\s*/)[0].trim().toLowerCase();
  if (airlineIataMap[primary]) return airlineIataMap[primary];
  const keys = Object.keys(airlineIataMap).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (primary.includes(k)) return airlineIataMap[k];
  }
  return "";
}

export function formatFlightTime24h(rawTime: string): string {
  const txt = (rawTime || "").trim();
  if (!txt || ["N/A", "NONE", "-"].includes(txt.toUpperCase())) return "";
  const converted = txt.replace(
    /\b(\d{1,2}):(\d{2})\s*(AM|PM)(\+\d+)?\b/gi,
    (_m, hhStr, mmStr, ampm, plusDay = "") => {
      let hh = Number(hhStr);
      const mm = Number(mmStr);
      const upper = String(ampm).toUpperCase();
      if (upper === "AM") {
        hh = hh === 12 ? 0 : hh;
      } else {
        hh = hh === 12 ? 12 : hh + 12;
      }
      const suffix = plusDay ? ` (${plusDay})` : "";
      return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}${suffix}`;
    }
  );
  return converted.replace(/\s*[–—-]\s*/g, " – ").trim();
}

export function cleanAirlineDisplay(rawAirline: string): string {
  // Fixes concatenated airline labels like "THAIANA" or "ANAOperated by Air Japan"
  return (rawAirline || "")
    .replace(/THAIANA/g, "THAI / ANA")
    .replace(/([a-zA-Z])(Operated by)/g, "$1 ($2")
    .replace(/Operated by ([A-Za-z0-9 ]+)$/, "Operated by $1)")
    .trim();
}

export type { AirportCatalogBundle };
