/**
 * Shared remote Cloud Optimized GeoTIFF helpers for the NASA adapters.
 *
 * LP DAAC serves the science rasters as large COGs, so instead of downloading
 * a whole scene we read the single pixel that covers the requested field point.
 * These helpers are provider agnostic and are reused by the HLS and ECOSTRESS
 * adapters. They deliberately avoid any Next.js specific import so they can be
 * unit tested in isolation.
 */

import { fromUrl } from "geotiff";

import { assertNasaAssetUrl } from "./earthdata";
import { ApiError } from "./http";

/** One pixel sampled from a remote GeoTIFF, before any product mask is applied. */
export type GeoTiffPixel = {
  /** Raw raster value in the file's storage units (scale and offset not applied). */
  value: number;
  /** GDAL scale factor declared by the file, or 1 when it declares none. */
  scale: number;
  /** GDAL offset declared by the file, or 0 when it declares none. */
  offset: number;
  /** GDAL nodata value declared by the file, or null. */
  noData: number | null;
};

/** WGS84 -> UTM easting/northing for a zone. Used by the LP DAAC tiled COGs. */
export function latLonToUtm(lat: number, lon: number, zone: number): [number, number] {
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

/** Read a numeric value from the GDAL metadata bag, tolerating strings. */
function readGdalNumber(metadata: Record<string, unknown> | null, key: string): number | null {
  if (!metadata) return null;
  const raw = metadata[key];
  if (raw === undefined || raw === null || raw === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export type SampleGeoTiffArgs = {
  url: string;
  lat: number;
  lon: number;
  token: string;
  /** Error used when the raster is not in a supported UTM projection. */
  projectionError?: { code: string; message: string };
  /** Error used when the requested point falls outside the raster extent. */
  outsideError?: { code: string; message: string };
};

const DEFAULT_PROJECTION_ERROR = {
  code: "UNSUPPORTED_PROJECTION",
  message: "The raster is not in a supported UTM projection.",
} as const;

const DEFAULT_OUTSIDE_ERROR = {
  code: "POINT_OUTSIDE_RASTER",
  message: "The requested point is outside the raster.",
} as const;

/**
 * Read one pixel from a remote COG at the requested point. The file must be in
 * a UTM projection (EPSG 326xx/327xx), which is what the LP DAAC tiled products
 * (HLS, ECOSTRESS L2T/L3T) use.
 *
 * The declared scale/offset are returned but not applied, so each adapter can
 * decide how to convert the raw value into physical units.
 */
export async function sampleGeoTiffPixel(args: SampleGeoTiffArgs): Promise<GeoTiffPixel> {
  const url = assertNasaAssetUrl(args.url);
  const tiff = await fromUrl(
    url.toString(),
    { headers: { Authorization: `Bearer ${args.token}` }, allowFullFile: false },
    AbortSignal.timeout(60_000),
  );
  const image = await tiff.getImage();
  const epsg = Number(image.getGeoKeys()?.ProjectedCSTypeGeoKey);
  const zone =
    epsg >= 32601 && epsg <= 32660
      ? epsg - 32600
      : epsg >= 32701 && epsg <= 32760
        ? epsg - 32700
        : 0;
  if (zone < 1 || zone > 60) {
    const fallback = args.projectionError ?? DEFAULT_PROJECTION_ERROR;
    throw new ApiError(502, fallback.code, fallback.message);
  }

  const [x, y] = latLonToUtm(args.lat, args.lon, zone);
  const [minX, minY, maxX, maxY] = image.getBoundingBox();
  if (x < minX || x > maxX || y < minY || y > maxY) {
    const fallback = args.outsideError ?? DEFAULT_OUTSIDE_ERROR;
    throw new ApiError(404, fallback.code, fallback.message);
  }

  const col = Math.min(image.getWidth() - 1, Math.floor(((x - minX) / (maxX - minX)) * image.getWidth()));
  const row = Math.min(image.getHeight() - 1, Math.floor(((maxY - y) / (maxY - minY)) * image.getHeight()));
  const raster = await image.readRasters({ window: [col, row, col + 1, row + 1], interleave: true });

  let metadata: Record<string, unknown> | null = null;
  try {
    metadata = await image.getGDALMetadata(0);
  } catch {
    metadata = null;
  }

  return {
    value: Number(raster[0]),
    scale: readGdalNumber(metadata, "SCALE") ?? 1,
    offset: readGdalNumber(metadata, "OFFSET") ?? 0,
    noData: image.getGDALNoData(),
  };
}
