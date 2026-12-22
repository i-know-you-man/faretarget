import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  buildSheetSyncSlug,
  parseKeywordsToTags,
  transformSheetArticleHtml,
  type SheetQueueItem,
} from "@/lib/blog-sheets-sync";
import { listAdminBlogPosts, sanitizeSlug, upsertBlogPost } from "@/lib/blog-store";
import type { BlogLangCode } from "@/lib/blog-types";

function verifyCronSecret(req: NextRequest): boolean {
  const cronSecret = (
    process.env.SYNC_CRON_SECRET ||
    process.env.CRON_SECRET ||
    ""
  ).trim();
  if (!cronSecret) return false;
  const authHeader = (req.headers.get("authorization") || "").trim();
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerCron = (req.headers.get("x-cron-secret") || "").trim();
  const candidate = bearer || headerCron;
  return Boolean(candidate && candidate === cronSecret);
}

async function callbackAppsScript(
  webappUrl: string,
  token: string,
  payload: {
    action: "mark_synced" | "mark_error";
    row: number;
    id?: string;
    note?: string;
  }
) {
  await fetch(webappUrl, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token,
      ...payload,
    }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    // Non-fatal callback failure is logged in summary details by caller if needed
  });
}

async function handleSyncFromSheets(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  const cronAuthorized = verifyCronSecret(req);
  if (!adminAuth.ok && !cronAuthorized) {
    return NextResponse.json(
      { error: adminAuth.reason || "Unauthorized" },
      { status: 401 }
    );
  }

  const webappUrl = (process.env.SHEETS_SYNC_WEBAPP_URL || "").trim();
  const syncToken = (process.env.SHEETS_SYNC_TOKEN || "").trim();
  if (!webappUrl || !syncToken) {
    return NextResponse.json(
      {
        error:
          "ยังไม่ได้ตั้งค่า SHEETS_SYNC_WEBAPP_URL หรือ SHEETS_SYNC_TOKEN ใน environment variables",
      },
      { status: 500 }
    );
  }

  const fetchUrl = `${webappUrl}${webappUrl.includes("?") ? "&" : "?"}token=${encodeURIComponent(syncToken)}`;
  let sheetData: { ok?: boolean; items?: SheetQueueItem[]; error?: string };
  try {
    const resp = await fetch(fetchUrl, {
      method: "GET",
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
    const text = await resp.text();
    if (!resp.ok) {
      return NextResponse.json(
        {
          error: `Google Sheets WebApp returned HTTP ${resp.status}`,
          details: text.slice(0, 240),
        },
        { status: 502 }
      );
    }
    sheetData = JSON.parse(text) as {
      ok?: boolean;
      items?: SheetQueueItem[];
      error?: string;
    };
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Failed fetching Google Sheets WebApp: ${err.message}`
            : "Failed fetching Google Sheets WebApp",
      },
      { status: 502 }
    );
  }

  if (sheetData.error) {
    return NextResponse.json(
      { error: `Apps Script error: ${sheetData.error}` },
      { status: 502 }
    );
  }

  const items = Array.isArray(sheetData.items) ? sheetData.items : [];
  const existingPosts = await listAdminBlogPosts("all");
  const existingSlugs = new Set(
    existingPosts.map((p) => sanitizeSlug(p.slug || "")).filter(Boolean)
  );

  let created = 0;
  let skipped = 0;
  let failed = 0;
  const details: Array<{
    row: number;
    id?: string;
    slug: string;
    result: "created" | "skipped" | "failed";
    message?: string;
  }> = [];

  for (const item of items) {
    const rawSlug = buildSheetSyncSlug(
      item.id,
      item.topic,
      item.seo_meta_parsed?.slug
    );
    const slug = sanitizeSlug(rawSlug);

    if (existingSlugs.has(slug)) {
      skipped += 1;
      details.push({
        row: item.row,
        id: item.id,
        slug,
        result: "skipped",
        message: "Slug already exists in Supabase",
      });
      continue;
    }

    try {
      const transformed = transformSheetArticleHtml(
        item.article_html || "",
        item.image_specs_raw,
        item.topic
      );

      const seo = item.seo_meta_parsed || {};
      const langRaw = String(item.lang || "th").toLowerCase();
      const lang: BlogLangCode =
        langRaw === "en" ? "en" : langRaw === "de" ? "de" : "th";

      const metaTitle = (
        seo.seo_title ||
        seo.meta_title ||
        transformed.title
      ).trim();
      const metaDescription = (
        seo.meta_description ||
        seo.excerpt ||
        ""
      ).trim();
      const tags = parseKeywordsToTags(seo.focus_keywords || seo.keywords);
      const adminNotes = [
        `Synced from Google Sheets (Row #${item.row}${item.id ? `, ID: ${item.id}` : ""})`,
        transformed.slots.length > 0
          ? `Image Slots: ${transformed.slots.length} (วางรูปแทนกล่องเส้นประสีเหลืองแล้วลบกล่องก่อน Publish)`
          : "",
      ]
        .filter(Boolean)
        .join(" | ");

      const saved = await upsertBlogPost({
        slug,
        status: "draft",
        lang,
        h1: transformed.title,
        meta_title: metaTitle,
        meta_description: metaDescription,
        excerpt: (seo.excerpt || metaDescription || "").trim(),
        category: (seo.category || "guides").trim() || "guides",
        tags,
        content_markdown: transformed.bodyHtml,
        cta_origin: (seo.cta_origin || "BKK,DMK").trim(),
        cta_dest: (seo.cta_dest || "").trim(),
        cta_label: (seo.cta_label || "").trim(),
        ai_generated: true,
        ai_provider: "google_sheets_sync",
        admin_notes: adminNotes,
      });

      existingSlugs.add(sanitizeSlug(saved.slug));
      created += 1;

      await callbackAppsScript(webappUrl, syncToken, {
        action: "mark_synced",
        row: item.row,
        id: item.id,
        note: saved.slug,
      });

      details.push({
        row: item.row,
        id: item.id,
        slug: saved.slug,
        result: "created",
        message: `Inserted draft (${transformed.slots.length} image slots)`,
      });
    } catch (err) {
      failed += 1;
      const msg =
        err instanceof Error ? err.message : "Failed inserting sheet draft";
      await callbackAppsScript(webappUrl, syncToken, {
        action: "mark_error",
        row: item.row,
        id: item.id,
        note: msg.slice(0, 180),
      });
      details.push({
        row: item.row,
        id: item.id,
        slug,
        result: "failed",
        message: msg,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    fetched: items.length,
    created,
    skipped,
    failed,
    details,
  });
}

export async function GET(req: NextRequest) {
  return handleSyncFromSheets(req);
}

export async function POST(req: NextRequest) {
  return handleSyncFromSheets(req);
}
