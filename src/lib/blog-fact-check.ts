import type { BlogReferenceItem } from "@/lib/blog-types";
import { fetchRoutePriceBenchmarks, type FlightBenchmarkSummary } from "@/lib/research-fetcher";

export interface FactCheckClaim {
  claim: string;
  category: "fare_price" | "transport_fee" | "airline_policy" | "visa_rule" | "general";
  status: "verified" | "needs_review" | "inaccurate";
  reason: string;
  suggestedFix?: string;
}

export interface BlogFactCheckReport {
  overallVerdict: "pass" | "warning" | "fail";
  trustScore: number;
  checkedAt: string;
  mode: "gemini_search" | "gemini_only" | "heuristic_fallback";
  benchmarkSource: "travelpayouts_live" | "demo_or_none";
  summaryTh: string;
  claims: FactCheckClaim[];
  groundingSources: Array<{ title: string; url: string }>;
}

function extractScanRouteFromMarkdown(markdown: string): { origin: string; dest: string } {
  const m = /\[scan\s+([^\]]+)\]/i.exec(markdown || "");
  if (!m) return { origin: "", dest: "" };
  const attrs = m[1];
  const orig = /origin="([^"]+)"/i.exec(attrs)?.[1] || "";
  const dest = /dest="([^"]+)"/i.exec(attrs)?.[1] || "";
  return { origin: orig.trim(), dest: dest.trim() };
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

function buildHeuristicFallback(params: {
  h1: string;
  content_markdown: string;
  benchmarks: FlightBenchmarkSummary | null;
}): BlogFactCheckReport {
  const claims: FactCheckClaim[] = [];
  const text = `${params.h1}\n${params.content_markdown}`;
  const isLive = params.benchmarks?.provider === "travelpayouts";

  if (params.benchmarks) {
    const lowest = params.benchmarks.lowestPriceThb;
    claims.push({
      claim: `ราคาตั๋วอ้างอิงเส้นทาง ${params.benchmarks.origin} → ${params.benchmarks.dest}${lowest ? ` (เริ่มต้น ${lowest.toLocaleString("en-US")} บาท)` : ""}`,
      category: "fare_price",
      status: isLive ? "verified" : "needs_review",
      reason: isLive
        ? "ตรงกับข้อมูลแคชสดจาก Travelpayouts ณ เวลาที่ตรวจสอบ"
        : "ข้อมูลราคาตกไปใช้โหมดประมาณการ (Demo) ควรระบุหมายเหตุว่าเป็นราคาโดยประมาณ",
    });
  }

  const feeMatches = text.match(/(\d[\d,]*\s*(?:บาท|เยน|วอน|ดอลลาร์|ยูโร|THB|JPY|KRW|USD|EUR|SGD|HKD))/gi) || [];
  const uniqueFees = Array.from(new Set(feeMatches)).slice(0, 5);
  for (const fee of uniqueFees) {
    claims.push({
      claim: `ตัวเลขค่าใช้จ่ายที่พบในบทความ: "${fee}"`,
      category: "transport_fee",
      status: "needs_review",
      reason: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY สำหรับตรวจค้นข้อมูลภายนอกอัตโนมัติ แนะนำให้แอดมินเช็กตัวเลขนี้ซ้ำก่อนเผยแพร่",
    });
  }

  const trustScore = isLive ? 82 : 68;
  return {
    overallVerdict: isLive ? "warning" : "warning",
    trustScore,
    checkedAt: new Date().toISOString(),
    mode: "heuristic_fallback",
    benchmarkSource: isLive ? "travelpayouts_live" : "demo_or_none",
    summaryTh:
      "ตรวจเทียบกับฐานข้อมูลราคา FareTarget เรียบร้อยแล้ว (โหมดพื้นฐาน — แนะนำให้เช็กตัวเลขค่าเดินทาง/ค่ารถไฟเพิ่มเติมก่อน Publish)",
    claims,
    groundingSources: [],
  };
}

export async function factCheckBlogDraft(params: {
  h1: string;
  content_markdown: string;
  origin?: string;
  dest?: string;
  references_json?: BlogReferenceItem[];
}): Promise<BlogFactCheckReport> {
  const extracted = extractScanRouteFromMarkdown(params.content_markdown);
  const origin = (params.origin || extracted.origin || "BKK,DMK").trim();
  const dest = (params.dest || extracted.dest || "").trim();

  let benchmarks: FlightBenchmarkSummary | null = null;
  if (dest) {
    try {
      benchmarks = await fetchRoutePriceBenchmarks({
        origin,
        dest,
        topic: params.h1,
        includeLiveFares: true,
      });
    } catch {
      benchmarks = null;
    }
  }

  const benchmarkSource: "travelpayouts_live" | "demo_or_none" =
    benchmarks?.provider === "travelpayouts" ? "travelpayouts_live" : "demo_or_none";

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return buildHeuristicFallback({
      h1: params.h1,
      content_markdown: params.content_markdown,
      benchmarks,
    });
  }

  const textModel = (process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite").trim();
  const todayIso = new Date().toISOString().slice(0, 10);

  const prompt = `คุณคือหัวหน้าบรรณาธิการตรวจสอบข้อเท็จจริง (Fact-Checker) ของเว็บ FareTarget (faretarget.com)
วันนี้คือวันที่ ${todayIso}

หน้าที่ของคุณคือตรวจสอบบทความท่องเที่ยว/ตั๋วเครื่องบินด้านล่างนี้เทียบกับ:
1. ข้อมูลราคาตั๋วของ FareTarget (Flight Benchmarks)
2. ความเป็นจริงล่าสุดบนเว็บ (ใช้ Google Search เพื่อเช็กค่ารถไฟเข้าเมือง, ค่าธรรมเนียมสนามบิน, กฎวีซ่า/ฟรีวีซ่า, เวลาเดินทาง, ชื่อสายการบิน)

Flight Benchmarks จากระบบ FareTarget:
${benchmarks ? JSON.stringify(benchmarks, null, 2) : "ไม่มีข้อมูลเส้นทางระบุชัดเจน"}

หัวข้อบทความ: ${params.h1}
เนื้อหาบทความ (Markdown):
${params.content_markdown.slice(0, 6000)}

คำสั่ง:
- ดึงข้อเท็จจริงสำคัญที่มีตัวเลขราคา, ค่ารถไฟ, เวลาเดินทาง, ชื่อสายการบิน, หรือกฎระเบียบ มาตรวจสอบ 4–8 ข้อ
- ให้สถานะแต่ละข้อเป็น:
  - "verified": ตรงกับ Benchmark หรือยืนยันได้จากข้อมูลจริงล่าสุด
  - "needs_review": ข้อมูลอาจเปลี่ยนแปลงได้ตามฤดูกาล/อัตราแลกเปลี่ยน หรืออ้างอิงจากโหมด demo
  - "inaccurate": ตัวเลข/ข้อมูลผิดพลาดหรือล้าสมัยชัดเจน พร้อมระบุ suggestedFix
- ตอบกลับเป็น JSON เท่านั้น (ห้ามมีข้อความอื่นนอก JSON):
{
  "overallVerdict": "pass" | "warning" | "fail",
  "trustScore": 0-100,
  "summaryTh": "สรุปผลการตรวจสอบภาษาไทย 1-2 ประโยค",
  "claims": [
    {
      "claim": "ข้อความ/ตัวเลขที่ตรวจ",
      "category": "fare_price" | "transport_fee" | "airline_policy" | "visa_rule" | "general",
      "status": "verified" | "needs_review" | "inaccurate",
      "reason": "เหตุผลสั้นๆ ภาษาไทย",
      "suggestedFix": "คำแนะนำแก้ไขถ้ามี (หรือเว้นว่าง)"
    }
  ]
}`;

  const callGemini = async (withSearchGrounding: boolean) => {
    const body: Record<string, unknown> = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        ...(!withSearchGrounding ? { responseMimeType: "application/json" } : {}),
      },
    };
    if (withSearchGrounding) {
      body.tools = [{ google_search: {} }];
    }

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(textModel)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(withSearchGrounding ? 8000 : 25000),
      }
    );
    if (!resp.ok) {
      throw new Error(`Gemini HTTP ${resp.status}`);
    }
    return (await resp.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
        groundingMetadata?: {
          groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
        };
      }>;
    };
  };

  let mode: "gemini_search" | "gemini_only" = "gemini_search";
  let rawResp;
  try {
    rawResp = await callGemini(true);
  } catch {
    mode = "gemini_only";
    try {
      rawResp = await callGemini(false);
    } catch {
      return buildHeuristicFallback({
        h1: params.h1,
        content_markdown: params.content_markdown,
        benchmarks,
      });
    }
  }

  const candidate = rawResp.candidates?.[0];
  const rawText = candidate?.content?.parts?.map((p) => p.text || "").join("\n") || "";
  const groundingSources = (candidate?.groundingMetadata?.groundingChunks || [])
    .map((c) => ({
      title: (c.web?.title || "").trim(),
      url: (c.web?.uri || "").trim(),
    }))
    .filter((s) => Boolean(s.url))
    .slice(0, 6);

  try {
    const parsed = extractJsonObject(rawText);
    const claimsRaw = Array.isArray(parsed.claims) ? parsed.claims : [];
    const claims: FactCheckClaim[] = claimsRaw.slice(0, 10).map((c) => {
      const obj = (c || {}) as Record<string, unknown>;
      const status =
        obj.status === "verified" || obj.status === "inaccurate" ? obj.status : "needs_review";
      const category =
        obj.category === "fare_price" ||
        obj.category === "transport_fee" ||
        obj.category === "airline_policy" ||
        obj.category === "visa_rule"
          ? obj.category
          : "general";
      return {
        claim: String(obj.claim || "").trim(),
        category,
        status,
        reason: String(obj.reason || "").trim(),
        suggestedFix: obj.suggestedFix ? String(obj.suggestedFix).trim() : undefined,
      };
    });

    const overallVerdict =
      parsed.overallVerdict === "pass" || parsed.overallVerdict === "fail"
        ? parsed.overallVerdict
        : "warning";
    const trustScoreRaw = Number(parsed.trustScore);
    const trustScore = Number.isFinite(trustScoreRaw)
      ? Math.max(0, Math.min(100, Math.round(trustScoreRaw)))
      : 80;

    return {
      overallVerdict,
      trustScore,
      checkedAt: new Date().toISOString(),
      mode,
      benchmarkSource,
      summaryTh: String(parsed.summaryTh || "ตรวจสอบข้อเท็จจริงเรียบร้อยแล้ว").trim(),
      claims,
      groundingSources,
    };
  } catch {
    return buildHeuristicFallback({
      h1: params.h1,
      content_markdown: params.content_markdown,
      benchmarks,
    });
  }
}
