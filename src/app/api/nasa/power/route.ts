import { connection } from "next/server";

import type { PowerResolution, PowerResult } from "@/types/nasa";

import { assertPowerParameters, getPowerClimatology, getPowerDaily, getPowerMonthly } from "@/lib/nasa/power";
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

const RESOLUTIONS = ["climatology", "monthly", "daily"] as const;
const MAX_DAILY_DAYS = 5 * 366;

/**
 * GET /api/nasa/power?lat&lon&resolution=climatology|monthly|daily
 *
 * - climatology: 25 year monthly normals plus derived ET0, aridity and seasons.
 * - monthly: long term series with trends and last-year anomaly.
 * - daily: raw series with dry spells and heavy rain counts.
 */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();

  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const resolution = readEnum<PowerResolution>(params, "resolution", RESOLUTIONS, "climatology");

    const requested = params
      .get("parameters")
      ?.split(",")
      .map((parameter) => parameter.trim().toUpperCase())
      .filter(Boolean);

    if (requested && requested.length > 0) assertPowerParameters(requested);

    const currentYear = new Date().getUTCFullYear();
    let data: PowerResult;

    if (resolution === "climatology") {
      data = await getPowerClimatology(field.lat, field.lon, requested);
    } else if (resolution === "monthly") {
      data = await getPowerMonthly(
        field.lat,
        field.lon,
        readInt(params, "start", currentYear - 19, 1981, currentYear),
        readInt(params, "end", currentYear, 1981, currentYear),
        requested,
      );
    } else {
      const end = readDate(params, "end", addDays(new Date(), -2));
      const start = readDate(params, "start", addDays(end, -365));
      assertRange(start, end, MAX_DAILY_DAYS, "Daily POWER");
      data = await getPowerDaily(field.lat, field.lon, start, end, requested);
    }

    return jsonSuccess({
      data,
      field,
      startedAt,
      sources: [
        {
          id: "power",
          name: "NASA POWER",
          product: `AG community, ${resolution}`,
          resolution: "0.5° x 0.625°",
          url: "https://power.larc.nasa.gov/",
        },
      ],
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
