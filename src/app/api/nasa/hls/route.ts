import { connection } from "next/server";

import { getHlsNdvi } from "@/lib/nasa/hls";
import { addDays, assertRange, jsonFailure, jsonSuccess, readDate, readField, readInt } from "@/lib/nasa/query";

/** GET /api/nasa/hls?lat&lon&start&end&limit — point NDVI from HLS Sentinel-2. */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const end = readDate(params, "end", addDays(new Date(), -3));
    const start = readDate(params, "start", addDays(end, -365));
    assertRange(start, end, 366, "HLS NDVI");
    const data = await getHlsNdvi({
      lat: field.lat,
      lon: field.lon,
      start,
      end,
      limit: readInt(params, "limit", 3, 1, 5),
    });

    return jsonSuccess({
      data,
      field,
      startedAt,
      sources: [
        {
          id: "hls-sentinel",
          name: "NASA Harmonized Landsat and Sentinel-2",
          product: "HLSS30 v2.0 surface reflectance and Fmask",
          resolution: "30 m",
          url: "https://hls.gsfc.nasa.gov/",
        },
      ],
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
