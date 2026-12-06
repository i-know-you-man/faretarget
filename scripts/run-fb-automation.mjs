#!/usr/bin/env node
/**
 * FareTarget Phase 3: Facebook Auto-Post & Group Reply Copilot CLI Runner
 *
 * Usage Examples:
 * 1) Scan a Facebook Group flight question & output PNG card URL + 3 replies:
 *    node scripts/run-fb-automation.mjs --group-question "หาตั๋วเครื่องบินไปฮ่องกง 8-10/1/27 2 ใบ"
 *
 * 2) Generate today's Facebook Page deal post (Pillar: daily_deal | split_hack | airport_compare):
 *    node scripts/run-fb-automation.mjs --daily-deal --pillar daily_deal --route bkk-to-hkg
 *
 * 3) Generate & auto-publish to Facebook Page (+ First Comment) via Graph API:
 *    node scripts/run-fb-automation.mjs --daily-deal --pillar daily_deal --publish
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

function parseArgs(argv) {
  const opts = {
    baseUrl: process.env.FARETARGET_ADMIN_BASE_URL || "http://localhost:3000",
    groupQuestion: "",
    dailyDeal: false,
    pillar: "daily_deal",
    routeSlug: "",
    publish: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--base-url" && argv[i + 1]) opts.baseUrl = argv[++i];
    else if (a === "--group-question" && argv[i + 1]) opts.groupQuestion = argv[++i];
    else if (a === "--daily-deal") opts.dailyDeal = true;
    else if (a === "--pillar" && argv[i + 1]) opts.pillar = argv[++i];
    else if (a === "--route" && argv[i + 1]) opts.routeSlug = argv[++i];
    else if (a === "--publish") opts.publish = true;
  }
  return opts;
}

async function main() {
  loadEnvLocal();
  const opts = parseArgs(process.argv.slice(2));
  const base = opts.baseUrl.replace(/\/+$/, "");
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(base);
  const adminSecret = (process.env.ADMIN_API_SECRET || (isLocal ? "faretarget-local-admin" : "")).trim();

  const headers = { "Content-Type": "application/json" };
  if (adminSecret) headers["x-admin-secret"] = adminSecret;

  if (opts.groupQuestion) {
    console.log(`[FareTarget Group Copilot] Scanning question: "${opts.groupQuestion}" ...`);
    const resp = await fetch(`${base}/api/admin/social/group-copilot`, {
      method: "POST",
      headers,
      body: JSON.stringify({ question: opts.groupQuestion }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      console.error("[FareTarget Group Copilot] Error:", data);
      process.exit(1);
    }
    console.log(
      JSON.stringify(
        {
          parsed: data.parsed,
          bestOneWayCard: data.bestOneWayOutDeal,
          bestRoundTripCard: data.bestOverallDeal,
          replies: data.replyOptions?.map((r) => ({
            id: r.id,
            label: r.label,
            replyText: r.replyText,
            pngCardUrl: `${base}${r.recommendedCard.ogPngUrl}`,
          })),
        },
        null,
        2
      )
    );
    return;
  }

  console.log(`[FareTarget FB Auto-Post] Generating ${opts.pillar} post ...`);
  const resp = await fetch(`${base}/api/admin/social/daily-deal`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      pillar: opts.pillar,
      routeSlug: opts.routeSlug || undefined,
      autoPublish: opts.publish,
    }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    console.error("[FareTarget FB Auto-Post] Error:", data);
    process.exit(1);
  }
  console.log(JSON.stringify(data, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
