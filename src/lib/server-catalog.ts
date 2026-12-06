import rawBundle from "@/data/airports-server.json";
import type { AirportCatalogBundle } from "./types";

const bundle = rawBundle as AirportCatalogBundle;

export function getServerCatalogBundle(): AirportCatalogBundle {
  return bundle;
}
