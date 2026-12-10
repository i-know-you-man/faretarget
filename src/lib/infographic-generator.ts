import type {
  InfographicCompareColumn,
  InfographicSpec,
} from "@/lib/blog-types";
import {
  normalizeInfographicSpecForRender,
  splitRouteArrowParts,
  type VisualLang,
} from "@/lib/blog-visual-labels";

function fitRouteArrowSvgParts(
  origin: string,
  dest: string,
  maxChars: number
): { origin: string; dest: string } {
  let o = origin.trim();
  let d = dest.trim();
  if (o.length + 3 + d.length <= maxChars) {
    return { origin: o, dest: d };
  }
  // Drop parenthetical airport codes first so both city names and arrow stay intact
  o = o.replace(/\s*\([A-Z]{3}\)\s*$/i, "").trim();
  if (o.length + 3 + d.length <= maxChars) {
    return { origin: o, dest: d };
  }
  d = d.replace(/\s*\([A-Z]{3}\)\s*$/i, "").trim();
  if (o.length + 3 + d.length <= maxChars) {
    return { origin: o, dest: d };
  }
  const half = Math.max(8, Math.floor((maxChars - 3) / 2));
  return {
    origin: o.length > half ? `${o.slice(0, half - 1).trim()}…` : o,
    dest: d.length > half ? `${d.slice(0, half - 1).trim()}…` : d,
  };
}

function escXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLineSmart(text: string, maxChars: number): string[] {
  const clean = String(text || "").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const out: string[] = [];
  let remaining = clean;
  while (remaining.length > maxChars && out.length < 3) {
    let splitIdx = remaining.lastIndexOf(" ", maxChars);
    if (splitIdx < Math.floor(maxChars * 0.45)) {
      splitIdx = maxChars;
    }
    out.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining) {
    out.push(
      out.length >= 3 && remaining.length > maxChars
        ? `${remaining.slice(0, maxChars - 1)}…`
        : remaining
    );
  }
  return out;
}

function truncateClean(text: string, maxChars: number): string {
  const clean = String(text || "").trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(4, maxChars - 1)).trim()}…`;
}

function accentHex(accent?: "blue" | "emerald" | "coral"): {
  stroke: string;
  badgeBg: string;
  badgeText: string;
  priceColor: string;
} {
  if (accent === "emerald") {
    return {
      stroke: "#36CE66",
      badgeBg: "rgba(54,206,102,0.16)",
      badgeText: "#86EFAC",
      priceColor: "#36CE66",
    };
  }
  if (accent === "coral") {
    return {
      stroke: "#FF7043",
      badgeBg: "rgba(255,112,67,0.18)",
      badgeText: "#FDBA74",
      priceColor: "#FF8A65",
    };
  }
  return {
    stroke: "#64748B",
    badgeBg: "rgba(148,163,184,0.16)",
    badgeText: "#E2E8F0",
    priceColor: "#FFFFFF",
  };
}

function renderCompareColumnSvg(
  col: InfographicCompareColumn,
  x: number,
  y: number,
  w: number,
  h: number
): string {
  const acc = accentHex(col.accentColor);
  const bullets = (col.points || []).slice(0, 4);
  let cursorY = y + 178;
  const bulletSvg = bullets
    .map((pt) => {
      const lines = wrapLineSmart(pt, 40).slice(0, 2);
      const rendered = lines
        .map(
          (ln, i) =>
            `<text x="${x + 48}" y="${cursorY + i * 25}" font-size="19" font-weight="500" fill="#E2E8F0">${escXml(ln)}</text>`
        )
        .join("");
      const dot = `<circle cx="${x + 30}" cy="${cursorY - 6}" r="4.5" fill="${acc.stroke}"/>`;
      cursorY += Math.max(38, lines.length * 25 + 12);
      return `${dot}${rendered}`;
    })
    .join("");

  return `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="rgba(255,255,255,0.04)" stroke="${acc.stroke}" stroke-width="1.8"/>
    <rect x="${x + 24}" y="${y + 20}" width="214" height="30" rx="15" fill="${acc.badgeBg}"/>
    <text x="${x + 38}" y="${y + 40}" font-size="14" font-weight="800" fill="${acc.badgeText}">${escXml(truncateClean(col.badge, 26))}</text>
    <text x="${x + w - 24}" y="${y + 46}" text-anchor="end" font-size="26" font-weight="800" fill="${acc.priceColor}">${escXml(truncateClean(col.priceTag, 20))}</text>
    <text x="${x + 24}" y="${y + 92}" font-size="28" font-weight="800" fill="#FFFFFF">${escXml(truncateClean(col.title, 30))}</text>
    <text x="${x + 24}" y="${y + 122}" font-size="18" font-weight="500" fill="#CBD5E1">${escXml(truncateClean(col.subtitle, 48))}</text>
    <line x1="${x + 24}" y1="${y + 142}" x2="${x + w - 24}" y2="${y + 142}" stroke="rgba(255,255,255,0.1)" stroke-width="1.2"/>
    ${bulletSvg}
  `;
}

export function buildInfographicSvg(rawSpec: InfographicSpec, lang: VisualLang = "th"): string {
  const spec = normalizeInfographicSpecForRender(rawSpec, lang);
  const fontStack = `'Noto Sans Thai', 'Prompt', 'Leelawadee UI', 'Segoe UI', sans-serif`;
  const titleLines = wrapLineSmart(spec.title, 52).slice(0, 2);

  let bodySvg = "";
  if (spec.template === "fare_comparison" && Array.isArray(spec.bars) && spec.bars.length > 0) {
    const bars = spec.bars.slice(0, 4);
    const maxPrice = Math.max(1000, ...bars.map((b) => Number(b.priceThb || 0)));
    const startY = 204;
    const rowGap = 86;

    bodySvg = bars
      .map((bar, idx) => {
        const y = startY + idx * rowGap;
        const isBest = idx === 0 || Boolean(bar.highlight);
        const barAreaX = 526;
        const barAreaMaxW = 398;
        const ratio = Math.max(0.18, Math.min(1, Number(bar.priceThb || 0) / maxPrice));
        const barW = Math.round(barAreaMaxW * ratio);
        const fill = isBest ? "#36CE66" : "#64748B";
        const rowBg = isBest ? "rgba(54,206,102,0.12)" : "rgba(255,255,255,0.04)";
        const border = isBest ? "#36CE66" : "rgba(148,163,184,0.22)";
        const bestLabel = lang === "en" ? "Best Deal" : lang === "de" ? "Bestpreis" : "ถูกที่สุด";
        const rawPriceNum = Number(bar.priceThb || 0);
        const priceNum = rawPriceNum.toLocaleString("en-US");
        const dePriceNum = (rawPriceNum >= 2500 ? Math.round(rawPriceNum * 0.027) : rawPriceNum).toLocaleString("de-DE");
        const priceLabel =
          lang === "en"
            ? `${priceNum} THB`
            : lang === "de"
              ? `${dePriceNum} €`
              : `${priceNum} บาท`;
        const arrowParts = splitRouteArrowParts(bar.label);
        const fittedParts = arrowParts
          ? fitRouteArrowSvgParts(arrowParts.origin, arrowParts.dest, isBest ? 31 : 40)
          : null;
        const routeFontSize =
          fittedParts && fittedParts.origin.length + fittedParts.dest.length > 24 ? 18 : 20;
        const routeLabelSvg = fittedParts
          ? `<text x="88" y="${y + 31}" font-size="${routeFontSize}" font-weight="800" fill="#FFFFFF">${escXml(fittedParts.origin)}<tspan fill="#36CE66" font-family="'Segoe UI Symbol', 'Noto Sans Symbols 2', 'DejaVu Sans', Arial, sans-serif" font-weight="800"> &#8594; </tspan>${escXml(fittedParts.dest)}</text>`
          : `<text x="88" y="${y + 31}" font-size="20" font-weight="800" fill="#FFFFFF">${escXml(truncateClean(bar.label, isBest ? 30 : 38))}</text>`;

        return `
          <rect x="64" y="${y}" width="1072" height="72" rx="16" fill="${rowBg}" stroke="${border}" stroke-width="${isBest ? "1.8" : "1.2"}"/>
          ${routeLabelSvg}
          <text x="88" y="${y + 56}" font-size="16" font-weight="500" fill="#CBD5E1">${escXml(truncateClean(bar.sublabel, 48))}</text>
          ${
            isBest
              ? `<rect x="424" y="${y + 23}" width="84" height="26" rx="13" fill="#36CE66"/>
                 <text x="466" y="${y + 41}" text-anchor="middle" font-size="13" font-weight="800" fill="#0A192F">${escXml(bestLabel)}</text>`
              : ""
          }
          <rect x="${barAreaX}" y="${y + 23}" width="${barAreaMaxW}" height="26" rx="13" fill="rgba(255,255,255,0.07)"/>
          <rect x="${barAreaX}" y="${y + 23}" width="${barW}" height="26" rx="13" fill="${fill}"/>
          <text x="1114" y="${y + 44}" text-anchor="end" font-size="25" font-weight="800" fill="${isBest ? "#36CE66" : "#FFFFFF"}">${escXml(priceLabel)}</text>
        `;
      })
      .join("");
  } else if (spec.template === "booking_checklist" && Array.isArray(spec.steps) && spec.steps.length > 0) {
    const steps = spec.steps.slice(0, 4);
    bodySvg = steps
      .map((step, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = col === 0 ? 64 : 614;
        const y = row === 0 ? 204 : 386;
        const w = 522;
        const h = 166;
        const detailLines = wrapLineSmart(step.detail, 42).slice(0, 2);

        return `
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="rgba(255,255,255,0.04)" stroke="rgba(54,206,102,0.45)" stroke-width="1.5"/>
          <rect x="${x + 22}" y="${y + 20}" width="42" height="42" rx="12" fill="#36CE66"/>
          <text x="${x + 43}" y="${y + 49}" text-anchor="middle" font-size="20" font-weight="800" fill="#0A192F">0${idx + 1}</text>
          <text x="${x + 78}" y="${y + 48}" font-size="21" font-weight="800" fill="#FFFFFF">${escXml(truncateClean(step.title, 34))}</text>
          ${detailLines
            .map(
              (ln, i) =>
                `<text x="${x + 24}" y="${y + 96 + i * 26}" font-size="18" font-weight="500" fill="#CBD5E1">${escXml(ln)}</text>`
            )
            .join("")}
        `;
      })
      .join("");
  } else {
    const left: InfographicCompareColumn = spec.leftColumn || {
      badge: "OPTION A",
      title: lang === "en" ? "Budget Gateway" : lang === "de" ? "Preis-Tipp" : "เส้นทางประหยัด",
      subtitle: lang === "en" ? "Low-Cost & Flexible Dates" : lang === "de" ? "Günstig & flexibel fliegen" : "เน้นราคาประหยัดสุด",
      priceTag: lang === "en" ? "Best Value" : lang === "de" ? "Bestpreis" : "คุ้มค่า",
      accentColor: "emerald",
      points:
        lang === "de"
          ? [
              "Abflüge ab FRA, MUC, ZRH & VIE vergleichen",
              "Flexible ±3 Tage rund ums Wunschdatum prüfen",
              "Endpreis inkl. 20 kg Aufgabegepäck checken",
            ]
          : lang === "en"
            ? [
                "Compare BKK & DMK departures together",
                "Check ±3 days around your target date",
                "Compare total fare with 20 kg baggage",
              ]
            : [
                "เทียบราคาเริ่มต้นจากสุวรรณภูมิและดอนเมือง",
                "เช็กวันเดินทางใกล้เคียง ±3 วัน",
                "คำนวณรวมน้ำหนักกระเป๋าก่อนจอง",
              ],
    };
    const right: InfographicCompareColumn = spec.rightColumn || {
      badge: "OPTION B",
      title: lang === "en" ? "Full-Service Gateway" : lang === "de" ? "Komfort & Nonstop" : "เส้นทางสะดวกสบาย",
      subtitle:
        lang === "en"
          ? "Includes Baggage & Fast Access"
          : lang === "de"
            ? "Inkl. Gepäck & optimaler Zeiten"
            : "เน้นความสะดวกสบาย & Full-Service",
      priceTag: lang === "en" ? "All-Inclusive" : lang === "de" ? "Komplett" : "ครบจบ",
      accentColor: "blue",
      points:
        lang === "de"
          ? [
              "Aufgabegepäck & Verpflegung inklusive",
              "Hin-&-Rückflug-Kombi vs. Einzeltickets prüfen",
              "Kürzere Transferzeit am Zielflughafen nutzen",
            ]
          : lang === "en"
            ? [
                "Checked baggage & inflight meals included",
                "Compare bundled round-trip vs separate legs",
                "Save transfer time into city center",
              ]
            : [
                "รวมโหลดสัมภาระและอาหารบนเครื่อง",
                "เทียบราคาโปรไป-กลับในบุ๊กกิ้งเดียว",
                "ลดเวลาและค่ารถไฟเข้าเมืองปลายทาง",
              ],
    };
    bodySvg =
      renderCompareColumnSvg(left, 64, 204, 520, 352) +
      renderCompareColumnSvg(right, 616, 204, 520, 352);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" style="font-family: ${fontStack};">
  <defs>
    <linearGradient id="ftBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="60%" stop-color="#0D223D"/>
      <stop offset="100%" stop-color="#081526"/>
    </linearGradient>
    <radialGradient id="ftGlowA" cx="12%" cy="14%" r="48%">
      <stop offset="0%" stop-color="#0284C7" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#0284C7" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ftGlowB" cx="88%" cy="14%" r="48%">
      <stop offset="0%" stop-color="#36CE66" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#36CE66" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ftLogoRing" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FFFFFF" stop-opacity="0.96"/>
      <stop offset="1" stop-color="#36CE66" stop-opacity="0.96"/>
    </linearGradient>
  </defs>

  <rect width="1200" height="675" fill="url(#ftBg)"/>
  <rect width="1200" height="675" fill="url(#ftGlowA)"/>
  <rect width="1200" height="675" fill="url(#ftGlowB)"/>

  <!-- Exact Homepage FareTarget Logo Mark -->
  <g transform="translate(64, 34)">
    <g transform="scale(1.02)">
      <circle cx="20" cy="20" r="17" fill="rgba(255,255,255,0.12)" stroke="url(#ftLogoRing)" stroke-width="1.9"/>
      <path d="M10.5 29.5C12.5 27.5 14.2 25.5 16.5 23.2" stroke="#36CE66" stroke-width="2" stroke-linecap="round" stroke-dasharray="2.4 2.4"/>
      <g transform="translate(2 -2) rotate(45 20 20)">
        <path d="M20 9.5C21.2 9.5 21.8 11 21.8 13V17.4L29 21.8C29.4 22.1 29.5 22.8 29.1 23.2C28.8 23.5 28.4 23.5 28 23.4L21.8 21.3V26L24.4 27.8V29.3L20 28.2L15.6 29.3V27.8L18.2 26V21.3L12 23.4C11.6 23.5 11.2 23.5 10.9 23.2C10.5 22.8 10.6 22.1 11 21.8L18.2 17.4V13C18.2 11 18.8 9.5 20 9.5Z" fill="#FFFFFF"/>
      </g>
    </g>
    <text x="54" y="28" font-size="22" font-weight="400" letter-spacing="3.5" fill="#FFFFFF">FARE<tspan font-weight="800" fill="#36CE66">TARGET</tspan></text>
  </g>

  <!-- Right Frosted Glass Eyebrow Pill -->
  <rect x="920" y="34" width="216" height="36" rx="18" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="1.2"/>
  <text x="1028" y="57" text-anchor="middle" font-size="13" font-weight="800" letter-spacing="1.4" fill="#E2E8F0">${escXml(truncateClean(spec.eyebrow, 24))}</text>

  <!-- Title & Subtitle -->
  ${titleLines
    .map(
      (ln, idx) =>
        `<text x="64" y="${116 + idx * 42}" font-size="34" font-weight="800" fill="#FFFFFF">${escXml(ln)}</text>`
    )
    .join("")}
  <text x="64" y="${titleLines.length > 1 ? 186 : 154}" font-size="19" font-weight="500" fill="#CBD5E1">${escXml(truncateClean(spec.subtitle, 88))}</text>

  <!-- Template Body -->
  ${bodySvg}

  <!-- Verdict Banner & Clean faretarget.com Footer -->
  <rect x="64" y="582" width="1072" height="58" rx="15" fill="rgba(54,206,102,0.12)" stroke="rgba(54,206,102,0.45)" stroke-width="1.5"/>
  <circle cx="96" cy="611" r="12" fill="rgba(54,206,102,0.2)" stroke="#36CE66" stroke-width="1.6"/>
  <path d="M90.5 611 L94.5 615 L102 607" stroke="#36CE66" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <text x="118" y="618" font-size="20" font-weight="800" fill="#FFFFFF">${escXml(truncateClean(spec.verdictLabel, 76))}</text>
  <text x="1114" y="617" text-anchor="end" font-size="16" font-weight="700" fill="#94A3B8">faretarget.com</text>
</svg>`;
}
