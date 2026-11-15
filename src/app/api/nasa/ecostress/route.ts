import { connection } from "next/server";

import { getEcostressEt, getEcostressLst } from "@/lib/nasa/ecostress";
import {
  addDays,
  assertRange,
  jsonFailure,
  jsonSuccess,
  readBoolean,
  readDate,
  readEnum,
  readField,
  readInt,
} from "@/lib/nasa/query";

const PRODUCTS = ["lst", "et"] as const;

const LST_SOURCE = {
  id: "ecostress-lst",
  name: "NASA ECOSTRESS Land Surface Temperature",
  product: "ECO_L2T_LSTE v003",
  resolution: "70 m",
  url: "https://ecostress.jpl.nasa.gov/",
};

const ET_SOURCE = {
  id: "ecostress-et",
  name: "NASA ECOSTRESS Evapotranspiration",
  product: "ECO_L3T_JET v003",
  resolution: "70 m",
  url: "https://ecostress.jpl.nasa.gov/",
};

const POWER_SOURCE = {
  id: "power",
  name: "NASA POWER (ET0 baseline for RWSI)",
  product: "Daily T2M/T2M_MAX/T2M_MIN -> Hargreaves ET0",
  resolution: "0.5 deg",
  url: "https://power.larc.nasa.gov/",
};

/**
 * GET /api/nasa/ecostress?product=lst|et&lat&lon&start&end&limit&rwsi
 *
 * Point samples from ECOSTRESS Collection 3 (V003), cloud and QC masked:
 *   - product=lst: land surface temperature from ECO_L2T_LSTE, in Celsius.
 *   - product=et : daily evapotranspiration from ECO_L3T_JET, in mm/day.
 *     Add rwsi=1 to also return the NASA POWER ET0 baseline and the RWSI.
 */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const product = readEnum(params, "product", PRODUCTS, "lst");
    const end = readDate(params, "end", addDays(new Date(), -3));
    const start = readDate(params, "start", addDays(end, -365));
    assertRange(start, end, 366, "ECOSTRESS");
    const limit = readInt(params, "limit", 5, 1, 10);

    if (product === "lst") {
      const data = await getEcostressLst({
        lat: field.lat,
        lon: field.lon,
        start,
        end,
        limit,
      });
      return jsonSuccess({ data, field, startedAt, sources: [LST_SOURCE] });
    }

    const rwsi = readBoolean(params, "rwsi");
    const data = await getEcostressEt({
      lat: field.lat,
      lon: field.lon,
      start,
      end,
      limit,
      rwsi,
    });
    const sources = rwsi ? [ET_SOURCE, POWER_SOURCE] : [ET_SOURCE];
    return jsonSuccess({ data, field, startedAt, sources });
  } catch (error) {
    return jsonFailure(error);
  }
}
