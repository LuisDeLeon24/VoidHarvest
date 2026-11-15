/**
 * ECOSTRESS adapter (NASA, Collection 3 / V003).
 *
 * Two products, both served as tiled Cloud Optimized GeoTIFFs by LP DAAC:
 *   - ECO_L2T_LSTE: `_LST.tif` (float32 Kelvin), `_cloud.tif`, `_QC.tif`.
 *   - ECO_L3T_JET : `_ETdaily.tif` (float32 mm/day), `_cloud.tif`.
 *
 * This module is intentionally self contained and only depends on the shared
 * NASA infrastructure (`cmr`, `earthdata`, `geotiff`, `power`). It never touches
 * the local / regional datasets consumed by the dashboard.
 *
 * The pure helpers (asset selection, Kelvin -> Celsius, masks, RWSI) are
 * exported so they can be unit tested without hitting the network.
 */

import type {
  DatasetGranule,
  EcostressEtResult,
  EcostressEtSample,
  EcostressLstResult,
  EcostressLstSample,
  EcostressQuality,
  PowerDaily,
} from "@/types/nasa";

import { searchDatasetAssets, type DataAsset } from "./cmr";
import { requireEarthdataToken } from "./earthdata";
import { sampleGeoTiffPixel, type GeoTiffPixel } from "./geotiff";
import { ApiError } from "./http";
import { clamp, round } from "./numbers";
import { getPowerDaily, hargreavesEt0MmDay } from "./power";

const DAY_MS = 86_400_000;
const ECOSTRESS_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const ECOSTRESS_CACHE_MAX_ENTRIES = 32;

/** Product filenames use lowercase suffixes, e.g. `..._LST.tif` / `..._ETdaily.tif`. */
export const LST_ASSET_SUFFIX = "_lst.tif";
export const ET_ASSET_SUFFIX = "_etdaily.tif";
export const CLOUD_ASSET_SUFFIX = "_cloud.tif";
export const QC_ASSET_SUFFIX = "_qc.tif";

/** ECOSTRESS L2 `_cloud.tif` fill value. */
export const CLOUD_FILL = 255;

const ECOSTRESS_PROJECTION_ERROR = {
  code: "ECOSTRESS_UNSUPPORTED_PROJECTION",
  message: "The ECOSTRESS tile is not in a supported UTM projection.",
} as const;

const ECOSTRESS_OUTSIDE_ERROR = {
  code: "POINT_OUTSIDE_ECOSTRESS_TILE",
  message: "The requested point is outside the ECOSTRESS tile.",
} as const;

type CacheEntry<T> = { savedAt: number; value: T };
const LST_CACHE = new Map<string, CacheEntry<EcostressLstResult>>();
const ET_CACHE = new Map<string, CacheEntry<EcostressEtResult>>();

function readCache<T>(cache: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.savedAt < ECOSTRESS_CACHE_TTL_MS) return entry.value;
  cache.delete(key);
  return null;
}

function writeCache<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T): void {
  cache.set(key, { savedAt: Date.now(), value });
  while (cache.size > ECOSTRESS_CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

/* ------------------------------------------------------------------ *
 * Pure helpers (unit tested)
 * ------------------------------------------------------------------ */

/** YYYY-MM-DD in UTC. */
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Day of year (1-366) for a YYYY-MM-DD string. */
export function dayOfYear(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const start = Date.UTC(year, 0, 1);
  const current = Date.UTC(year, month - 1, day);
  return Math.floor((current - start) / DAY_MS) + 1;
}

/** Pick the GeoTIFF whose filename ends with the requested product suffix. */
export function selectEcostressAsset(assets: DataAsset[], suffix: string): DataAsset | undefined {
  const wanted = suffix.toLowerCase();
  return assets.find((asset) => asset.filename.toLowerCase().endsWith(wanted));
}

/** Convert native Kelvin to Celsius. V003 tiled L2T COGs have no 0.02 scale. */
export function kelvinToCelsius(kelvin: number): number {
  return kelvin - 273.15;
}

/** Apply the GDAL scale/offset declared by a COG for products that use it. */
export function applyGeoTiffScale(pixel: Pick<GeoTiffPixel, "value" | "scale" | "offset">): number {
  return pixel.value * pixel.scale + pixel.offset;
}

/** True when the cloud layer marks the pixel as cloud, fill or unreadable. */
export function isCloudMasked(cloud: number | null): boolean {
  if (cloud === null || !Number.isFinite(cloud)) return true;
  return Math.trunc(cloud) !== 0;
}

/**
 * ECOSTRESS L2 `_QC.tif` mandatory QA bits (0-1):
 *   00 produced (best), 01 produced (degraded), 10 produced (not validated),
 *   11 not produced. Only "not produced" is unusable, so it is the only value
 *   masked here.
 */
export function isLstQcMasked(qc: number | null): boolean {
  if (qc === null || !Number.isFinite(qc)) return true;
  return (Math.trunc(qc) & 0b11) === 0b11;
}

/** Resolve the LST quality flag from the sampled LST, cloud and QC values. */
export function evaluateLstSample(args: {
  lstKelvin: number;
  cloud: number | null;
  qc: number | null;
  noData?: number | null;
}): { lstC: number | null; quality: EcostressQuality } {
  if (!Number.isFinite(args.lstKelvin) || (args.noData !== null && args.lstKelvin === args.noData)) {
    return { lstC: null, quality: "no_data" };
  }
  if (isCloudMasked(args.cloud) || isLstQcMasked(args.qc)) return { lstC: null, quality: "masked" };
  return { lstC: round(kelvinToCelsius(args.lstKelvin), 2), quality: "clear" };
}

/** Resolve the ET quality flag from the sampled ET (mm/day) and cloud value. */
export function evaluateEtSample(args: {
  etMmDay: number;
  cloud: number | null;
  noData?: number | null;
}): { etMmDay: number | null; quality: EcostressQuality } {
  // NaN is the documented fill; keep a floor for any sentinel fill values.
  if (
    !Number.isFinite(args.etMmDay) ||
    args.etMmDay <= -900 ||
    (args.noData !== null && args.etMmDay === args.noData)
  ) {
    return { etMmDay: null, quality: "no_data" };
  }
  if (isCloudMasked(args.cloud)) return { etMmDay: null, quality: "masked" };
  return { etMmDay: round(args.etMmDay, 2), quality: "clear" };
}

/**
 * Relative Water Stress Index: 0 = no stress (ET meets the atmospheric demand),
 * 1 = maximum stress. Uses the daily reference ET0 as the climatic baseline.
 */
export function computeRwsi(etMmDay: number | null, et0MmDay: number | null): number | null {
  if (
    etMmDay === null ||
    et0MmDay === null ||
    !Number.isFinite(etMmDay) ||
    !Number.isFinite(et0MmDay) ||
    et0MmDay <= 0
  ) {
    return null;
  }
  return round(clamp(1 - etMmDay / et0MmDay, 0, 1), 3);
}

/* ------------------------------------------------------------------ *
 * Shared I/O plumbing
 * ------------------------------------------------------------------ */

function assertEcostressWindow(start: Date, end: Date, label: string): void {
  const spanDays = Math.floor((end.getTime() - start.getTime()) / DAY_MS) + 1;
  if (end < start || spanDays > 366) {
    throw new ApiError(
      400,
      "INVALID_ECOSTRESS_RANGE",
      `${label} windows must be ordered and at most 366 days.`,
    );
  }
}

async function sampleScalar(asset: DataAsset, lat: number, lon: number, token: string): Promise<number> {
  const pixel = await sampleGeoTiffPixel({
    url: asset.url,
    lat,
    lon,
    token,
    projectionError: ECOSTRESS_PROJECTION_ERROR,
    outsideError: ECOSTRESS_OUTSIDE_ERROR,
  });
  return pixel.value;
}

function groupAssetsByGranule(assets: DataAsset[]): Map<string, DataAsset[]> {
  const grouped = new Map<string, DataAsset[]>();
  for (const asset of assets) {
    if (!asset.granuleId) continue;
    const group = grouped.get(asset.granuleId) ?? [];
    group.push(asset);
    grouped.set(asset.granuleId, group);
  }
  return grouped;
}

function granuleIndex(granules: DatasetGranule[]): Map<string, DatasetGranule & { cmrId: string }> {
  return new Map(
    granules
      .filter((granule): granule is DatasetGranule & { cmrId: string } => Boolean(granule.cmrId))
      .map((granule) => [granule.cmrId, granule]),
  );
}

/** Run a list of per-granule tasks in small batches, skipping failed granules. */
async function sampleScenes<TScene, TResult>(
  scenes: TScene[],
  task: (scene: TScene) => Promise<TResult>,
): Promise<TResult[]> {
  const results: TResult[] = [];
  const batchSize = 3;
  for (let offset = 0; offset < scenes.length; offset += batchSize) {
    const batch = await Promise.allSettled(scenes.slice(offset, offset + batchSize).map(task));
    for (const result of batch) {
      if (result.status === "fulfilled") results.push(result.value);
    }
  }
  return results;
}

/* ------------------------------------------------------------------ *
 * Land surface temperature (ECO_L2T_LSTE)
 * ------------------------------------------------------------------ */

export async function getEcostressLst(args: {
  lat: number;
  lon: number;
  start: Date;
  end: Date;
  limit: number;
}): Promise<EcostressLstResult> {
  assertEcostressWindow(args.start, args.end, "ECOSTRESS LST");
  const token = requireEarthdataToken();
  const cacheKey = [
    "lst",
    args.lat.toFixed(4),
    args.lon.toFixed(4),
    isoDay(args.start),
    isoDay(args.end),
    args.limit,
  ].join(":");
  const cached = readCache(LST_CACHE, cacheKey);
  if (cached) return cached;

  const availability = await searchDatasetAssets({
    datasetId: "ecostress_lst",
    lat: args.lat,
    lon: args.lon,
    startIso: `${isoDay(args.start)}T00:00:00Z`,
    endIso: `${isoDay(args.end)}T23:59:59Z`,
    limit: args.limit,
  });

  const granules = granuleIndex(availability.granules);
  const assetsByGranule = groupAssetsByGranule(availability.assets);

  const scenes = [...assetsByGranule.entries()].flatMap(([granuleId, assets]) => {
    const granule = granules.get(granuleId);
    const lst = selectEcostressAsset(assets, LST_ASSET_SUFFIX);
    const cloud = selectEcostressAsset(assets, CLOUD_ASSET_SUFFIX);
    const qc = selectEcostressAsset(assets, QC_ASSET_SUFFIX);
    return granule && lst && cloud && qc ? [{ granuleId, granule, lst, cloud, qc }] : [];
  });

  const sampled = await sampleScenes(scenes, async (scene) => {
    const [lstPixel, cloudValue, qcValue] = await Promise.all([
      sampleGeoTiffPixel({
        url: scene.lst.url,
        lat: args.lat,
        lon: args.lon,
        token,
        projectionError: ECOSTRESS_PROJECTION_ERROR,
        outsideError: ECOSTRESS_OUTSIDE_ERROR,
      }),
      sampleScalar(scene.cloud, args.lat, args.lon, token),
      sampleScalar(scene.qc, args.lat, args.lon, token),
    ]);
    const { lstC, quality } = evaluateLstSample({
      lstKelvin: applyGeoTiffScale(lstPixel),
      cloud: cloudValue,
      qc: qcValue,
      noData: lstPixel.noData,
    });
    return {
      date: scene.granule.start.slice(0, 10),
      lstC,
      quality,
      granuleId: scene.granuleId,
    } satisfies EcostressLstSample;
  });

  const samples = sampled.sort((a, b) => a.date.localeCompare(b.date));
  const result: EcostressLstResult = {
    product: "lst",
    dataset: "ECOSTRESS ECO_L2T_LSTE v003",
    resolution: "70 m",
    unit: "celsius",
    samples,
  };
  writeCache(LST_CACHE, cacheKey, result);
  return result;
}

/* ------------------------------------------------------------------ *
 * Evapotranspiration (ECO_L3T_JET), with optional RWSI
 * ------------------------------------------------------------------ */

async function attachRwsi(
  samples: EcostressEtSample[],
  lat: number,
  lon: number,
  start: Date,
  end: Date,
): Promise<void> {
  let daily: PowerDaily;
  try {
    daily = await getPowerDaily(lat, lon, start, end, ["T2M", "T2M_MAX", "T2M_MIN"]);
  } catch {
    // Climate baseline is best effort: keep the ET samples, leave RWSI empty.
    for (const sample of samples) {
      sample.et0MmDay = null;
      sample.rwsi = null;
    }
    return;
  }

  const et0ByDate = new Map<string, number | null>();
  for (const point of daily.series) {
    et0ByDate.set(
      point.date,
      hargreavesEt0MmDay(
        lat,
        dayOfYear(point.date),
        point.temperatureMeanC,
        point.temperatureMaxC,
        point.temperatureMinC,
      ),
    );
  }

  for (const sample of samples) {
    const et0 = et0ByDate.get(sample.date) ?? null;
    sample.et0MmDay = et0 === null ? null : round(et0, 2);
    sample.rwsi = computeRwsi(sample.etMmDay, et0);
  }
}

export async function getEcostressEt(args: {
  lat: number;
  lon: number;
  start: Date;
  end: Date;
  limit: number;
  rwsi?: boolean;
}): Promise<EcostressEtResult> {
  assertEcostressWindow(args.start, args.end, "ECOSTRESS ET");
  const token = requireEarthdataToken();
  const rwsiRequested = args.rwsi === true;
  const cacheKey = [
    "et",
    args.lat.toFixed(4),
    args.lon.toFixed(4),
    isoDay(args.start),
    isoDay(args.end),
    args.limit,
    rwsiRequested ? "rwsi" : "plain",
  ].join(":");
  const cached = readCache(ET_CACHE, cacheKey);
  if (cached) return cached;

  const availability = await searchDatasetAssets({
    datasetId: "ecostress_et",
    lat: args.lat,
    lon: args.lon,
    startIso: `${isoDay(args.start)}T00:00:00Z`,
    endIso: `${isoDay(args.end)}T23:59:59Z`,
    limit: args.limit,
  });

  const granules = granuleIndex(availability.granules);
  const assetsByGranule = groupAssetsByGranule(availability.assets);

  const scenes = [...assetsByGranule.entries()].flatMap(([granuleId, assets]) => {
    const granule = granules.get(granuleId);
    const et = selectEcostressAsset(assets, ET_ASSET_SUFFIX);
    const cloud = selectEcostressAsset(assets, CLOUD_ASSET_SUFFIX);
    return granule && et && cloud ? [{ granuleId, granule, et, cloud }] : [];
  });

  const sampled = await sampleScenes(scenes, async (scene) => {
    const [etPixel, cloudValue] = await Promise.all([
      sampleGeoTiffPixel({
        url: scene.et.url,
        lat: args.lat,
        lon: args.lon,
        token,
        projectionError: ECOSTRESS_PROJECTION_ERROR,
        outsideError: ECOSTRESS_OUTSIDE_ERROR,
      }),
      sampleScalar(scene.cloud, args.lat, args.lon, token),
    ]);
    const etMmDay = applyGeoTiffScale(etPixel);
    const { etMmDay: value, quality } = evaluateEtSample({
      etMmDay,
      cloud: cloudValue,
      noData: etPixel.noData,
    });
    return {
      date: scene.granule.start.slice(0, 10),
      etMmDay: value,
      quality,
      granuleId: scene.granuleId,
    } satisfies EcostressEtSample;
  });

  const samples = sampled.sort((a, b) => a.date.localeCompare(b.date));
  if (rwsiRequested) {
    await attachRwsi(samples, args.lat, args.lon, args.start, args.end);
  }

  const result: EcostressEtResult = {
    product: "et",
    dataset: "ECOSTRESS ECO_L3T_JET v003",
    resolution: "70 m",
    unit: "mm/day",
    rwsiRequested,
    samples,
  };
  writeCache(ET_CACHE, cacheKey, result);
  return result;
}
