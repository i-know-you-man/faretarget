import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cleanAirlineDisplay } from "./catalog";
import type {
  CurrencyCode,
  LangCode,
  RouteScanSpec,
  StopFilter,
  TripType,
} from "./types";
import { buildGoogleFlightsUrl } from "./urls";

export interface GoogleFlightSamePriceOption {
  airline: string;
  times: string;
  origin: string;
  stopsLabel: string;
}

export interface GoogleFlightBrowserResult {
  routeUid: string;
  status: "OK" | "No Direct Flight" | "Failed";
  priceThb: number | null;
  airline: string;
  times: string;
  stopsLabel: string;
  stopsCount: number;
  isNonstop: boolean;
  winningOrigin: string;
  samePriceCount: number;
  samePriceFlights: GoogleFlightSamePriceOption[];
  liveUrl: string;
  error?: string;
}

interface ParsedGoogleCard {
  price: number;
  airline: string;
  times: string;
  isNonstop: boolean;
  stopsCount: number;
  stopsLabel: string;
  cardOrigin: string;
  cardDest: string;
}

const BLOCKED_HOST_SNIPPETS = [
  "google-analytics.com",
  "googletagmanager.com",
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "pagead2.googlesyndication.com",
];

function extractThbPrices(text: string): number[] {
  const norm = (text || "").replace(/\u202f/g, " ").replace(/\xa0/g, " ");
  const prices: number[] = [];
  const re = /(?:THB|฿)\s*([\d,]+)|([\d,]+)\s*(?:Thai baht|THB|฿|บาท)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(norm)) !== null) {
    const raw = (m[1] || m[2] || "").replace(/,/g, "").trim();
    if (/^\d+$/.test(raw)) {
      const val = Number(raw);
      if (val > 500) prices.push(val);
    }
  }
  return prices;
}

export function parseGoogleFlightCard(
  rawText: string,
  ariaLabel: string,
  allowedOrigins: string[],
  expectedDest: string
): ParsedGoogleCard | null {
  const normText = (rawText || "").replace(/\u202f/g, " ").replace(/\xa0/g, " ");
  const normAria = (ariaLabel || "").replace(/\u202f/g, " ").replace(/\xa0/g, " ");
  const combined = `${normAria}\n${normText}`;

  const prices = extractThbPrices(combined);
  if (prices.length === 0) return null;
  const priceThb = Math.min(...prices);

  const allowedList = allowedOrigins.map((c) => c.trim().toUpperCase()).filter(Boolean);
  const allowedSet = new Set(allowedList);
  let cardOrigin = allowedList[0] || "BKK";
  let cardDest = expectedDest;

  const routeRegex = /\b([A-Z]{3})\s*[–\-—]\s*([A-Z]{3})\b/g;
  const routeMatches: Array<{ orig: string; dest: string }> = [];
  let rm: RegExpExecArray | null;
  while ((rm = routeRegex.exec(normText)) !== null) {
    routeMatches.push({ orig: rm[1], dest: rm[2] });
  }

  const exactMatch =
    routeMatches.find((r) => allowedSet.has(r.orig) && r.dest === expectedDest) ||
    routeMatches.find((r) => allowedSet.has(r.orig));

  if (exactMatch) {
    cardOrigin = exactMatch.orig;
    cardDest = exactMatch.dest;
  } else if (allowedSet.size > 0) {
    const foreignRoute = routeMatches.some(
      (r) => r.dest === expectedDest && !allowedSet.has(r.orig)
    );
    if (foreignRoute) return null;
    const standalone = (normText.match(/\b([A-Z]{3})\b/g) || []).find((tok) =>
      allowedSet.has(tok)
    );
    if (standalone) cardOrigin = standalone;
  }

  const stopMatch = combined.match(/\b(\d+)\s*stops?\b/i);
  const hasNonstopWord = /\bNonstop\b/i.test(combined);

  let isNonstop = false;
  let stopsCount = 1;
  let stopsLabel = "Transit";

  if (hasNonstopWord && !stopMatch) {
    isNonstop = true;
    stopsCount = 0;
    stopsLabel = "Direct (Nonstop)";
  } else if (stopMatch) {
    isNonstop = false;
    stopsCount = Math.max(1, Number(stopMatch[1]) || 1);
    stopsLabel = stopsCount === 1 ? "Transit 1 stop" : `Transit ${stopsCount} stops`;
  }

  let flightTimes = "-";
  const timeMatch = normText.match(
    /(\d{1,2}:\d{2}\s*(?:AM|PM)?)\s*[–\-—]\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?(?:\+\d+)?)/i
  );
  if (timeMatch) {
    const t1 = timeMatch[1].replace(/\s+/g, " ").trim();
    const t2 = timeMatch[2].replace(/\s+/g, " ").trim();
    flightTimes = `${t1} – ${t2}`;
    const durMatch = combined.match(/\b(\d+)\s*hr(?:\s*(\d+)\s*min)?\b/i);
    if (durMatch) {
      const h = durMatch[1];
      const m = durMatch[2] ? ` ${durMatch[2]}m` : "";
      flightTimes = `${flightTimes} • ${h}h${m}`;
    }
  }

  let airlineName = "Unknown Airline";
  const lines = normText
    .split(/\r?\n/)
    .map((ln) => ln.trim())
    .filter(Boolean);
  const ignoreRe =
    /^(THB|฿|\d|Nonstop|\d+\s*stop|hr|min|CO2|avg|emissions|round trip|one way|Separate tickets|self transfer|Avoids|Leaves|Arrives|[A-Z]{3}\s*[–\-—]\s*[A-Z]{3}|[–\-—]$)/i;

  for (let idx = 0; idx < lines.length; idx++) {
    if (/^\d{1,2}:\d{2}\s*(?:AM|PM)?(?:\+\d+)?$/i.test(lines[idx])) {
      for (const cand of lines.slice(idx + 1, idx + 4)) {
        if (!ignoreRe.test(cand) && cand.length >= 2) {
          airlineName = cand;
          break;
        }
      }
      if (airlineName !== "Unknown Airline") break;
    }
  }

  if (airlineName === "Unknown Airline" && normAria) {
    const ariaAir = normAria.match(/(?:flight with|operated by)\s+([^.]+?)(?:\.|Leaves|Departs)/i);
    if (ariaAir) {
      airlineName = ariaAir[1].trim();
    }
  }

  return {
    price: priceThb,
    airline: cleanAirlineDisplay(airlineName),
    times: flightTimes,
    isNonstop,
    stopsCount,
    stopsLabel,
    cardOrigin,
    cardDest,
  };
}

export async function scrapeGoogleFlightsFallbackBatch(params: {
  specs: RouteScanSpec[];
  tripType: TripType;
  stopFilter: StopFilter;
  currency: CurrencyCode;
  lang: LangCode;
  maxRoutes?: number;
}): Promise<Record<string, GoogleFlightBrowserResult>> {
  const { specs, tripType, stopFilter, maxRoutes = 3 } = params;
  const targets = specs.slice(0, maxRoutes);
  const outMap: Record<string, GoogleFlightBrowserResult> = {};
  if (targets.length === 0) return outMap;

  const workerUrl = (process.env.GF_FALLBACK_WORKER_URL || "").trim();
  if (workerUrl) {
    try {
      const workerTargets = targets.map((spec) => ({
        routeUid: spec.routeUid,
        destIata: spec.destIata,
        origins: spec.origins,
        targetUrl: buildGoogleFlightsUrl({
          depDate: spec.depDate,
          originCodes: spec.origins,
          destCodes: [spec.destIata],
          retDate: tripType === "Round-trip" ? spec.retDate : null,
          currency: "THB",
          lang: "en",
          cheapestTab: true,
        }),
      }));

      const resp = await fetch(workerUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targets: workerTargets,
          stopFilter,
          concurrency: Math.min(3, workerTargets.length),
        }),
        signal: AbortSignal.timeout(45_000),
      });

      if (resp.ok) {
        const json = (await resp.json()) as {
          results?: Record<string, GoogleFlightBrowserResult>;
        };
        if (json.results && typeof json.results === "object") {
          for (const [uid, res] of Object.entries(json.results)) {
            outMap[uid] = {
              ...res,
              airline: cleanAirlineDisplay(res.airline || "-"),
              samePriceFlights: (res.samePriceFlights || []).map((opt) => ({
                ...opt,
                airline: cleanAirlineDisplay(opt.airline || "-"),
              })),
            };
          }
          return outMap;
        }
      }
    } catch (err) {
      console.warn("[GF-Worker] fallback request failed:", err);
    }
  }

  let browserBinding: unknown = null;
  try {
    const ctx = await getCloudflareContext({ async: true });
    browserBinding = (ctx.env as { MYBROWSER?: unknown }).MYBROWSER;
  } catch {
    browserBinding = null;
  }

  if (!browserBinding) {
    return outMap;
  }

  const { launch } = await import("@cloudflare/playwright");
  const browser = await launch(browserBinding as Parameters<typeof launch>[0], {
    keep_alive: 60_000,
  });

  try {
    const context = await browser.newContext({
      locale: "en-US",
      viewport: { width: 1280, height: 900 },
    });

    for (const spec of targets) {
      const targetUrl = buildGoogleFlightsUrl({
        depDate: spec.depDate,
        originCodes: spec.origins,
        destCodes: [spec.destIata],
        retDate: tripType === "Round-trip" ? spec.retDate : null,
        currency: "THB",
        lang: "en",
        cheapestTab: true,
      });

      const page = await context.newPage();
      try {
        await page.route("**/*", (route) => {
          const req = route.request();
          const rType = req.resourceType();
          const u = req.url().toLowerCase();
          if (
            rType === "image" ||
            rType === "font" ||
            rType === "media" ||
            BLOCKED_HOST_SNIPPETS.some((b) => u.includes(b))
          ) {
            return route.abort();
          }
          return route.continue();
        });

        await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 22000 });

        try {
          const consentBtn = page.locator(
            'button:has-text("Accept all"), button:has-text("I agree")'
          );
          if ((await consentBtn.count()) > 0 && (await consentBtn.first().isVisible())) {
            await consentBtn.first().click({ timeout: 2000 });
            await page.waitForTimeout(900);
          }
        } catch {
          // ignore consent prompt errors
        }

        await page.waitForSelector(
          'li.pIav2d, h3:has-text("No options matching"), div:has-text("No options matching"), div:has-text("No flights found")',
          { timeout: 15000 }
        );

        let cards = page.locator("li.pIav2d");
        const initialCount = await cards.count();
        if (initialCount === 0) {
          const title = await page.title().catch(() => "");
          const snippet = await page
            .evaluate(() => (document.body?.innerText || "").replace(/\s+/g, " ").slice(0, 200))
            .catch(() => "");
          console.log("[GF-Browser] 0 cards:", spec.destIata, "url:", page.url(), "title:", title, "body:", snippet);
          outMap[spec.routeUid] = {
            routeUid: spec.routeUid,
            status: stopFilter === "Direct Flight Only (Nonstop)" ? "No Direct Flight" : "Failed",
            priceThb: null,
            airline: "-",
            times: "-",
            stopsLabel: stopFilter === "Direct Flight Only (Nonstop)" ? "No Direct Flight" : "No Flights",
            stopsCount: 0,
            isNonstop: false,
            winningOrigin: spec.origins[0] || "BKK",
            samePriceCount: 0,
            samePriceFlights: [],
            liveUrl: page.url() || targetUrl,
            error: `No flights (${title}): ${snippet}`,
          };
          continue;
        }

        const cheapestTab = page.locator('#M7sBEb, div[role="tab"]:has-text("Cheapest")').first();
        try {
          if ((await cheapestTab.count()) > 0) {
            await cheapestTab.waitFor({ state: "visible", timeout: 5000 });
            for (let step = 0; step < 12; step++) {
              const tabTxt = (await cheapestTab.innerText({ timeout: 1000 })).replace(/\xa0/g, " ");
              const isFetching = /fetching/i.test(tabTxt);
              const progLoc = cheapestTab.locator('[role="progressbar"]');
              const progVis = (await progLoc.count()) > 0 && (await progLoc.first().isVisible());
              if (!isFetching && !progVis && /(?:THB|฿)/i.test(tabTxt)) {
                break;
              }
              await page.waitForTimeout(450);
            }
            if ((await cheapestTab.getAttribute("aria-selected")) !== "true") {
              await cheapestTab.click({ timeout: 2500, force: true });
              await page.waitForTimeout(900);
            }
          }
        } catch {
          // proceed with visible cards even if cheapest tab interaction timed out
        }

        cards = page.locator("li.pIav2d");
        let count = await cards.count();
        if (count === 0) {
          cards = page.locator('ul[role="list"] > li');
          count = await cards.count();
        }

        let bestParsed: ParsedGoogleCard | null = null;
        let samePriceMatches: ParsedGoogleCard[] = [];
        const seenKeys = new Set<string>();
        const maxInspect = Math.min(count, 30);

        for (let i = 0; i < maxInspect; i++) {
          const card = cards.nth(i);
          try {
            const rawText = await card.innerText({ timeout: 1000 });
            if (!/(?:THB|฿|Thai baht)/i.test(rawText)) continue;
            const ariaLabel = (await card.getAttribute("aria-label")) || "";
            const parsed = parseGoogleFlightCard(rawText, ariaLabel, spec.origins, spec.destIata);
            if (!parsed) continue;

            if (stopFilter === "Direct Flight Only (Nonstop)" && !parsed.isNonstop) continue;
            if (stopFilter === "Transit / Connecting Flights" && parsed.isNonstop) continue;
            if (stopFilter === "Up to 1 Stop" && parsed.stopsCount > 1) continue;

            const key = `${parsed.cardOrigin}|${parsed.airline}|${parsed.times}`;
            if (!bestParsed || parsed.price < bestParsed.price) {
              bestParsed = parsed;
              samePriceMatches = [parsed];
              seenKeys.clear();
              seenKeys.add(key);
            } else if (parsed.price === bestParsed.price && !seenKeys.has(key)) {
              samePriceMatches.push(parsed);
              seenKeys.add(key);
            }
          } catch {
            continue;
          }
        }

        if (bestParsed) {
          outMap[spec.routeUid] = {
            routeUid: spec.routeUid,
            status: "OK",
            priceThb: bestParsed.price,
            airline: bestParsed.airline,
            times: bestParsed.times,
            stopsLabel: bestParsed.stopsLabel,
            stopsCount: bestParsed.stopsCount,
            isNonstop: bestParsed.isNonstop,
            winningOrigin: bestParsed.cardOrigin,
            samePriceCount: samePriceMatches.length,
            samePriceFlights: samePriceMatches.map((m) => ({
              airline: m.airline,
              times: m.times,
              origin: m.cardOrigin,
              stopsLabel: m.stopsLabel,
            })),
            liveUrl: page.url() || targetUrl,
          };
        } else {
          console.log("[GF-Browser] 0 matching after filter:", spec.destIata, "count:", count);
          outMap[spec.routeUid] = {
            routeUid: spec.routeUid,
            status: stopFilter === "Direct Flight Only (Nonstop)" ? "No Direct Flight" : "Failed",
            priceThb: null,
            airline: "-",
            times: "-",
            stopsLabel: stopFilter === "Direct Flight Only (Nonstop)" ? "No Direct Flight" : "No Flights",
            stopsCount: 0,
            isNonstop: false,
            winningOrigin: spec.origins[0] || "BKK",
            samePriceCount: 0,
            samePriceFlights: [],
            liveUrl: page.url() || targetUrl,
            error: "No matching flights after stop filter",
          };
        }
      } catch (err) {
        console.error("[GF-Browser] error for", spec.destIata, err);
        outMap[spec.routeUid] = {
          routeUid: spec.routeUid,
          status: "Failed",
          priceThb: null,
          airline: "-",
          times: "-",
          stopsLabel: "Failed",
          stopsCount: 0,
          isNonstop: false,
          winningOrigin: spec.origins[0] || "BKK",
          samePriceCount: 0,
          samePriceFlights: [],
          liveUrl: targetUrl,
          error: err instanceof Error ? err.message : "Google Flights browser scrape failed",
        };
      } finally {
        await page.close().catch(() => {});
      }
    }
  } finally {
    await browser.close().catch(() => {});
  }

  return outMap;
}
