import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  getNextQueuedTopic,
  getTopicQueueById,
  upsertTopicQueueItem,
} from "@/lib/automation-store";
import {
  auditBlogPostSeo,
  sanitizeSlug,
  upsertBlogPost,
} from "@/lib/blog-store";
import type { BlogTopicQueueItem } from "@/lib/blog-types";
import {
  generateBlogDraftPipeline,
  generateCoverImageWithGemini,
} from "@/lib/gemini-blog-ai";
import {
  buildCleanSeoImageSlug,
  buildInfographicSummaryCaption,
  localizePlaceLabel,
} from "@/lib/blog-visual-labels";
import { sendLineReviewNotification } from "@/lib/line-notify";
import {
  fetchReferenceUrlExtract,
  fetchRoutePriceBenchmarks,
} from "@/lib/research-fetcher";

interface RunAutomationPayload {
  queueId?: string;
  useNextQueued?: boolean;
  topic?: string;
  targetSlug?: string;
  lang?: "th" | "en" | "de";
  translationGroupId?: string;
  category?: string;
  origin?: string;
  dest?: string;
  referenceUrls?: string[];
  extraInstructions?: string;
  pastedSourceText?: string;
  includeLiveFares?: boolean;
  generateInfographic?: boolean;
  generateAiCover?: boolean;
  sendLineNotify?: boolean;
}

function verifyCronSecret(req: NextRequest): boolean {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (!cronSecret) return false;
  const authHeader = (req.headers.get("authorization") || "").trim();
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerCron = (req.headers.get("x-cron-secret") || "").trim();
  const candidate = bearer || headerCron;
  if (candidate.length !== cronSecret.length) return false;
  let diff = 0;
  for (let i = 0; i < cronSecret.length; i++) {
    diff |= candidate.charCodeAt(i) ^ cronSecret.charCodeAt(i);
  }
  return diff === 0;
}

function insertInfographicIntoMarkdown(
  markdown: string,
  imageUrl: string,
  altText: string,
  summaryCaption?: string
): string {
  const cleanUrl = imageUrl.trim();
  if (!cleanUrl) return markdown;
  const cleanAlt = (altText || "อินโฟกราฟิกสรุปข้อมูลเส้นทางบิน FareTarget").replace(
    /[\[\]]+/g,
    ""
  );
  const cleanCaption = (summaryCaption || cleanAlt || "faretarget.com")
    .replace(/["\r\n]+/g, " ")
    .trim();
  const block = `\n![${cleanAlt}](${cleanUrl} "${cleanCaption}")\n`;

  const h2Matches = Array.from(markdown.matchAll(/^##\s+.+$/gm));
  if (h2Matches.length >= 2 && h2Matches[1].index !== undefined) {
    const idx = h2Matches[1].index;
    return `${markdown.slice(0, idx).trimEnd()}\n${block}\n${markdown.slice(idx)}`;
  }
  return `${markdown.trimEnd()}\n${block}`;
}

export async function POST(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  const cronAuthorized = verifyCronSecret(req);
  if (!adminAuth.ok && !cronAuthorized) {
    return NextResponse.json(
      { error: adminAuth.reason || "Unauthorized" },
      { status: 401 }
    );
  }

  let body: RunAutomationPayload = {};
  try {
    body = (await req.json()) as RunAutomationPayload;
  } catch {
    body = {};
  }

  let queueItem: BlogTopicQueueItem | null = null;
  if (body.queueId) {
    queueItem = await getTopicQueueById(body.queueId);
    if (!queueItem) {
      return NextResponse.json({ error: "ไม่พบหัวข้อในคิวที่เลือก" }, { status: 404 });
    }
  } else if (body.useNextQueued || !String(body.topic || "").trim()) {
    queueItem = await getNextQueuedTopic();
    if (!queueItem && !String(body.topic || "").trim()) {
      return NextResponse.json(
        { error: "ไม่มีหัวข้อสถานะ queued ในคิว กรุณาเพิ่มหัวข้อหรือระบุ topic โดยตรง" },
        { status: 404 }
      );
    }
  }

  const topic = String(body.topic || queueItem?.topic || "").trim();
  const targetSlug = sanitizeSlug(body.targetSlug || queueItem?.target_slug || "");
  const postLang: "th" | "en" | "de" =
    (body.lang || queueItem?.lang) === "en"
      ? "en"
      : (body.lang || queueItem?.lang) === "de"
        ? "de"
        : "th";
  const translationGroupId =
    body.translationGroupId ?? queueItem?.translation_group_id ?? null;
  const category = String(body.category || queueItem?.category || "guides").trim();
  const origin = String(body.origin || queueItem?.origin || "BKK,DMK").trim().toUpperCase();
  const dest = String(body.dest || queueItem?.dest || "").trim().toUpperCase();
  const referenceUrls = Array.isArray(body.referenceUrls)
    ? body.referenceUrls.map((u) => String(u).trim()).filter(Boolean)
    : queueItem?.reference_urls || [];
  const extraInstructions = String(
    body.extraInstructions ?? queueItem?.extra_instructions ?? ""
  ).trim();
  const pastedSourceText = String(body.pastedSourceText || "").trim();
  const generateInfographic =
    body.generateInfographic ?? queueItem?.generate_infographic ?? true;
  const generateAiCover = body.generateAiCover ?? queueItem?.generate_ai_cover ?? true;
  const includeLiveFares = body.includeLiveFares !== false;
  const sendLineNotify = body.sendLineNotify !== false;

  if (queueItem) {
    queueItem = await upsertTopicQueueItem({
      id: queueItem.id,
      topic: queueItem.topic,
      status: "running",
      error_message: "",
      last_run_at: new Date().toISOString(),
    });
  }

  try {
    // 1. Parallel research: fetch references + scan live/benchmark fares
    const [extracts, benchmarks] = await Promise.all([
      Promise.all(referenceUrls.slice(0, 5).map(fetchReferenceUrlExtract)),
      fetchRoutePriceBenchmarks({
        origin,
        dest,
        topic,
        includeLiveFares,
      }),
    ]);

    // 2. Draft article JSON + localized Infographic spec (Gemini API or Local Synthesizer fallback)
    const draft = await generateBlogDraftPipeline({
      topic,
      targetSlug,
      lang: postLang,
      category,
      origin,
      dest,
      extraInstructions,
      pastedSourceText,
      extracts,
      benchmarks,
    });

    // Ensure unique clean SEO slug without raw COUNTRY_ / BKK,DMK tokens
    const uniqueSuffix = Date.now().toString(36).slice(-4);
    const candidateSlug = targetSlug || draft.slug || `faretarget-guide-${uniqueSuffix}`;
    const cleanCoverPrefix = buildCleanSeoImageSlug(origin, dest || draft.cta_dest, candidateSlug);

    // 3. Optional AI Cover Illustration via Workers AI
    const imageResult = generateAiCover
      ? await generateCoverImageWithGemini({
          prompt: draft.cover_image_prompt,
          slugPrefix: cleanCoverPrefix,
        })
      : { generated: false, error: "AI Cover generation disabled" };

    // 4. Persist initial pending_review post so /api/infographic/[id].svg is resolvable
    const saveInitial = async (slugToUse: string) =>
      upsertBlogPost({
        slug: slugToUse,
        status: "pending_review",
        lang: postLang,
        translation_group_id: translationGroupId,
        h1: draft.h1,
        meta_title: draft.meta_title,
        meta_description: draft.meta_description,
        og_title: draft.og_title,
        og_description: draft.og_description,
        excerpt: draft.excerpt,
        cover_image_url: imageResult.generated ? imageResult.url || "" : "",
        cover_image_alt: draft.cover_image_alt,
        category: draft.category,
        tags: draft.tags,
        content_markdown: draft.content_markdown,
        faqs_json: draft.faqs_json,
        references_json: draft.references_json,
        infographic_json: generateInfographic ? draft.infographic_spec : null,
        cta_origin: draft.cta_origin,
        cta_dest: draft.cta_dest,
        cta_label: draft.cta_label,
        ai_generated: true,
        ai_provider: `${draft.aiProviderMode}:${draft.modelUsed}`,
        admin_notes: draft.admin_notes,
        author_name: "FareTarget AI Research",
      });

    let savedPost;
    try {
      savedPost = await saveInitial(candidateSlug);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Slug") || msg.includes("duplicate") || msg.includes("unique")) {
        savedPost = await saveInitial(`${candidateSlug}-${uniqueSuffix}`);
      } else {
        throw err;
      }
    }

    // 5. Attach /api/infographic/[id].svg inside Markdown + dedicated Dark Navy /api/blog-cover/[id].svg fallback
    let updatedMarkdown = savedPost.content_markdown;
    let updatedCoverUrl = savedPost.cover_image_url;
    const origHuman = localizePlaceLabel(origin, postLang);
    const destHuman = localizePlaceLabel(dest || draft.cta_dest, postLang);
    const naturalCoverAlt =
      savedPost.cover_image_alt ||
      (postLang === "de"
        ? `FareTarget Flugpreisvergleich und Routen-Guide von ${origHuman} nach ${destHuman}`
        : postLang === "en"
          ? `FareTarget flight price comparison and route guide from ${origHuman} to ${destHuman}`
          : `ภาพหน้าปกคู่มือเดินทางและเทียบราคาตั๋วเครื่องบิน ${origHuman} ไป ${destHuman} จาก FareTarget`);

    if (!updatedCoverUrl) {
      updatedCoverUrl = `/api/blog-cover/${savedPost.id}.svg`;
    }

    if (generateInfographic) {
      const infUrl = `/api/infographic/${savedPost.id}.svg`;
      const summaryCaption = buildInfographicSummaryCaption({
        spec: draft.infographic_spec,
        origin,
        dest: dest || draft.cta_dest,
        lowestPriceThb: benchmarks.lowestPriceThb,
        lang: postLang,
      });
      updatedMarkdown = insertInfographicIntoMarkdown(
        savedPost.content_markdown,
        infUrl,
        draft.infographic_spec.altText,
        summaryCaption
      );
    }

    if (generateInfographic || updatedCoverUrl !== savedPost.cover_image_url) {
      savedPost = await upsertBlogPost({
        id: savedPost.id,
        slug: savedPost.slug,
        status: "pending_review",
        lang: savedPost.lang,
        translation_group_id: savedPost.translation_group_id,
        h1: savedPost.h1,
        meta_title: savedPost.meta_title,
        meta_description: savedPost.meta_description,
        og_title: savedPost.og_title || draft.og_title,
        og_description: savedPost.og_description || draft.og_description,
        excerpt: savedPost.excerpt,
        cover_image_url: updatedCoverUrl,
        cover_image_alt: naturalCoverAlt,
        category: savedPost.category,
        tags: savedPost.tags,
        content_markdown: updatedMarkdown,
        faqs_json: savedPost.faqs_json,
        references_json: savedPost.references_json,
        infographic_json: savedPost.infographic_json,
        cta_origin: savedPost.cta_origin,
        cta_dest: savedPost.cta_dest,
        cta_label: savedPost.cta_label,
        ai_generated: true,
        ai_provider: savedPost.ai_provider,
        admin_notes: savedPost.admin_notes,
        author_name: savedPost.author_name,
      });
    }

    const seoAudit = auditBlogPostSeo(savedPost);

    if (queueItem) {
      queueItem = await upsertTopicQueueItem({
        id: queueItem.id,
        topic: queueItem.topic,
        status: "completed",
        generated_post_id: savedPost.id,
        ai_provider: savedPost.ai_provider || draft.modelUsed,
        error_message: "",
        last_run_at: new Date().toISOString(),
      });
    }

    // 6. Send LINE OA Push Notification to Admin when requested
    const siteUrlBase =
      process.env.NEXT_PUBLIC_SITE_URL && !req.nextUrl.origin.includes("localhost")
        ? process.env.NEXT_PUBLIC_SITE_URL
        : req.nextUrl.origin;

    const lineNotification = sendLineNotify
      ? await sendLineReviewNotification(savedPost, seoAudit, { siteUrlBase })
      : null;

    return NextResponse.json(
      {
        post: savedPost,
        seoAudit,
        infographicSpec: generateInfographic ? draft.infographic_spec : null,
        aiProviderMode: draft.aiProviderMode,
        modelUsed: draft.modelUsed,
        mediaAnalyzedUrls: draft.mediaAnalyzedUrls,
        extracts: extracts.map((e) => ({
          url: e.url,
          sourceKind: e.sourceKind,
          title: e.title,
          authorName: e.authorName,
          fetched: e.fetched,
          error: e.error,
        })),
        benchmarks: {
          provider: benchmarks.provider,
          lowestPriceThb: benchmarks.lowestPriceThb,
          offerCount: benchmarks.topOffers.length,
        },
        imageResult,
        lineNotification,
        queueItem,
      },
      { status: 201 }
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Automation pipeline failed";
    if (queueItem) {
      await upsertTopicQueueItem({
        id: queueItem.id,
        topic: queueItem.topic,
        status: "failed",
        error_message: errMsg.slice(0, 240),
        last_run_at: new Date().toISOString(),
      });
    }
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
