import {
  getDefaultSubAirports,
  getMacroHubs,
  MAX_API_SUBREQUESTS,
  MAX_DEST_AIRPORTS,
  MAX_ROUTE_ROWS,
} from "./catalog";
import type {
  AirportInfo,
  RouteRowInput,
  RouteScanSpec,
  RowValidationError,
  SmartPlusDays,
  TripType,
} from "./types";

export function getBangkokTodayIso(): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(now); // YYYY-MM-DD
}

export function addDaysIso(isoDate: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || "").trim());
  if (!m) return isoDate;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isValidIsoDate(isoDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate || "")) return false;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function expandOriginsForRow(
  row: RouteRowInput,
  macros: Record<string, string[]>,
  primaryHubs: Record<string, string[]>
): string[] {
  const raw = (row.origin || "").trim().toUpperCase();
  const hubs = getMacroHubs(raw, macros);
  if (hubs.length > 0) {
    if (Array.isArray(row.originSubAirports)) {
      return row.originSubAirports.filter((c) => hubs.includes(c));
    }
    return getDefaultSubAirports(raw, "orig", macros, primaryHubs);
  }
  return raw
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z]{3}$/.test(s));
}

export function expandDestsForRow(
  row: RouteRowInput,
  macros: Record<string, string[]>,
  primaryHubs: Record<string, string[]>
): string[] {
  const raw = (row.dest || "").trim().toUpperCase();
  if (!raw) return [];
  const hubs = getMacroHubs(raw, macros);
  if (hubs.length > 0) {
    if (Array.isArray(row.destSubAirports)) {
      return row.destSubAirports.filter((c) => hubs.includes(c));
    }
    return getDefaultSubAirports(raw, "dest", macros, primaryHubs);
  }
  return raw
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z]{3}$/.test(s));
}

export function validateSearchRows(
  rows: RouteRowInput[],
  tripType: TripType,
  plusDays: SmartPlusDays,
  macros: Record<string, string[]>,
  primaryHubs: Record<string, string[]>,
  airports: Record<string, AirportInfo>
): { errors: RowValidationError[]; specs: RouteScanSpec[]; totalTasks: number } {
  const errors: RowValidationError[] = [];
  const specs: RouteScanSpec[] = [];
  const seenKeys = new Set<string>();
  const todayBkk = getBangkokTodayIso();

  const slice = rows.slice(0, MAX_ROUTE_ROWS);
  if (slice.length === 0) {
    errors.push({
      rowId: 1,
      field: "general",
      messageTh: "กรุณาเพิ่มอย่างน้อย 1 เส้นทางเพื่อค้นหา",
      messageEn: "Please add at least 1 flight route.",
      messageDe: "Bitte mindestens 1 Flugstrecke hinzufügen.",
    });
    return { errors, specs, totalTasks: 0 };
  }

  for (let i = 0; i < slice.length; i++) {
    const row = slice[i];
    const rid = row.id;

    if (row.originUnmatchedText && row.originUnmatchedText.trim()) {
      errors.push({
        rowId: rid,
        field: "origin",
        messageTh: `ไม่พบต้นทาง "${row.originUnmatchedText.trim()}" กรุณาเลือกจากรายการ`,
        messageEn: `Origin "${row.originUnmatchedText.trim()}" not found — please pick from the dropdown.`,
        messageDe: `Abflughafen „${row.originUnmatchedText.trim()}“ nicht gefunden — bitte aus der Liste wählen.`,
      });
      continue;
    }

    if (row.destUnmatchedText && row.destUnmatchedText.trim()) {
      errors.push({
        rowId: rid,
        field: "dest",
        messageTh: `ไม่พบปลายทาง "${row.destUnmatchedText.trim()}" กรุณาเลือกจากรายการ`,
        messageEn: `Destination "${row.destUnmatchedText.trim()}" not found — please pick from the dropdown.`,
        messageDe: `Reiseziel „${row.destUnmatchedText.trim()}“ nicht gefunden — bitte aus der Liste wählen.`,
      });
      continue;
    }

    if (!row.dest || !row.dest.trim()) {
      errors.push({
        rowId: rid,
        field: "dest",
        messageTh: "โปรดเลือกปลายทาง",
        messageEn: "Please select a destination",
        messageDe: "Bitte ein Reiseziel auswählen",
      });
      continue;
    }

    const origList = expandOriginsForRow(row, macros, primaryHubs);
    const destList = expandDestsForRow(row, macros, primaryHubs);

    if (origList.length === 0) {
      errors.push({
        rowId: rid,
        field: "subAirports",
        messageTh: "กรุณาเลือกสนามบินต้นทางอย่างน้อย 1 แห่ง",
        messageEn: "Please select at least 1 origin airport.",
        messageDe: "Bitte mindestens 1 Abflughafen auswählen.",
      });
      continue;
    }

    if (destList.length === 0) {
      errors.push({
        rowId: rid,
        field: "subAirports",
        messageTh: "กรุณาเลือกสนามบินปลายทางอย่างน้อย 1 แห่ง",
        messageEn: "Please select at least 1 destination airport.",
        messageDe: "Bitte mindestens 1 Zielflughafen auswählen.",
      });
      continue;
    }

    // Check unknown single IATA
    const badOrig = origList.find((c) => !airports[c]);
    if (badOrig) {
      errors.push({
        rowId: rid,
        field: "origin",
        messageTh: `ไม่พบรหัสสนามบินต้นทาง ${badOrig}`,
        messageEn: `Unknown origin airport code ${badOrig}`,
        messageDe: `Unbekannter Abflughafen-Code ${badOrig}`,
      });
      continue;
    }
    const badDest = destList.find((c) => !airports[c]);
    if (badDest) {
      errors.push({
        rowId: rid,
        field: "dest",
        messageTh: `ไม่พบรหัสสนามบินปลายทาง ${badDest}`,
        messageEn: `Unknown destination airport code ${badDest}`,
        messageDe: `Unbekannter Zielflughafen-Code ${badDest}`,
      });
      continue;
    }

    // Check same origin and destination (when all destinations equal all origins)
    const remainingPairs = destList.filter((d) => origList.some((o) => o !== d));
    if (remainingPairs.length === 0) {
      errors.push({
        rowId: rid,
        field: "dest",
        messageTh: "สนามบินต้นทางและปลายทางต้องไม่ซ้ำกัน",
        messageEn: "Origin and destination airports cannot be the same.",
        messageDe: "Abflug- und Zielflughafen dürfen nicht identisch sein.",
      });
      continue;
    }

    if (!isValidIsoDate(row.depDate) || row.depDate < todayBkk) {
      errors.push({
        rowId: rid,
        field: "depDate",
        messageTh: "วันออกเดินทางต้องไม่เป็นวันที่ผ่านมาแล้ว",
        messageEn: "Departure date cannot be in the past.",
        messageDe: "Das Abflugdatum darf nicht in der Vergangenheit liegen.",
      });
      continue;
    }

    if (tripType === "Round-trip") {
      if (!isValidIsoDate(row.retDate) || row.retDate < row.depDate) {
        errors.push({
          rowId: rid,
          field: "retDate",
          messageTh: "วันเดินทางกลับต้องอยู่หลังหรือตรงกับวันออกเดินทาง",
          messageEn: "Return date must be on or after departure date.",
          messageDe: "Das Rückflugdatum muss nach oder am Abflugdatum liegen.",
        });
        continue;
      }
    }

    for (const destIata of remainingPairs) {
      const effectiveOrigins = origList.filter((o) => o !== destIata);
      const dedupKey = `${effectiveOrigins.join(",")}->${destIata}:${row.depDate}:${
        tripType === "Round-trip" ? row.retDate : ""
      }`;
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);
      specs.push({
        routeUid: `r${i + 1}_${destIata}_${row.depDate}`,
        rowId: rid,
        origins: effectiveOrigins,
        destIata,
        depDate: row.depDate,
        retDate: tripType === "Round-trip" ? row.retDate : null,
      });
    }
  }

  const dayCount = Number(plusDays) + 1;
  const totalTasks = specs.length * dayCount;

  // Compute adaptive subrequest count so Cloudflare Free Plan (50 fetch/request) is always respected
  let estimatedApiCalls = 0;
  const dayCountExact = Number(plusDays) + 1;
  let exactAll = 0;
  let exactMerged = 0;
  let monthlyMerged = 0;

  for (const spec of specs) {
    const normOrigins = spec.origins.map((o) => o.trim().toUpperCase());
    const mergedCount =
      normOrigins.includes("BKK") && normOrigins.includes("DMK")
        ? normOrigins.length - 1
        : normOrigins.length;
    exactAll += normOrigins.length * dayCountExact;
    exactMerged += mergedCount * dayCountExact;

    const monthPairs = new Set<string>();
    for (let off = 0; off <= plusDays; off++) {
      const dDepM = addDaysIso(spec.depDate, off).slice(0, 7);
      const dRetM =
        tripType === "Round-trip" && spec.retDate
          ? addDaysIso(spec.retDate, off).slice(0, 7)
          : "";
      monthPairs.add(`${dDepM}|${dRetM}`);
    }
    monthlyMerged += mergedCount * monthPairs.size;
  }

  estimatedApiCalls =
    exactAll <= MAX_API_SUBREQUESTS
      ? exactAll
      : exactMerged <= MAX_API_SUBREQUESTS
        ? exactMerged
        : monthlyMerged;

  if (errors.length === 0 && specs.length > MAX_DEST_AIRPORTS) {
    errors.push({
      rowId: slice[0].id,
      field: "general",
      messageTh: `จำนวนสนามบินปลายทางรวมสูงเกินไป (${specs.length} สนามบิน) กรุณาเลือกสนามบินย่อยรวมกันไม่เกิน ${MAX_DEST_AIRPORTS} แห่ง/ครั้ง`,
      messageEn: `Too many destination airports selected (${specs.length}). Please select at most ${MAX_DEST_AIRPORTS} destination airports per search.`,
    });
  } else if (errors.length === 0 && estimatedApiCalls > MAX_API_SUBREQUESTS) {
    errors.push({
      rowId: slice[0].id,
      field: "general",
      messageTh: `จำนวนสนามบินต้นทาง/ปลายทางรวมเกินโควตาคำขอต่อครั้ง (ประมาณ ${estimatedApiCalls} คำขอ) กรุณาลดจำนวนสนามบินย่อยลงเล็กน้อย`,
      messageEn: `Combined origin/destination request volume too large (${estimatedApiCalls} calls). Please reduce sub-airports slightly.`,
    });
  }

  return { errors, specs, totalTasks };
}
