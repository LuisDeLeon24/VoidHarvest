import { fromUrl } from "geotiff";

import type { DatasetGranule } from "@/types/nasa";

import { searchDatasetAssets, type DataAsset } from "./cmr";
import { assertNasaAssetUrl, requireEarthdataToken } from "./earthdata";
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

function latLonToUtm(lat: number, lon: number, zone: number): [number, number] {
  const a = 6_378_137;
  const eccSq = 0.00669438;
  const eccPrimeSq = eccSq / (1 - eccSq);
  const k0 = 0.9996;
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180;
  const lambda0 = (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);
  const n = a / Math.sqrt(1 - eccSq * sinPhi * sinPhi);
  const t = tanPhi * tanPhi;
  const c = eccPrimeSq * cosPhi * cosPhi;
  const aa = cosPhi * (lambda - lambda0);
  const m =
    a *
    ((1 - eccSq / 4 - (3 * eccSq ** 2) / 64 - (5 * eccSq ** 3) / 256) * phi -
      ((3 * eccSq) / 8 + (3 * eccSq ** 2) / 32 + (45 * eccSq ** 3) / 1024) * Math.sin(2 * phi) +
      ((15 * eccSq ** 2) / 256 + (45 * eccSq ** 3) / 1024) * Math.sin(4 * phi) -
      ((35 * eccSq ** 3) / 3072) * Math.sin(6 * phi));
  const easting =
    500_000 +
    k0 *
      n *
      (aa + ((1 - t + c) * aa ** 3) / 6 + ((5 - 18 * t + t ** 2 + 72 * c - 58 * eccPrimeSq) * aa ** 5) / 120);
  let northing =
    k0 *
    (m +
      n *
        tanPhi *
        (aa ** 2 / 2 +
          ((5 - t + 9 * c + 4 * c ** 2) * aa ** 4) / 24 +
          ((61 - 58 * t + t ** 2 + 600 * c - 330 * eccPrimeSq) * aa ** 6) / 720));
  if (lat < 0) northing += 10_000_000;
  return [easting, northing];
}

async function sampleGeoTiff(asset: DataAsset, lat: number, lon: number, token: string): Promise<number> {
  const url = assertNasaAssetUrl(asset.url);
  const signal = AbortSignal.timeout(60_000);
  const tiff = await fromUrl(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
    allowFullFile: false,
  }, signal);
  const image = await tiff.getImage();
  const geoKeys = image.getGeoKeys();
  const epsg = Number(geoKeys?.ProjectedCSTypeGeoKey);
  const zone = epsg >= 32601 && epsg <= 32660 ? epsg - 32600 : epsg >= 32701 && epsg <= 32760 ? epsg - 32700 : 0;
  if (zone < 1 || zone > 60) {
    throw new ApiError(502, "HLS_UNSUPPORTED_PROJECTION", "The HLS scene is not in a supported UTM projection.");
  }

  const [x, y] = latLonToUtm(lat, lon, zone);
  const [minX, minY, maxX, maxY] = image.getBoundingBox();
  if (x < minX || x > maxX || y < minY || y > maxY) {
    throw new ApiError(404, "POINT_OUTSIDE_HLS_TILE", "The requested point is outside the HLS raster.");
  }
  const col = Math.min(image.getWidth() - 1, Math.floor(((x - minX) / (maxX - minX)) * image.getWidth()));
  const row = Math.min(image.getHeight() - 1, Math.floor(((maxY - y) / (maxY - minY)) * image.getHeight()));
  const raster = await image.readRasters({ window: [col, row, col + 1, row + 1], interleave: true });
  return Number(raster[0]);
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
