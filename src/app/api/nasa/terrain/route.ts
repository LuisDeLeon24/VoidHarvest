import { connection } from "next/server";

import { getTerrainSample } from "@/lib/nasa/terrain";
import { jsonFailure, jsonSuccess, readField } from "@/lib/nasa/query";

/** GET /api/nasa/terrain?lat&lon — SRTM elevation and local slope estimate. */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const field = readField(new URL(request.url).searchParams);
    const data = await getTerrainSample(field.lat, field.lon);
    return jsonSuccess({
      data,
      field,
      startedAt,
      sources: [
        {
          id: "srtm",
          name: "NASA Shuttle Radar Topography Mission",
          product: "SRTMGL1 v003",
          resolution: "1 arc-second (~30 m)",
          url: "https://www.earthdata.nasa.gov/data/instruments/srtm",
        },
      ],
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
