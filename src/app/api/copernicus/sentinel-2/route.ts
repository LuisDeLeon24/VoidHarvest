import { connection } from "next/server";

import { calculateSentinel2Ndvi, searchSentinel2 } from "@/lib/copernicus/sentinel2";
import { ApiError } from "@/lib/nasa/http";
import { daysBetween, formatDate, jsonFailure, jsonSuccess, parseDate, readField, readInt } from "@/lib/nasa/query";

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
    const index = params.get("index")?.toUpperCase();
    if (index && index !== "NDVI") throw new ApiError(400, "INVALID_INDEX", "Sentinel-2 currently supports index=NDVI.");
    const maxDays = index === "NDVI" ? 366 : 90;
    if (!end || !start || end < start || daysBetween(start, end) > maxDays) {
      const operation = index === "NDVI" ? "NDVI" : "scene search";
      throw new ApiError(
        400,
        "INVALID_RANGE",
        `Sentinel-2 ${operation} range must be ordered and at most ${maxDays} days.`,
        index === "NDVI"
          ? "For a longer NDVI series, split the request into periods of at most 366 days."
          : "Scene metadata search is limited to 90 days. Split the dates into shorter windows, or use index=NDVI for a point NDVI series (up to 366 days).",
      );
    }
    if (index === "NDVI") {
      const series = await calculateSentinel2Ndvi({ lat: field.lat, lon: field.lon, start: formatDate(start), end: formatDate(end), maxCloud });
      return jsonSuccess({
        data: { index: "NDVI", resolution: "10 m input bands; point sample", aggregation: "10-day intervals", search: { start: formatDate(start), end: formatDate(end), maxCloudPct: maxCloud }, observations: series },
        field,
        startedAt,
        sources: [{ id: "copernicus-sentinel-2", name: "Copernicus Data Space Sentinel Hub Statistical API", product: "Sentinel-2 L2A NDVI (B08, B04), cloud/shadow masked", resolution: "10 m bands; nearest point pixel", url: "https://sh.dataspace.copernicus.eu/statistics/v1" }],
      });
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
