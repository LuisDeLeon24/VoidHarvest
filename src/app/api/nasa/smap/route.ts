import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";

import { ApiError } from "@/lib/nasa/http";
import { jsonFailure, jsonSuccess, parseDate, readField } from "@/lib/nasa/query";

const CSV_PATH = join(process.cwd(), "data", "smap", "jocotenango-spl4smgp-008-2025-q1.csv");
const SAMPLE_START = "2025-01-01";
const SAMPLE_END = "2025-03-31";
const SAMPLE_LAT = 14.5861;
const SAMPLE_LON = -90.8031;

type SmapObservation = {
  time: string;
  smRootzoneM3M3: number;
  smSurfaceM3M3: number;
};

function parseObservations(csv: string): SmapObservation[] {
  const lines = csv.trim().split(/\r?\n/);
  const header = lines.shift()?.split(",") ?? [];
  const rootzoneIndex = header.indexOf("SPL4SMGP_008_Geophysical_Data_sm_rootzone");
  const surfaceIndex = header.indexOf("SPL4SMGP_008_Geophysical_Data_sm_surface");
  const dateIndex = header.indexOf("Date");

  if (rootzoneIndex < 0 || surfaceIndex < 0 || dateIndex < 0) {
    throw new ApiError(500, "INVALID_SMAP_SAMPLE", "The bundled SMAP sample has an unexpected CSV schema.");
  }

  return lines.map((line) => {
    const columns = line.split(",");
    const date = columns[dateIndex]?.replace(/ UTC$/, "Z");
    const rootzone = Number(columns[rootzoneIndex]);
    const surface = Number(columns[surfaceIndex]);
    const timestamp = date ? new Date(date.includes("T") ? date : `${date.replace(" ", "T")}`) : null;

    if (!timestamp || Number.isNaN(timestamp.getTime()) || !Number.isFinite(rootzone) || !Number.isFinite(surface)) {
      throw new ApiError(500, "INVALID_SMAP_SAMPLE", "The bundled SMAP sample contains an invalid observation.");
    }

    return {
      time: timestamp.toISOString(),
      smRootzoneM3M3: rootzone,
      smSurfaceM3M3: surface,
    };
  });
}

/** Bundled Jocotenango SMAP sample. No request time, so pages can cache it. */
export async function loadSmapObservations(): Promise<SmapObservation[]> {
  const csv = await readFile(CSV_PATH, "utf8");
  return parseObservations(csv);
}

/** GET /api/nasa/smap?lat&lon&start&end — AppEEARS point sample, Jocotenango Q1 2025. */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();

  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    if (Math.abs(field.lat - SAMPLE_LAT) > 0.00005 || Math.abs(field.lon - SAMPLE_LON) > 0.00005) {
      throw new ApiError(
        400,
        "SMAP_SAMPLE_POINT_ONLY",
        "This AppEEARS SMAP extraction only contains the Jocotenango demo point.",
        `Use lat=${SAMPLE_LAT}&lon=${SAMPLE_LON}, or omit both coordinates.`,
      );
    }

    const start = params.get("start") ?? SAMPLE_START;
    const end = params.get("end") ?? SAMPLE_END;
    const startDate = parseDate(start);
    const endDate = parseDate(end);
    if (!startDate || !endDate) {
      throw new ApiError(400, "INVALID_DATE", "`start` and `end` must use the YYYY-MM-DD format.");
    }
    if (endDate < startDate) {
      throw new ApiError(400, "INVALID_RANGE", "`end` must be on or after `start`.");
    }
    if (start < SAMPLE_START || end > SAMPLE_END) {
      throw new ApiError(400, "DATE_OUTSIDE_SAMPLE", `This static sample only covers ${SAMPLE_START} through ${SAMPLE_END}.`);
    }

    const observations = (await loadSmapObservations()).filter((item) => {
      const date = item.time.slice(0, 10);
      return date >= start && date <= end;
    });
    if (observations.length === 0) {
      throw new ApiError(404, "NO_SMAP_OBSERVATIONS", "No SMAP observations were found for the requested dates.");
    }

    const summarize = (key: "smRootzoneM3M3" | "smSurfaceM3M3") => {
      const values = observations.map((item) => item[key]);
      return {
        mean: values.reduce((sum, value) => sum + value, 0) / values.length,
        min: Math.min(...values),
        max: Math.max(...values),
      };
    };

    return jsonSuccess({
      field,
      startedAt,
      sources: [
        {
          id: "appeears-smap-l4",
          name: "NASA AppEEARS / SMAP L4",
          product: "SPL4SMGP.008 — SMAP Level-4 surface and root-zone soil moisture",
          resolution: "9 km, 3-hourly; one point/pixel",
          url: "https://appeears.earthdatacloud.nasa.gov/",
        },
      ],
      data: {
        product: "SPL4SMGP.008",
        acquisition: "AppEEARS point sample; static extraction, not a live upstream query",
        period: { start, end },
        units: "m³/m³ (volumetric water content)",
        spatialResolution: "9 km model grid; not field-scale",
        temporalResolution: "3 hours",
        pixel: { tile: "h00v00", lineY: 607, sampleX: 955 },
        qualityDataIncluded: false,
        sampleCount: observations.length,
        summary: {
          smSurfaceM3M3: summarize("smSurfaceM3M3"),
          smRootzoneM3M3: summarize("smRootzoneM3M3"),
        },
        observations,
        note: "This is the downloaded AppEEARS sample for the Jocotenango point (14.5861, -90.8031), January–March 2025. It is regional SMAP context, has no QA layer in the supplied CSV, and is not currently an input to the crop formulas.",
      },
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
