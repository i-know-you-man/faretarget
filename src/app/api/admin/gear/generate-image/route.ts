import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { generateCoverImageWithGemini } from "@/lib/gemini-blog-ai";

interface GenerateGearImageRequest {
  slug?: string;
  title_th?: string;
  title_en?: string;
  subtitle_th?: string;
  subtitle_en?: string;
  category?: string;
  merchant?: string;
  country_code?: string;
  region_slug?: string;
  province_slugs?: string[];
  custom_prompt?: string;
  variation?: number;
}

const VARIATION_HINTS = [
  "golden hour sunlight, wide establishing composition",
  "crisp morning natural daylight, vibrant clean editorial framing",
  "atmospheric twilight glow, shallow depth of field, cinematic travel look",
  "bright sunny travel magazine aesthetic, dynamic perspective",
];

function buildGearImagePrompt(body: GenerateGearImageRequest): string {
  const customPrompt = String(body.custom_prompt || "").trim();
  const titleTh = String(body.title_th || "").trim();
  const titleEn = String(body.title_en || "").trim();
  const subtitle = String(body.subtitle_en || body.subtitle_th || "").trim();
  const category = String(body.category || "klook").toLowerCase();
  const region = String(body.region_slug || "").toLowerCase();
  const provinces = Array.isArray(body.province_slugs)
    ? body.province_slugs.map((s) => String(s).toLowerCase())
    : [];
  const variationIdx = Math.abs(Number(body.variation) || 0) % VARIATION_HINTS.length;
  const variationHint = VARIATION_HINTS[variationIdx];

  if (customPrompt) {
    const contextTitle = titleEn || titleTh;
    return [
      `Editorial travel photograph depicting: ${customPrompt}`,
      contextTitle ? `Subject context: ${contextTitle}` : "",
      variationHint,
    ]
      .filter(Boolean)
      .join(". ");
  }

  const combined = `${titleTh} ${titleEn} ${subtitle} ${provinces.join(" ")} ${region}`.toLowerCase();

  // Specific iconic Thailand & Asia scenes
  if (combined.includes("อินทนนท์") || combined.includes("inthanon")) {
    return `Doi Inthanon National Park in Chiang Mai, Northern Thailand: iconic twin royal pagodas surrounded by misty mountain peaks, pine forests, and a dramatic sea of clouds, ${variationHint}`;
  }
  if (combined.includes("วัดร่องขุ่น") || combined.includes("chiang rai") || combined.includes("เชียงราย")) {
    return `Scenic Northern Thailand mountain viewpoints and serene temple architecture in Chiang Rai surrounded by lush green hills, ${variationHint}`;
  }
  if (combined.includes("เจ้าพระยา") || combined.includes("chao phraya")) {
    return `Luxury illuminated river dinner cruise boat gliding along the Chao Phraya River in Bangkok at twilight, with golden reflections on the water and Wat Arun temple softly glowing in the background, ${variationHint}`;
  }
  if (combined.includes("พัทยา") || combined.includes("pattaya")) {
    return `Vibrant Pattaya coastal bay and palm-lined beach promenade in Eastern Thailand with clear blue sea and resort skyline, ${variationHint}`;
  }
  if (combined.includes("พีพี") || combined.includes("phi phi") || combined.includes("กระบี่") || combined.includes("krabi") || combined.includes("ภูเก็ต") || combined.includes("phuket")) {
    return `Phi Phi Islands and Andaman Sea in Southern Thailand: emerald turquoise water, dramatic limestone cliffs, and a sleek white speedboat anchored near pristine white sand, ${variationHint}`;
  }
  if (combined.includes("ชินคันเซ็น") || combined.includes("shinkansen") || combined.includes("jr pass") || combined.includes("usj") || combined.includes("japan") || combined.includes("ญี่ปุ่น")) {
    return `Sleek white-and-blue Japanese Shinkansen bullet train gliding past snow-capped Mount Fuji framed by soft pink cherry blossoms under a clear sky, ${variationHint}`;
  }

  // Category-aware scenes
  if (category === "esim") {
    const cityMood =
      body.country_code === "KR"
        ? "Seoul Namsan Tower and modern neon skyline"
        : body.country_code === "JP"
          ? "Tokyo evening neon cityscape"
          : "bustling Asian travel cityscape";
    return `Traveler hand holding a sleek modern frameless smartphone showing an abstract glowing teal 5G signal wave UI (zero readable text) against softly blurred ${cityMood} bokeh lights, ${variationHint}`;
  }

  if (category === "insurance") {
    return `Clean minimalist flat-lay on an airport lounge table: a deep navy leather passport cover, blank minimalist boarding pass paper card, sleek sunglasses, porcelain espresso cup, and subtle translucent emerald glass shield charm with airport tarmac softly blurred behind, ${variationHint}`;
  }

  if (category === "transfer") {
    if (region.includes("north") || combined.includes("เชียงใหม่") || combined.includes("chiang mai")) {
      return `Modern comfortable white tourist minivan driving along a scenic misty green mountain highway in Northern Thailand (Chiang Mai to Chiang Rai), ${variationHint}`;
    }
    return `Modern white passenger catamaran ferry moored at a scenic coastal pier in Southern Thailand with turquoise water and tropical palm hills, ${variationHint}`;
  }

  if (category === "gear") {
    return `Minimalist studio flat-lay on a warm light-gray stone surface featuring a matte-navy universal GaN travel power adapter, neatly coiled braided USB-C cables, slim brushed-metal power bank, and dark-slate tech organizer pouch, ${variationHint}`;
  }

  const locDesc = provinces.length > 0 ? provinces.join(", ") : body.country_code || "Thailand & Asia";
  return `Authentic editorial travel photography representing "${titleEn || titleTh}" in ${locDesc}, ${variationHint}`;
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: GenerateGearImageRequest = {};
  try {
    body = (await req.json()) as GenerateGearImageRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const promptUsed = buildGearImagePrompt(body);
  const slugPrefix = (body.slug || body.title_en || "travel-gear")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "travel-gear";

  const result = await generateCoverImageWithGemini({
    prompt: promptUsed,
    slugPrefix,
  });

  if (!result.generated || !result.url) {
    return NextResponse.json(
      { error: result.error || "ไม่สามารถสร้างรูปภาพด้วย AI ได้ในขณะนี้" },
      { status: 502 }
    );
  }

  return NextResponse.json({
    url: result.url,
    storage: result.storage,
    model: result.model,
    promptUsed,
  });
}
