import { connection } from "next/server";

import { getSoilProfile } from "@/lib/nasa/soil";
import { jsonFailure, jsonSuccess, readField } from "@/lib/nasa/query";

/**
 * GET /api/nasa/soil?lat&lon
 *
 * USDA style texture class, pH, organic carbon stock and a hydrologic group
 * estimate. SoilGrids is not a NASA product, but the challenge asks for local
 * soil information next to the satellite observations.
 */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();

  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const data = await getSoilProfile(field.lat, field.lon);

    return jsonSuccess({
      data,
      field,
      startedAt,
      sources: [
        {
          id: "soilgrids",
          name: "ISRIC SoilGrids 2.0",
          product: "clay, sand, silt, SOC, pH, bulk density",
          resolution: "250 m",
          url: "https://soilgrids.org/",
        },
      ],
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
