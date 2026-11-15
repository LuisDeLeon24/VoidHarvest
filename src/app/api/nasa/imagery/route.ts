import { connection } from "next/server";

import { buildSnapshotUrl, IMAGERY_LAYER_IDS } from "@/lib/nasa/imagery";
import { addDays, formatDate, jsonFailure, jsonSuccess, readDate, readEnum, readField, readInt } from "@/lib/nasa/query";
import type { DataSourceInfo } from "@/types/nasa";

const SOURCES: DataSourceInfo[] = [
  {
    id: "gibs",
    name: "NASA GIBS / Worldview Snapshots",
    product: "MODIS, VIIRS, IMERG imagery",
    resolution: "250 m - 1 km",
    url: "https://wvs.earthdata.nasa.gov/api/v1/snapshot",
  },
];

/**
 * GET /api/nasa/imagery
 * PNG snapshot around the field. Useful as a visual sanity check in the demo.
 */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();

  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const layer = readEnum(params, "layer", IMAGERY_LAYER_IDS, "trueColor");
    const date = readDate(params, "date", addDays(new Date(), -3));
    const sizeKm = readInt(params, "sizeKm", 12, 1, 200);
    const width = readInt(params, "width", 512, 64, 2048);
    const height = readInt(params, "height", 512, 64, 2048);

    const url = buildSnapshotUrl({ layer, lat: field.lat, lon: field.lon, date, sizeKm, width, height });

    const upstream = await fetch(url, {
      signal: AbortSignal.timeout(25_000),
      headers: { "User-Agent": "VoidHarvest/0.1 (NASA Space Apps Challenge)" },
      cache: "no-store",
    });

    if (!upstream.ok) {
      throw new Error(`Worldview Snapshots responded with HTTP ${upstream.status}.`);
    }

    const contentType = upstream.headers.get("content-type") ?? "image/png";
    if (!contentType.startsWith("image/")) {
      throw new Error(`Worldview Snapshots returned ${contentType} instead of an image.`);
    }

    return new Response(await upstream.arrayBuffer(), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "X-Field": `${field.lat},${field.lon}`,
        "X-Layer": layer,
        "X-Date": formatDate(date),
        "X-Elapsed-Ms": String(Math.round(performance.now() - startedAt)),
      },
    });
  } catch (error) {
    // The response is JSON when something fails, so the browser shows the
    // reason instead of a broken image.
    return jsonFailure(error);
  }
}
