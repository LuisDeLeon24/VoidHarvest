import { connection } from "next/server";

import { getVegetationSeries, VEGETATION_PRODUCTS } from "@/lib/nasa/modis";
import {
  addDays,
  assertRange,
  jsonFailure,
  jsonSuccess,
  readDate,
  readEnum,
  readField,
  readInt,
} from "@/lib/nasa/query";

const INDICES = ["NDVI", "EVI"] as const;

/**
 * GET /api/nasa/ndvi?lat&lon&index=NDVI|EVI&start&end
 *
 * MODIS 16 day vegetation indices through ORNL MODISTools. No Earthdata token
 * needed, which makes it the fastest way to show crop vigour in the demo.
 */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();

  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);

    const end = readDate(params, "end", addDays(new Date(), -10));
    const start = readDate(params, "start", addDays(end, -730));
    assertRange(start, end, 5 * 366, "Vegetation index");

    const data = await getVegetationSeries({
      lat: field.lat,
      lon: field.lon,
      start,
      end,
      product: readEnum(params, "product", VEGETATION_PRODUCTS, "MOD13Q1"),
      index: readEnum(params, "index", INDICES, "NDVI"),
      windowKm: readInt(params, "windowKm", 0, 0, 10),
    });

    return jsonSuccess({
      data,
      field,
      startedAt,
      sources: [
        {
          id: "modis",
          name: "NASA MODIS via ORNL MODISTools",
          product: `${data.product} ${data.band}`,
          resolution: "250 m, 16 days",
          url: "https://modis.ornl.gov/rst/api/v1/",
        },
      ],
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
