export type LangCode = "th" | "en" | "de";

export type CurrencyCode = "THB" | "EUR" | "CHF" | "USD";

export type TripType = "One-way" | "Round-trip";

export type StopFilter =
  | "All Flights"
  | "Direct Flight Only (Nonstop)"
  | "Up to 1 Stop"
  | "Transit / Connecting Flights";

export type SmartPlusDays = 0 | 1 | 2 | 3;

export interface CatalogItem {
  code: string;
  badge: string;
  kind: "origin_bkk" | "country" | "metro" | "airport";
  side: "orig" | "both";
  th_title: string;
  th_sub: string;
  en_title: string;
  en_sub: string;
  th_sel: string;
  en_sel: string;
  count: number;
  pop: number;
  q: string;
}

export interface AirportInfo {
  iata: string;
  name: string;
  city: string;
  country_code: string;
  country_name: string;
  lat: number;
  lon: number;
  th_name?: string;
  th_city?: string;
  th_airport_full?: string;
}

export interface AirportCatalogBundle {
  catalog: CatalogItem[];
  macros: Record<string, string[]>;
  primaryHubs: Record<string, string[]>;
  airports: Record<string, AirportInfo>;
  airlineIataMap: Record<string, string>;
}

export interface RouteRowInput {
  id: number;
  origin: string;
  dest: string;
  originSubAirports?: string[];
  destSubAirports?: string[];
  /** Non-empty when user typed free text that wasn't matched to an item */
  originUnmatchedText?: string;
  destUnmatchedText?: string;
  depDate: string; // YYYY-MM-DD
  retDate: string; // YYYY-MM-DD
}

export interface RouteScanSpec {
  routeUid: string;
  rowId: number;
  origins: string[];
  destIata: string;
  depDate: string;
  retDate: string | null;
}

export interface SamePriceFlight {
  airline: string;
  times: string;
  origin: string;
  stopsLabel: string;
}

export type ResultStatus = "OK" | "No Direct Flight" | "No Flights" | "Failed";

export interface FlightResultItem {
  route_uid: string;
  status: ResultStatus;
  origin: string;
  dest_iata: string;
  city_name: string;
  airport_name: string;
  country_name: string;
  trip_type: TripType;
  stop_filter: StopFilter;
  stops_label: string;
  stops_count: number;
  dep_date: string;
  ret_date: string | null;
  day_offset: number;
  outbound_price: number;
  return_price: number;
  separate_total: number;
  bundled_price: number;
  reference_price: number | null;
  family_total_price: number | null;
  currency?: CurrencyCode;
  price_source:
    | "Aviasales API"
    | "Google Flights (Browser Run)"
    | "FareTarget Simulation"
    | "Cached";
  is_demo_data: boolean;
  outbound_airline: string;
  outbound_times: string;
  return_airline: string;
  return_times: string;
  bundled_airline: string;
  bundled_times: string;
  airline_summary: string;
  times_summary: string;
  same_price_count: number;
  same_price_flights: SamePriceFlight[];
  google_flights_url: string;
  skyscanner_url: string;
  aviasales_url: string;
  share_code: string;
  error?: string | null;
}

export type SearchTriggerSource = "manual" | "preset_chip" | "seo_route" | "blog_cta" | "retry";

export type SearchTypeEventType = "type_query" | "zero_match" | "select_item" | "preset_click";

export interface SearchTypeEventPayload {
  sessionId?: string;
  visitorId?: string;
  eventType: SearchTypeEventType;
  inputSlot: "orig" | "dest" | "preset";
  rawQuery?: string;
  matchedCount?: number;
  selectedCode?: string;
  selectedLabel?: string;
  lang?: LangCode;
  pagePath?: string;
}

export interface SearchRequestPayload {
  rows: RouteRowInput[];
  tripType: TripType;
  stopFilter: StopFilter;
  plusDays: SmartPlusDays;
  adults: number;
  children: number;
  currency: CurrencyCode;
  lang: LangCode;
  retryRouteUids?: string[];
  turnstileToken?: string;
  sessionId?: string;
  visitorId?: string;
  triggerSource?: SearchTriggerSource;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

export interface SearchResponsePayload {
  searchId: string;
  results: FlightResultItem[];
  lastUpdated: string;
  cacheHit: boolean;
  provider: "travelpayouts" | "demo";
  durationMs: number;
  truncatedTaskCount?: number;
  error?: string;
}

export interface RowValidationError {
  rowId: number;
  field: "origin" | "dest" | "depDate" | "retDate" | "subAirports" | "general";
  messageTh: string;
  messageEn: string;
  messageDe?: string;
}
