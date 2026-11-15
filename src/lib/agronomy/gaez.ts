/**
 * FAO/IIASA GAEZ v5 point adapter.
 *
 * This module is intentionally independent from VoidHarvest's local farm data
 * and NASA/ECOSTRESS adapters. It samples the official GAEZ v5 public GeoTIFF
 * files from the FAO GCS bucket using HTTP range reads.
 */
import { fromUrl } from "geotiff";

import type {
  GaezCropCode,
  GaezCropResult,
  GaezPointResult,
  GaezWaterManagement,
} from "@/types/agronomy";

const DATA_BASE = "https://storage.googleapis.com/fao-gismgr-gaez-v5-data/DATA/GAEZ-V5/MAPSET";
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 48;
const NO_DATA = -9999;

export const GAEZ_CROPS: Record<GaezCropCode, string> = {
  MAIZ: "Maize",
  BEAN: "Phaseolus bean",
  COFF: "Coffee",
  SUGC: "Sugar cane",
  CASV: "Cassava",
  BANA: "Banana",
};

export const GAEZ_WATER_MANAGEMENT: Record<GaezWaterManagement, string> = {
  LRLM: "Rain-fed, low input",
  HRLM: "Rain-fed, high input",
  LILM: "Irrigated, low input",
  HILM: "Irrigated, high input",
};

type CacheEntry = { savedAt: number; value: GaezPointResult };
const RESULT_CACHE = new Map<string, CacheEntry>();

export class GaezError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly hint?: string,
  ) {
    super(message);
    this.name = "GaezError";
  }
}

export function parseGaezCrops(raw: string | null): GaezCropCode[] {
  const values = (raw ?? "MAIZ,BEAN,COFF,SUGC")
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
  const unique = [...new Set(values)];
  if (unique.length === 0 || unique.length > 6 || unique.some((value) => !(value in GAEZ_CROPS))) {
    throw new GaezError(
      400,
      "INVALID_CROPS",
      "crops must contain 1–6 supported GAEZ v5 crop codes.",
      `Supported crops: ${Object.keys(GAEZ_CROPS).join(", ")}.`,
    );
  }
  return unique as GaezCropCode[];
}

export function parseWaterManagement(raw: string | null): GaezWaterManagement {
  const value = (raw ?? "LRLM").toUpperCase();
  if (!(value in GAEZ_WATER_MANAGEMENT)) {
    throw new GaezError(400, "INVALID_WATER_MANAGEMENT", "waterManagement must be LRLM, HRLM, LILM or HILM.");
  }
  return value as GaezWaterManagement;
}

export function parseGaezPoint(params: URLSearchParams): { lat: number; lon: number } {
  const latRaw = params.get("lat");
  const lonRaw = params.get("lon");
  const lat = latRaw === null ? Number.NaN : Number(latRaw);
  const lon = lonRaw === null ? Number.NaN : Number(lonRaw);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new GaezError(400, "INVALID_LAT", "Provide lat between -90 and 90.");
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new GaezError(400, "INVALID_LON", "Provide lon between -180 and 180.");
  }
  return { lat, lon };
}

export function parseActualYield(raw: string | null, cropCount: number): number | null {
  if (raw === null || raw === "") return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new GaezError(400, "INVALID_ACTUAL_YIELD", "actualYieldKgHa must be a finite non-negative number.");
  }
  if (cropCount !== 1) {
    throw new GaezError(400, "YBI_REQUIRES_SINGLE_CROP", "Provide exactly one crop when requesting YBI.");
  }
  return value;
}

/** GAEZ YBI requested by the API: caller-supplied actual yield / attainable yield. */
export function computeYbi(actualYieldKgHa: number | null, attainableYieldKgHa: number | null): number | null {
  if (
    actualYieldKgHa === null || attainableYieldKgHa === null ||
    !Number.isFinite(actualYieldKgHa) || !Number.isFinite(attainableYieldKgHa) || attainableYieldKgHa <= 0
  ) return null;
  return Math.round((actualYieldKgHa / attainableYieldKgHa) * 10_000) / 10_000;
}

function cacheKey(args: {
  lat: number; lon: number; crops: GaezCropCode[]; waterManagement: GaezWaterManagement; actualYieldKgHa: number | null;
}): string {
  return [args.lat.toFixed(5), args.lon.toFixed(5), args.crops.join(","), args.waterManagement, args.actualYieldKgHa ?? "-"]
    .join(":");
}

function buildAssetUrl(mapset: "RES02-WDE" | "RES05-SIX" | "RES05-YXX", crop: GaezCropCode, water: GaezWaterManagement): string {
  const filename = `GAEZ-V5.${mapset}.HP0120.AGERA5.HIST.${crop}.${water}.tif`;
  return `${DATA_BASE}/${mapset}/${filename}`;
}

function readScale(metadata: Record<string, unknown> | null, key: "SCALE" | "OFFSET", fallback: number): number {
  if (!metadata || metadata[key] === undefined) return fallback;
  const value = Number(metadata[key]);
  return Number.isFinite(value) ? value : fallback;
}

async function sampleGaezRaster(url: string, lat: number, lon: number): Promise<number | null> {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== "storage.googleapis.com" || !parsed.pathname.startsWith("/fao-gismgr-gaez-v5-data/")) {
    throw new GaezError(502, "UNTRUSTED_GAEZ_ASSET", "Refused a raster URL outside the official FAO GAEZ v5 bucket.");
  }

  let tiff;
  try {
    tiff = await fromUrl(parsed.toString(), { allowFullFile: false }, AbortSignal.timeout(60_000));
  } catch (error) {
    throw new GaezError(
      502,
      "GAEZ_RASTER_UNAVAILABLE",
      "Could not open the requested FAO GAEZ v5 raster.",
      error instanceof Error ? error.message : "The FAO raster request failed.",
    );
  }

  const image = await tiff.getImage();
  const keys = image.getGeoKeys();
  const geographicEpsg = Number(keys?.GeographicTypeGeoKey);
  const projectedEpsg = Number(keys?.ProjectedCSTypeGeoKey);
  if (geographicEpsg !== 4326 && projectedEpsg !== 4326) {
    throw new GaezError(502, "GAEZ_UNSUPPORTED_CRS", "GAEZ raster is not encoded in EPSG:4326.");
  }

  const [minX, minY, maxX, maxY] = image.getBoundingBox();
  let x = lon;
  if (minX >= 0 && maxX > 180 && x < 0) x += 360;
  if (x < minX || x > maxX || lat < minY || lat > maxY) return null;

  const col = Math.min(image.getWidth() - 1, Math.floor(((x - minX) / (maxX - minX)) * image.getWidth()));
  const row = Math.min(image.getHeight() - 1, Math.floor(((maxY - lat) / (maxY - minY)) * image.getHeight()));
  const raster = await image.readRasters({ window: [col, row, col + 1, row + 1], interleave: true });
  const raw = Number(raster[0]);
  if (!Number.isFinite(raw) || raw === image.getGDALNoData() || raw === NO_DATA) return null;

  let metadata: Record<string, unknown> | null = null;
  try {
    metadata = await image.getGDALMetadata(0);
  } catch {
    metadata = null;
  }
  return raw * readScale(metadata, "SCALE", 1) + readScale(metadata, "OFFSET", 0);
}

async function sampleCrop(args: {
  crop: GaezCropCode;
  lat: number;
  lon: number;
  waterManagement: GaezWaterManagement;
  actualYieldKgHa: number | null;
}): Promise<GaezCropResult> {
  const [suitabilityIndex, attainableYieldKgHa, cropWaterDeficitMm] = await Promise.all([
    sampleGaezRaster(buildAssetUrl("RES05-SIX", args.crop, args.waterManagement), args.lat, args.lon),
    sampleGaezRaster(buildAssetUrl("RES05-YXX", args.crop, args.waterManagement), args.lat, args.lon),
    sampleGaezRaster(buildAssetUrl("RES02-WDE", args.crop, args.waterManagement), args.lat, args.lon),
  ]);
  return {
    crop: { code: args.crop, name: GAEZ_CROPS[args.crop] },
    suitabilityIndex,
    attainableYieldKgHa,
    cropWaterDeficitMm,
    ybi: computeYbi(args.actualYieldKgHa, attainableYieldKgHa),
    quality: suitabilityIndex === null && attainableYieldKgHa === null && cropWaterDeficitMm === null ? "no_data" : "available",
  };
}

export async function getGaezPoint(args: {
  lat: number;
  lon: number;
  crops: GaezCropCode[];
  waterManagement: GaezWaterManagement;
  actualYieldKgHa: number | null;
}): Promise<GaezPointResult> {
  const key = cacheKey(args);
  const cached = RESULT_CACHE.get(key);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) return cached.value;
  if (cached) RESULT_CACHE.delete(key);

  const crops: GaezCropResult[] = [];
  const batchSize = 2;
  for (let offset = 0; offset < args.crops.length; offset += batchSize) {
    const batch = await Promise.all(
      args.crops.slice(offset, offset + batchSize).map((crop) => sampleCrop({ ...args, crop })),
    );
    crops.push(...batch);
  }
  const result: GaezPointResult = {
    version: "5",
    period: "HP0120",
    climate: "AGERA5",
    scenario: "HIST",
    waterManagement: args.waterManagement,
    resolution: "30 arc-seconds (~1 km)",
    units: {
      suitabilityIndex: "GAEZ published index",
      attainableYield: "kg/ha (crop-specific GAEZ basis)",
      cropWaterDeficit: "mm/crop cycle",
      ybi: "actual yield / GAEZ attainable yield",
    },
    actualYieldKgHa: args.actualYieldKgHa,
    crops,
  };
  RESULT_CACHE.set(key, { savedAt: Date.now(), value: result });
  while (RESULT_CACHE.size > CACHE_MAX_ENTRIES) {
    const oldest = RESULT_CACHE.keys().next().value;
    if (oldest === undefined) break;
    RESULT_CACHE.delete(oldest);
  }
  return result;
}
