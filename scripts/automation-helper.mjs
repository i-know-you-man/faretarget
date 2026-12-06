#!/usr/bin/env node
/**
 * FareTarget Blog Automation Helper
 * Commands:
 *   node scripts/automation-helper.mjs --list-state
 *   node scripts/automation-helper.mjs --publish-file .automation-drafts/my-post.json [--queue-id <uuid>]
 *   node scripts/automation-helper.mjs --verify-live <slug>
 */

import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key] && val) {
      process.env[key] = val;
    }
  }
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !serviceKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return { url, serviceKey };
}

function sbHeaders(serviceKey, json = false) {
  const h = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
  };
  if (json) h["Content-Type"] = "application/json";
  return h;
}

function sanitizeSlug(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

function estimateReadingMinutes(markdown) {
  const clean = String(markdown || "").trim();
  if (!clean) return 3;
  const thaiChars = (clean.match(/[\u0E00-\u0E7F]/g) || []).length;
  const nonThaiWords = clean
    .replace(/[\u0E00-\u0E7F]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const approxUnits = thaiChars / 3.5 + nonThaiWords;
  return Math.max(2, Math.min(20, Math.round(approxUnits / 200) || 3));
}

function validatePostPayload(raw) {
  const slug = sanitizeSlug(raw.slug);
  const lang = raw.lang === "en" ? "en" : "th";
  const translationGroupId =
    typeof raw.translation_group_id === "string" && raw.translation_group_id.trim()
      ? raw.translation_group_id.trim()
      : null;
  const h1 = String(raw.h1 || "").trim();
  const metaTitle = String(raw.meta_title || `${h1} | FareTarget`).trim();
  const metaDesc = String(raw.meta_description || raw.excerpt || "").trim();
  const excerpt = String(raw.excerpt || metaDesc).trim();
  const coverUrl = String(raw.cover_image_url || "").trim();
  const coverAlt = String(raw.cover_image_alt || "").trim();
  const markdown = String(raw.content_markdown || "").trim();
  const category = String(raw.category || "guides").trim();
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const faqs = Array.isArray(raw.faqs_json)
    ? raw.faqs_json.filter((f) => f && f.question?.trim() && f.answer?.trim())
    : [];
  const refs = Array.isArray(raw.references_json)
    ? raw.references_json.filter((r) => r && r.title?.trim() && r.url?.trim())
    : [];

  if (slug.length < 3) throw new Error("Invalid slug (must be >= 3 ASCII chars)");
  if (h1.length < 10) throw new Error("h1 too short");
  if (metaDesc.length < 80 || metaDesc.length > 170) {
    throw new Error(`meta_description length (${metaDesc.length}) should be 80-170 chars`);
  }
  const h2Matches = markdown.match(/^##\s+.+$/gm) || [];
  if (h2Matches.length < 2) {
    throw new Error(`Article must have at least 2 H2 headings (found ${h2Matches.length})`);
  }
  if (!coverUrl || coverAlt.length < 5) {
    throw new Error("cover_image_url and descriptive cover_image_alt are required");
  }
  if (coverUrl.startsWith("/")) {
    const localAsset = path.join(process.cwd(), "public", coverUrl.replace(/^\/+/, ""));
    if (!fs.existsSync(localAsset)) {
      throw new Error(`Local cover asset missing: ${localAsset}`);
    }
  }
  if (tags.length < 1) throw new Error("At least 1 tag is required");
  if (refs.length < 1) throw new Error("At least 1 reference URL is required");
  if (faqs.length < 1) throw new Error("At least 1 FAQ item is required");

  const nowIso = new Date().toISOString();
  return {
    slug,
    status: "published",
    lang,
    translation_group_id: translationGroupId,
    h1,
    meta_title: metaTitle,
    meta_description: metaDesc,
    excerpt,
    cover_image_url: coverUrl,
    cover_image_alt: coverAlt,
    category,
    tags,
    content_markdown: markdown,
    faqs_json: faqs,
    references_json: refs,
    cta_origin: String(raw.cta_origin || "BKK,DMK").trim(),
    cta_dest: String(raw.cta_dest || "").trim(),
    cta_label: String(
      raw.cta_label ||
        (lang === "en"
          ? "Compare Live Flight Fares on FareTarget"
          : "สแกนเปรียบเทียบราคาตั๋วบน FareTarget")
    ).trim(),
    ai_generated: true,
    admin_notes: String(raw.admin_notes || "Published by FareTarget Auto Blog Publisher").trim(),
    author_name: String(raw.author_name || "FareTarget Editorial").trim(),
    reading_minutes: Number(raw.reading_minutes) || estimateReadingMinutes(markdown),
    published_at: raw.published_at || nowIso,
    updated_at: nowIso,
  };
}

async function listState() {
  const { url, serviceKey } = getSupabaseConfig();
  const [postsResp, queueResp] = await Promise.all([
    fetch(`${url}/rest/v1/blog_posts?select=id,slug,lang,h1,category,status,published_at&order=published_at.desc.nullslast&limit=200`, {
      headers: sbHeaders(serviceKey),
    }),
    fetch(`${url}/rest/v1/blog_topic_queue?select=*&order=priority.desc,created_at.asc&limit=200`, {
      headers: sbHeaders(serviceKey),
    }),
  ]);

  if (!postsResp.ok) throw new Error(`blog_posts query failed (${postsResp.status})`);
  if (!queueResp.ok) throw new Error(`blog_topic_queue query failed (${queueResp.status})`);

  const posts = await postsResp.json();
  const queue = await queueResp.json();
  const queued = queue.filter((q) => q.status === "queued");

  console.log(
    JSON.stringify(
      {
        publishedCount: posts.filter((p) => p.status === "published").length,
        publishedByLang: {
          th: posts.filter((p) => p.status === "published" && p.lang !== "en").length,
          en: posts.filter((p) => p.status === "published" && p.lang === "en").length,
        },
        existingSlugs: posts.map((p) => `${p.lang || "th"}:${p.slug}`),
        existingTitles: posts.map((p) => p.h1),
        queuedCount: queued.length,
        nextQueuedTopic: queued[0] || null,
      },
      null,
      2
    )
  );
}

async function publishFile(filePath, queueId) {
  const { url, serviceKey } = getSupabaseConfig();
  const resolved = path.isAbsolute(filePath)
    ? filePath
    : path.join(process.cwd(), filePath);
  const raw = JSON.parse(fs.readFileSync(resolved, "utf8"));
  const postPayload = validatePostPayload(raw);

  // Check if a post already exists for (lang, slug)
  const existResp = await fetch(
    `${url}/rest/v1/blog_posts?slug=eq.${encodeURIComponent(postPayload.slug)}&lang=eq.${encodeURIComponent(postPayload.lang)}&select=id&limit=1`,
    { headers: sbHeaders(serviceKey) }
  );
  const existRows = existResp.ok ? await existResp.json() : [];
  const existingId = Array.isArray(existRows) && existRows[0] ? existRows[0].id : null;

  const endpoint = existingId
    ? `${url}/rest/v1/blog_posts?id=eq.${encodeURIComponent(existingId)}`
    : `${url}/rest/v1/blog_posts`;
  let resp = await fetch(endpoint, {
    method: existingId ? "PATCH" : "POST",
    headers: {
      ...sbHeaders(serviceKey, true),
      Prefer: "return=representation",
    },
    body: JSON.stringify(postPayload),
  });

  if (!resp.ok) {
    const errTxt = await resp.text();
    if (errTxt.includes("translation_group_id")) {
      const legacyPayload = { ...postPayload };
      delete legacyPayload.translation_group_id;
      resp = await fetch(endpoint, {
        method: existingId ? "PATCH" : "POST",
        headers: {
          ...sbHeaders(serviceKey, true),
          Prefer: "return=representation",
        },
        body: JSON.stringify(legacyPayload),
      });
    } else {
      throw new Error(`Upsert blog_posts failed (${resp.status}): ${errTxt}`);
    }
  }

  if (!resp.ok) {
    throw new Error(`Upsert blog_posts failed (${resp.status}): ${await resp.text()}`);
  }
  const savedRows = await resp.json();
  const saved = savedRows[0];

  if (queueId) {
    const qResp = await fetch(
      `${url}/rest/v1/blog_topic_queue?id=eq.${encodeURIComponent(queueId)}`,
      {
        method: "PATCH",
        headers: {
          ...sbHeaders(serviceKey, true),
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          status: "completed",
          generated_post_id: saved.id,
          ai_provider: "antigravity-scheduled-editor",
          error_message: "",
          last_run_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      }
    );
    if (!qResp.ok) {
      throw new Error(`Failed updating topic queue (${qResp.status}): ${await qResp.text()}`);
    }
  }

  const blogPath = saved.lang === "en" ? `/en/blog/${saved.slug}` : `/blog/${saved.slug}`;
  console.log(
    JSON.stringify(
      {
        ok: true,
        id: saved.id,
        lang: saved.lang,
        slug: saved.slug,
        h1: saved.h1,
        category: saved.category,
        liveUrl: `https://faretarget.com${blogPath}`,
        coverUrl: `https://faretarget.com${saved.cover_image_url}`,
      },
      null,
      2
    )
  );
}

async function verifyLive(slug, lang = "th") {
  const clean = sanitizeSlug(slug);
  const articlePath = lang === "en" ? `/en/blog/${clean}` : `/blog/${clean}`;
  const articleUrl = `https://faretarget.com${articlePath}`;
  const sitemapUrl = "https://faretarget.com/sitemap.xml";

  const [artResp, mapResp] = await Promise.all([
    fetch(articleUrl, { headers: { "Cache-Control": "no-cache" } }),
    fetch(sitemapUrl, { headers: { "Cache-Control": "no-cache" } }),
  ]);

  const artHtml = await artResp.text();
  const mapXml = await mapResp.text();
  const coverMatch = /src="(\/blog-covers\/[^"]+\.(?:svg|png|webp|jpg))"/i.exec(artHtml);
  let coverStatus = null;
  if (coverMatch) {
    const cResp = await fetch(`https://faretarget.com${coverMatch[1]}`);
    coverStatus = cResp.status;
  }

  const result = {
    articleUrl,
    articleStatus: artResp.status,
    coverPath: coverMatch ? coverMatch[1] : null,
    coverStatus,
    inSitemap: mapXml.includes(articleUrl),
    hasAdsenseMeta: artHtml.includes("google-adsense-account"),
  };
  console.log(JSON.stringify(result, null, 2));
  if (artResp.status !== 200 || (coverStatus !== null && coverStatus !== 200) || !result.inSitemap) {
    process.exit(1);
  }
}

async function main() {
  loadEnvLocal();
  const args = process.argv.slice(2);
  if (args.includes("--list-state")) {
    await listState();
    return;
  }
  const pubIdx = args.indexOf("--publish-file");
  if (pubIdx >= 0 && args[pubIdx + 1]) {
    const qIdx = args.indexOf("--queue-id");
    const queueId = qIdx >= 0 ? args[qIdx + 1] : undefined;
    await publishFile(args[pubIdx + 1], queueId);
    return;
  }
  const verIdx = args.indexOf("--verify-live");
  if (verIdx >= 0 && args[verIdx + 1]) {
    const langIdx = args.indexOf("--lang");
    const langArg = langIdx >= 0 && args[langIdx + 1] === "en" ? "en" : "th";
    await verifyLive(args[verIdx + 1], langArg);
    return;
  }
  console.error(
    "Usage: --list-state | --publish-file <json> [--queue-id <id>] | --verify-live <slug> [--lang th|en]"
  );
  process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
