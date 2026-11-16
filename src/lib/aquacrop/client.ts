import { ApiError } from "@/lib/nasa/http";
import type {
  AquacropHealth,
  AquacropPresetDetail,
  AquacropPresetList,
  AquacropRotationResult,
} from "@/types/aquacrop";

const TIMEOUT_MS = 120_000;

const STAT_KEYS = {
  dryYield: "Dry yield (tonne/ha)",
  irrigation: "Seasonal irrigation (mm)",
  harvestDate: "Harvest Date (YYYY/MM/DD)",
} as const;

function baseUrl(): string {
  const url = process.env.AQUACROP_API_URL;
  if (!url) {
    throw new ApiError(
      500,
      "AQUACROP_NOT_CONFIGURED",
      "AQUACROP_API_URL is not set.",
      "Add the AquaCrop API URL to .env.local (server-side only).",
    );
  }
  return url.replace(/\/+$/, "");
}

function detailMessage(body: string, status: number): string {
  try {
    const parsed = JSON.parse(body) as { detail?: unknown };
    if (typeof parsed.detail === "string") return parsed.detail;
  } catch {
    // Use the generic message below.
  }
  return `AquaCrop API responded with HTTP ${status}.`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${baseUrl()}/${path.replace(/^\/+/, "")}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    throw new ApiError(
      504,
      "AQUACROP_TIMEOUT",
      "The AquaCrop API did not answer in time.",
      error instanceof Error ? error.message : undefined,
    );
  }

  const text = await response.text();
  if (!response.ok) {
    throw new ApiError(
      response.status,
      "AQUACROP_ERROR",
      detailMessage(text, response.status),
    );
  }

  return (text ? JSON.parse(text) : null) as T;
}

export function getAquacropHealth(): Promise<AquacropHealth> {
  return request<AquacropHealth>("health");
}

export function listAquacropPresets(): Promise<AquacropPresetList> {
  return request<AquacropPresetList>("presets");
}

export function getAquacropPreset(slug: string): Promise<AquacropPresetDetail> {
  return request<AquacropPresetDetail>(`presets/${encodeURIComponent(slug)}`);
}

export function simulateAquacropRotation(
  payload: unknown,
): Promise<AquacropRotationResult> {
  return request<AquacropRotationResult>("simulate/rotation", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** Stat keys used by AquaCrop-OSPy `final_stats` records. */
export { STAT_KEYS as AQUACROP_STAT_KEYS };
