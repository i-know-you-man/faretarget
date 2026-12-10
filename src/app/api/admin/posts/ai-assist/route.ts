import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { generateCoverImageWithGemini } from "@/lib/gemini-blog-ai";
import {
  callGeminiGenerateContent,
  extractGeminiResponseText,
  resolveGeminiTextModels,
} from "@/lib/gemini-text";

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

interface GroundedSource {
  title: string;
  url: string;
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

function parseGroundedRewriteOutput(
  raw: string,
  fallbackH1: string,
  fallbackMetaTitle: string,
  fallbackMeta: string,
  fallbackOgTitle: string,
  fallbackOgDescription: string
): {
  h1: string;
  meta_title: string;
  meta_description: string;
  og_title: string;
  og_description: string;
  content_markdown: string;
  assistantNote: string;
} {
  try {
    const parsed = extractJsonObject(raw);
    const md = String(parsed.content_markdown || "").trim();
    if (md) {
      return {
        h1: String(parsed.h1 || fallbackH1).trim(),
        meta_title: String(parsed.meta_title || fallbackMetaTitle).trim(),
        meta_description: String(parsed.meta_description || fallbackMeta).trim(),
        og_title: String(parsed.og_title || fallbackOgTitle).trim(),
        og_description: String(parsed.og_description || fallbackOgDescription).trim(),
        content_markdown: md,
        assistantNote: String(
          parsed.assistantNote || parsed.summary || "ปรับปรุงเนื้อหาตามคำสั่งเรียบร้อยแล้ว"
        ).trim(),
      };
    }
  } catch {
    // Fallback below if Gemini with search grounding returned clean Markdown directly
  }

  const stripped = (raw || "")
    .trim()
    .replace(/^```(?:markdown|md)?\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  return {
    h1: fallbackH1,
    meta_title: fallbackMetaTitle,
    meta_description: fallbackMeta,
    og_title: fallbackOgTitle,
    og_description: fallbackOgDescription,
    content_markdown: stripped,
    assistantNote: "เรียบเรียงเนื้อหาจากผลลัพธ์ Grounded Search เรียบร้อยแล้ว",
  };
}

function deduplicateSources(rawSources: GroundedSource[]): GroundedSource[] {
  const seen = new Set<string>();
  const out: GroundedSource[] = [];
  for (const s of rawSources) {
    const url = (s.url || "").trim();
    if (!/^https?:\/\//i.test(url)) continue;
    const key = url.replace(/\/+$/, "").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      title: (s.title || url).trim(),
      url,
    });
  }
  return out.slice(0, 8);
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: {
    action?: "rewrite" | "image_prompt" | "generate_cover" | "og_draft";
    h1?: string;
    meta_title?: string;
    meta_description?: string;
    og_title?: string;
    og_description?: string;
    content_markdown?: string;
    instruction?: string;
    prompt?: string;
    slug?: string;
    scope?: "full" | "section";
    sectionHeading?: string;
    sectionMarkdown?: string;
    history?: ChatTurn[];
    useGrounding?: boolean;
    lang?: "th" | "en" | "de";
    origin?: string;
    dest?: string;
  } = {};

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const action = body.action || "rewrite";

  if (action === "generate_cover") {
    const prompt = (body.prompt || body.h1 || "Editorial travel photography").trim();
    const res = await generateCoverImageWithGemini({
      prompt,
      slugPrefix: body.slug || "blog-cover",
    });
    if (!res.generated || !res.url) {
      return NextResponse.json(
        { error: res.error || "ไม่สามารถสร้างรูปภาพผ่าน API ได้" },
        { status: 400 }
      );
    }
    return NextResponse.json({ url: res.url, model: res.model });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "ยังไม่ได้ตั้งค่า GEMINI_API_KEY บน Cloudflare Workers หรือ .env.local กรุณาตั้งค่า Secret นี้ก่อนใช้งาน AI Grounded Rewrite",
        missingApiKey: true,
      },
      { status: 422 }
    );
  }

  const defaultModel = resolveGeminiTextModels()[0];
  const lang = body.lang === "en" ? "en" : body.lang === "de" ? "de" : "th";
  const todayIso = new Date().toISOString().slice(0, 10);

  if (action === "og_draft") {
    const h1Text = (body.h1 || "").trim();
    const metaTitleText = (body.meta_title || "").trim();
    const metaDescText = (body.meta_description || "").trim();
    const mdExcerpt = (body.content_markdown || "").slice(0, 2000).trim();
    if (!h1Text && !mdExcerpt) {
      return NextResponse.json(
        { error: "กรุณากรอก H1 หรือเนื้อหาบทความก่อนให้ AI ร่าง OG Title / Description" },
        { status: 400 }
      );
    }

    const ogPrompt = `You are a Senior Social Media & Growth Copywriter for FareTarget (faretarget.com).
Language: ${lang === "en" ? "English" : lang === "de" ? "German (Deutsch for DACH travelers in EUR/CHF)" : "Thai"}

Generate distinct Open Graph social sharing metadata for this travel/flight research article:
- H1: ${h1Text || "-"}
- SEO Meta Title (do NOT copy verbatim): ${metaTitleText || "-"}
- SEO Meta Description (do NOT copy verbatim): ${metaDescText || "-"}
- Route: ${body.origin || "BKK,DMK"} -> ${body.dest || "-"}
- Content Excerpt: ${mdExcerpt || "-"}

STRICT RULES:
1. "og_title" MUST be 60 to 90 characters (measured by string length). Make it a curiosity-driven or clear-benefit social headline tailored for Facebook/X feeds (different angle from SEO meta_title).
2. "og_description" MUST be 100 to 200 characters (measured by string length). Write a compelling 2-sentence social narrative teasing key fare takeaways and practical savings.
3. ZERO raw emojis or pictographs anywhere in the output.
4. Return strictly ONE JSON object: {"og_title":"...","og_description":"..."}`;

    const aiResp = await callGeminiGenerateContent({
      apiKey,
      timeoutMs: 25_000,
      payload: {
        contents: [{ role: "user", parts: [{ text: ogPrompt }] }],
        generationConfig: { temperature: 0.45, responseMimeType: "application/json" },
      },
    });

    if (!aiResp.ok || !aiResp.data) {
      return NextResponse.json(
        {
          error: aiResp.error || `Gemini error (${aiResp.status})`,
          model: aiResp.model,
        },
        { status: 502 }
      );
    }

    const raw = extractGeminiResponseText(aiResp.data);
    try {
      const parsed = extractJsonObject(raw);
      const ogTitle = String(parsed.og_title || "").trim().slice(0, 95);
      const ogDesc = String(parsed.og_description || "").trim().slice(0, 210);
      if (!ogTitle || !ogDesc) {
        return NextResponse.json(
          { error: "AI ไม่ได้ส่งข้อความ og_title หรือ og_description กลับมา กรุณาลองใหม่" },
          { status: 502 }
        );
      }
      return NextResponse.json({
        og_title: ogTitle,
        og_description: ogDesc,
        model: aiResp.model || defaultModel,
      });
    } catch {
      return NextResponse.json(
        { error: "AI ส่งรูปแบบข้อมูล JSON สำหรับ OG Metadata ไม่ถูกต้อง กรุณาลองใหม่" },
        { status: 502 }
      );
    }
  }

  if (action === "image_prompt") {
    const prompt = `คุณคือ Creative Director ของเว็บ FareTarget (faretarget.com)
สร้างคำสั่ง (Prompt) ภาษาอังกฤษ 1 ชุดสำหรับนำไปสั่ง Gemini (Nano Banana) เจนภาพประกอบบทความขนาด 16:9

หัวข้อบทความ: ${body.h1 || ""}
คำสั่งเพิ่มเติมจากแอดมิน: ${body.instruction || "เน้นภาพถ่ายท่องเที่ยวสไตล์ Editorial สมจริง"}
สรุปเนื้อหา: ${(body.content_markdown || "").slice(0, 1800)}

กฎสำคัญ:
1. "imagePrompt" ต้องเป็นภาษาอังกฤษล้วน 45–85 คำ ระบุมุมกล้อง แสงธรรมชาติ บรรยากาศสถานที่จริง สัดส่วน "16:9 wide landscape editorial travel photography, crisp natural lighting, DSLR quality" และลงท้ายด้วย "Strictly NO text, NO words, NO letters, NO logos, NO watermarks."
2. "altText" ต้องเป็นภาษา${lang === "de" ? "เยอรมัน (Deutsch)" : lang === "en" ? "อังกฤษ (English)" : "ไทย"}สำหรับ SEO (60–110 ตัวอักษร)
3. ตอบเป็น JSON เท่านั้น: {"imagePrompt":"...","altText":"..."}`;

    const aiResp = await callGeminiGenerateContent({
      apiKey,
      timeoutMs: 20_000,
      payload: {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
      },
    });

    if (!aiResp.ok) {
      return NextResponse.json(
        {
          error: aiResp.error || `Gemini error (${aiResp.status})`,
          model: aiResp.model,
        },
        { status: 502 }
      );
    }

    const raw = extractGeminiResponseText(aiResp.data);
    try {
      const parsed = extractJsonObject(raw);
      return NextResponse.json({
        imagePrompt: String(parsed.imagePrompt || "").trim(),
        altText: String(parsed.altText || "").trim(),
        model: aiResp.model || defaultModel,
      });
    } catch {
      return NextResponse.json(
        { error: "AI ส่งรูปแบบข้อมูล Prompt รูปไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง" },
        { status: 502 }
      );
    }
  }

  // Grounded Multi-Turn Rewrite (Full Article or Selected H2 Section)
  const scope: "full" | "section" =
    body.scope === "section" && body.sectionMarkdown?.trim() ? "section" : "full";
  const targetMarkdown =
    scope === "section"
      ? (body.sectionMarkdown || "").trim()
      : (body.content_markdown || "").trim();

  if (!targetMarkdown) {
    return NextResponse.json(
      { error: "กรุณามีเนื้อหาบทความหรือหัวข้อที่ต้องการก่อนสั่ง AI ปรับแก้" },
      { status: 400 }
    );
  }

  const instruction =
    (body.instruction || "").trim() ||
    (lang === "en"
      ? "Upgrade to authoritative research brief clarity with explicit one-way/round-trip fare labels."
      : "เรียบเรียงภาษาให้แม่นยำระดับงานวิจัย ระบุราคาขาไป/ขากลับ/ไป-กลับ ให้ชัดเจนทุกจุด และตรวจสอบข้อเท็จจริงล่าสุด");

  const useGrounding = body.useGrounding !== false;
  const pendingOfficialPhrase =
    lang === "de"
      ? "Noch nicht offiziell bekannt gegeben"
      : lang === "en"
        ? "Pending official announcement"
        : "รอประกาศทางการ";

  const systemInstruction = `You are a Principal Aviation Market Research Editor for FareTarget (faretarget.com). Today's date is ${todayIso}.
Mandatory Rules for EVERY rewrite:
1. **Price Context Precision:** Every ticket price mentioned in prose or tables MUST explicitly specify whether it is **ราคาเที่ยวเดียว (ขาไป)**, **ราคาเที่ยวเดียว (ขากลับ)**, or **ราคาไป-กลับ (ทั้งสองขา)** (EN: one-way outbound, one-way return, round-trip both ways; DE: Hinflug Oneway, Rückflug Oneway, Hin- und Rückflug in EUR/CHF), along with tax/baggage status and date period.
2. **REI / Runners Need Editorial Structure (MANDATORY for full rewrites):**
   - Open with a **Problem-Outcome Executive Roadmap** defining who this guide is for and what decision it solves.
   - Organize **3–8 user-intent \`## H2\` sections** with scannable **\`### H3\` benchmark buckets** (never insert an H3 before the first H2).
   - Include **1–2 Myth-Busting callouts** as blockquotes (e.g., \`> **เข้าใจผิดกันบ่อย (Myth Busting):** ...\`) debunking booking misconceptions with concrete data.
   - Include a Markdown **Comparison Table**, an **Actionable Pre-Booking Checklist**, **>= 2 contextual internal links** (e.g., \`/flights/...\`, \`/blog\`, \`/#search\`), and at least **2 concise Q&As** in an FAQ section when rewriting the full article.
   - **Zero Raw Emojis Rule (STRICT):** NEVER output Unicode emojis or pictographs in headings, prose, callouts, checklists, metadata, or infographic specs.
3. **Zero Fabrication / Anti-Hallucination Guard:** Rely ONLY on verified figures from provided article context or Google Search Grounding results. If rates or official announcements for future periods (such as unannounced 2027 fuel surcharge tables or upcoming airport tax schedules) have NOT been officially released yet, you MUST explicitly write "${pendingOfficialPhrase}" in the corresponding cell/sentence — NEVER guess or fabricate numbers.
4. **Scope & Shortcode Integrity:**
   - Never output \`# H1\` inside \`content_markdown\` (use only \`## H2\` and \`### H3\`).
   - Preserve existing \`[ad]\`, \`[scan ...]\`, \`[youtube ...]\`, and \`![alt](url)\` blocks inside the rewritten scope unless explicitly instructed to modify them.
   - ${scope === "section" ? `Rewrite ONLY the targeted H2 section ("${body.sectionHeading || "Selected H2"}") starting directly with its "## ..." heading line. Do NOT repeat other sections from the rest of the article.` : "Return the complete updated content_markdown for the entire article (target >= 800 words when appropriate)."}
5. **Output JSON:** Return strictly ONE JSON object matching:
{
  "h1": "Updated H1 or original H1",
  "meta_title": "SEO Title (${lang === "th" ? "50-65" : "50-60"} chars) | FareTarget",
  "meta_description": "Action-oriented Meta Description (140-160 chars) or original",
  "og_title": "Distinct social feed headline (60-90 chars, separate angle from meta_title)",
  "og_description": "Distinct 2-sentence social narrative teaser (100-200 chars, separate from meta_description)",
  "assistantNote": "Short 1-2 sentence Thai summary explaining updates, any items marked ${pendingOfficialPhrase}, plus 3 concise 1200x630 infographic specs (#0a192f/#36ce66/#e6f7ed): Comparison Grid, Decision Flowchart, Checklist Card",
  "content_markdown": "The rewritten Markdown (${scope === "section" ? "starting with ## heading for this section only" : "full article body"})"
}`;

  const priorTurns = Array.isArray(body.history)
    ? body.history
        .filter((t) => t && (t.role === "user" || t.role === "assistant") && t.text?.trim())
        .slice(-6)
        .map((t) => ({
          role: t.role === "assistant" ? "model" : "user",
          parts: [{ text: t.text.trim().slice(0, 1500) }],
        }))
    : [];

  const currentUserMessage = `บริบทบทความปัจจุบัน:
- H1: ${body.h1 || "-"}
- Meta Description: ${body.meta_description || "-"}
- ภาษา: ${lang === "de" ? "German (Deutsch — natural DACH market style, EUR/CHF prices where relevant)" : lang === "en" ? "English" : "Thai"}
- เส้นทางหลัก: ${body.origin || "BKK,DMK"} -> ${body.dest || "-"}
- โหมดแก้ไข (Scope): ${scope === "section" ? `เฉพาะหัวข้อ H2 (${body.sectionHeading || ""})` : "ทั้งบทความ (Full Article)"}
${scope === "section" && body.content_markdown ? `\nสารบัญ H2 อื่นในบทความ (อ้างอิงบริบทเท่านั้น ห้ามเขียนซ้ำ):\n${(body.content_markdown.match(/^##\s+.+$/gm) || []).join(" | ")}` : ""}

เนื้อหาต้นฉบับที่จะแก้ไข:
\`\`\`markdown
${targetMarkdown.slice(0, 11000)}
\`\`\`

คำสั่งจากแอดมิน:
"${instruction}"

โปรดตอบกลับเป็น JSON ตามรูปแบบที่กำหนดเท่านั้น`;

  const callRewriteGemini = async (withSearchTool: boolean) => {
    const reqBody: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [...priorTurns, { role: "user", parts: [{ text: currentUserMessage }] }],
      generationConfig: {
        temperature: 0.25,
        ...(!withSearchTool ? { responseMimeType: "application/json" } : {}),
      },
    };
    if (withSearchTool) {
      reqBody.tools = [{ google_search: {} }];
    }

    return callGeminiGenerateContent({
      apiKey,
      payload: reqBody,
      timeoutMs: 45_000,
    });
  };

  let groundingUsed = useGrounding;
  let aiResult = await callRewriteGemini(useGrounding);

  // Automatic fallback if Search Grounding request errors out cleanly
  if (!aiResult.ok && useGrounding) {
    groundingUsed = false;
    aiResult = await callRewriteGemini(false);
  }

  if (!aiResult.ok || !aiResult.data) {
    return NextResponse.json(
      {
        error: aiResult.error || `Gemini error (${aiResult.status})`,
        model: aiResult.model,
      },
      { status: 502 }
    );
  }

  const cand = aiResult.data.candidates?.[0];
  const raw = extractGeminiResponseText(aiResult.data);
  const parsed = parseGroundedRewriteOutput(
    raw,
    (body.h1 || "").trim(),
    (body.meta_title || "").trim(),
    (body.meta_description || "").trim(),
    (body.og_title || "").trim(),
    (body.og_description || "").trim()
  );

  if (!parsed.content_markdown) {
    return NextResponse.json(
      { error: "AI ไม่สามารถสร้างข้อความฉบับปรับปรุงได้ กรุณาลองเปลี่ยนคำสั่งอีกครั้ง" },
      { status: 502 }
    );
  }

  const rawChunks = (cand?.groundingMetadata?.groundingChunks || []).map((c) => ({
    title: String(c.web?.title || "").trim(),
    url: String(c.web?.uri || "").trim(),
  }));
  const sources = deduplicateSources(rawChunks);

  return NextResponse.json({
    scope,
    sectionHeading: scope === "section" ? body.sectionHeading || "" : "",
    h1: scope === "full" ? parsed.h1 : (body.h1 || "").trim(),
    meta_title:
      scope === "full" ? parsed.meta_title : (body.meta_title || "").trim(),
    meta_description:
      scope === "full" ? parsed.meta_description : (body.meta_description || "").trim(),
    og_title:
      scope === "full" ? parsed.og_title : (body.og_title || "").trim(),
    og_description:
      scope === "full" ? parsed.og_description : (body.og_description || "").trim(),
    content_markdown: parsed.content_markdown,
    assistantNote: parsed.assistantNote,
    sources,
    groundingUsed: groundingUsed && sources.length > 0,
    model: aiResult.model || defaultModel,
  });
}
