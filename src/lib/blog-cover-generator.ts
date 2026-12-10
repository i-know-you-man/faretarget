import {
  localizePlaceLabel,
  normalizeVisualLang,
  sanitizeVisualCopy,
  stripVisualEmojis,
  type VisualLang,
} from "@/lib/blog-visual-labels";

export interface BlogCoverSvgInput {
  h1: string;
  category?: string;
  lang?: VisualLang;
  ctaOrigin?: string;
  ctaDest?: string;
  priceHintThb?: number | null;
}

function escXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapCoverHeadline(text: string, maxChars: number, maxLines: number): string[] {
  const clean = stripVisualEmojis(text || "").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const out: string[] = [];
  let remaining = clean;
  while (remaining.length > maxChars && out.length < maxLines - 1) {
    let splitIdx = remaining.lastIndexOf(" ", maxChars);
    if (splitIdx < Math.floor(maxChars * 0.45)) {
      splitIdx = maxChars;
    }
    out.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining) {
    out.push(
      remaining.length > maxChars ? `${remaining.slice(0, maxChars - 1)}…` : remaining
    );
  }
  return out;
}

function getCoverCategoryBadge(category: string | undefined, lang: VisualLang): string {
  const c = (category || "").trim().toLowerCase();
  if (c === "airport-compare") return "AIRPORT GUIDE";
  if (c === "deals-tips") return lang === "en" ? "FARE STRATEGY" : lang === "de" ? "PREIS-RADAR" : "PRICE RADAR";
  if (c === "news") return "TRAVEL UPDATE";
  return lang === "de" ? "ROUTEN-GUIDE" : "ROUTE GUIDE";
}

/**
 * Exact Homepage FareTarget SVG logo mark (emerald ring + dashed contrail + white 45deg plane + two-tone wordmark)
 */
export function buildBrandLogoSvgGroup(x: number, y: number): string {
  return `
  <g transform="translate(${x}, ${y})">
    <defs>
      <linearGradient id="ftCoverLogoRing" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop stop-color="#FFFFFF" stop-opacity="0.96"/>
        <stop offset="1" stop-color="#36CE66" stop-opacity="0.96"/>
      </linearGradient>
    </defs>
    <g transform="scale(1.1)">
      <circle cx="20" cy="20" r="17" fill="rgba(255,255,255,0.12)" stroke="url(#ftCoverLogoRing)" stroke-width="2"/>
      <path d="M10.5 29.5C12.5 27.5 14.2 25.5 16.5 23.2" stroke="#36CE66" stroke-width="2" stroke-linecap="round" stroke-dasharray="2.4 2.4"/>
      <g transform="translate(2 -2) rotate(45 20 20)">
        <path d="M20 9.5C21.2 9.5 21.8 11 21.8 13V17.4L29 21.8C29.4 22.1 29.5 22.8 29.1 23.2C28.8 23.5 28.4 23.5 28 23.4L21.8 21.3V26L24.4 27.8V29.3L20 28.2L15.6 29.3V27.8L18.2 26V21.3L12 23.4C11.6 23.5 11.2 23.5 10.9 23.2C10.5 22.8 10.6 22.1 11 21.8L18.2 17.4V13C18.2 11 18.8 9.5 20 9.5Z" fill="#FFFFFF"/>
      </g>
    </g>
    <text x="58" y="30" font-size="24" font-weight="400" letter-spacing="3.5" fill="#FFFFFF">FARE<tspan font-weight="800" fill="#36CE66">TARGET</tspan></text>
  </g>`;
}

export function buildBlogCoverSvg(input: BlogCoverSvgInput): string {
  const lang: VisualLang = normalizeVisualLang(input.lang);
  const fontStack = `'Noto Sans Thai', 'Prompt', 'Leelawadee UI', 'Segoe UI', sans-serif`;

  const headline = sanitizeVisualCopy(input.h1 || "FareTarget Travel Guide", lang);
  const lines = wrapCoverHeadline(headline, lang === "th" ? 30 : 34, 3);
  const badgeText = getCoverCategoryBadge(input.category, lang);

  const originName = localizePlaceLabel(input.ctaOrigin || "BKK,DMK", lang);
  const destName = localizePlaceLabel(input.ctaDest || "", lang);
  const routeLabel =
    originName && destName
      ? `${originName} → ${destName}`
      : lang === "de"
        ? "Multi-City Flugpreis-Vergleich"
        : lang === "en"
          ? "Multi-City Smart Fare Comparison"
          : "เรดาร์เทียบราคาตั๋วเครื่องบินหลายเมือง";

  const priceHintApproxEur =
    typeof input.priceHintThb === "number" && input.priceHintThb > 0
      ? input.priceHintThb >= 2500
        ? Math.round(input.priceHintThb * 0.027)
        : Math.round(input.priceHintThb)
      : null;

  const priceText =
    typeof input.priceHintThb === "number" && input.priceHintThb > 0
      ? lang === "de"
        ? `Ab ca. ${(priceHintApproxEur || 0).toLocaleString("de-DE")} €`
        : lang === "en"
          ? `From ${input.priceHintThb.toLocaleString("en-US")} THB`
          : `เริ่มต้น ~${input.priceHintThb.toLocaleString("en-US")} บาท`
      : lang === "de"
        ? "±3 Tage Flex-Scan"
        : lang === "en"
          ? "±3 Days Flex Scan"
          : "สแกนส่วนต่าง ±3 วัน";

  const titleStartY = lines.length === 1 ? 268 : lines.length === 2 ? 236 : 210;
  const lineSpacing = 62;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" style="font-family: ${fontStack};">
  <defs>
    <linearGradient id="covBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="55%" stop-color="#0D223D"/>
      <stop offset="100%" stop-color="#071324"/>
    </linearGradient>
    <radialGradient id="covAuraL" cx="12%" cy="14%" r="48%">
      <stop offset="0%" stop-color="#0284C7" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="#0284C7" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="covAuraR" cx="90%" cy="16%" r="52%">
      <stop offset="0%" stop-color="#36CE66" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#36CE66" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#covBg)"/>
  <rect width="1200" height="630" fill="url(#covAuraL)"/>
  <rect width="1200" height="630" fill="url(#covAuraR)"/>

  <!-- Subtle Flight Radar Arc Decoration -->
  <path d="M780 510 Q 980 260 1136 170" stroke="rgba(54,206,102,0.22)" stroke-width="2" stroke-dasharray="6 6" fill="none"/>
  <circle cx="1090" cy="196" r="140" stroke="rgba(255,255,255,0.05)" stroke-width="1.5" fill="none"/>
  <circle cx="1090" cy="196" r="220" stroke="rgba(255,255,255,0.035)" stroke-width="1.5" fill="none"/>

  <!-- Official FareTarget Header Logo -->
  ${buildBrandLogoSvgGroup(64, 48)}

  <!-- Top-Right Frosted Pill -->
  <rect x="920" y="48" width="216" height="40" rx="20" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" stroke-width="1.2"/>
  <text x="1028" y="73" text-anchor="middle" font-size="14" font-weight="800" letter-spacing="1.6" fill="#E2E8F0">${escXml(badgeText)}</text>

  <!-- Main High-Contrast Headline -->
  ${lines
    .map(
      (ln, idx) =>
        `<text x="64" y="${titleStartY + idx * lineSpacing}" font-size="46" font-weight="800" fill="#FFFFFF">${escXml(ln)}</text>`
    )
    .join("")}

  <!-- Bottom Brand Framing Bar -->
  <rect x="64" y="492" width="1072" height="80" rx="18" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>

  <rect x="86" y="513" width="38" height="38" rx="19" fill="rgba(54,206,102,0.16)" stroke="#36CE66" stroke-width="1.6"/>
  <path d="M98 532 L104 538 L115 526" stroke="#36CE66" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>

  <text x="140" y="538" font-size="22" font-weight="800" fill="#FFFFFF">${escXml(routeLabel.slice(0, 44))}</text>

  <rect x="680" y="513" width="244" height="38" rx="19" fill="rgba(54,206,102,0.14)" stroke="rgba(54,206,102,0.55)" stroke-width="1.4"/>
  <text x="802" y="537" text-anchor="middle" font-size="17" font-weight="800" fill="#36CE66">${escXml(priceText)}</text>

  <text x="1112" y="538" text-anchor="end" font-size="18" font-weight="700" letter-spacing="0.4" fill="#94A3B8">faretarget.com</text>
</svg>`;
}
