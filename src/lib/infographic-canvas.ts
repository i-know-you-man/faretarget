"use client";

import type { InfographicSpec } from "@/lib/blog-types";
import {
  localizePlaceLabel,
  normalizeInfographicSpecForRender,
  sanitizeVisualCopy,
  splitRouteArrowParts,
  stripVisualEmojis,
  type VisualLang,
} from "@/lib/blog-visual-labels";

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = String(text || "").trim();
  if (!clean) return [];
  if (ctx.measureText(clean).width <= maxWidth) return [clean];

  const words = clean.split(" ");
  const lines: string[] = [];
  let line = "";

  const pushCharWrapped = (segment: string) => {
    let cur = "";
    for (const ch of Array.from(segment)) {
      if (ctx.measureText(cur + ch).width > maxWidth && cur.length > 0) {
        lines.push(cur);
        cur = ch;
        if (lines.length >= maxLines) return;
      } else {
        cur += ch;
      }
    }
    if (cur && lines.length < maxLines) {
      lines.push(cur);
    }
  };

  if (words.length <= 2) {
    pushCharWrapped(clean);
    return lines.slice(0, maxLines);
  }

  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = w;
      if (ctx.measureText(line).width > maxWidth) {
        pushCharWrapped(line);
        line = "";
      }
    }
    if (lines.length >= maxLines) break;
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  return lines.slice(0, maxLines);
}

function fitTextSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const clean = String(text || "").trim();
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let out = clean;
  while (out.length > 4 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trim()}…`;
}

/**
 * Draws the exact Homepage FareTarget logo (emerald-bordered circle + contrail + rotated white airplane + two-tone FARE + TARGET)
 */
function drawHomepageBrandLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  bodyFont: string
) {
  ctx.save();
  ctx.translate(x, y);

  // Circle badge (centered at 20*scale, 20*scale, r=17*scale)
  ctx.save();
  ctx.scale(scale, scale);

  const ringGrad = ctx.createLinearGradient(4, 4, 36, 36);
  ringGrad.addColorStop(0, "rgba(255,255,255,0.96)");
  ringGrad.addColorStop(1, "rgba(54,206,102,0.96)");

  ctx.beginPath();
  ctx.arc(20, 20, 17, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = ringGrad;
  ctx.stroke();

  // Emerald dashed contrail
  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([2.4, 2.4]);
  ctx.moveTo(10.5, 29.5);
  ctx.quadraticCurveTo(13.5, 26.5, 16.5, 23.2);
  ctx.strokeStyle = "#36CE66";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();

  // White airplane rotated 45 deg inside circle
  ctx.save();
  ctx.translate(2, -2);
  ctx.translate(20, 20);
  ctx.rotate(Math.PI / 4);
  ctx.translate(-20, -20);
  const planePath = new Path2D(
    "M20 9.5C21.2 9.5 21.8 11 21.8 13V17.4L29 21.8C29.4 22.1 29.5 22.8 29.1 23.2C28.8 23.5 28.4 23.5 28 23.4L21.8 21.3V26L24.4 27.8V29.3L20 28.2L15.6 29.3V27.8L18.2 26V21.3L12 23.4C11.6 23.5 11.2 23.5 10.9 23.2C10.5 22.8 10.6 22.1 11 21.8L18.2 17.4V13C18.2 11 18.8 9.5 20 9.5Z"
  );
  ctx.fillStyle = "#FFFFFF";
  ctx.fill(planePath);
  ctx.restore();

  ctx.restore();

  // Two-tone FARETARGET wordmark
  const fontSize = Math.round(22 * scale);
  const wordX = Math.round(52 * scale);
  const wordY = Math.round(28 * scale);

  ctx.textBaseline = "alphabetic";
  ctx.font = `500 ${fontSize}px ${bodyFont}`;
  ctx.fillStyle = "#FFFFFF";
  const fareText = "FARE ";
  ctx.fillText(fareText, wordX, wordY);
  const fareW = ctx.measureText(fareText).width;

  ctx.font = `800 ${fontSize}px ${bodyFont}`;
  ctx.fillStyle = "#36CE66";
  ctx.fillText("TARGET", wordX + fareW - 3, wordY);

  ctx.restore();
}

function drawVectorRouteArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  midY: number,
  length = 14
) {
  ctx.save();
  ctx.strokeStyle = "#36CE66";
  ctx.lineWidth = 2.3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x, midY);
  ctx.lineTo(x + length, midY);
  ctx.moveTo(x + length - 5, midY - 4.5);
  ctx.lineTo(x + length, midY);
  ctx.lineTo(x + length - 5, midY + 4.5);
  ctx.stroke();
  ctx.restore();
}

function drawRouteArrowLabel(
  ctx: CanvasRenderingContext2D,
  rawLabel: string,
  x: number,
  baselineY: number,
  maxWidth: number,
  bodyFont: string
) {
  const parts = splitRouteArrowParts(rawLabel);
  if (!parts) {
    ctx.font = `800 20px ${bodyFont}`;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(fitTextSingleLine(ctx, rawLabel, maxWidth), x, baselineY);
    return;
  }

  let origin = parts.origin;
  let dest = parts.dest;
  let fontSize = 20;
  const arrowGap = 28; // 7px left + 14px vector arrow + 7px right

  ctx.font = `800 ${fontSize}px ${bodyFont}`;
  if (ctx.measureText(origin).width + arrowGap + ctx.measureText(dest).width > maxWidth) {
    origin = origin.replace(/\s*\([A-Z]{3}\)\s*$/i, "").trim();
  }
  if (ctx.measureText(origin).width + arrowGap + ctx.measureText(dest).width > maxWidth) {
    fontSize = 18;
    ctx.font = `800 ${fontSize}px ${bodyFont}`;
  }
  if (ctx.measureText(origin).width + arrowGap + ctx.measureText(dest).width > maxWidth) {
    dest = dest.replace(/\s*\([A-Z]{3}\)\s*$/i, "").trim();
  }

  const availTextW = Math.max(80, maxWidth - arrowGap);
  let origW = ctx.measureText(origin).width;
  let destW = ctx.measureText(dest).width;
  if (origW + destW > availTextW) {
    const eachMax = Math.floor(availTextW / 2);
    origin = fitTextSingleLine(ctx, origin, Math.max(origW < eachMax ? origW : eachMax, availTextW - Math.min(destW, eachMax)));
    origW = ctx.measureText(origin).width;
    dest = fitTextSingleLine(ctx, dest, Math.max(40, availTextW - origW));
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(origin, x, baselineY);
  const arrowX = x + origW + 7;
  drawVectorRouteArrow(ctx, arrowX, baselineY - Math.round(fontSize * 0.34), 14);
  ctx.fillText(dest, arrowX + 21, baselineY);
}

function drawEmeraldCheckCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(54,206,102,0.2)";
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#36CE66";
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 5.5, cy);
  ctx.lineTo(cx - 1.5, cy + 4);
  ctx.lineTo(cx + 6, cy - 4);
  ctx.strokeStyle = "#36CE66";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

function accentStyle(accent?: "blue" | "emerald" | "coral") {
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

export async function renderInfographicSpecToPngBlob(
  rawSpec: InfographicSpec,
  lang: VisualLang = "th"
): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const spec = normalizeInfographicSpecForRender(rawSpec, lang);
  const width = 1200;
  const height = 675;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable");
  }

  const bodyFont =
    typeof window !== "undefined"
      ? getComputedStyle(document.body).fontFamily ||
        "'Noto Sans Thai', 'Prompt', 'Leelawadee UI', sans-serif"
      : "'Noto Sans Thai', 'Prompt', sans-serif";

  // 1. Dark Navy Brand Background (#0A192F) + Refined Corner Auras
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#0A192F");
  bgGrad.addColorStop(0.6, "#0D223D");
  bgGrad.addColorStop(1, "#081526");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const glowA = ctx.createRadialGradient(144, 95, 10, 144, 95, 480);
  glowA.addColorStop(0, "rgba(2, 132, 199, 0.18)");
  glowA.addColorStop(1, "rgba(2, 132, 199, 0)");
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, width, height);

  const glowB = ctx.createRadialGradient(1056, 95, 10, 1056, 95, 480);
  glowB.addColorStop(0, "rgba(54, 206, 102, 0.16)");
  glowB.addColorStop(1, "rgba(54, 206, 102, 0)");
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, width, height);

  // 2. Top Brand Header (Official Homepage Logo + Clean Right Frosted Pill)
  drawHomepageBrandLogo(ctx, 64, 34, 1.02, bodyFont);

  ctx.save();
  drawRoundRect(ctx, 920, 34, 216, 36, 18);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.stroke();
  ctx.font = `800 13px ${bodyFont}`;
  ctx.fillStyle = "#E2E8F0";
  ctx.textAlign = "center";
  ctx.fillText(spec.eyebrow.slice(0, 24), 1028, 57);
  ctx.restore();

  // 3. Main Title & Subtitle
  ctx.font = `800 34px ${bodyFont}`;
  ctx.fillStyle = "#FFFFFF";
  const titleLines = wrapCanvasText(ctx, spec.title, 1070, 2);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, 64, 116 + idx * 42);
  });

  ctx.font = `500 19px ${bodyFont}`;
  ctx.fillStyle = "#CBD5E1";
  ctx.fillText(
    fitTextSingleLine(ctx, spec.subtitle, 1070),
    64,
    titleLines.length > 1 ? 186 : 154
  );

  // 4. Template Body
  if (spec.template === "fare_comparison" && Array.isArray(spec.bars) && spec.bars.length > 0) {
    const bars = spec.bars.slice(0, 4);
    const maxPrice = Math.max(1000, ...bars.map((b) => Number(b.priceThb || 0)));
    bars.forEach((bar, idx) => {
      const y = 204 + idx * 86;
      const isBest = idx === 0 || Boolean(bar.highlight);

      drawRoundRect(ctx, 64, y, 1072, 72, 16);
      ctx.fillStyle = isBest ? "rgba(54,206,102,0.12)" : "rgba(255,255,255,0.04)";
      ctx.fill();
      ctx.lineWidth = isBest ? 1.8 : 1.2;
      ctx.strokeStyle = isBest ? "#36CE66" : "rgba(148,163,184,0.22)";
      ctx.stroke();

      drawRouteArrowLabel(ctx, bar.label, 88, y + 31, isBest ? 324 : 422, bodyFont);

      ctx.font = `500 16px ${bodyFont}`;
      ctx.fillStyle = "#CBD5E1";
      ctx.fillText(fitTextSingleLine(ctx, bar.sublabel, 426), 88, y + 56);

      if (isBest) {
        ctx.save();
        drawRoundRect(ctx, 424, y + 23, 84, 26, 13);
        ctx.fillStyle = "#36CE66";
        ctx.fill();
        ctx.font = `800 13px ${bodyFont}`;
        ctx.fillStyle = "#0A192F";
        ctx.textAlign = "center";
        ctx.fillText(lang === "en" ? "Best Deal" : lang === "de" ? "Bestpreis" : "ถูกที่สุด", 466, y + 41);
        ctx.restore();
      }

      drawRoundRect(ctx, 526, y + 23, 398, 26, 13);
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      ctx.fill();

      const ratio = Math.max(0.18, Math.min(1, Number(bar.priceThb || 0) / maxPrice));
      drawRoundRect(ctx, 526, y + 23, Math.round(398 * ratio), 26, 13);
      ctx.fillStyle = isBest ? "#36CE66" : "#64748B";
      ctx.fill();

      ctx.save();
      ctx.font = `800 25px ${bodyFont}`;
      ctx.fillStyle = isBest ? "#36CE66" : "#FFFFFF";
      ctx.textAlign = "right";
      const rawPrice = Number(bar.priceThb || 0);
      const priceNum = rawPrice.toLocaleString("en-US");
      const dePriceNum = (rawPrice >= 2500 ? Math.round(rawPrice * 0.027) : rawPrice).toLocaleString("de-DE");
      ctx.fillText(
        lang === "en" ? `${priceNum} THB` : lang === "de" ? `${dePriceNum} €` : `${priceNum} บาท`,
        1114,
        y + 44
      );
      ctx.restore();
    });
  } else if (
    spec.template === "booking_checklist" &&
    Array.isArray(spec.steps) &&
    spec.steps.length > 0
  ) {
    spec.steps.slice(0, 4).forEach((step, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col === 0 ? 64 : 614;
      const y = row === 0 ? 204 : 386;
      drawRoundRect(ctx, x, y, 522, 166, 18);
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(54,206,102,0.45)";
      ctx.stroke();

      drawRoundRect(ctx, x + 22, y + 20, 42, 42, 12);
      ctx.fillStyle = "#36CE66";
      ctx.fill();

      ctx.save();
      ctx.font = `800 20px ${bodyFont}`;
      ctx.fillStyle = "#0A192F";
      ctx.textAlign = "center";
      ctx.fillText(`0${idx + 1}`, x + 43, y + 49);
      ctx.restore();

      ctx.font = `800 21px ${bodyFont}`;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(fitTextSingleLine(ctx, step.title, 416), x + 78, y + 48);

      ctx.font = `500 18px ${bodyFont}`;
      ctx.fillStyle = "#CBD5E1";
      const lines = wrapCanvasText(ctx, step.detail, 470, 2);
      lines.forEach((ln, li) => {
        ctx.fillText(ln, x + 24, y + 96 + li * 26);
      });
    });
  } else {
    const cols = [
      {
        data: spec.leftColumn || {
          badge: "OPTION A",
          title: lang === "en" ? "Budget Gateway" : lang === "de" ? "Preis-Tipp" : "เส้นทางประหยัด",
          subtitle: lang === "en" ? "Low-Cost & Flexible" : lang === "de" ? "Günstig & flexibel" : "เน้นราคาประหยัดสุด",
          priceTag: lang === "en" ? "Best Value" : lang === "de" ? "Bestpreis" : "คุ้มค่า",
          accentColor: "emerald" as const,
          points:
            lang === "de"
              ? ["FRA, MUC, ZRH & VIE vergleichen", "±3 Tage Flex-Daten prüfen", "Endpreis inkl. Gepäck checken"]
              : lang === "en"
                ? ["Compare BKK & DMK together", "Check ±3 days flex dates", "Verify total fare + baggage"]
                : ["เทียบสุวรรณภูมิและดอนเมือง", "เช็กวันเดินทางใกล้เคียง ±3 วัน", "คำนวณรวมน้ำหนักกระเป๋าก่อนจอง"],
        },
        x: 64,
      },
      {
        data: spec.rightColumn || {
          badge: "OPTION B",
          title: lang === "en" ? "Full-Service Gateway" : lang === "de" ? "Komfort & Nonstop" : "เส้นทางสะดวกสบาย",
          subtitle:
            lang === "en"
              ? "Includes Baggage & Fast Access"
              : lang === "de"
                ? "Inkl. Gepäck & Top-Zeiten"
                : "เน้นความสะดวก & Full-Service",
          priceTag: lang === "en" ? "All-Inclusive" : lang === "de" ? "Komplett" : "ครบจบ",
          accentColor: "blue" as const,
          points:
            lang === "de"
              ? ["Aufgabegepäck & Service inklusive", "Hin-&-Rückflug-Kombi vergleichen", "Schneller Transfer in die City"]
              : lang === "en"
                ? ["Checked baggage included", "Bundled round-trip comparison", "Fast city train access"]
                : ["รวมโหลดสัมภาระและอาหาร", "เทียบราคาโปรไป-กลับในบุ๊กกิ้งเดียว", "ลดเวลาเข้าเมืองปลายทาง"],
        },
        x: 616,
      },
    ];

    cols.forEach(({ data, x }) => {
      const y = 204;
      const w = 520;
      const h = 352;
      const acc = accentStyle(data.accentColor);

      drawRoundRect(ctx, x, y, w, h, 20);
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = acc.stroke;
      ctx.stroke();

      drawRoundRect(ctx, x + 24, y + 20, 214, 30, 15);
      ctx.fillStyle = acc.badgeBg;
      ctx.fill();

      ctx.font = `800 14px ${bodyFont}`;
      ctx.fillStyle = acc.badgeText;
      ctx.fillText(fitTextSingleLine(ctx, data.badge, 190), x + 38, y + 40);

      ctx.save();
      ctx.font = `800 26px ${bodyFont}`;
      ctx.fillStyle = acc.priceColor;
      ctx.textAlign = "right";
      ctx.fillText(fitTextSingleLine(ctx, data.priceTag, 220), x + w - 24, y + 46);
      ctx.restore();

      ctx.font = `800 28px ${bodyFont}`;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(fitTextSingleLine(ctx, data.title, w - 48), x + 24, y + 92);

      ctx.font = `500 18px ${bodyFont}`;
      ctx.fillStyle = "#CBD5E1";
      ctx.fillText(fitTextSingleLine(ctx, data.subtitle, w - 48), x + 24, y + 122);

      ctx.beginPath();
      ctx.moveTo(x + 24, y + 142);
      ctx.lineTo(x + w - 24, y + 142);
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      let curY = y + 178;
      ctx.font = `500 19px ${bodyFont}`;
      (data.points || []).slice(0, 4).forEach((pt) => {
        ctx.beginPath();
        ctx.arc(x + 30, curY - 6, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = acc.stroke;
        ctx.fill();

        ctx.fillStyle = "#E2E8F0";
        const lines = wrapCanvasText(ctx, pt, w - 76, 2);
        lines.forEach((ln, li) => {
          ctx.fillText(ln, x + 46, curY + li * 25);
        });
        curY += Math.max(38, lines.length * 25 + 12);
      });
    });
  }

  // 5. Verdict Footer Bar + Clean faretarget.com Only
  drawRoundRect(ctx, 64, 582, 1072, 58, 15);
  ctx.fillStyle = "rgba(54,206,102,0.12)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(54,206,102,0.45)";
  ctx.stroke();

  drawEmeraldCheckCircle(ctx, 96, 611);

  ctx.font = `800 20px ${bodyFont}`;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(fitTextSingleLine(ctx, spec.verdictLabel, 820), 118, 618);

  ctx.save();
  ctx.font = `700 16px ${bodyFont}`;
  ctx.fillStyle = "#94A3B8";
  ctx.textAlign = "right";
  ctx.fillText("faretarget.com", 1114, 617);
  ctx.restore();

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas PNG encoding failed"));
      },
      "image/png",
      0.95
    );
  });
}

/**
 * Renders a 1200x630 (Google Discover / OG ready) Dark Navy Brand Blog Cover PNG,
 * optionally overlaying an AI-generated background photo with dark navy vignette framing.
 */
export async function renderBlogCoverToPngBlob(options: {
  h1: string;
  category?: string;
  lang?: VisualLang;
  ctaOrigin?: string;
  ctaDest?: string;
  priceHintThb?: number | null;
  backgroundImageUrl?: string | null;
}): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const lang: VisualLang =
    options.lang === "en" ? "en" : options.lang === "de" ? "de" : "th";
  const width = 1200;
  const height = 630;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context is unavailable");

  const bodyFont =
    typeof window !== "undefined"
      ? getComputedStyle(document.body).fontFamily ||
        "'Noto Sans Thai', 'Prompt', 'Leelawadee UI', sans-serif"
      : "'Noto Sans Thai', 'Prompt', sans-serif";

  // 1. Dark Navy background (plus optional AI photo with Dark Navy gradient vignette)
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#0A192F");
  bgGrad.addColorStop(0.55, "#0D223D");
  bgGrad.addColorStop(1, "#071324");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  if (options.backgroundImageUrl && !options.backgroundImageUrl.startsWith("/api/blog-cover/")) {
    try {
      const bgImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = "anonymous";
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Background image load failed"));
        el.src = options.backgroundImageUrl!;
      });
      const scaleCover = Math.max(width / bgImg.naturalWidth, height / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * scaleCover;
      const dh = bgImg.naturalHeight * scaleCover;
      ctx.drawImage(bgImg, (width - dw) / 2, (height - dh) / 2, dw, dh);

      const overlay = ctx.createLinearGradient(0, 0, 0, height);
      overlay.addColorStop(0, "rgba(10, 25, 47, 0.72)");
      overlay.addColorStop(0.5, "rgba(10, 25, 47, 0.58)");
      overlay.addColorStop(1, "rgba(10, 25, 47, 0.90)");
      ctx.fillStyle = overlay;
      ctx.fillRect(0, 0, width, height);
    } catch {
      // Fallback to pure Dark Navy gradient when photo cannot load cross-origin
    }
  } else {
    const glowA = ctx.createRadialGradient(144, 88, 10, 144, 88, 480);
    glowA.addColorStop(0, "rgba(2, 132, 199, 0.2)");
    glowA.addColorStop(1, "rgba(2, 132, 199, 0)");
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, width, height);

    const glowB = ctx.createRadialGradient(1080, 100, 10, 1080, 100, 500);
    glowB.addColorStop(0, "rgba(54, 206, 102, 0.18)");
    glowB.addColorStop(1, "rgba(54, 206, 102, 0)");
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Top Brand Header + Frosted Category Pill
  drawHomepageBrandLogo(ctx, 64, 48, 1.1, bodyFont);

  const badgeText =
    options.category === "airport-compare"
      ? "AIRPORT GUIDE"
      : options.category === "deals-tips"
        ? "PRICE RADAR"
        : options.category === "news"
          ? "TRAVEL UPDATE"
          : "ROUTE GUIDE";

  ctx.save();
  drawRoundRect(ctx, 920, 48, 216, 40, 20);
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.stroke();
  ctx.font = `800 14px ${bodyFont}`;
  ctx.fillStyle = "#E2E8F0";
  ctx.textAlign = "center";
  ctx.fillText(badgeText, 1028, 73);
  ctx.restore();

  // 3. Headline
  const headline = stripVisualEmojis(sanitizeVisualCopy(options.h1 || "FareTarget Travel Guide", lang));
  ctx.font = `800 46px ${bodyFont}`;
  ctx.fillStyle = "#FFFFFF";
  const lines = wrapCanvasText(ctx, headline, 1060, 3);
  const startY = lines.length === 1 ? 268 : lines.length === 2 ? 236 : 210;
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, 64, startY + idx * 62);
  });

  // 4. Bottom Route Bar & faretarget.com Watermark
  drawRoundRect(ctx, 64, 492, 1072, 80, 18);
  ctx.fillStyle = "rgba(10, 25, 47, 0.72)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.stroke();

  drawEmeraldCheckCircle(ctx, 105, 532);

  const originName = localizePlaceLabel(options.ctaOrigin || "BKK,DMK", lang);
  const destName = localizePlaceLabel(options.ctaDest || "", lang);
  const routeLabel =
    originName && destName
      ? `${originName} → ${destName}`
      : lang === "de"
        ? "Multi-City Flugpreis-Vergleich"
        : lang === "en"
          ? "Multi-City Smart Fare Comparison"
          : "เรดาร์เทียบราคาตั๋วเครื่องบินหลายเมือง";

  ctx.font = `800 22px ${bodyFont}`;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(fitTextSingleLine(ctx, routeLabel, 510), 140, 540);

  const hintEur =
    typeof options.priceHintThb === "number" && options.priceHintThb > 0
      ? options.priceHintThb >= 2500
        ? Math.round(options.priceHintThb * 0.027)
        : Math.round(options.priceHintThb)
      : null;

  const priceText =
    typeof options.priceHintThb === "number" && options.priceHintThb > 0
      ? lang === "de"
        ? `Ab ca. ${(hintEur || 0).toLocaleString("de-DE")} €`
        : lang === "en"
          ? `From ${options.priceHintThb.toLocaleString("en-US")} THB`
          : `เริ่มต้น ~${options.priceHintThb.toLocaleString("en-US")} บาท`
      : lang === "de"
        ? "±3 Tage Flex-Scan"
        : lang === "en"
          ? "±3 Days Flex Scan"
          : "สแกนส่วนต่าง ±3 วัน";

  ctx.save();
  drawRoundRect(ctx, 680, 513, 244, 38, 19);
  ctx.fillStyle = "rgba(54,206,102,0.16)";
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = "rgba(54,206,102,0.55)";
  ctx.stroke();
  ctx.font = `800 17px ${bodyFont}`;
  ctx.fillStyle = "#36CE66";
  ctx.textAlign = "center";
  ctx.fillText(priceText, 802, 538);
  ctx.restore();

  ctx.save();
  ctx.font = `700 18px ${bodyFont}`;
  ctx.fillStyle = "#94A3B8";
  ctx.textAlign = "right";
  ctx.fillText("faretarget.com", 1112, 539);
  ctx.restore();

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas Cover PNG encoding failed"));
      },
      "image/png",
      0.95
    );
  });
}
