#!/usr/bin/env node
/**
 * Generates a lightweight server-only catalog (src/data/airports-server.json)
 * by stripping the 1.05 MB client autocomplete `catalog` array and unused fields,
 * reducing Cloudflare Worker bundle size and cold-start CPU/RAM usage.
 */
import fs from "node:fs";
import path from "node:path";

const srcPath = path.join(process.cwd(), "src", "data", "airports-catalog.json");
const outPath = path.join(process.cwd(), "src", "data", "airports-server.json");

const raw = JSON.parse(fs.readFileSync(srcPath, "utf8"));
const trimmedAirports = {};
for (const [iata, info] of Object.entries(raw.airports || {})) {
  trimmedAirports[iata] = {
    iata: info.iata,
    name: info.name,
    city: info.city,
    country_code: info.country_code,
    country_name: info.country_name,
    lat: info.lat,
    lon: info.lon,
    ...(info.th_name ? { th_name: info.th_name } : {}),
    ...(info.th_city ? { th_city: info.th_city } : {}),
  };
}

const serverBundle = {
  catalog: [],
  macros: raw.macros || {},
  primaryHubs: raw.primaryHubs || {},
  airlineIataMap: raw.airlineIataMap || {},
  airports: trimmedAirports,
};

const jsonStr = JSON.stringify(serverBundle);
fs.writeFileSync(outPath, jsonStr, "utf8");

const srcSize = (fs.statSync(srcPath).size / 1024).toFixed(1);
const outSize = (Buffer.byteLength(jsonStr, "utf8") / 1024).toFixed(1);
console.log(`Generated ${outPath}: ${srcSize} KB -> ${outSize} KB`);
