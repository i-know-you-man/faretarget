"use client";

import type { InfographicSpec } from "@/lib/blog-types";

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

function accentStyle(accent?: "blue" | "emerald" | "coral") {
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

export async function renderInfographicSpecToPngBlob(spec: InfographicSpec): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const width = 1200;
  const height = 720;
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

  // 1. Background + Aura Glow
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#0A192F");
  bgGrad.addColorStop(0.55, "#1E1B4B");
  bgGrad.addColorStop(1, "#0F172A");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const glowA = ctx.createRadialGradient(180, 110, 10, 180, 110, 520);
  glowA.addColorStop(0, "rgba(2, 132, 199, 0.45)");
  glowA.addColorStop(1, "rgba(2, 132, 199, 0)");
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, width, height);

  const glowB = ctx.createRadialGradient(1040, 130, 10, 1040, 130, 480);
  glowB.addColorStop(0, "rgba(54, 206, 102, 0.28)");
  glowB.addColorStop(1, "rgba(54, 206, 102, 0)");
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, width, height);

  // 2. Top Brand Header
  ctx.save();
  ctx.beginPath();
  ctx.arc(84, 54, 18, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#36CE66";
  ctx.stroke();

  ctx.font = `700 22px ${bodyFont}`;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText("FARETARGET", 112, 62);
  ctx.restore();

  ctx.save();
  drawRoundRect(ctx, 850, 34, 286, 36, 18);
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fill();
  ctx.font = `700 14px ${bodyFont}`;
  ctx.fillStyle = "#86EFAC";
  ctx.textAlign = "center";
  ctx.fillText(spec.eyebrow.slice(0, 30), 993, 57);
  ctx.restore();

  // 3. Main Title & Subtitle
  ctx.font = `800 34px ${bodyFont}`;
  ctx.fillStyle = "#FFFFFF";
  const titleLines = wrapCanvasText(ctx, spec.title, 1070, 2);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, 64, 116 + idx * 42);
  });

  ctx.font = `500 20px ${bodyFont}`;
  ctx.fillStyle = "#CBD5E1";
  ctx.fillText(
    spec.subtitle.slice(0, 88),
    64,
    titleLines.length > 1 ? 190 : 158
  );

  // 4. Template Body
  if (spec.template === "fare_comparison" && Array.isArray(spec.bars) && spec.bars.length > 0) {
    const bars = spec.bars.slice(0, 5);
    const maxPrice = Math.max(1000, ...bars.map((b) => Number(b.priceThb || 0)));
    bars.forEach((bar, idx) => {
      const y = 210 + idx * 76;
      drawRoundRect(ctx, 64, y, 1072, 62, 16);
      ctx.fillStyle = bar.highlight ? "rgba(54,206,102,0.12)" : "rgba(15,23,42,0.62)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = bar.highlight ? "#36CE66" : "rgba(148,163,184,0.28)";
      ctx.stroke();

      ctx.font = `800 22px ${bodyFont}`;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(bar.label.slice(0, 26), 86, y + 28);

      ctx.font = `500 16px ${bodyFont}`;
      ctx.fillStyle = "#CBD5E1";
      ctx.fillText(bar.sublabel.slice(0, 32), 86, y + 50);

      drawRoundRect(ctx, 360, y + 17, 600, 28, 14);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fill();

      const ratio = Math.max(0.18, Math.min(1, Number(bar.priceThb || 0) / maxPrice));
      drawRoundRect(ctx, 360, y + 17, Math.round(600 * ratio), 28, 14);
      ctx.fillStyle = bar.highlight ? "#36CE66" : "#38BDF8";
      ctx.fill();

      ctx.save();
      ctx.font = `800 26px ${bodyFont}`;
      ctx.fillStyle = bar.highlight ? "#86EFAC" : "#E0F2FE";
      ctx.textAlign = "right";
      ctx.fillText(`${Number(bar.priceThb || 0).toLocaleString("en-US")} ฿`, 1114, y + 40);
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
      const y = row === 0 ? 212 : 412;
      drawRoundRect(ctx, x, y, 522, 180, 20);
      ctx.fillStyle = "rgba(15,23,42,0.74)";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "rgba(54,206,102,0.45)";
      ctx.stroke();

      drawRoundRect(ctx, x + 22, y + 22, 46, 46, 14);
      ctx.fillStyle = "#36CE66";
      ctx.fill();

      ctx.save();
      ctx.font = `800 22px ${bodyFont}`;
      ctx.fillStyle = "#062814";
      ctx.textAlign = "center";
      ctx.fillText(`0${idx + 1}`, x + 45, y + 53);
      ctx.restore();

      ctx.font = `800 22px ${bodyFont}`;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(step.title.slice(0, 32), x + 82, y + 52);

      ctx.font = `500 19px ${bodyFont}`;
      ctx.fillStyle = "#CBD5E1";
      const lines = wrapCanvasText(ctx, step.detail, 470, 2);
      lines.forEach((ln, li) => {
        ctx.fillText(ln, x + 24, y + 104 + li * 28);
      });
    });
  } else {
    const cols = [
      {
        data: spec.leftColumn || {
          badge: "OPTION A",
          title: "เส้นทางประหยัด",
          subtitle: "Low-Cost & ยืดหยุ่นวันบิน",
          priceTag: "คุ้มค่า",
          accentColor: "emerald" as const,
          points: [
            "เทียบราคาเริ่มต้นจาก BKK และ DMK",
            "เช็กวันเดินทางใกล้เคียง ±3 วัน",
            "คำนวณรวมน้ำหนักกระเป๋าก่อนจอง",
          ],
        },
        x: 64,
      },
      {
        data: spec.rightColumn || {
          badge: "OPTION B",
          title: "เส้นทางสะดวกสบาย",
          subtitle: "Full-Service & เวลาบินสวย",
          priceTag: "ครบจบ",
          accentColor: "blue" as const,
          points: [
            "รวมโหลดสัมภาระและอาหารบนเครื่อง",
            "เทียบราคาโปรไป-กลับในบุ๊กกิ้งเดียว",
            "ลดเวลาและค่ารถไฟเข้าเมืองปลายทาง",
          ],
        },
        x: 616,
      },
    ];

    cols.forEach(({ data, x }) => {
      const y = 212;
      const w = 520;
      const h = 384;
      const acc = accentStyle(data.accentColor);

      drawRoundRect(ctx, x, y, w, h, 22);
      ctx.fillStyle = "rgba(15,23,42,0.74)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = acc.stroke;
      ctx.stroke();

      drawRoundRect(ctx, x + 24, y + 22, 210, 32, 16);
      ctx.fillStyle = acc.badgeBg;
      ctx.fill();

      ctx.font = `800 15px ${bodyFont}`;
      ctx.fillStyle = acc.badgeText;
      ctx.fillText(data.badge.slice(0, 26), x + 38, y + 44);

      ctx.save();
      ctx.font = `800 28px ${bodyFont}`;
      ctx.fillStyle = acc.priceColor;
      ctx.textAlign = "right";
      ctx.fillText(data.priceTag.slice(0, 20), x + w - 24, y + 52);
      ctx.restore();

      ctx.font = `800 28px ${bodyFont}`;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(data.title.slice(0, 28), x + 24, y + 98);

      ctx.font = `500 19px ${bodyFont}`;
      ctx.fillStyle = "#94A3B8";
      ctx.fillText(data.subtitle.slice(0, 44), x + 24, y + 130);

      ctx.beginPath();
      ctx.moveTo(x + 24, y + 150);
      ctx.lineTo(x + w - 24, y + 150);
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      let curY = y + 186;
      ctx.font = `500 19px ${bodyFont}`;
      (data.points || []).slice(0, 4).forEach((pt) => {
        ctx.beginPath();
        ctx.arc(x + 30, curY - 6, 5, 0, Math.PI * 2);
        ctx.fillStyle = acc.stroke;
        ctx.fill();

        ctx.fillStyle = "#E2E8F0";
        const lines = wrapCanvasText(ctx, pt, w - 76, 2);
        lines.forEach((ln, li) => {
          ctx.fillText(ln, x + 46, curY + li * 25);
        });
        curY += Math.max(38, lines.length * 25 + 14);
      });
    });
  }

  // 5. Verdict Footer Bar
  drawRoundRect(ctx, 64, 618, 1072, 58, 16);
  ctx.fillStyle = "rgba(54,206,102,0.16)";
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "#36CE66";
  ctx.stroke();

  ctx.font = `800 20px ${bodyFont}`;
  ctx.fillStyle = "#86EFAC";
  ctx.fillText(`✓ ${spec.verdictLabel.slice(0, 78)}`, 88, 654);

  ctx.save();
  ctx.font = `600 15px ${bodyFont}`;
  ctx.fillStyle = "#94A3B8";
  ctx.textAlign = "right";
  ctx.fillText((spec.footerNote || "faretarget.com").slice(0, 40), 1114, 652);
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
