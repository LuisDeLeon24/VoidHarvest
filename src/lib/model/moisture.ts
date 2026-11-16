import { ApiError } from "@/lib/nasa/http";
import { DEMO_FIELD } from "@/lib/nasa/config";
import { getPowerDaily, hargreavesEt0MmDay } from "@/lib/nasa/power";
import type { PowerDailyPoint } from "@/types/nasa";

const DEFAULT_MODEL_URL = "https://voidharvest-model.onrender.com";
const TIMEOUT_MS = 60_000;

export type MoistureStress = "bajo" | "medio" | "alto";

export type MoistureForecast = {
  /** Last POWER day used to build the five inputs. */
  asOf: string;
  rainfall7dMm: number;
  rainfall30dMm: number;
  temperatureC: number;
  et0Mm: number;
  dayOfYear: number;
  /** Volumetric soil moisture, m³/m³. Same unit as SMAP. */
  soilMoistureM3M3: number;
  waterStress: MoistureStress;
};

type PredictResponse = {
  predictions: Array<{
    zone_id: string;
    soil_moisture: number;
    water_stress: MoistureStress;
  }>;
};

function modelUrl(): string {
  const configured = process.env.MOISTURE_MODEL_URL?.trim();
  return (configured || DEFAULT_MODEL_URL).replace(/\/+$/, "");
}

function dayOfYear(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  const start = Date.UTC(year, 0, 1);
  const current = Date.UTC(year, month - 1, day);
  return Math.floor((current - start) / 86_400_000) + 1;
}

function sumRain(points: PowerDailyPoint[]): number | null {
  if (points.some((point) => point.precipitationMm === null)) return null;
  return points.reduce((total, point) => total + (point.precipitationMm ?? 0), 0);
}

function round(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

/**
 * Predicts today's volumetric soil moisture for the Jocotenango 9 km pixel.
 * The five learned inputs come from NASA POWER daily climate. NDVI and slope
 * are required by the service and are not part of the trained relationship,
 * so they are sent as zero.
 */
export async function predictJocotenangoMoisture(): Promise<MoistureForecast> {
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 2);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 45);

  const daily = await getPowerDaily(DEMO_FIELD.lat, DEMO_FIELD.lon, start, end);
  const series = daily.series;
  const latest = [...series].reverse().find(
    (point) =>
      point.precipitationMm !== null &&
      point.temperatureMeanC !== null &&
      point.temperatureMaxC !== null &&
      point.temperatureMinC !== null,
  );
  if (!latest) {
    throw new ApiError(502, "POWER_DAILY_EMPTY", "NASA POWER did not return a complete recent day.");
  }

  const latestIndex = series.findIndex((point) => point.date === latest.date);
  const window = series.slice(0, latestIndex + 1);
  const rain7 = sumRain(window.slice(-7));
  const rain30 = sumRain(window.slice(-30));
  const doy = dayOfYear(latest.date);
  const et0 = hargreavesEt0MmDay(
    DEMO_FIELD.lat,
    doy,
    latest.temperatureMeanC,
    latest.temperatureMaxC,
    latest.temperatureMinC,
  );
  if (rain7 === null || rain30 === null || et0 === null || latest.temperatureMeanC === null) {
    throw new ApiError(
      502,
      "POWER_DAILY_GAP",
      "The last 30 POWER days are missing a rain or temperature value, so the moisture model was not called.",
    );
  }

  const response = await fetch(`${modelUrl()}/predict`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      zones: [
        {
          zone_id: "jocotenango",
          rainfall_7d: round(rain7, 2),
          rainfall_30d: round(rain30, 2),
          temperature: round(latest.temperatureMeanC, 2),
          et0: round(et0, 2),
          ndvi: 0,
          slope: 0,
          day_of_year: doy,
        },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });

  const text = await response.text();
  if (!response.ok) {
    throw new ApiError(response.status, "MOISTURE_MODEL_ERROR", "The soil-moisture model did not accept this day.");
  }

  const body = JSON.parse(text) as PredictResponse;
  const prediction = body.predictions[0];
  if (!prediction || !Number.isFinite(prediction.soil_moisture)) {
    throw new ApiError(502, "MOISTURE_MODEL_EMPTY", "The soil-moisture model returned no prediction.");
  }

  return {
    asOf: latest.date,
    rainfall7dMm: round(rain7, 1),
    rainfall30dMm: round(rain30, 1),
    temperatureC: round(latest.temperatureMeanC, 1),
    et0Mm: round(et0, 2),
    dayOfYear: doy,
    soilMoistureM3M3: round(prediction.soil_moisture, 3),
    waterStress: prediction.water_stress,
  };
}

export function moistureStressLabel(stress: MoistureStress): string {
  switch (stress) {
    case "bajo":
      return "Bajo";
    case "medio":
      return "Medio";
    case "alto":
      return "Alto";
    default: {
      const unknown: never = stress;
      return unknown;
    }
  }
}
