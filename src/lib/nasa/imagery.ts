import { ApiError } from "./http";
import { clamp } from "./numbers";
import { formatDate } from "./query";

/**
 * NASA GIBS layers exposed through the Worldview Snapshots API.
 * Layer ids come from the GIBS WMTS capabilities.
 */
export const IMAGERY_LAYERS = {
  trueColor: "MODIS_Terra_CorrectedReflectance_TrueColor",
  trueColorViirs: "VIIRS_SNPP_CorrectedReflectance_TrueColor",
  ndvi8Day: "MODIS_Terra_NDVI_8Day",
  ndvi16Day: "MODIS_Terra_L3_NDVI_16Day",
  imerg: "IMERG_Precipitation_Rate",
} as const;

export type ImageryLayerId = keyof typeof IMAGERY_LAYERS;

export const IMAGERY_LAYER_IDS = Object.keys(IMAGERY_LAYERS) as ImageryLayerId[];

const SNAPSHOT_URL = "https://wvs.earthdata.nasa.gov/api/v1/snapshot";

/**
 * Build a Worldview snapshot request for a square around the field.
 *
 * The Worldview Snapshot API uses latitude,longitude order for EPSG:4326
 * BBOX values (unlike standard WMS longitude,latitude order).
 */
export function buildSnapshotUrl(args: {
  layer: ImageryLayerId;
  lat: number;
  lon: number;
  date?: Date;
  sizeKm?: number;
  width?: number;
  height?: number;
}): URL {
  const { layer, lat, lon, sizeKm = 12, width = 512, height = 512 } = args;

  if (!(layer in IMAGERY_LAYERS)) {
    throw new ApiError(
      400,
      "UNKNOWN_LAYER",
      `Unknown imagery layer: ${layer}.`,
      `Available: ${IMAGERY_LAYER_IDS.join(", ")}`,
    );
  }

  const distanceKm = clamp(sizeKm, 1, 200);
  const halfLat = distanceKm / 2 / 110.574;
  const halfLon = distanceKm / 2 / (111.32 * Math.max(0.05, Math.cos((lat * Math.PI) / 180)));

  const minLat = clamp(lat - halfLat, -89.9, 89.9);
  const maxLat = clamp(lat + halfLat, -89.9, 89.9);
  const minLon = clamp(lon - halfLon, -179.9, 179.9);
  const maxLon = clamp(lon + halfLon, -179.9, 179.9);

  const date = args.date ?? new Date(Date.now() - 3 * 86_400_000);

  const url = new URL(SNAPSHOT_URL);
  url.searchParams.set("REQUEST", "GetSnapshot");
  url.searchParams.set("LAYERS", IMAGERY_LAYERS[layer]);
  url.searchParams.set("CRS", "EPSG:4326");
  url.searchParams.set("TIME", formatDate(date));
  url.searchParams.set("BBOX", [minLat, minLon, maxLat, maxLon].map((v) => v.toFixed(5)).join(","));
  url.searchParams.set("WIDTH", String(clamp(Math.round(width), 64, 2048)));
  url.searchParams.set("HEIGHT", String(clamp(Math.round(height), 64, 2048)));
  url.searchParams.set("FORMAT", "image/png");

  return url;
}
