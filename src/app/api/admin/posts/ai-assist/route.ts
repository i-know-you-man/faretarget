import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { generateCoverImageWithGemini } from "@/lib/gemini-blog-ai";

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

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: {
    action?: "rewrite" | "image_prompt" | "generate_cover";
    h1?: string;
    meta_description?: string;
    content_markdown?: string;
    instruction?: string;
    prompt?: string;
    slug?: string;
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
        { error: res.error || "ไม่สามารถสร้างรูปภาพผ่าน API ได้ (อาจต้องเปิด Billing ใน Google AI Studio)" },
        { status: 400 }
      );
    }
    return NextResponse.json({ url: res.url, model: res.model });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return NextResponse.json({ error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY" }, { status: 500 });
  }

  const textModel = (process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite").trim();

  if (action === "image_prompt") {
    const prompt = `คุณคือ Creative Director ของเว็บ FareTarget (faretarget.com)
สร้างคำสั่ง (Prompt) ภาษาอังกฤษ 1 ชุดสำหรับนำไปสั่ง Gemini (Nano Banana) เจนภาพประกอบบทความขนาด 16:9

หัวข้อบทความ: ${body.h1 || ""}
คำสั่งเพิ่มเติมจากแอดมิน: ${body.instruction || "เน้นภาพถ่ายท่องเที่ยวสไตล์ Editorial สมจริง"}
สรุปเนื้อหา: ${(body.content_markdown || "").slice(0, 1800)}

กฎสำคัญ:
1. "imagePrompt" ต้องเป็นภาษาอังกฤษล้วน 45–85 คำ ระบุมุมกล้อง แสงธรรมชาติ บรรยากาศสถานที่จริง สัดส่วน "16:9 wide landscape editorial travel photography, crisp natural lighting, DSLR quality" และลงท้ายด้วย "Strictly NO text, NO words, NO letters, NO logos, NO watermarks."
2. "altText" ต้องเป็นภาษาไทยสำหรับ SEO (60–110 ตัวอักษร)
3. ตอบเป็น JSON เท่านั้น: {"imagePrompt":"...","altText":"..."}`;

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(textModel)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(20000),
      }
    );

    if (!resp.ok) {
      const errTxt = await resp.text();
      return NextResponse.json({ error: `Gemini error (${resp.status}): ${errTxt.slice(0, 160)}` }, { status: 502 });
    }

    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    const parsed = extractJsonObject(raw);
    return NextResponse.json({
      imagePrompt: String(parsed.imagePrompt || "").trim(),
      altText: String(parsed.altText || "").trim(),
      model: textModel,
    });
  }

  // Default: action === "rewrite"
  if (!body.content_markdown?.trim()) {
    return NextResponse.json({ error: "กรุณามีเนื้อหาบทความก่อนสั่ง AI รีไรท์" }, { status: 400 });
  }

  const rewritePrompt = `คุณคือ Senior Thai Travel SEO Editor ของ FareTarget (faretarget.com)
ปรับแก้บทความด้านล่างนี้ตามคำสั่งของแอดมิน:

คำสั่งของแอดมิน: "${body.instruction || "เรียบเรียงภาษาไทยให้สละสลวย น่าเชื่อถือ และแปลข้อความภาษาอังกฤษดิบๆ ให้เป็นภาษาไทยทั้งหมด"}"

หัวข้อเดิม (H1): ${body.h1 || ""}
Meta Description เดิม: ${body.meta_description || ""}
เนื้อหา Markdown เดิม:
${body.content_markdown.slice(0, 10000)}

กฎเหล็ก:
1. คง shortcode เดิมทั้งหมดไว้ให้ครบ ห้ามลบ ([ad], [scan ...], [youtube ...], และลิงก์รูปภาพ ![...](...) เดิม) เว้นแต่คำสั่งระบุให้แก้
2. ใช้เฉพาะ ## H2 และ ### H3 (ห้ามใส่ # H1 ใน content_markdown)
3. ตอบกลับเป็น JSON เท่านั้น:
{
  "h1": "หัวข้อที่ปรับแล้ว (หรือคงเดิมถ้าไม่จำเป็นต้องเปลี่ยน)",
  "meta_description": "Meta Description ภาษาไทย 125-155 ตัวอักษร",
  "content_markdown": "เนื้อหา Markdown ฉบับปรับปรุงทั้งหมด"
}`;

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(textModel)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: rewritePrompt }] }],
        generationConfig: { temperature: 0.35, responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(35000),
    }
  );

  if (!resp.ok) {
    const errTxt = await resp.text();
    return NextResponse.json({ error: `Gemini error (${resp.status}): ${errTxt.slice(0, 160)}` }, { status: 502 });
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  const parsed = extractJsonObject(raw);

  return NextResponse.json({
    h1: String(parsed.h1 || body.h1 || "").trim(),
    meta_description: String(parsed.meta_description || body.meta_description || "").trim(),
    content_markdown: String(parsed.content_markdown || body.content_markdown || "").trim(),
    model: textModel,
  });
}
