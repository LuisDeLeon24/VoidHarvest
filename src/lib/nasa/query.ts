import type { ApiMeta, DataSourceInfo, Point } from "@/types/nasa";

import { DEMO_FIELD } from "./config";
import { ApiError } from "./http";

export type ResolvedField = Point & { resolvedFrom: "query" | "default" };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Read and validate `lat` / `lon`. Without both values the demo field is used. */
export function readField(params: URLSearchParams, allowDefault = true): ResolvedField {
  const rawLat = params.get("lat");
  const rawLon = params.get("lon");

  if (!rawLat && !rawLon && allowDefault) {
    return { lat: DEMO_FIELD.lat, lon: DEMO_FIELD.lon, resolvedFrom: "default" };
  }

  if (!rawLat || !rawLon) {
    throw new ApiError(
      400,
      "MISSING_POINT",
      "Provide both `lat` and `lon`, or neither to use the demo field.",
      `Example: ?lat=${DEMO_FIELD.lat}&lon=${DEMO_FIELD.lon}`,
    );
  }

  const lat = Number(rawLat);
  const lon = Number(rawLon);

  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new ApiError(400, "INVALID_LAT", "`lat` must be a number between -90 and 90.");
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new ApiError(400, "INVALID_LON", "`lon` must be a number between -180 and 180.");
  }

  return { lat, lon, resolvedFrom: "query" };
}

export function readEnum<T extends string>(
  params: URLSearchParams,
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const value = params.get(key);
  if (!value) return fallback;
  if (!allowed.includes(value as T)) {
    throw new ApiError(
      400,
      "INVALID_ENUM",
      `\`${key}\` must be one of: ${allowed.join(", ")}.`,
    );
  }
  return value as T;
}

export function readInt(
  params: URLSearchParams,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = params.get(key);
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(400, "INVALID_NUMBER", `\`${key}\` must be an integer between ${min} and ${max}.`);
  }
  return value;
}

export function readDate(params: URLSearchParams, key: string, fallback: Date): Date {
  const raw = params.get(key);
  if (!raw) return fallback;
  const parsed = parseDate(raw);
  if (!parsed) {
    throw new ApiError(400, "INVALID_DATE", `\`${key}\` must use the YYYY-MM-DD format.`);
  }
  return parsed;
}

export function readBoolean(params: URLSearchParams, key: string): boolean {
  const value = params.get(key);
  return value === "1" || value === "true" || value === "yes";
}

export function parseDate(value: string): Date | null {
  if (!DATE_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return formatDate(date) === value ? date : null;
}

/** YYYY-MM-DD in UTC. */
export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** YYYYMMDD in UTC, the format POWER expects. */
export function formatCompactDate(date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll("-", "");
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

export function daysBetween(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

export function assertRange(start: Date, end: Date, maxDays: number, label: string): void {
  if (end < start) {
    throw new ApiError(400, "INVALID_RANGE", "`end` must be after `start`.");
  }
  if (daysBetween(start, end) > maxDays) {
    throw new ApiError(
      400,
      "RANGE_TOO_LONG",
      `${label} requests are limited to ${maxDays} days.`,
      "Split the range or use the monthly resolution for long term trends.",
    );
  }
}

export function jsonSuccess<T>(args: {
  data: T;
  field: ResolvedField;
  sources: DataSourceInfo[];
  startedAt: number;
}): Response {
  const meta: ApiMeta = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Math.round(performance.now() - args.startedAt),
    field: args.field,
  };

  return Response.json(
    { ok: true, meta, sources: args.sources, data: args.data },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}

/** Next throws internal errors (prerender interrupts) that must keep propagating. */
function isNextInternalError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const digest = (error as { digest?: unknown }).digest;
  return typeof digest === "string" && digest.startsWith("NEXT_");
}

export function jsonFailure(error: unknown): Response {  // Never swallow Next's internal prerender/interrupt signals.
  if (isNextInternalError(error)) throw error;

  // Cached functions may deserialize/recreate errors across a Next.js cache
  // boundary, so `instanceof` alone can miss an ApiError from another module
  // instance. Preserve its intended HTTP status and public error details.
  const apiError = asApiError(error);
  if (apiError) {
    return Response.json(
      { ok: false, error: { code: apiError.code, message: apiError.message, hint: apiError.hint } },
      { status: apiError.status },
    );
  }

  console.error("[nasa-api] unexpected error", error);

  return Response.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unexpected error while building the response.",
        hint: "Check the server logs for the upstream stack trace.",
      },
    },
    { status: 500 },
  );
}

function asApiError(error: unknown): ApiError | null {
  if (error instanceof ApiError) return error;
  if (typeof error !== "object" || error === null) return null;

  const candidate = error as {
    name?: unknown;
    status?: unknown;
    code?: unknown;
    message?: unknown;
    hint?: unknown;
  };
  if (
    typeof candidate.status !== "number" ||
    candidate.status < 400 ||
    candidate.status > 599 ||
    typeof candidate.code !== "string" ||
    typeof candidate.message !== "string"
  ) {
    // Error serialization across a Next cache boundary may preserve the
    // Error name/message while dropping custom ApiError fields.
    if (candidate.name === "ApiError" && typeof candidate.message === "string") {
      const timedOut = /did not answer in time|timed out|timeout/i.test(candidate.message);
      return new ApiError(
        timedOut ? 504 : 502,
        timedOut ? "UPSTREAM_TIMEOUT" : "UPSTREAM_ERROR",
        candidate.message,
        "The upstream provider failed while generating this response. Retry shortly or check the server logs.",
      );
    }
    return null;
  }

  return new ApiError(
    candidate.status,
    candidate.code,
    candidate.message,
    typeof candidate.hint === "string" ? candidate.hint : undefined,
  );
}
