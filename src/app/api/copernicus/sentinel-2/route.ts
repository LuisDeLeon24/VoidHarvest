import { connection } from "next/server";

import { searchSentinel2 } from "@/lib/copernicus/sentinel2";
import { ApiError } from "@/lib/nasa/http";
import { formatDate, jsonFailure, jsonSuccess, parseDate, readField, readInt } from "@/lib/nasa/query";

export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const rawEnd = params.get("end");
    const rawStart = params.get("start");
    const end = rawEnd ? parseDate(rawEnd) : new Date();
    if (rawEnd && !end) throw new ApiError(400, "INVALID_DATE", "`end` must use YYYY-MM-DD.");
    const start = rawStart ? parseDate(rawStart) : new Date((end ?? new Date()).getTime() - 30 * 86_400_000);
    if (rawStart && !start) throw new ApiError(400, "INVALID_DATE", "`start` must use YYYY-MM-DD.");
    const limit = readInt(params, "limit", 5, 1, 20);
    const maxCloud = readInt(params, "maxCloud", 30, 0, 100);
    if (!end || !start || end < start || end.getTime() - start.getTime() > 90 * 86_400_000) {
      throw new ApiError(400, "INVALID_RANGE", "Sentinel-2 search range must be ordered and at most 90 days.");
    }
    const items = await searchSentinel2({ lat: field.lat, lon: field.lon, start: formatDate(start), end: formatDate(end), limit, maxCloud });
    return jsonSuccess({
      data: { collection: "sentinel-2-l2a", search: { start: formatDate(start), end: formatDate(end), maxCloudPct: maxCloud }, items },
      field,
      startedAt,
      sources: [{ id: "copernicus-sentinel-2", name: "Copernicus Data Space STAC", product: "Sentinel-2 L2A metadata and asset links", resolution: "10–20 m bands", url: "https://stac.dataspace.copernicus.eu/v1/collections/sentinel-2-l2a" }],
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
