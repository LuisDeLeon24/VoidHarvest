import { cacheLife } from "next/cache";

import type { VegetationSample, VegetationSeries } from "@/types/nasa";

import { ApiError, fetchJson } from "./http";
import { clamp, mean, round, slope, stdDev } from "./numbers";
import { assertRange, formatDate } from "./query";

const BASE_URL = "https://modis.ornl.gov/rst/api/v1";
const SOURCE = "ORNL MODISTools";

export const VEGETATION_PRODUCTS = ["MOD13Q1", "MYD13Q1"] as const;
export type VegetationProduct = (typeof VEGETATION_PRODUCTS)[number];

export const VEGETATION_BANDS = {
  NDVI: "250m_16_days_NDVI",
  EVI: "250m_16_days_EVI",
} as const;
export type VegetationIndex = keyof typeof VEGETATION_BANDS;

/** ORNL accepts at most ~10 composites per request. */
const CHUNK_DAYS = 160;
const MAX_RANGE_DAYS = 5 * 366;
const DAY_MS = 86_400_000;

type ModisRaw = {
  scale?: string;
  subset?: Array<{
    calendar_date?: string;
    modis_date?: string;
    data?: Array<number | null>;
  }>;
  error?: string;
  message?: string;
};

/** A2024001 style date used by MODISTools. */
function toModisDate(date: Date): string {
  const year = date.getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / DAY_MS) + 1;
  return `A${year}${String(dayOfYear).padStart(3, "0")}`;
}

function decimalYear(isoDate: string): number {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / DAY_MS) + 1;
  return date.getUTCFullYear() + (dayOfYear - 1) / 365.25;
}

export async function getVegetationSeries(args: {
  lat: number;
  lon: number;
  start: Date;
  end: Date;
  product?: VegetationProduct;
  index?: VegetationIndex;
  windowKm?: number;
  timeoutMs?: number;
}): Promise<VegetationSeries> {
  "use cache";
  cacheLife("days");

  const {
    lat,
    lon,
    start,
    end,
    product = "MOD13Q1",
    index = "NDVI",
    windowKm = 0,
    timeoutMs = 60_000,
  } = args;

  if (!VEGETATION_PRODUCTS.includes(product)) {
    throw new ApiError(400, "INVALID_PRODUCT", `Unsupported product: ${product}.`);
  }
  if (!(index in VEGETATION_BANDS)) {
    throw new ApiError(400, "INVALID_INDEX", `Unsupported vegetation index: ${index}.`);
  }

  assertRange(start, end, MAX_RANGE_DAYS, "Vegetation index");
  if (windowKm < 0 || windowKm > 10) {
    throw new ApiError(400, "INVALID_WINDOW", "`windowKm` must be between 0 and 10.");
  }

  const pixelsAround = clamp(Math.round(windowKm / 2), 0, 5);
  const band = VEGETATION_BANDS[index as VegetationIndex];
  const byDate = new Map<string, number | null>();
  const gaps: VegetationSeries["gaps"] = [];
  let firstError: unknown = null;

  const chunks: Array<{ start: Date; end: Date }> = [];
  let cursor = start;
  while (cursor <= end) {
    const chunkEnd = new Date(Math.min(end.getTime(), cursor.getTime() + (CHUNK_DAYS - 1) * DAY_MS));
    chunks.push({ start: cursor, end: chunkEnd });
    cursor = new Date(chunkEnd.getTime() + DAY_MS);
  }

  // MODISTools is slow for year-long windows. Fetch independent time chunks
  // in small batches so a 1-2 year series does not wait on each request in turn.
  const chunkSize = 3;
  for (let offset = 0; offset < chunks.length; offset += chunkSize) {
    const batch = await Promise.allSettled(
      chunks.slice(offset, offset + chunkSize).map(async (chunk) => {
        const url = new URL(`${BASE_URL}/${product}/subset`);
        url.searchParams.set("latitude", lat.toFixed(4));
        url.searchParams.set("longitude", lon.toFixed(4));
        url.searchParams.set("band", band);
        url.searchParams.set("startDate", toModisDate(chunk.start));
        url.searchParams.set("endDate", toModisDate(chunk.end));
        url.searchParams.set("kmAboveBelow", String(pixelsAround));
        url.searchParams.set("kmLeftRight", String(pixelsAround));

        const raw = await fetchJson<ModisRaw>(url, SOURCE, { timeoutMs });
        if (!raw.subset) {
          throw new ApiError(
            502,
            "MODIS_EMPTY",
            raw.error ?? raw.message ?? "MODISTools returned no subset for this window.",
          );
        }
        return raw.subset.map((item) => ({ item, scale: Number(raw.scale ?? "0.0001") }));
      }),
    );

    const batchChunks = chunks.slice(offset, offset + chunkSize);
    for (let index = 0; index < batch.length; index += 1) {
      const result = batch[index];
      if (result.status === "rejected") {
        const chunk = batchChunks[index];
        const message = result.reason instanceof Error ? result.reason.message : "MODIS request failed.";
        gaps.push({ start: formatDate(chunk.start), end: formatDate(chunk.end), message });
        firstError ??= result.reason;
        continue;
      }

      for (const { item, scale } of result.value) {
        const date = item.calendar_date ?? (item.modis_date ? modisToIso(item.modis_date) : null);
        if (!date) continue;

        const values = (item.data ?? [])
          .filter((value): value is number => typeof value === "number")
          .map((value) => value * scale)
          .filter((value) => value >= -0.2 && value <= 1);
        byDate.set(date, values.length > 0 ? (mean(values) as number) : null);
      }
    }
  }

  const samples: VegetationSample[] = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value: round(value, 4) }));

  const valid = samples.filter(
    (sample): sample is { date: string; value: number } => sample.value !== null,
  );
  const values = valid.map((sample) => sample.value);
  if (valid.length === 0 && firstError) {
    if (firstError instanceof ApiError) throw firstError;
    throw new ApiError(504, "UPSTREAM_TIMEOUT", "ORNL MODISTools could not provide any requested time window.");
  }
  const average = mean(values);
  const deviation = stdDev(values);
  const latest = valid.at(-1) ?? null;

  let stressFlag: VegetationSeries["stats"]["stressFlag"] = "unknown";
  if (latest && average !== null && deviation !== null) {
    if (latest.value < average - deviation) stressFlag = "below_normal";
    else if (latest.value > average + deviation) stressFlag = "above_normal";
    else stressFlag = "normal";
  }

  return {
    product,
    band,
    start: formatDate(start),
    end: formatDate(end),
    series: samples,
    gaps,
    stats: {
      samples: valid.length,
      latest,
      mean: round(average, 4),
      min: round(values.length > 0 ? Math.min(...values) : null, 4),
      max: round(values.length > 0 ? Math.max(...values) : null, 4),
      stdDev: round(deviation, 4),
      trendPerYear: round(
        slope(valid.map((sample) => ({ x: decimalYear(sample.date), y: sample.value }))),
        4,
      ),
      stressFlag,
    },
  };
}

/** A2024001 -> YYYY-MM-DD */
function modisToIso(modisDate: string): string | null {
  const match = /^A(\d{4})(\d{3})$/.exec(modisDate);
  if (!match) return null;
  const year = Number(match[1]);
  const dayOfYear = Number(match[2]);
  return new Date(Date.UTC(year, 0, dayOfYear)).toISOString().slice(0, 10);
}
