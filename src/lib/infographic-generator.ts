import type {
  InfographicCompareColumn,
  InfographicSpec,
} from "@/lib/blog-types";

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
    out.push(out.length >= 3 && remaining.length > maxChars ? `${remaining.slice(0, maxChars - 1)}…` : remaining);
  }
  return out;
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
      badgeBg: "rgba(54,206,102,0.18)",
      badgeText: "#86EFAC",
      priceColor: "#36CE66",
    };
  }
  if (accent === "coral") {
    return {
      stroke: "#FF7043",
      badgeBg: "rgba(255,112,67,0.2)",
      badgeText: "#FDBA74",
      priceColor: "#FF8A65",
    };
  }
  return {
    stroke: "#38BDF8",
    badgeBg: "rgba(56,189,248,0.18)",
    badgeText: "#BAE6FD",
    priceColor: "#38BDF8",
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
  let cursorY = y + 184;
  const bulletSvg = bullets
    .map((pt) => {
      const lines = wrapLineSmart(pt, 38).slice(0, 2);
      const rendered = lines
        .map(
          (ln, i) =>
            `<text x="${x + 48}" y="${cursorY + i * 26}" font-size="20" font-weight="500" fill="#E2E8F0">${escXml(ln)}</text>`
        )
        .join("");
      const dot = `<circle cx="${x + 30}" cy="${cursorY - 6}" r="5" fill="${acc.stroke}"/>`;
      cursorY += Math.max(40, lines.length * 26 + 14);
      return `${dot}${rendered}`;
    })
    .join("");

  return `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="rgba(15,23,42,0.72)" stroke="${acc.stroke}" stroke-width="2"/>
    <rect x="${x + 24}" y="${y + 22}" width="210" height="32" rx="16" fill="${acc.badgeBg}"/>
    <text x="${x + 38}" y="${y + 44}" font-size="15" font-weight="800" fill="${acc.badgeText}">${escXml(col.badge.slice(0, 26))}</text>
    <text x="${x + w - 24}" y="${y + 52}" text-anchor="end" font-size="28" font-weight="800" fill="${acc.priceColor}">${escXml(col.priceTag.slice(0, 20))}</text>
    <text x="${x + 24}" y="${y + 98}" font-size="30" font-weight="800" fill="#FFFFFF">${escXml(col.title.slice(0, 28))}</text>
    <text x="${x + 24}" y="${y + 130}" font-size="19" font-weight="500" fill="#94A3B8">${escXml(col.subtitle.slice(0, 46))}</text>
    <line x1="${x + 24}" y1="${y + 150}" x2="${x + w - 24}" y2="${y + 150}" stroke="rgba(255,255,255,0.12)" stroke-width="1.5"/>
    ${bulletSvg}
  `;
}

export function buildInfographicSvg(spec: InfographicSpec): string {
  const fontStack = `'Noto Sans Thai', 'Leelawadee UI', 'Tahoma', 'Prompt', sans-serif`;
  const titleLines = wrapLineSmart(spec.title, 48).slice(0, 2);

  let bodySvg = "";
  if (spec.template === "fare_comparison" && Array.isArray(spec.bars) && spec.bars.length > 0) {
    const bars = spec.bars.slice(0, 5);
    const maxPrice = Math.max(1000, ...bars.map((b) => Number(b.priceThb || 0)));
    const startY = 210;
    const rowGap = 76;

    bodySvg = bars
      .map((bar, idx) => {
        const y = startY + idx * rowGap;
        const barAreaX = 360;
        const barAreaMaxW = 600;
        const ratio = Math.max(0.18, Math.min(1, Number(bar.priceThb || 0) / maxPrice));
        const barW = Math.round(barAreaMaxW * ratio);
        const fill = bar.highlight ? "#36CE66" : "#38BDF8";
        const rowBg = bar.highlight ? "rgba(54,206,102,0.12)" : "rgba(15,23,42,0.62)";
        const border = bar.highlight ? "#36CE66" : "rgba(148,163,184,0.28)";

        return `
          <rect x="64" y="${y}" width="1072" height="62" rx="16" fill="${rowBg}" stroke="${border}" stroke-width="1.5"/>
          <text x="86" y="${y + 28}" font-size="22" font-weight="800" fill="#FFFFFF">${escXml(bar.label.slice(0, 26))}</text>
          <text x="86" y="${y + 50}" font-size="16" font-weight="500" fill="#CBD5E1">${escXml(bar.sublabel.slice(0, 32))}</text>
          <rect x="${barAreaX}" y="${y + 17}" width="${barAreaMaxW}" height="28" rx="14" fill="rgba(255,255,255,0.08)"/>
          <rect x="${barAreaX}" y="${y + 17}" width="${barW}" height="28" rx="14" fill="${fill}"/>
          <text x="1114" y="${y + 40}" text-anchor="end" font-size="26" font-weight="800" fill="${bar.highlight ? "#86EFAC" : "#E0F2FE"}">${Number(bar.priceThb || 0).toLocaleString("en-US")} ฿</text>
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
        const y = row === 0 ? 212 : 412;
        const w = 522;
        const h = 180;
        const detailLines = wrapLineSmart(step.detail, 40).slice(0, 2);

        return `
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="rgba(15,23,42,0.72)" stroke="rgba(54,206,102,0.45)" stroke-width="1.8"/>
          <rect x="${x + 22}" y="${y + 22}" width="46" height="46" rx="14" fill="#36CE66"/>
          <text x="${x + 45}" y="${y + 53}" text-anchor="middle" font-size="22" font-weight="800" fill="#062814">0${idx + 1}</text>
          <text x="${x + 82}" y="${y + 52}" font-size="23" font-weight="800" fill="#FFFFFF">${escXml(step.title.slice(0, 32))}</text>
          ${detailLines
            .map(
              (ln, i) =>
                `<text x="${x + 24}" y="${y + 104 + i * 28}" font-size="19" font-weight="500" fill="#CBD5E1">${escXml(ln)}</text>`
            )
            .join("")}
        `;
      })
      .join("");
  } else {
    const left: InfographicCompareColumn = spec.leftColumn || {
      badge: "OPTION A",
      title: "เส้นทางประหยัด",
      subtitle: "Low-Cost & ยืดหยุ่นวันบิน",
      priceTag: "คุ้มค่า",
      accentColor: "emerald",
      points: [
        "เทียบราคาเริ่มต้นจาก BKK และ DMK",
        "เช็กวันเดินทางใกล้เคียง ±3 วัน",
        "คำนวณรวมน้ำหนักกระเป๋าก่อนจอง",
      ],
    };
    const right: InfographicCompareColumn = spec.rightColumn || {
      badge: "OPTION B",
      title: "เส้นทางสะดวกสบาย",
      subtitle: "Full-Service & เวลาบินสวย",
      priceTag: "ครบจบ",
      accentColor: "blue",
      points: [
        "รวมโหลดสัมภาระและอาหารบนเครื่อง",
        "เทียบราคาโปรไป-กลับในบุ๊กกิ้งเดียว",
        "ลดเวลาและค่ารถไฟเข้าเมืองปลายทาง",
      ],
    };
    bodySvg =
      renderCompareColumnSvg(left, 64, 212, 520, 384) +
      renderCompareColumnSvg(right, 616, 212, 520, 384);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="720" viewBox="0 0 1200 720" style="font-family: ${fontStack};">
  <defs>
    <linearGradient id="ftBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="55%" stop-color="#1E1B4B"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
    <radialGradient id="ftGlowA" cx="15%" cy="15%" r="48%">
      <stop offset="0%" stop-color="#0284C7" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#0284C7" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ftGlowB" cx="88%" cy="18%" r="45%">
      <stop offset="0%" stop-color="#36CE66" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#36CE66" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="1200" height="720" fill="url(#ftBg)"/>
  <rect width="1200" height="720" fill="url(#ftGlowA)"/>
  <rect width="1200" height="720" fill="url(#ftGlowB)"/>

  <!-- FareTarget Top Brand Bar -->
  <circle cx="84" cy="54" r="18" fill="rgba(255,255,255,0.12)" stroke="#36CE66" stroke-width="2.4"/>
  <path d="M74 64C76.5 61.5 78.5 59.5 81 57" stroke="#36CE66" stroke-width="2.4" stroke-linecap="round"/>
  <text x="112" y="61" font-size="22" font-weight="300" letter-spacing="4" fill="#FFFFFF">FARE<tspan font-weight="800" fill="#36CE66">TARGET</tspan></text>

  <rect x="868" y="34" width="268" height="36" rx="18" fill="rgba(255,255,255,0.1)"/>
  <text x="1002" y="57" text-anchor="middle" font-size="14" font-weight="700" letter-spacing="1.2" fill="#86EFAC">${escXml(spec.eyebrow.slice(0, 28))}</text>

  <!-- Title & Subtitle -->
  ${titleLines
    .map(
      (ln, idx) =>
        `<text x="64" y="${116 + idx * 42}" font-size="34" font-weight="800" fill="#FFFFFF">${escXml(ln)}</text>`
    )
    .join("")}
  <text x="64" y="${titleLines.length > 1 ? 190 : 158}" font-size="20" font-weight="500" fill="#CBD5E1">${escXml(spec.subtitle.slice(0, 82))}</text>

  <!-- Template Body -->
  ${bodySvg}

  <!-- Verdict Banner & Footer -->
  <rect x="64" y="618" width="1072" height="58" rx="16" fill="rgba(54,206,102,0.16)" stroke="#36CE66" stroke-width="1.8"/>
  <text x="88" y="654" font-size="21" font-weight="800" fill="#86EFAC">✓ ${escXml(spec.verdictLabel.slice(0, 82))}</text>
  <text x="1114" y="652" text-anchor="end" font-size="15" font-weight="600" fill="#94A3B8">${escXml((spec.footerNote || "faretarget.com").slice(0, 42))}</text>
</svg>`;
}
