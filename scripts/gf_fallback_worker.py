#!/usr/bin/env python3
"""
Local / External Headless Playwright Worker for FareTarget Google Flights Fallback.

Runs 1 headless Chromium instance and spawns multiple isolated browser contexts
concurrently (semaphore-bounded) to scrape the Cheapest tab on Google Flights
ONLY for routes missing from Aviasales/Travelpayouts.

Usage:
  python scripts/gf_fallback_worker.py
  # Listens on http://127.0.0.1:3201 (POST /scrape, GET /health)
"""

import asyncio
import json
import os
import re
import time
from typing import Any
from urllib.parse import urlparse

from playwright.async_api import Browser, async_playwright

PORT = int(os.environ.get("GF_WORKER_PORT", "3201"))
HOST = os.environ.get("GF_WORKER_HOST", "127.0.0.1")
DEFAULT_CONCURRENCY = int(os.environ.get("GF_WORKER_CONCURRENCY", "3"))

BLOCKED_HOST_SNIPPETS = (
    "google-analytics.com",
    "googletagmanager.com",
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "pagead2.googlesyndication.com",
)

PRICE_RE = re.compile(
    r"(?:THB|฿)\s*([\d,]+)|([\d,]+)\s*(?:Thai baht|THB|฿|บาท)",
    re.IGNORECASE,
)
ROUTE_RE = re.compile(r"\b([A-Z]{3})\s*[–\-—]\s*([A-Z]{3})\b")
TIME_RE = re.compile(
    r"(\d{1,2}:\d{2}\s*(?:AM|PM)?)\s*[–\-—]\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?(?:\+\d+)?)",
    re.IGNORECASE,
)
TIME_LINE_RE = re.compile(r"^\d{1,2}:\d{2}\s*(?:AM|PM)?(?:\+\d+)?$", re.IGNORECASE)
IGNORE_LINE_RE = re.compile(
    r"^(THB|฿|\d|Nonstop|\d+\s*stop|hr|min|CO2|avg|emissions|round trip|one way|"
    r"Separate tickets|self transfer|Avoids|Leaves|Arrives|[A-Z]{3}\s*[–\-—]\s*[A-Z]{3}|[–\-—]$)",
    re.IGNORECASE,
)
STOP_RE = re.compile(r"\b(\d+)\s*stops?\b", re.IGNORECASE)


def extract_thb_prices(text: str) -> list[int]:
    norm = (text or "").replace("\u202f", " ").replace("\xa0", " ")
    prices: list[int] = []
    for m in PRICE_RE.finditer(norm):
        raw = (m.group(1) or m.group(2) or "").replace(",", "").strip()
        if raw.isdigit():
            val = int(raw)
            if val > 500:
                prices.append(val)
    return prices


def parse_google_flight_card(
    raw_text: str,
    aria_label: str,
    allowed_origins: list[str],
    expected_dest: str,
) -> dict[str, Any] | None:
    norm_text = (raw_text or "").replace("\u202f", " ").replace("\xa0", " ")
    norm_aria = (aria_label or "").replace("\u202f", " ").replace("\xa0", " ")
    combined = f"{norm_aria}\n{norm_text}"

    prices = extract_thb_prices(combined)
    if not prices:
        return None
    price_thb = min(prices)

    allowed_list = [c.strip().upper() for c in allowed_origins if c and c.strip()]
    allowed_set = set(allowed_list)
    card_origin = allowed_list[0] if allowed_list else "BKK"
    card_dest = expected_dest

    route_matches = [
        {"orig": m.group(1), "dest": m.group(2)} for m in ROUTE_RE.finditer(norm_text)
    ]
    exact = next(
        (r for r in route_matches if r["orig"] in allowed_set and r["dest"] == expected_dest),
        None,
    ) or next((r for r in route_matches if r["orig"] in allowed_set), None)

    if exact:
        card_origin = exact["orig"]
        card_dest = exact["dest"]
    elif allowed_set:
        if any(r["dest"] == expected_dest and r["orig"] not in allowed_set for r in route_matches):
            return None
        standalone = next(
            (tok for tok in re.findall(r"\b([A-Z]{3})\b", norm_text) if tok in allowed_set),
            None,
        )
        if standalone:
            card_origin = standalone

    stop_match = STOP_RE.search(combined)
    has_nonstop = bool(re.search(r"\bNonstop\b", combined, re.IGNORECASE))

    if has_nonstop and not stop_match:
        is_nonstop = True
        stops_count = 0
        stops_label = "Direct (Nonstop)"
    elif stop_match:
        is_nonstop = False
        stops_count = max(1, int(stop_match.group(1) or 1))
        stops_label = "Transit 1 stop" if stops_count == 1 else f"Transit {stops_count} stops"
    else:
        is_nonstop = False
        stops_count = 1
        stops_label = "Transit"

    flight_times = "-"
    tm = TIME_RE.search(norm_text)
    if tm:
        t1 = re.sub(r"\s+", " ", tm.group(1)).strip()
        t2 = re.sub(r"\s+", " ", tm.group(2)).strip()
        flight_times = f"{t1} – {t2}"

    airline = "Unknown Airline"
    lines = [ln.strip() for ln in norm_text.splitlines() if ln.strip()]
    for idx, line in enumerate(lines):
        if TIME_LINE_RE.match(line):
            for cand in lines[idx + 1 : idx + 4]:
                if not IGNORE_LINE_RE.match(cand) and len(cand) >= 2:
                    airline = cand
                    break
            if airline != "Unknown Airline":
                break

    if airline == "Unknown Airline" and norm_aria:
        am = re.search(r"(?:flight with|operated by)\s+([^.]+?)(?:\.|Leaves|Departs)", norm_aria, re.IGNORECASE)
        if am:
            airline = am.group(1).strip()

    return {
        "price": price_thb,
        "airline": airline,
        "times": flight_times,
        "isNonstop": is_nonstop,
        "stopsCount": stops_count,
        "stopsLabel": stops_label,
        "cardOrigin": card_origin,
        "cardDest": card_dest,
    }


async def scrape_single_route(
    browser: Browser,
    sem: asyncio.Semaphore,
    target: dict[str, Any],
    stop_filter: str,
) -> tuple[str, dict[str, Any]]:
    route_uid = target["routeUid"]
    dest_iata = target["destIata"]
    origins = target.get("origins") or ["BKK"]
    target_url = target["targetUrl"]

    async with sem:
        started = time.perf_counter()
        context = await browser.new_context(
            locale="en-US",
            viewport={"width": 1280, "height": 900},
        )
        page = await context.new_page()

        async def handle_route(route):
            req = route.request
            rtype = req.resource_type
            url_low = req.url.lower()
            if rtype in ("image", "font", "media") or any(b in url_low for b in BLOCKED_HOST_SNIPPETS):
                await route.abort()
            else:
                await route.continue_()

        try:
            await page.route("**/*", handle_route)
            await page.goto(target_url, wait_until="domcontentloaded", timeout=22000)

            # Handle Google consent screen if shown
            try:
                consent_btn = page.locator('button:has-text("Accept all"), button:has-text("I agree")')
                if await consent_btn.count() > 0 and await consent_btn.first.is_visible():
                    await consent_btn.first.click(timeout=2000)
                    await page.wait_for_timeout(800)
            except Exception:
                pass

            # Detect CAPTCHA / unusual traffic cleanly without bypassing
            cur_url = page.url or target_url
            if "google.com/sorry" in cur_url.lower():
                return route_uid, {
                    "routeUid": route_uid,
                    "status": "Failed",
                    "priceThb": None,
                    "airline": "-",
                    "times": "-",
                    "stopsLabel": "Blocked",
                    "stopsCount": 0,
                    "isNonstop": False,
                    "winningOrigin": origins[0],
                    "samePriceCount": 0,
                    "samePriceFlights": [],
                    "liveUrl": cur_url,
                    "error": "Google Flights returned anti-bot check (/sorry)",
                }

            await page.wait_for_selector(
                'li.pIav2d, h3:has-text("No options matching"), div:has-text("No options matching"), div:has-text("No flights found")',
                timeout=15000,
            )

            cards = page.locator("li.pIav2d")
            if await cards.count() == 0:
                return route_uid, {
                    "routeUid": route_uid,
                    "status": "No Direct Flight" if stop_filter == "Direct Flight Only (Nonstop)" else "Failed",
                    "priceThb": None,
                    "airline": "-",
                    "times": "-",
                    "stopsLabel": "No Direct Flight" if stop_filter == "Direct Flight Only (Nonstop)" else "No Flights",
                    "stopsCount": 0,
                    "isNonstop": False,
                    "winningOrigin": origins[0],
                    "samePriceCount": 0,
                    "samePriceFlights": [],
                    "liveUrl": page.url or target_url,
                    "error": "No flights found on Google Flights",
                }

            # Wait for Cheapest tab (#M7sBEb) to finish fetching and ensure it is selected
            cheapest_tab = page.locator('#M7sBEb, div[role="tab"]:has-text("Cheapest")').first
            try:
                if await cheapest_tab.count() > 0:
                    await cheapest_tab.wait_for(state="visible", timeout=5000)
                    for _ in range(12):
                        tab_txt = (await cheapest_tab.inner_text(timeout=1000)).replace("\xa0", " ")
                        is_fetching = bool(re.search(r"fetching", tab_txt, re.IGNORECASE))
                        prog = cheapest_tab.locator('[role="progressbar"]')
                        prog_vis = await prog.count() > 0 and await prog.first.is_visible()
                        if not is_fetching and not prog_vis and re.search(r"(?:THB|฿)", tab_txt, re.IGNORECASE):
                            break
                        await page.wait_for_timeout(450)
                    if (await cheapest_tab.get_attribute("aria-selected")) != "true":
                        await cheapest_tab.click(timeout=2500, force=True)
                        await page.wait_for_timeout(900)
            except Exception:
                pass

            cards = page.locator("li.pIav2d")
            count = await cards.count()
            if count == 0:
                cards = page.locator('ul[role="list"] > li')
                count = await cards.count()

            best_parsed: dict[str, Any] | None = None
            same_matches: list[dict[str, Any]] = []
            seen_keys: set[str] = set()

            for i in range(min(count, 30)):
                card = cards.nth(i)
                try:
                    raw_text = await card.inner_text(timeout=1000)
                    if not re.search(r"(?:THB|฿|Thai baht)", raw_text, re.IGNORECASE):
                        continue
                    aria = (await card.get_attribute("aria-label")) or ""
                    parsed = parse_google_flight_card(raw_text, aria, origins, dest_iata)
                    if not parsed:
                        continue

                    if stop_filter == "Direct Flight Only (Nonstop)" and not parsed["isNonstop"]:
                        continue
                    if stop_filter == "Transit / Connecting Flights" and parsed["isNonstop"]:
                        continue
                    if stop_filter == "Up to 1 Stop" and parsed["stopsCount"] > 1:
                        continue

                    key = f"{parsed['cardOrigin']}|{parsed['airline']}|{parsed['times']}"
                    if not best_parsed or parsed["price"] < best_parsed["price"]:
                        best_parsed = parsed
                        same_matches = [parsed]
                        seen_keys = {key}
                    elif parsed["price"] == best_parsed["price"] and key not in seen_keys:
                        same_matches.append(parsed)
                        seen_keys.add(key)
                except Exception:
                    continue

            elapsed = round(time.perf_counter() - started, 2)
            print(f"[GF-Worker] {origins}->{dest_iata} done in {elapsed}s | best={best_parsed['price'] if best_parsed else None}")

            if best_parsed:
                return route_uid, {
                    "routeUid": route_uid,
                    "status": "OK",
                    "priceThb": best_parsed["price"],
                    "airline": best_parsed["airline"],
                    "times": best_parsed["times"],
                    "stopsLabel": best_parsed["stopsLabel"],
                    "stopsCount": best_parsed["stopsCount"],
                    "isNonstop": best_parsed["isNonstop"],
                    "winningOrigin": best_parsed["cardOrigin"],
                    "samePriceCount": len(same_matches),
                    "samePriceFlights": [
                        {
                            "airline": m["airline"],
                            "times": m["times"],
                            "origin": m["cardOrigin"],
                            "stopsLabel": m["stopsLabel"],
                        }
                        for m in same_matches
                    ],
                    "liveUrl": page.url or target_url,
                }

            return route_uid, {
                "routeUid": route_uid,
                "status": "No Direct Flight" if stop_filter == "Direct Flight Only (Nonstop)" else "Failed",
                "priceThb": None,
                "airline": "-",
                "times": "-",
                "stopsLabel": "No Direct Flight" if stop_filter == "Direct Flight Only (Nonstop)" else "No Flights",
                "stopsCount": 0,
                "isNonstop": False,
                "winningOrigin": origins[0],
                "samePriceCount": 0,
                "samePriceFlights": [],
                "liveUrl": page.url or target_url,
                "error": "No matching flights after stop filter",
            }
        except Exception as exc:
            return route_uid, {
                "routeUid": route_uid,
                "status": "Failed",
                "priceThb": None,
                "airline": "-",
                "times": "-",
                "stopsLabel": "Failed",
                "stopsCount": 0,
                "isNonstop": False,
                "winningOrigin": origins[0],
                "samePriceCount": 0,
                "samePriceFlights": [],
                "liveUrl": target_url,
                "error": str(exc),
            }
        finally:
            await context.close()


class GfWorkerServer:
    def __init__(self) -> None:
        self.pw = None
        self.browser: Browser | None = None
        self.lock = asyncio.Lock()

    async def ensure_browser(self) -> Browser:
        async with self.lock:
            if self.browser is None or not self.browser.is_connected():
                if self.pw is None:
                    self.pw = await async_playwright().start()
                self.browser = await self.pw.chromium.launch(headless=True)
            return self.browser

    async def handle_scrape(self, payload: dict[str, Any]) -> dict[str, Any]:
        targets = payload.get("targets") or []
        stop_filter = payload.get("stopFilter") or "All Flights"
        concurrency = max(1, min(5, int(payload.get("concurrency") or DEFAULT_CONCURRENCY)))

        if not targets:
            return {"results": {}, "elapsedSec": 0}

        started = time.perf_counter()
        browser = await self.ensure_browser()
        sem = asyncio.Semaphore(concurrency)
        pairs = await asyncio.gather(
            *(scrape_single_route(browser, sem, t, stop_filter) for t in targets)
        )
        results = {uid: res for uid, res in pairs}
        return {"results": results, "elapsedSec": round(time.perf_counter() - started, 2)}

    async def close(self) -> None:
        if self.browser is not None:
            await self.browser.close()
        if self.pw is not None:
            await self.pw.stop()


async def handle_http_client(
    reader: asyncio.StreamReader,
    writer: asyncio.StreamWriter,
    worker: GfWorkerServer,
) -> None:
    try:
        raw_head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout=10)
    except Exception:
        writer.close()
        return

    head_text = raw_head.decode("utf-8", errors="replace")
    lines = head_text.split("\r\n")
    request_line = lines[0] if lines else ""
    parts = request_line.split(" ")
    method = parts[0].upper() if len(parts) >= 1 else "GET"
    path = urlparse(parts[1]).path if len(parts) >= 2 else "/"

    headers: dict[str, str] = {}
    for ln in lines[1:]:
        if ":" in ln:
            k, v = ln.split(":", 1)
            headers[k.strip().lower()] = v.strip()

    content_length = int(headers.get("content-length") or "0")
    body_bytes = b""
    if content_length > 0:
        body_bytes = await asyncio.wait_for(reader.readexactly(content_length), timeout=10)

    status_code = "200 OK"
    if method == "GET" and path == "/health":
        resp_obj = {"ok": True, "service": "gf-fallback-worker", "concurrency": DEFAULT_CONCURRENCY}
    elif method == "POST" and path == "/scrape":
        try:
            payload = json.loads(body_bytes.decode("utf-8"))
            resp_obj = await worker.handle_scrape(payload)
        except Exception as exc:
            status_code = "400 Bad Request"
            resp_obj = {"error": str(exc), "results": {}}
    else:
        status_code = "404 Not Found"
        resp_obj = {"error": "Not found"}

    out_bytes = json.dumps(resp_obj, ensure_ascii=False).encode("utf-8")
    resp_head = (
        f"HTTP/1.1 {status_code}\r\n"
        f"Content-Type: application/json; charset=utf-8\r\n"
        f"Content-Length: {len(out_bytes)}\r\n"
        f"Connection: close\r\n\r\n"
    ).encode("utf-8")
    writer.write(resp_head + out_bytes)
    await writer.drain()
    writer.close()


async def main() -> None:
    worker = GfWorkerServer()
    server = await asyncio.start_server(
        lambda r, w: handle_http_client(r, w, worker),
        HOST,
        PORT,
    )
    print(f"[GF-Worker] Listening on http://{HOST}:{PORT} (concurrency={DEFAULT_CONCURRENCY})")
    try:
        async with server:
            await server.serve_forever()
    finally:
        await worker.close()


if __name__ == "__main__":
    asyncio.run(main())
