import { getCloudflareContext } from "@opennextjs/cloudflare";
import { sanitizeSlug } from "@/lib/blog-store";
import type {
  BlogFaqItem,
  BlogReferenceItem,
  InfographicSpec,
} from "@/lib/blog-types";
import {
  buildCleanSeoImageSlug,
  formatVisualDate,
  localizePlaceLabel,
  localizeStopsLabel,
  normalizeInfographicSpecForRender,
  type VisualLang,
} from "@/lib/blog-visual-labels";
import { saveBlogImageBuffer } from "@/lib/media-storage";
import {
  callGeminiGenerateContent,
  extractGeminiResponseText,
  resolveGeminiTextModels,
} from "@/lib/gemini-text";
import type {
  FlightBenchmarkSummary,
  ReferenceExtract,
} from "@/lib/research-fetcher";

export interface GeneratedDraftResult {
  slug: string;
  h1: string;
  meta_title: string;
  meta_description: string;
  og_title: string;
  og_description: string;
  excerpt: string;
  category: string;
  tags: string[];
  content_markdown: string;
  faqs_json: BlogFaqItem[];
  references_json: BlogReferenceItem[];
  cover_image_alt: string;
  cover_image_prompt: string;
  infographic_spec: InfographicSpec;
  cta_origin: string;
  cta_dest: string;
  cta_label: string;
  aiProviderMode: "gemini" | "local_synthesizer";
  modelUsed: string;
  mediaAnalyzedUrls: string[];
  admin_notes: string;
}

export interface GenerateCoverImageResult {
  generated: boolean;
  url?: string;
  storage?: "supabase" | "local";
  model?: string;
  error?: string;
}

export function isGeminiApiConfigured(): boolean {
  return Boolean((process.env.GEMINI_API_KEY || "").trim());
}

function getGeminiConfig() {
  return {
    apiKey: (process.env.GEMINI_API_KEY || "").trim(),
    textModel: resolveGeminiTextModels()[0],
    imageModel: (process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image").trim(),
  };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = (raw || "").trim();
  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(cleaned);
  const candidate = fencedMatch ? fencedMatch[1].trim() : cleaned;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
  }
  return JSON.parse(candidate) as Record<string, unknown>;
}

function normalizeInfographicSpec(
  raw: unknown,
  fallback: InfographicSpec,
  lang: VisualLang = "th"
): InfographicSpec {
  if (!raw || typeof raw !== "object") return normalizeInfographicSpecForRender(fallback, lang);
  const obj = raw as Record<string, unknown>;
  const template =
    obj.template === "airport_compare" ||
    obj.template === "fare_comparison" ||
    obj.template === "booking_checklist"
      ? obj.template
      : fallback.template;

  return normalizeInfographicSpecForRender(
    {
      template,
      eyebrow: String(obj.eyebrow || fallback.eyebrow).slice(0, 48),
      title: String(obj.title || fallback.title).slice(0, 96),
      subtitle: String(obj.subtitle || fallback.subtitle).slice(0, 110),
      altText: String(obj.altText || fallback.altText).slice(0, 180),
      verdictLabel: String(obj.verdictLabel || fallback.verdictLabel).slice(0, 96),
      footerNote: "faretarget.com",
      leftColumn:
        obj.leftColumn && typeof obj.leftColumn === "object"
          ? (obj.leftColumn as InfographicSpec["leftColumn"])
          : fallback.leftColumn,
      rightColumn:
        obj.rightColumn && typeof obj.rightColumn === "object"
          ? (obj.rightColumn as InfographicSpec["rightColumn"])
          : fallback.rightColumn,
      bars:
        Array.isArray(obj.bars) && obj.bars.length > 0
          ? (obj.bars as InfographicSpec["bars"])
          : fallback.bars,
      steps:
        Array.isArray(obj.steps) && obj.steps.length > 0
          ? (obj.steps as InfographicSpec["steps"])
          : fallback.steps,
    },
    lang
  );
}

function buildFallbackInfographic(params: {
  topic: string;
  category: string;
  lang?: VisualLang;
  benchmarks: FlightBenchmarkSummary;
}): InfographicSpec {
  const { benchmarks, category, topic } = params;
  const lang: VisualLang =
    params.lang === "en" ? "en" : params.lang === "de" ? "de" : "th";
  const offers = benchmarks.topOffers || [];
  const origName = localizePlaceLabel(benchmarks.origin, lang) || benchmarks.origin;
  const destName = localizePlaceLabel(benchmarks.dest, lang) || benchmarks.dest;
  const depDateHuman = formatVisualDate(benchmarks.depDate, lang);

  if (offers.length >= 2 && (category === "deals-tips" || offers.length >= 3)) {
    const bars = offers.slice(0, 4).map((o, idx) => {
      const oLabel = localizePlaceLabel(o.origin, lang, { includeCode: true });
      const dLabel = localizePlaceLabel(o.destIata, lang, { includeCode: true });
      const stopLabel = localizeStopsLabel(o.stops, lang);
      return {
        label: `${oLabel} → ${dLabel}`,
        sublabel: `${o.airline} • ${stopLabel}`,
        priceThb: Number(o.priceThb || 5900),
        highlight: idx === 0,
      };
    });
    const minP = Math.min(...bars.map((b) => b.priceThb));
    const maxP = Math.max(...bars.map((b) => b.priceThb));
    const diff = Math.max(0, maxP - minP);
    return normalizeInfographicSpecForRender(
      {
        template: "fare_comparison",
        eyebrow: "PRICE RADAR",
        title:
          lang === "en"
            ? `Flight Price Comparison: ${origName} → ${destName}`
            : `เทียบราคาตั๋ว ${origName} → ${destName}`,
        subtitle:
          lang === "de"
            ? `Günstigste Tarife rund um ${depDateHuman} (±3 Tage)`
            : lang === "en"
              ? `Lowest fares around ${depDateHuman} (±3 days)`
              : `สำรวจราคาเริ่มต้นช่วง ${depDateHuman} (±3 วัน)`,
        altText:
          lang === "de"
            ? `Flugpreisvergleich von ${origName} nach ${destName} ab ca. ${(minP >= 2500 ? Math.round(minP * 0.027) : minP).toLocaleString("de-DE")} EUR`
            : lang === "en"
              ? `Flight price comparison chart from ${origName} to ${destName} starting from ${minP.toLocaleString("en-US")} THB`
              : `อินโฟกราฟิกเปรียบเทียบราคาตั๋วเครื่องบิน ${origName} ไป ${destName} เริ่มต้น ${minP.toLocaleString("en-US")} บาท`,
        verdictLabel:
          lang === "de"
            ? diff > 0
              ? `Top-Option spart bis zu ${(diff >= 2500 ? Math.round(diff * 0.027) : Math.max(10, Math.round(diff * 0.027))).toLocaleString("de-DE")} EUR pro Person`
              : `Bestpreis ab ca. ${(minP >= 2500 ? Math.round(minP * 0.027) : minP).toLocaleString("de-DE")} EUR`
            : lang === "en"
              ? diff > 0
                ? `Top option saves up to ${diff.toLocaleString("en-US")} THB/pax`
                : `Best starting fare at ${minP.toLocaleString("en-US")} THB`
              : diff > 0
                ? `ตัวเลือกอันดับ 1 ประหยัดสูงสุด ${diff.toLocaleString("en-US")} บาท/ท่าน`
                : `ราคาเริ่มต้นคุ้มที่สุด ${minP.toLocaleString("en-US")} บาท`,
        footerNote: "faretarget.com",
        bars,
      },
      lang
    );
  }

  if (category === "airport-compare" || offers.length >= 2) {
    const first = offers[0];
    const second = offers[1];
    return normalizeInfographicSpecForRender(
      {
        template: "airport_compare",
        eyebrow: "ROUTE COMPARISON",
        title: topic.slice(0, 92),
        subtitle:
          lang === "de"
            ? `Flughäfen, Flugzeiten und Richtpreise im Vergleich (${depDateHuman})`
            : lang === "en"
              ? `Compare airports, transit times, and estimated fares (${depDateHuman})`
              : `เทียบจุดเด่น สนามบินต้นทาง-ปลายทาง และราคาประมาณการ (${depDateHuman})`,
        altText:
          lang === "de"
            ? `Routen- und Preisvergleichs-Infografik für ${origName} nach ${destName}`
            : lang === "en"
              ? `Flight route comparison infographic for ${origName} to ${destName}`
              : `อินโฟกราฟิกเปรียบเทียบทางเลือกการบิน ${origName} ไป ${destName}`,
        verdictLabel: first?.priceThb
          ? lang === "de"
            ? `Aktueller Bestpreis: ${localizePlaceLabel(first.origin, lang)} → ${localizePlaceLabel(first.destIata, lang, { includeCode: true })} ca. ${(first.priceThb >= 2500 ? Math.round(first.priceThb * 0.027) : first.priceThb).toLocaleString("de-DE")} EUR`
            : lang === "en"
              ? `Best value right now: ${localizePlaceLabel(first.origin, lang)} → ${localizePlaceLabel(first.destIata, lang, { includeCode: true })} ~${first.priceThb.toLocaleString("en-US")} THB`
              : `คุ้มค่าสุดตอนนี้: ${localizePlaceLabel(first.origin, lang)} → ${localizePlaceLabel(first.destIata, lang, { includeCode: true })} ~${first.priceThb.toLocaleString("en-US")} บาท`
          : lang === "de"
            ? "Auf FareTarget 2 Routen gleichzeitig im ±3-Tage-Radar vergleichen"
            : lang === "en"
              ? "Scan 2 rows simultaneously on FareTarget for live fare gaps"
              : "สแกน 2 แถวพร้อมกันบน FareTarget เพื่อดูส่วนต่างเรียลไทม์",
        footerNote: "faretarget.com",
        leftColumn: {
          badge: "OPTION A • BEST VALUE",
          title: first
            ? `${localizePlaceLabel(first.origin, lang)} → ${localizePlaceLabel(first.destIata, lang, { includeCode: true })}`
            : lang === "en"
              ? "Bangkok → Main Hub"
              : "กรุงเทพฯ → ฮับหลัก",
          subtitle:
            first
              ? `${first.city} • ${first.airline}`
              : lang === "de"
                ? "Fokus auf den Bestpreis"
                : lang === "en"
                  ? "Lowest fare focus"
                  : "เน้นราคาประหยัดสุด",
          priceTag: first?.priceThb
            ? lang === "de"
              ? `ca. ${(first.priceThb >= 2500 ? Math.round(first.priceThb * 0.027) : first.priceThb).toLocaleString("de-DE")} EUR`
              : lang === "en"
                ? `~${first.priceThb.toLocaleString("en-US")} THB`
                : `~${first.priceThb.toLocaleString("en-US")} บาท`
            : lang === "de"
              ? "Bestpreis"
              : lang === "en"
                ? "Best Value"
                : "ประหยัดงบ",
          accentColor: "emerald",
          points:
            lang === "en"
              ? [
                  first ? `Flight type: ${localizeStopsLabel(first.stops, lang)}` : "Frequent Low-Cost flights available",
                  first ? `Schedule: ${first.times}` : "Ideal for ±3 days flexible scan",
                  "Include airport rail cost before booking",
                ]
              : [
                  first ? `ประเภทไฟล์ท: ${localizeStopsLabel(first.stops, lang)}` : "มีเที่ยวบิน Low-Cost ให้เลือกหลายรอบ",
                  first ? `เวลาเดินทาง: ${first.times}` : "เหมาะกับการขยับวันบิน ±3 วัน",
                  "เช็กค่ารถไฟเข้าเมืองรวมกับค่าตั๋วก่อนจอง",
                ],
        },
        rightColumn: {
          badge: "OPTION B • CONVENIENCE",
          title: second
            ? `${localizePlaceLabel(second.origin, lang)} → ${localizePlaceLabel(second.destIata, lang, { includeCode: true })}`
            : lang === "en"
              ? "Suvarnabhumi Direct"
              : "สุวรรณภูมิ บินตรง",
          subtitle:
            second
              ? `${second.city} • ${second.airline}`
              : lang === "de"
                ? "Full-Service & Komfort"
                : lang === "en"
                  ? "Full-Service & Convenience"
                  : "เน้นความสะดวกสบาย & Full-Service",
          priceTag: second?.priceThb
            ? lang === "de"
              ? `ca. ${(second.priceThb >= 2500 ? Math.round(second.priceThb * 0.027) : second.priceThb).toLocaleString("de-DE")} EUR`
              : lang === "en"
                ? `~${second.priceThb.toLocaleString("en-US")} THB`
                : `~${second.priceThb.toLocaleString("en-US")} บาท`
            : lang === "de"
              ? "Komfort"
              : lang === "en"
                ? "Convenient"
                : "เวลาสวย",
          accentColor: "blue",
          points:
            lang === "en"
              ? [
                  second ? `Flight type: ${localizeStopsLabel(second.stops, lang)}` : "Baggage and meals often included",
                  second ? `Schedule: ${second.times}` : "Fast city access on arrival",
                  "Compare bundled round-trip vs separate legs",
                ]
              : [
                  second ? `ประเภทไฟล์ท: ${localizeStopsLabel(second.stops, lang)}` : "มักรวมกระเป๋าโหลดและอาหารบนเครื่อง",
                  second ? `เวลาเดินทาง: ${second.times}` : "สนามบินเข้าเมืองไว ประหยัดเวลาวันแรก",
                  "แนะนำเทียบโปรไป-กลับรวม vs แยกขา",
                ],
        },
      },
      lang
    );
  }

  return normalizeInfographicSpecForRender(
    {
      template: "booking_checklist",
      eyebrow: "SMART CHECKLIST",
      title: topic.slice(0, 92),
      subtitle:
        lang === "de"
          ? "4-Schritte-Buchungsstrategie für maximale Ersparnis ab DACH"
          : lang === "en"
            ? "4-step smart flight booking strategy for maximum savings"
            : "สรุป 4 ขั้นตอนวางแผนจองตั๋วให้คุ้มค่าที่สุดสำหรับนักเดินทางไทย",
      altText:
        lang === "de"
          ? `4-Schritte Flugbuchungs-Checkliste für ${origName} nach ${destName}`
          : lang === "en"
            ? `4-step smart flight booking checklist infographic for ${origName} to ${destName}`
            : `อินโฟกราฟิก 4 ขั้นตอนสรุปทริคการจองตั๋ว ${origName} ไป ${destName}`,
      verdictLabel:
        lang === "de"
          ? "Alle 4 Punkte vor der Buchung auf Aviasales oder Google Flights prüfen"
          : lang === "en"
            ? "Verify all 4 steps before booking on Aviasales or Google Flights"
            : "เช็กครบ 4 ข้อ ก่อนกดปุ่มจองบน Aviasales หรือ Google Flights",
      footerNote: "faretarget.com",
      steps:
        lang === "de"
          ? [
              { title: "DACH-Hubs vergleichen", detail: "FRA, MUC, ZRH & VIE parallel scannen für versteckte Preisvorteile" },
              { title: "±3 Tage Flex-Scan nutzen", detail: "Abflüge unter der Woche sparen oft 15–35% gegenüber Wochenenden" },
              { title: "20–30 kg Gepäck einrechnen", detail: "Tarife inklusive Aufgabegepäck direkt mit Basistarifen vergleichen" },
              { title: "Umsteige- & Ankunftszeit prüfen", detail: "Rail&Fly-Anschlüsse und Expresszüge am Zielort einkalkulieren" },
            ]
          : lang === "en"
          ? [
              { title: "Compare BKK & DMK together", detail: "Scan multiple gateways to uncover hidden budget vs full-service gaps" },
              { title: "Enable ±3 days flex scan", detail: "Shifting off peak Fri–Sun departures often saves 15–35%" },
              { title: "Factor in 20 kg baggage", detail: "Add checked bag fees before comparing LCC against full-service" },
              { title: "Check airport rail timings", detail: "Ensure late arrivals still catch final express trains into town" },
            ]
          : [
              { title: "เทียบสุวรรณภูมิ (BKK) คู่ดอนเมือง (DMK)", detail: "เลือกหลายสนามบินพร้อมกัน เพื่อดูว่า Low-Cost หรือ Full-Service ถูกกว่า" },
              { title: "เปิดสแกนวันใกล้เคียง ±3 วัน", detail: "หลีกเลี่ยงวันศุกร์–อาทิตย์ ลดค่าตั๋วเฉลี่ยได้ 15–35%" },
              { title: "คำนวณค่าน้ำหนักกระเป๋า 20 กก.", detail: "บวกราคาจริงของ Low-Cost เทียบกับ Full-Service ก่อนตัดสินใจ" },
              { title: "เช็กข้อมูลอ้างอิงจากสนามบินปลายทาง", detail: "วางแผนเวลารถไฟเข้าเมืองและรอบไฟล์ทดึกให้ไม่ตกรถรอบสุดท้าย" },
            ],
    },
    lang
  );
}

function sourceKindLabel(kind: ReferenceExtract["sourceKind"]): string {
  if (kind === "youtube_video") return "วิดีโอ YouTube";
  if (kind === "tiktok_post") return "TikTok";
  if (kind === "facebook_post") return "Facebook";
  if (kind === "instagram_post") return "Instagram";
  return "เว็บอ้างอิง";
}

function synthesizeLocalDraft(params: {
  topic: string;
  targetSlug?: string;
  lang?: VisualLang;
  category: string;
  origin: string;
  dest: string;
  extraInstructions?: string;
  pastedSourceText?: string;
  extracts: ReferenceExtract[];
  benchmarks: FlightBenchmarkSummary;
}): GeneratedDraftResult {
  const {
    topic,
    targetSlug,
    category,
    origin,
    dest,
    extraInstructions,
    pastedSourceText,
    extracts,
    benchmarks,
  } = params;
  const lang: VisualLang =
    params.lang === "en" ? "en" : params.lang === "de" ? "de" : "th";
  const destCode = dest || benchmarks.routeGuide?.destCode || (lang === "de" ? "BKK" : "METRO_TYO");

  const cleanSlug =
    sanitizeSlug(targetSlug || "") ||
    sanitizeSlug(`${buildCleanSeoImageSlug(origin, destCode)}-${Date.now().toString(36).slice(-4)}`) ||
    `faretarget-guide-${Date.now().toString(36).slice(-4)}`;

  const h1 = topic.trim();
  const guide = benchmarks.routeGuide;
  const offers = benchmarks.topOffers;
  const origName = localizePlaceLabel(origin, lang) || origin;
  const destName = localizePlaceLabel(destCode, lang) || destCode;

  if (lang === "de") {
    const deRefs: BlogReferenceItem[] = extracts
      .filter((e) => e.sourceKind !== "blocked")
      .map((e) => ({
        title: e.authorName ? `${e.title} (${e.authorName})` : e.title || e.domain,
        url: e.url,
      }));
    if (deRefs.length === 0) {
      deRefs.push({
        title: "FareTarget Live Price Comparison Methodology",
        url: "https://faretarget.com/de/datenschutz",
      });
    }
    const approxMinEur =
      benchmarks.lowestPriceThb != null
        ? benchmarks.lowestPriceThb >= 2500
          ? Math.round(benchmarks.lowestPriceThb * 0.027)
          : Math.round(benchmarks.lowestPriceThb)
        : null;
    const lowestDeLine =
      approxMinEur != null
        ? `Im aktuellen Scan für **${origName} → ${destName}** (${benchmarks.surveyDateRange}) liegen die Tarife ab ca. **${approxMinEur.toLocaleString("de-DE")} EUR pro Person** (Hin- und Rückflug, inkl. Steuern/Gebühren).`
        : `Der gleichzeitige Vergleich mehrerer DACH-Abflughäfen auf der Strecke **${origName} → ${destName}** (${benchmarks.surveyDateRange}) macht den Preisunterschied zwischen Nonstop- und 1-Stopp-Verbindungen sowie Hinflug-, Rückflug- und Kombi-Tarifen transparent.`;

    const deOfferRows =
      offers.length > 0
        ? offers
            .slice(0, 4)
            .map((o) => {
              const pEur = o.bundledRoundTripPriceThb || o.priceThb || 0;
              const eurNum = pEur >= 2500 ? Math.round(pEur * 0.027) : Math.round(pEur);
              const fareStr = eurNum > 0 ? `ca. ${eurNum.toLocaleString("de-DE")} EUR` : "Live prüfen";
              return `| ${o.origin} → ${o.destIata} (${o.city}) | ${o.airline} (${localizeStopsLabel(o.stops, "de")}) | Hinflug & Rückflug auf Anfrage | ${fareStr} (${o.tripType === "One-way" ? "Hinflug Oneway" : "Hin- & Rückflug"}) | Aufgabegepäck je nach Tarif prüfen |`;
            })
            .join("\n")
        : `| ${origName} → ${destName} | Haupt-Airlines im Vergleich | Live prüfen | Richtpreis laut Radar | 20–30 kg Aufgabegepäck im Tarif prüfen |`;

    const deInfographic = buildFallbackInfographic({
      topic: h1,
      category,
      lang: "de",
      benchmarks,
    });
    const deTips =
      guide?.tipsDe && guide.tipsDe.length > 0
        ? guide.tipsDe.map((t) => `- ${t}`).join("\n")
        : `- Vergleiche Frankfurt (FRA), München (MUC), Zürich (ZRH) und Wien (VIE) im ±3-Tage-Flex-Scan.\n- Prüfe vor der Buchung, ob Aufgabegepäck (20–30 kg) und Rail&Fly enthalten sind.`;

    const deMarkdown = `## Kurzzusammenfassung & wichtigste Erkenntnisse (Executive Summary)

- **Analysierte Route:** ${origName} → ${destName} (${benchmarks.surveyDateRange})
- **Preis-Orientierung:** ${lowestDeLine}
- **Tarifstruktur:** Vergleiche neben dem Basistarif stets Kerosinzuschlag (YQ/YR), Flughafensteuern sowie Gebühren für 20–30 kg Aufgabegepäck.

> **Häufiger Irrtum (Myth Busting):** Direktflüge sind nicht automatisch teurer als Umsteigeverbindungen – wer Abflughäfen in DACH und ±3 Reisetage kombiniert, findet oft Nonstop-Aktionen auf dem gleichen Preisniveau.

## 1. Routenüberblick & beste Reisezeit ab DACH

${guide ? `- **Beste Monate für günstige Flüge:** ${guide.bestMonthsDe || guide.bestMonthsEn}\n- **Flugzeit (ca.):** ${guide.flightTimeStr}\n- **Wichtige Airlines:** ${guide.airlines.join(", ")}` : `Mit flexiblem Reisedatum und dem parallelen Scan mehrerer Abflughäfen im deutschsprachigen Raum lassen sich auf Langstrecken nach Asien häufig 15–30% sparen.`}

## 2. Preisvergleich nach Strecken & Tarifdetails

| Strecke (Abflug → Ziel) | Airline & Verbindung | Oneway-Optionen | Hin- und Rückflug | Steuern & Gepäck |
| --- | --- | --- | --- | --- |
${deOfferRows}

[ad]

## 3. Buchungs-Checkliste & Empfehlung

${deTips}
- Weiterführende Analysen findest du in unserem [Flug-Guide für DACH → Asien](/de/flights/frankfurt-bangkok) sowie in weiteren Ratgebern im [FareTarget Reise-Blog](/de/blog).

[scan origin="${origin}" dest="${destCode}" label="Live-Preise ${origName} → ${destName} (±3 Tage) scannen"]

## 4. Methodik & Datenbasis

Dieser Guide basiert auf gecachten und Live-Scan-Daten von FareTarget (${benchmarks.surveyDateRange}) sowie Referenzangaben der jeweiligen Airlines und Flughäfen. Preise können je nach Buchungsklasse und Saison dynamisch schwanken.`;

    const deMetaDesc = `${h1}: Flugpreise ${origName} → ${destName} im Check mit Tipps zu Reisezeit, Gepäck & ±3-Tage-Scan auf FareTarget.`.slice(0, 158);
    const deOgTitle = `${h1} — Preisvergleich & Buchungs-Tipps ${origName} → ${destName}`.slice(0, 88);
    const deOgDesc = `${deMetaDesc} Finde passende Abflüge ab Frankfurt, München, Zürich oder Wien in EUR & CHF.`.slice(0, 195);

    return {
      slug: cleanSlug,
      h1,
      meta_title: `${h1.slice(0, 44)} | FareTarget`,
      meta_description: deMetaDesc,
      og_title: deOgTitle,
      og_description: deOgDesc,
      excerpt: deMetaDesc,
      category,
      tags: [destCode, "Flugdeals", "Preisvergleich", "FareTarget"],
      content_markdown: deMarkdown,
      faqs_json: [
        {
          question: `Wann bucht man ${origName} → ${destName} am günstigsten?`,
          answer:
            guide?.bestMonthsDe ||
            "Ideal ist ein Buchungsvorlauf von 2–4 Monaten kombiniert mit dem ±3-Tage-Flex-Scan außerhalb deutscher Schulferien.",
        },
        {
          question: "Sind Flughafensteuern und Aufgabegepäck in den Richtpreisen enthalten?",
          answer:
            "Richtpreise zeigen den Endpreis pro Erwachsenen inklusive gesetzlicher Steuern; ob 20–30 kg Aufgabegepäck enthalten sind, hängt vom jeweiligen Tarif ab.",
        },
      ],
      references_json: deRefs,
      cover_image_alt: deInfographic.altText,
      cover_image_prompt: `Clean modern editorial travel photography representing flight routes from Europe DACH hubs to ${destCode}, vibrant dusk horizon above clouds and stylized aircraft wing silhouette, deep navy indigo and warm sunset glow, minimalist magazine style, strictly no text, no letters, no words, no watermarks`,
      infographic_spec: deInfographic,
      cta_origin: origin,
      cta_dest: destCode,
      cta_label: `Preise ${origName} → ${destName} scannen (±3 Tage)`,
      aiProviderMode: "local_synthesizer",
      modelUsed: "local-research-synthesizer",
      mediaAnalyzedUrls: [],
      admin_notes: `[Local Synthesizer Mode • DE] Entwurf basierend auf Reference URLs & FareTarget Benchmarks (GEMINI_API_KEY nicht konfiguriert).`,
    };
  }

  const fetchedRefs: BlogReferenceItem[] = extracts
    .filter((e) => e.sourceKind !== "blocked")
    .map((e) => ({
      title: e.authorName ? `${e.title} (${e.authorName})` : e.title || e.domain,
      url: e.url,
    }));
  if (fetchedRefs.length === 0) {
    fetchedRefs.push({
      title: "FareTarget Live Price Comparison Methodology",
      url: "https://faretarget.com/about",
    });
  }

  const directionDesc =
    benchmarks.tripType === "One-way"
      ? "ราคาเที่ยวเดียว (ขาไป)"
      : "ราคาไป-กลับ (ทั้งสองขา)";

  const lowestLine =
    benchmarks.lowestPriceThb != null
      ? `จากการสำรวจเส้นทาง **${origName} → ${destName}** (${benchmarks.surveyDateRange}) พบ${directionDesc}เริ่มต้นประมาณ **${benchmarks.lowestPriceThb.toLocaleString("en-US")} บาท/ท่าน** (${benchmarks.taxAndBaggageNote})`
      : `การวางแผนเปรียบเทียบหลายสนามบินพร้อมกันบนเส้นทาง **${origName} → ${destName}** (${benchmarks.surveyDateRange}) ช่วยให้เห็นโครงสร้างราคาเที่ยวเดียว (ขาไป/ขากลับ) และราคาไป-กลับ (ทั้งสองขา) ได้ชัดเจน`;

  const offerRows =
    offers.length > 0
      ? offers
          .slice(0, 4)
          .map((o) => {
            const outStr = o.outboundPriceThb
              ? `~${o.outboundPriceThb.toLocaleString("en-US")} บ. (เที่ยวเดียว ขาไป)`
              : "รออัปเดตสด";
            const retStr = o.returnPriceThb
              ? `~${o.returnPriceThb.toLocaleString("en-US")} บ. (เที่ยวเดียว ขากลับ)`
              : "-";
            const rtStr = o.bundledRoundTripPriceThb
              ? `~${o.bundledRoundTripPriceThb.toLocaleString("en-US")} บ. (ไป-กลับ ทั้งสองขา)`
              : o.priceThb
                ? `~${Number(o.priceThb).toLocaleString("en-US")} บ. (${o.tripType === "One-way" ? "เที่ยวเดียว ขาไป" : "ไป-กลับ ทั้งสองขา"})`
                : "เช็กราคาสด";
            return `| ${o.origin} → ${o.destIata} (${o.city}) | ${o.airline} (${o.stops}) | ${outStr} / ${retStr} | ${rtStr} | ${o.baggageNote} |`;
          })
          .join("\n")
      : `| ${origName} → ${destName} | สายการบินหลักเทียบกัน | รอตรวจตารางบินสด | ${guide?.avgRoundTripThb ? `~${guide.avgRoundTripThb.toLocaleString("en-US")} บ. (ไป-กลับ ทั้งสองขา ประมาณการรวมภาษีสนามบิน)` : "เช็กราคาสด"} | โปรดตรวจสิทธิ์โหลดกระเป๋า 20 กก. |`;

  const refNotes = extracts
    .filter((e) => e.fetched && e.excerpt)
    .slice(0, 3)
    .map(
      (e) =>
        `- **${sourceKindLabel(e.sourceKind)}** ([${e.title}](${e.url})): ${e.description || e.excerpt.slice(0, 220)}...`
    )
    .join("\n");

  const firstYoutube = extracts.find((e) => e.sourceKind === "youtube_video" && e.youtubeVideoId);
  const youtubeEmbed = firstYoutube?.youtubeVideoId
    ? `\n[youtube id="${firstYoutube.youtubeVideoId}" title="${firstYoutube.title.replace(/"/g, "")}"]\n`
    : "";

  const pastedBlock =
    pastedSourceText && pastedSourceText.trim()
      ? `\n> **ข้อมูลสรุปเพิ่มเติมจากแหล่งอ้างอิง:** ${pastedSourceText.trim().slice(0, 500)}\n`
      : "";

  const guideTipsSection =
    guide?.tipsTh && guide.tipsTh.length > 0
      ? guide.tipsTh.map((t) => `- ${t}`).join("\n")
      : "- เทียบราคาจากทั้งสุวรรณภูมิ (BKK) และดอนเมือง (DMK) พร้อมเปิดโหมดสแกน ±3 วัน\n- คำนวณเทียบราคาจองแบบไป-กลับทั้งสองขากับการแยกซื้อเที่ยวเดียวขาไป + ขากลับ (Split-Leg Comparison)";

  const contentMarkdown = `## สรุปผู้บริหาร (Executive Summary & Key Takeaways)

- **ขอบเขตเส้นทางที่วิเคราะห์:** ${origName} → ${destName} สำรวจข้อมูลช่วง ${benchmarks.surveyDateRange}
- **ระดับราคาอ้างอิง:** ${lowestLine}
- **ข้อสังเกตเชิงโครงสร้างราคา:** การเทียบราคาสุทธิควรแยกระหว่าง **ราคาฐานตั๋ว (Base Fare)**, **ค่าธรรมเนียมน้ำมันและประกันภัย (Fuel Surcharge: YQ/YR)**, และ **ภาษีสนามบิน (Airport Tax / PSC)** เพื่อประเมินความคุ้มค่าระหว่าง Low-Cost กับ Full-Service ได้แม่นยำ

## 1. ภาพรวมเส้นทางและโครงสร้างต้นทุนค่าตั๋ว

${guide ? `- **ช่วงเดือนที่คุ้มค่าที่สุด:** ${guide.bestMonthsTh}\n- **ระยะเวลาบินโดยประมาณ:** ${guide.flightTimeStr}\n- **สายการบินหลักในเส้นทาง:** ${guide.airlines.join(", ")}` : `การเลือกช่วงเวลาเดินทางและสนามบินต้นทางที่ยืดหยุ่นช่วยให้คุณประหยัดงบค่าตั๋วได้มากโดยไม่ต้องลดคุณภาพทริป`}
- **โครงสร้างราคา (Cost Anatomy):** ราคาที่แสดงบนระบบสแกนเป็นราคาสุทธิต่อ 1 ผู้ใหญ่ (รวมภาษีสนามบินแล้ว) โดยตั๋ว Full-Service มักรวมค่าธรรมเนียม YQ/YR และน้ำหนักกระเป๋าโหลดใต้เครื่องไว้ในก้อนเดียว ขณะที่สายการบิน Low-Cost แยกค่าสัมภาระโหลดและค่าเลือกที่นั่งออกจากราคาฐาน
${refNotes ? `\n${refNotes}` : ""}
${pastedBlock}
${extraInstructions ? `\n> **หมายเหตุเนื้อหาเฉพาะเรื่อง:** ${extraInstructions.trim()}` : ""}
${youtubeEmbed}
## 2. ตารางเปรียบเทียบราคาอ้างอิง แยกตามขาเดินทางและเงื่อนไขสัมภาระ

| เส้นทาง (ต้นทาง → ปลายทาง) | สายการบิน & รูปแบบ | เที่ยวเดียว (ขาไป) / เที่ยวเดียว (ขากลับ) | ไป-กลับ (ทั้งสองขา) | เงื่อนไขภาษีและสัมภาระ |
| --- | --- | --- | --- | --- |
${offerRows}

[ad]

## 3. กลยุทธ์สแกนราคาและเช็กลิสต์ก่อนกดจอง

${guideTipsSection}
- เปรียบเทียบราคาสุดท้ายบน **Aviasales** และ **Google Flights** พร้อมคำนวณค่าโหลดกระเป๋า 20 กก. เพิ่มเติมสำหรับตั๋ว Low-Cost ทุกครั้ง

[scan origin="${origin}" dest="${destCode}" label="สแกนเทียบราคาสด ${origName} → ${destName} (±3 วัน)"]

## 4. ระเบียบวิธีเก็บข้อมูลและขอบเขตข้อมูล (Methodology & Data Scope)

- **แหล่งข้อมูลอ้างอิง:** ระบบประมวลผลราคาตั๋วของ FareTarget (โหมด ${benchmarks.provider === "travelpayouts" ? "Travelpayouts Live Scan" : "Estimated Benchmark"})
- **ช่วงวันที่สำรวจ:** ${benchmarks.surveyDateRange}
- **หมายเหตุความผันผวนของราคา:** ${benchmarks.taxAndBaggageNote} ตัวเลขค่าธรรมเนียมที่ยังไม่มีประกาศทางการในอนาคตจะระบุว่า *"รอประกาศทางการ"* และราคาจริงอาจเปลี่ยนแปลงตามอัตราแลกเปลี่ยนและจำนวนที่นั่งว่าง ณ ขณะจอง`;

  const metaDescription = `${h1} สรุปวิจัยราคาตั๋ว ${origName} ไป ${destName} แยกขาไป-ขากลับ โครงสร้างภาษี/สัมภาระ และทริคสแกน ±3 วันจาก FareTarget`.slice(
    0,
    158
  );

  const ogTitleRaw = `${h1} — เทียบราคาและเช็กลิสต์ก่อนจอง ${origName} ไป ${destName}`;
  const ogTitle =
    ogTitleRaw.length >= 60
      ? ogTitleRaw.slice(0, 88).trim()
      : `${ogTitleRaw} | คู่มือสแกนตั๋ว FareTarget`.slice(0, 88).trim();
  const ogDescription = `${metaDescription} เจาะลึกจังหวะจอง ขั้นตอนเช็กค่าสัมภาระ และลิงก์สแกนราคาจริง ±3 วันบน FareTarget เพื่อลดต้นทุนการเดินทาง`.slice(
    0,
    195
  );

  const infographic_spec = buildFallbackInfographic({
    topic: h1,
    category,
    lang,
    benchmarks,
  });

  const faqs: BlogFaqItem[] = [
    {
      question: `ควรจองตั๋วเส้นทาง ${origName} ไป ${destName} ล่วงหน้ากี่วันดีที่สุด?`,
      answer:
        guide?.bestMonthsTh ||
        "แนะนำเริ่มสแกนราคาและวางแผนล่วงหน้าประมาณ 2–4 เดือน พร้อมใช้โหมด ±3 วันเพื่อเปรียบเทียบราคาทั้งเที่ยวเดียวขาไป ขากลับ และราคาไป-กลับ",
    },
    {
      question: "ราคาอ้างอิงในบทความรวมภาษีและกระเป๋าโหลดแล้วหรือยัง?",
      answer: benchmarks.taxAndBaggageNote,
    },
  ];

  const hasYoutube = extracts.some((e) => e.sourceKind === "youtube_video");
  const extraNote = hasYoutube
    ? " | ตรวจพบลิงก์ YouTube — เมื่อตั้งค่า GEMINI_API_KEY ระบบจะส่งวิดีโอให้ Gemini ฟังเสียงและสรุปข้อมูลจากคลิปให้อัตโนมัติ"
    : "";

  return {
    slug: cleanSlug,
    h1,
    meta_title: `${h1.slice(0, 44)} | FareTarget`,
    meta_description: metaDescription,
    og_title: ogTitle,
    og_description: ogDescription,
    excerpt: metaDescription,
    category,
    tags: [destCode, "เทคนิคจองตั๋ว", "เปรียบเทียบราคา", "FareTarget"],
    content_markdown: contentMarkdown,
    faqs_json: faqs,
    references_json: fetchedRefs,
    cover_image_alt: infographic_spec.altText,
    cover_image_prompt: `Clean modern editorial travel photography representing flight routes from Bangkok Thailand to ${destCode}, vibrant dusk horizon above clouds and stylized airport wing silhouette, deep navy indigo and warm sunset coral glow, minimalist magazine style, strictly no text, no letters, no words, no watermarks`,
    infographic_spec,
    cta_origin: origin,
    cta_dest: destCode,
    cta_label: `สแกนราคา ${origName} → ${destName} (±3 วัน)`,
    aiProviderMode: "local_synthesizer",
    modelUsed: "local-research-synthesizer",
    mediaAnalyzedUrls: [],
    admin_notes:
      `[Local Synthesizer Mode] ร่างจากข้อมูล Reference URL + Travelpayouts Scan (ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน .env.local)${extraNote}`,
  };
}

export async function generateBlogDraftPipeline(params: {
  topic: string;
  targetSlug?: string;
  lang?: VisualLang;
  category: string;
  origin: string;
  dest: string;
  extraInstructions?: string;
  pastedSourceText?: string;
  extracts: ReferenceExtract[];
  benchmarks: FlightBenchmarkSummary;
}): Promise<GeneratedDraftResult> {
  const { apiKey, textModel } = getGeminiConfig();
  const lang: VisualLang =
    params.lang === "en" ? "en" : params.lang === "de" ? "de" : "th";
  const fallback = synthesizeLocalDraft(params);

  if (!apiKey) {
    return fallback;
  }

  const refContext = params.extracts
    .map(
      (e, idx) =>
        `Reference #${idx + 1} [${sourceKindLabel(e.sourceKind)}]: ${e.title} (${e.url})\nAuthor: ${e.authorName || "-"}\nFetched: ${e.fetched}${e.error ? `\nNote: ${e.error}` : ""}\nSummary: ${e.description}\nHeadings: ${e.headings.join(" | ")}\nExtract: ${e.excerpt.slice(0, 1800)}`
    )
    .join("\n\n");

  const youtubeExtracts = params.extracts
    .filter((e) => e.sourceKind === "youtube_video" && Boolean(e.canonicalVideoUrl))
    .slice(0, 3);

  const youtubeParts = youtubeExtracts.map((yt) => ({
    fileData: {
      fileUri: yt.canonicalVideoUrl!,
      mimeType: "video/*",
    },
  }));

  const flightContext = JSON.stringify(
    {
      origin: params.benchmarks.origin,
      dest: params.benchmarks.dest,
      depDate: params.benchmarks.depDate,
      retDate: params.benchmarks.retDate,
      trip_type: params.benchmarks.tripType,
      direction_label: params.benchmarks.directionLabel,
      survey_date_range: params.benchmarks.surveyDateRange,
      tax_and_baggage_note: params.benchmarks.taxAndBaggageNote,
      provider: params.benchmarks.provider,
      lowestPriceThb: params.benchmarks.lowestPriceThb,
      topOffers: params.benchmarks.topOffers,
      routeGuide: params.benchmarks.routeGuide,
    },
    null,
    2
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const langLabel = lang === "en" ? "English" : lang === "de" ? "German (Deutsch)" : "Thai";
  const execSummaryTitle =
    lang === "de"
      ? "Kurzzusammenfassung & wichtigste Erkenntnisse (Executive Summary)"
      : lang === "en"
        ? "Executive Summary & Key Takeaways"
        : "สรุปผู้บริหาร (Executive Summary & Key Takeaways)";
  const methodologyTitle =
    lang === "de"
      ? "Methodik & Datenbasis"
      : lang === "en"
        ? "Methodology & Data Scope"
        : "ระเบียบวิธีเก็บข้อมูลและขอบเขตข้อมูล (Methodology & Data Scope)";
  const unannouncedLabel =
    lang === "de"
      ? "Noch nicht offiziell bekannt gegeben"
      : lang === "en"
        ? "Pending official announcement"
        : "รอประกาศทางการ";
  const audienceGuidance =
    lang === "de"
      ? "\n- Target DACH travelers (Germany, Austria, Switzerland): prioritize departure airports such as FRA, MUC, ZRH, VIE, quote fares naturally in EUR or CHF where appropriate, and include German internal links such as `/de/flights/frankfurt-bangkok`, `/de/blog`, `/de`."
      : "";

  const systemPrompt = `You are a Principal Aviation Market Analyst & Senior ${langLabel} Travel Research Editor writing authoritative, citation-worthy **Industry Research Briefs** for FareTarget (faretarget.com). Today is ${todayIso}.

Strictly follow EVERY rule below:
1. **Price Context Precision (MANDATORY):**
   - Whenever ANY ticket price appears in Executive Summary, prose, Markdown tables, or FAQs, you MUST explicitly label whether it is:
     - **ราคาเที่ยวเดียว (ขาไป)** / *one-way outbound* / *Hinflug (Oneway)*
     - **ราคาเที่ยวเดียว (ขากลับ)** / *one-way return* / *Rückflug (Oneway)*
     - **ราคาไป-กลับ (ทั้งสองขา)** / *round-trip (both ways)* / *Hin- und Rückflug*
   - Also explicitly include the tax/baggage scope (e.g., inklusive Flughafensteuern / 20–30 kg Aufgabegepäck separat bei Basistarifen) and the survey date scope (${params.benchmarks.surveyDateRange}). NEVER write a bare ambiguous price.
2. **Professional Research Structure (MANDATORY — No Generic Filler):**
   - Never repeat H1 inside \`content_markdown\` (use only \`## H2\` and \`### H3\`).
   - Open directly with **\`## ${execSummaryTitle}\`**: concise bullet summary with verified data suitable for media/public citation.
   - Include 2–3 deep-dive analytical \`## H2\` sections featuring concrete cost anatomy (**Base Fare vs. Fuel Surcharge YQ/YR vs. Airport Tax / PSC**), structured Markdown comparison tables comparing outbound/return/round-trip fares & airlines/airports, and actionable traveler decision scenarios.
   - Conclude with **\`## ${methodologyTitle}\`** explaining data sources, survey dates, baggage/tax baseline, and dynamic pricing caveats.
   - **REI / Runners Need Editorial Framework (MANDATORY):**
     - Target **>= 800 words** (use natural phrasing in ${langLabel}).
     - Open the Executive Summary with a **Problem-Outcome Executive Roadmap** clarifying who this guide is for and what decision it unlocks.
     - Use **3–8 clear user-intent \`## H2\` headings** and supporting **\`### H3\` benchmark buckets** (never skip straight from content to H3 before an H2).
     - Include **1–2 Myth-Busting callouts** formatted as Markdown blockquotes (e.g. \`> **${lang === "de" ? "Häufiger Irrtum (Myth Busting):" : lang === "en" ? "Myth Busting:" : "เข้าใจผิดกันบ่อย (Myth Busting):"}** ...\`) challenging a common booking myth with factual fare logic.
     - Include an **Actionable Pre-Booking Checklist** section with concise bullet points.
     - Include **>= 2 contextual internal links** in Markdown linking to relevant FareTarget pages (e.g. \`${lang === "de" ? "/de/flights/frankfurt-bangkok" : "/flights/bkk-tyo"}\`, \`${lang === "de" ? "/de/blog" : "/blog"}\`, \`/en/blog\`, or \`${lang === "de" ? "/de" : "/#search"}\`).${audienceGuidance}
     - Provide **>= 2 high-value FAQs** in the \`faqs\` JSON field (and optionally an \`## FAQ\` section).
   - Place \`[ad]\` once on its own line in the middle, and place exactly one \`[scan origin="..." dest="..." label="..."]\` CTA shortcode on its OWN standalone line with blank lines above and below (NEVER inline inside a sentence; use localized human-readable city/country names in \`label="..."\`, never raw codes like \`BKK,DMK\` or \`COUNTRY_JP\`).
   - If a public YouTube video is attached, summarize actionable facts accurately and include \`[youtube id="VIDEO_ID" title="..."]\` if relevant.
   - **Zero Raw Emojis Rule (STRICT):** NEVER emit Unicode emojis or pictographs anywhere in titles, headings, prose, FAQs, tags, or infographic fields.
3. **SEO & Separate Open Graph Metadata Rules:**
   - \`meta_title\`: ${lang === "th" ? "50-65 chars" : "50-60 chars"} ending cleanly with \`| FareTarget\`.
   - \`meta_description\`: 140–160 chars concise value proposition with primary search keyword.
   - \`og_title\`: **60–90 chars**, distinct from \`meta_title\` — write a curiosity/outcome-driven social headline tailored for Facebook/X feeds.
   - \`og_description\`: **100–200 chars**, distinct from \`meta_description\` — write an engaging 2-sentence social narrative teasing key fare/strategy insights.
4. **Anti-Hallucination & Grounded Verification:**
   - Ground facts strictly in Reference Extracts, attached YouTube video(s), \`pastedSourceText\`, FareTarget Benchmarks, and verified Google Search results.
   - If official figures for a future period (e.g., 2027 fuel surcharge / airport tax schedules) are not yet officially announced, explicitly write **"${unannouncedLabel}"** in tables/prose—NEVER fabricate or guess unannounced figures.
   - Populate authoritative E-E-A-T sources (e.g., IATA, CAAT / LBA / EASA, AOT / Fraport / Airport authorities, official airline fee schedules) in \`references\`.
5. **Output Format:** Output strictly a single JSON object matching \`requiredJsonShape\` — NO conversational commentary outside JSON.
6. \`cover_image_prompt\` MUST be in English, describing clean travel/aviation visual photography with NO text, NO words, NO letters.
7. \`infographic_spec\` & 3 Visual Concept Briefs: \`infographic_spec\` MUST use natural localized ${langLabel} city/country names (NEVER raw codes like \`BKK,DMK\`, \`COUNTRY_JP\`, \`METRO_TYO\`), set \`eyebrow\` cleanly, set \`footerNote\` to \`"faretarget.com"\`, and in \`infographic_briefs\` provide 3 short 1200x630 visual concept specs using the FareTarget palette (#0a192f Deep Navy, #36ce66 Bright Emerald, #e6f7ed Soft Tint, zero emojis): Comparison Grid, Decision Flowchart, and Checklist Card.`;

  const userPrompt = JSON.stringify({
    task: `Research and draft 1 citation-worthy ${langLabel} Industry Research Brief + InfographicSpec for Admin Review Queue`,
    topic: params.topic,
    preferredSlug: params.targetSlug || fallback.slug,
    category: params.category,
    origin: params.origin,
    dest: params.dest || fallback.cta_dest,
    extraInstructions: params.extraInstructions || "",
    pastedSourceText: (params.pastedSourceText || "").slice(0, 4500),
    references: refContext || "No external URL fetched — use Google Search Grounding for authoritative E-E-A-T citations",
    flightBenchmarks: flightContext,
    requiredJsonShape: {
      slug: "english-kebab-case-slug",
      h1: "Research-grade headline (20-85 chars)",
      meta_title: "SEO title 50-65 chars | FareTarget",
      meta_description: "Action-oriented SEO meta description 140-160 chars",
      og_title: "Distinct social feed curiosity hook 60-90 chars (separate from meta_title)",
      og_description: "Distinct 2-sentence social share teaser 100-200 chars (separate from meta_description)",
      excerpt: "2-sentence Executive Summary preview",
      infographic_briefs: [
        "1. Comparison Grid (1200x630, #0a192f/#36ce66/#e6f7ed): ...",
        "2. Decision Flowchart (1200x630, #0a192f/#36ce66/#e6f7ed): ...",
        "3. Checklist Card (1200x630, #0a192f/#36ce66/#e6f7ed): ...",
      ],
      tags: ["3 to 5 concise tags"],
      content_markdown:
        "Full Industry Research Markdown starting with ## สรุปผู้บริหาร (Executive Summary & Key Takeaways), deep-dive cost tables with explicit one-way/round-trip labels, [ad], standalone [scan ...], and ## ระเบียบวิธีเก็บข้อมูลและขอบเขตข้อมูล (Methodology & Data Scope)",
      cover_image_alt: "Descriptive SEO alt text >= 25 chars",
      cover_image_prompt: "English image generation prompt, strictly no text/letters",
      cta_origin: params.origin,
      cta_dest: params.dest || fallback.cta_dest,
      cta_label: "Localized CTA button label",
      faqs: [{ question: "...", answer: "..." }],
      references: [
        {
          title: "Authoritative source title (e.g., IATA / CAAT / AOT / Official Airline Notice)",
          url: "https://...",
        },
      ],
      infographic_spec: {
        template: "airport_compare | fare_comparison | booking_checklist",
        eyebrow: "SHORT UPPERCASE TAG",
        title: "Concise infographic title",
        subtitle: "1 short subtitle with trip-type context",
        altText: "Descriptive alt text for the infographic PNG",
        verdictLabel: "Bottom takeaway banner line",
        footerNote: "faretarget.com",
        leftColumn: {
          badge: "OPTION A",
          title: "...",
          subtitle: "...",
          priceTag: "~X,XXX ฿",
          accentColor: "emerald | blue | coral",
          points: ["short point 1", "short point 2", "short point 3"],
        },
        rightColumn: {
          badge: "OPTION B",
          title: "...",
          subtitle: "...",
          priceTag: "~X,XXX ฿",
          accentColor: "blue | emerald | coral",
          points: ["short point 1", "short point 2", "short point 3"],
        },
        bars: [{ label: "ดอนเมือง (DMK) → โตเกียว นาริตะ (NRT)", sublabel: "AirAsia X • บินตรง", priceThb: 6500, highlight: true }],
        steps: [{ title: "Step title", detail: "Short detail" }],
      },
    },
  });

  const invokeGeminiText = async (
    parts: Array<Record<string, unknown>>,
    timeoutMs: number,
    withSearchGrounding = true
  ) => {
    const reqBody: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.35,
        ...(!withSearchGrounding ? { responseMimeType: "application/json" } : {}),
      },
    };
    if (withSearchGrounding) {
      reqBody.tools = [{ google_search: {} }];
    }
    return callGeminiGenerateContent({
      apiKey,
      payload: reqBody,
      timeoutMs,
    });
  };

  let mediaAnalyzedUrls = youtubeExtracts
    .map((y) => y.canonicalVideoUrl || "")
    .filter(Boolean);
  let videoFallbackNote = "";
  let groundingUsed = false;

  let aiResp = await invokeGeminiText(
    [...youtubeParts, { text: userPrompt }],
    youtubeParts.length > 0 ? 75_000 : 45_000,
    youtubeParts.length === 0
  );

  // If Google Search Grounding + multimodal failed or search failed, retry cleanly without search tool
  if (!aiResp.ok) {
    if (youtubeParts.length > 0) {
      mediaAnalyzedUrls = [];
      videoFallbackNote =
        " (หมายเหตุ: วิดีโอ YouTube ที่แนบอาจถูกตั้งค่าจำกัดสิทธิ์จึงสรุปจากคำอธิบายแทน)";
    }
    aiResp = await invokeGeminiText([{ text: userPrompt }], 45_000, false);
  } else if (youtubeParts.length === 0) {
    groundingUsed = true;
  }

  if (!aiResp.ok || !aiResp.data) {
    throw new Error(aiResp.error || `Gemini Text API error (${aiResp.status})`);
  }

  let usedModelName = aiResp.model || textModel;
  let data = aiResp.data;
  let rawJsonText = extractGeminiResponseText(data);
  let parsed: Record<string, unknown>;
  try {
    parsed = extractJsonObject(rawJsonText);
  } catch {
    // Fallback cleanly to strict JSON mode without google_search if grounded call wrapped prose unexpectedly
    groundingUsed = false;
    const retryResp = await invokeGeminiText([{ text: userPrompt }], 45_000, false);
    if (!retryResp.ok || !retryResp.data) {
      throw new Error(retryResp.error || `Gemini Text API error (${retryResp.status})`);
    }
    usedModelName = retryResp.model || usedModelName;
    data = retryResp.data;
    rawJsonText = extractGeminiResponseText(data);
    parsed = extractJsonObject(rawJsonText);
  }

  const groundingSources: BlogReferenceItem[] = (
    data.candidates?.[0]?.groundingMetadata?.groundingChunks || []
  )
    .map((c) => ({
      title: String(c.web?.title || "").trim(),
      url: String(c.web?.uri || "").trim(),
    }))
    .filter((s) => /^https?:\/\//i.test(s.url))
    .map((s) => ({
      title: s.title || s.url,
      url: s.url,
    }))
    .slice(0, 6);

  const parsedRefs: BlogReferenceItem[] = Array.isArray(parsed.references)
    ? parsed.references
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
        .map((r) => ({
          title: String(r.title || "").trim(),
          url: String(r.url || "").trim(),
        }))
        .filter((r) => /^https?:\/\//i.test(r.url))
        .map((r) => ({ title: r.title || r.url, url: r.url }))
    : [];

  const mergedRefs: BlogReferenceItem[] = [];
  const seenRefUrls = new Set<string>();
  for (const item of [...fallback.references_json, ...parsedRefs, ...groundingSources]) {
    const normUrl = item.url.trim().replace(/\/+$/, "").toLowerCase();
    if (!normUrl || seenRefUrls.has(normUrl)) continue;
    seenRefUrls.add(normUrl);
    mergedRefs.push({ title: item.title || item.url, url: item.url.trim() });
  }

  // Enhance cover_image_prompt using Stock Photo inspiration from Pexels & Getty Images via Gemini Search Grounding
  const rawCoverPrompt = String(parsed.cover_image_prompt || fallback.cover_image_prompt);
  const stockInspired = await buildStockInspiredImagePrompt({
    apiKey,
    textModel,
    topic: params.topic,
    dest: params.dest || fallback.cta_dest,
    basePrompt: rawCoverPrompt,
  });

  const faqsRaw = Array.isArray(parsed.faqs) ? parsed.faqs : fallback.faqs_json;
  const faqsClean: BlogFaqItem[] = faqsRaw
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === "object"))
    .map((f) => ({
      question: String(f.question || "").trim(),
      answer: String(f.answer || "").trim(),
    }))
    .filter((f) => f.question && f.answer)
    .slice(0, 5);

  const tagsClean = Array.isArray(parsed.tags)
    ? parsed.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
    : fallback.tags;

  const coverAlt =
    String(parsed.cover_image_alt || "").trim() || fallback.cover_image_alt;

  const rawOgTitle = String(parsed.og_title || fallback.og_title).trim().slice(0, 95);
  const rawOgDescription = String(parsed.og_description || fallback.og_description)
    .trim()
    .slice(0, 210);
  const infographicBriefs = Array.isArray(parsed.infographic_briefs)
    ? (parsed.infographic_briefs as unknown[])
        .map((item) => String(item || "").trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];

  return {
    slug: sanitizeSlug(String(parsed.slug || "")) || fallback.slug,
    h1: String(parsed.h1 || fallback.h1).trim(),
    meta_title: String(parsed.meta_title || fallback.meta_title).trim().slice(0, 80),
    meta_description: String(parsed.meta_description || fallback.meta_description).trim().slice(0, 165),
    og_title: rawOgTitle,
    og_description: rawOgDescription,
    excerpt: String(parsed.excerpt || fallback.excerpt).trim(),
    category: params.category || fallback.category,
    tags: tagsClean.length > 0 ? tagsClean : fallback.tags,
    content_markdown: String(parsed.content_markdown || fallback.content_markdown).trim(),
    faqs_json: faqsClean.length > 0 ? faqsClean : fallback.faqs_json,
    references_json: mergedRefs.length > 0 ? mergedRefs : fallback.references_json,
    cover_image_alt: coverAlt,
    cover_image_prompt: stockInspired.prompt,
    infographic_spec: normalizeInfographicSpec(parsed.infographic_spec, fallback.infographic_spec, lang),
    cta_origin: String(parsed.cta_origin || fallback.cta_origin).trim(),
    cta_dest: String(parsed.cta_dest || fallback.cta_dest).trim(),
    cta_label: String(parsed.cta_label || fallback.cta_label).trim(),
    aiProviderMode: "gemini",
    modelUsed: usedModelName,
    mediaAnalyzedUrls,
    admin_notes: `สร้างดราฟต์วิจัยโดย Google Gemini (${usedModelName}${groundingUsed ? " + Search Grounding" : ""}) + Reference URL (${params.extracts.filter((e) => e.fetched).length}/${params.extracts.length} แหล่ง${mediaAnalyzedUrls.length > 0 ? `, ดูคลิป YouTube ${mediaAnalyzedUrls.length} คลิป` : ""}) + ราคาอ้างอิง ${params.benchmarks.provider}${videoFallbackNote}${stockInspired.referenceUrls.length > 0 ? ` + Stock Photo Ref (${stockInspired.referenceUrls.join(", ")})` : ""}${infographicBriefs.length > 0 ? ` | Infographic Specs: ${infographicBriefs.join(" / ")}` : ""} — กรุณาตรวจความถูกต้องก่อน Approve & Publish`,
  };
}

/**
 * Searches pexels.com and gettyimages.com via Gemini Google Search Grounding
 * to extract real editorial photography composition, lighting, and framing,
 * then writes a clean, watermark-free 16:9 Nano Banana image prompt.
 */
async function buildStockInspiredImagePrompt(params: {
  apiKey: string;
  textModel: string;
  topic: string;
  dest: string;
  basePrompt: string;
}): Promise<{ prompt: string; referenceUrls: string[] }> {
  try {
    const queryPrompt = `Search for high-quality travel or aviation photography on site:pexels.com OR site:gettyimages.com related to: "${params.topic}" (destination: "${params.dest || "travel"}").

Using the visual composition, camera angle, natural lighting, colors, and atmosphere of the best stock photo results you find, write ONE detailed English image generation prompt for Gemini Image (Nano Banana) in a 16:9 wide landscape editorial travel photography style.

Rules:
- Take inspiration ONLY from the composition, lighting, lens style, and scenery — do NOT copy any watermarks, logos, or overlaid text.
- End with: "Wide 16:9 editorial travel photography, crisp natural lighting, DSLR quality, strictly NO text, NO words, NO letters, NO logos, NO watermarks."
- Return ONLY the final English prompt text (40-90 words), no markdown or extra commentary.`;

    const aiResp = await callGeminiGenerateContent({
      apiKey: params.apiKey,
      timeoutMs: 12_000,
      payload: {
        contents: [{ role: "user", parts: [{ text: queryPrompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.35 },
      },
    });

    if (!aiResp.ok || !aiResp.data) {
      return { prompt: params.basePrompt, referenceUrls: [] };
    }

    const data = aiResp.data;

    const cand = data.candidates?.[0];
    const text = cand?.content?.parts?.map((p) => p.text || "").join(" ").trim() || "";
    const referenceUrls = (cand?.groundingMetadata?.groundingChunks || [])
      .map((c) => (c.web?.uri || "").trim())
      .filter((u) => u.includes("pexels.com") || u.includes("gettyimages.com"))
      .slice(0, 3);

    if (text.length >= 30) {
      return { prompt: text, referenceUrls };
    }
    return { prompt: params.basePrompt, referenceUrls };
  } catch {
    return { prompt: params.basePrompt, referenceUrls: [] };
  }
}

const FLUX_IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";

function clampFluxDimension(value: number | undefined, fallback: number): number {
  const n = typeof value === "number" && Number.isFinite(value) ? value : fallback;
  const clamped = Math.max(256, Math.min(2048, n));
  return Math.round(clamped / 8) * 8;
}

function detectImageMimeFromBytes(bytes: Uint8Array): "image/png" | "image/jpeg" {
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  return "image/jpeg";
}

export async function generateCoverImageWithGemini(params: {
  prompt: string;
  slugPrefix: string;
  width?: number;
  height?: number;
}): Promise<GenerateCoverImageResult> {
  const width = clampFluxDimension(params.width, 1200);
  const height = clampFluxDimension(params.height, 630);
  const steps = 4;

  const aspectDesc =
    width === height
      ? "Square 1:1 editorial travel photography, crisp natural lighting, DSLR quality, clean centered composition"
      : width > height
        ? "Wide 16:9 editorial travel photography, crisp natural lighting, DSLR quality, clean composition"
        : "Vertical editorial travel photography, crisp natural lighting, DSLR quality, clean composition";

  const finalPrompt = `${params.prompt}. ${aspectDesc}, strictly NO text, NO words, NO letters, NO numbers, NO logos, NO watermark.`;

  try {
    let base64Image = "";

    // Mode 1: Cloudflare Workers AI Binding (Production)
    let aiBinding:
      | { run: (model: string, input: Record<string, unknown>) => Promise<unknown> }
      | undefined;
    try {
      const cfCtx = await getCloudflareContext({ async: true });
      aiBinding = (cfCtx?.env as { AI?: typeof aiBinding } | undefined)?.AI;
    } catch {
      aiBinding = undefined;
    }

    if (aiBinding) {
      const aiRes = (await aiBinding.run(FLUX_IMAGE_MODEL, {
        prompt: finalPrompt,
        steps,
      })) as { image?: string };
      base64Image = (aiRes?.image || "").trim();
      if (!base64Image) {
        return {
          generated: false,
          model: FLUX_IMAGE_MODEL,
          error: "Cloudflare Workers AI binding returned empty image",
        };
      }
    }

    // Mode 2: Localhost REST API fallback
    if (!base64Image) {
      const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
      const apiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
      if (!accountId || !apiToken) {
        return {
          generated: false,
          model: FLUX_IMAGE_MODEL,
          error:
            "ไม่พบ Cloudflare Workers AI binding (บน Localhost กรุณาตั้งค่า CLOUDFLARE_ACCOUNT_ID และ CLOUDFLARE_API_TOKEN ใน .env.local)",
        };
      }

      const resp = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${FLUX_IMAGE_MODEL}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiToken}`,
          },
          body: JSON.stringify({
            prompt: finalPrompt,
            steps,
          }),
          signal: AbortSignal.timeout(45_000),
        }
      );

      if (!resp.ok) {
        const errTxt = await resp.text();
        return {
          generated: false,
          model: FLUX_IMAGE_MODEL,
          error: `Cloudflare Workers AI (${resp.status}): ${errTxt.slice(0, 180)}`,
        };
      }

      const json = (await resp.json()) as {
        success?: boolean;
        result?: { image?: string };
        errors?: Array<{ message?: string }>;
      };
      base64Image = (json.result?.image || "").trim();
      if (!base64Image) {
        const msg = json.errors?.[0]?.message || "Cloudflare Workers AI returned no image";
        return {
          generated: false,
          model: FLUX_IMAGE_MODEL,
          error: msg,
        };
      }
    }

    const cleanB64 = base64Image.replace(/^data:image\/[a-z+]+;base64,/i, "");
    const bytes = Uint8Array.from(Buffer.from(cleanB64, "base64"));
    const mimeType = detectImageMimeFromBytes(bytes);

    const cleanPrefix = sanitizeSlug(
      (params.slugPrefix || "faretarget-guide").replace(/country_|metro_|bkk-dmk-/gi, "")
    ) || "faretarget-guide";

    const saved = await saveBlogImageBuffer({
      bytes,
      mimeType,
      slugPrefix: `${cleanPrefix}-cover`,
    });

    return {
      generated: true,
      url: saved.url,
      storage: saved.storage,
      model: FLUX_IMAGE_MODEL,
    };
  } catch (err) {
    return {
      generated: false,
      model: FLUX_IMAGE_MODEL,
      error: err instanceof Error ? err.message : "Cloudflare Workers AI image request failed",
    };
  }
}
