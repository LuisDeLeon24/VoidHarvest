import type { DatasetGranule } from "@/types/nasa";

import { searchDatasetAssets, type DataAsset } from "./cmr";
import { requireEarthdataToken } from "./earthdata";
import { sampleGeoTiffPixel } from "./geotiff";
import { ApiError } from "./http";

export type HlsNdviSample = {
  date: string;
  ndvi: number | null;
  cloudCoverPct: number | null;
  quality: "clear" | "masked" | "no_data";
  granuleId: string;
};

const DAY_MS = 86_400_000;
const HLS_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const HLS_RESULT_CACHE = new Map<string, { savedAt: number; value: { product: string; resolution: string; samples: HlsNdviSample[] } }>();

async function sampleGeoTiff(asset: DataAsset, lat: number, lon: number, token: string): Promise<number> {
  const pixel = await sampleGeoTiffPixel({
    url: asset.url,
    lat,
    lon,
    token,
    projectionError: {
      code: "HLS_UNSUPPORTED_PROJECTION",
      message: "The HLS scene is not in a supported UTM projection.",
    },
    outsideError: {
      code: "POINT_OUTSIDE_HLS_TILE",
      message: "The requested point is outside the HLS raster.",
    },
  });
  return pixel.value;
}

function findAsset(assets: DataAsset[], band: "B08" | "B04" | "Fmask"): DataAsset | undefined {
  return assets.find((asset) => asset.filename.toLowerCase().endsWith(`.${band.toLowerCase()}.tif`));
}

/** Sample clear-sky HLS Sentinel-2 NDVI at the field point for recent scenes. */
export async function getHlsNdvi(args: {
  lat: number;
  lon: number;
  start: Date;
  end: Date;
  limit: number;
}): Promise<{ product: string; resolution: string; samples: HlsNdviSample[] }> {
  const spanDays = Math.floor((args.end.getTime() - args.start.getTime()) / DAY_MS) + 1;
  if (args.end < args.start || spanDays > 366) {
    throw new ApiError(400, "INVALID_HLS_RANGE", "HLS windows must be ordered and at most 366 days.");
  }
  const token = requireEarthdataToken();
  const cacheKey = [args.lat.toFixed(4), args.lon.toFixed(4), args.start.toISOString().slice(0, 10), args.end.toISOString().slice(0, 10), args.limit].join(":");
  const cached = HLS_RESULT_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < HLS_CACHE_TTL_MS) return cached.value;
  const startIso = `${args.start.toISOString().slice(0, 10)}T00:00:00Z`;
  const endIso = `${args.end.toISOString().slice(0, 10)}T23:59:59Z`;
  const availability = await searchDatasetAssets({
    datasetId: "hls_sentinel",
    lat: args.lat,
    lon: args.lon,
    startIso,
    endIso,
    limit: args.limit,
  });

  const granuleById = new Map(
    availability.granules
      .filter((granule): granule is DatasetGranule & { cmrId: string } => Boolean(granule.cmrId))
      .map((granule) => [granule.cmrId, granule]),
  );
  const assetsByGranule = new Map<string, DataAsset[]>();
  for (const asset of availability.assets) {
    if (!asset.granuleId) continue;
    const group = assetsByGranule.get(asset.granuleId) ?? [];
    group.push(asset);
    assetsByGranule.set(asset.granuleId, group);
  }

  const scenes = [...assetsByGranule.entries()].flatMap(([granuleId, assets]) => {
    const granule = granuleById.get(granuleId);
    const nir = findAsset(assets, "B08");
    const red = findAsset(assets, "B04");
    const fmask = findAsset(assets, "Fmask");
    return granule && nir && red && fmask ? [{ granuleId, granule, nir, red, fmask }] : [];
  });
  const samples: HlsNdviSample[] = [];
  // Sample a few scenes concurrently. This keeps the annual formula fallback
  // responsive when it requests more scenes to avoid one-point time series.
  const batchSize = 3;
  for (let offset = 0; offset < scenes.length; offset += batchSize) {
    const batch = await Promise.allSettled(scenes.slice(offset, offset + batchSize).map(async (scene) => {
      const [nirValue, redValue, qa] = await Promise.all([
        sampleGeoTiff(scene.nir, args.lat, args.lon, token),
        sampleGeoTiff(scene.red, args.lat, args.lon, token),
        sampleGeoTiff(scene.fmask, args.lat, args.lon, token),
      ]);
      const date = scene.granule.start.slice(0, 10);
      const masked = !Number.isFinite(qa) || qa === 255 || (Math.trunc(qa) & 0b00111110) !== 0;
      const noData = nirValue === -9999 || redValue === -9999 || nirValue + redValue === 0;
      return {
        date,
        ndvi: masked || noData ? null : Math.round(((nirValue - redValue) / (nirValue + redValue)) * 10_000) / 10_000,
        cloudCoverPct: scene.granule.cloudCoverPct ?? null,
        quality: masked ? "masked" as const : noData ? "no_data" as const : "clear" as const,
        granuleId: scene.granuleId,
      } satisfies HlsNdviSample;
    }));
    for (const result of batch) {
      if (result.status === "fulfilled") samples.push(result.value);
    }
  }

  samples.sort((a, b) => a.date.localeCompare(b.date));
  const result = { product: "HLS Sentinel-2 S30 v2.0", resolution: "30 m", samples };
  HLS_RESULT_CACHE.set(cacheKey, { savedAt: Date.now(), value: result });
  if (HLS_RESULT_CACHE.size > 24) {
    const oldest = HLS_RESULT_CACHE.keys().next().value;
    if (oldest) HLS_RESULT_CACHE.delete(oldest);
  }
  return result;
}
