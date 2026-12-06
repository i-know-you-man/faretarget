#!/usr/bin/env node
/**
 * FareTarget Phase 2 Blog Automation CLI Runner
 * Usage:
 *   node scripts/run-blog-automation.mjs --next-queue
 *   node scripts/run-blog-automation.mjs --topic "นาริตะ vs ฮาเนดะ" --origin BKK,DMK --dest METRO_TYO --refs https://www.narita-airport.jp/en/access/
 */

import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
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

function parseArgs(argv) {
  const opts = {
    baseUrl: process.env.FARETARGET_ADMIN_BASE_URL || "http://localhost:3001",
    useNextQueued: false,
    topic: "",
    origin: "BKK,DMK",
    dest: "",
    category: "guides",
    refs: [],
    noCover: false,
    noInfographic: false,
    noLine: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--next-queue") opts.useNextQueued = true;
    else if (arg === "--base-url" && argv[i + 1]) opts.baseUrl = argv[++i];
    else if (arg === "--topic" && argv[i + 1]) opts.topic = argv[++i];
    else if (arg === "--origin" && argv[i + 1]) opts.origin = argv[++i];
    else if (arg === "--dest" && argv[i + 1]) opts.dest = argv[++i];
    else if (arg === "--category" && argv[i + 1]) opts.category = argv[++i];
    else if (arg === "--refs" && argv[i + 1]) {
      opts.refs.push(
        ...argv[++i]
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      );
    } else if (arg === "--no-cover") opts.noCover = true;
    else if (arg === "--no-infographic") opts.noInfographic = true;
    else if (arg === "--no-line") opts.noLine = true;
  }
  return opts;
}

async function main() {
  loadEnvLocal();
  const opts = parseArgs(process.argv.slice(2));
  const base = opts.baseUrl.replace(/\/+$/, "");

  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(base);
  const adminSecret = (process.env.ADMIN_API_SECRET || (isLocal ? "faretarget-local-admin" : "")).trim();
  const cronSecret = (process.env.CRON_SECRET || "").trim();

  if (!adminSecret && !cronSecret) {
    console.error("Error: Please set ADMIN_API_SECRET or CRON_SECRET before targeting a remote host.");
    process.exit(1);
  }

  const headers = { "Content-Type": "application/json" };
  if (adminSecret) headers["x-admin-secret"] = adminSecret;
  if (cronSecret) headers.Authorization = `Bearer ${cronSecret}`;

  const payload = opts.topic
    ? {
        topic: opts.topic,
        origin: opts.origin,
        dest: opts.dest,
        category: opts.category,
        referenceUrls: opts.refs,
        generateInfographic: !opts.noInfographic,
        generateAiCover: !opts.noCover,
        sendLineNotify: !opts.noLine,
      }
    : {
        useNextQueued: true,
        generateInfographic: !opts.noInfographic,
        generateAiCover: !opts.noCover,
        sendLineNotify: !opts.noLine,
      };

  console.log(`[FareTarget Automation] Calling ${base}/api/admin/automation/run ...`);
  const resp = await fetch(`${base}/api/admin/automation/run`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const data = await resp.json();
  if (!resp.ok) {
    console.error(`[FareTarget Automation] Failed (${resp.status}):`, data.error || data);
    process.exit(1);
  }

  console.log(
    JSON.stringify(
      {
        status: "ok",
        postId: data.post?.id,
        slug: data.post?.slug,
        h1: data.post?.h1,
        reviewStatus: data.post?.status,
        aiProviderMode: data.aiProviderMode,
        modelUsed: data.modelUsed,
        seoCanPublish: data.seoAudit?.canPublish,
        lineNotificationSent: data.lineNotification?.sent ?? false,
        lineMode: data.lineNotification?.mode,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
