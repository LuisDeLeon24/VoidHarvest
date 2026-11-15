import { cacheLife } from "next/cache";

import type {
  PowerClimatology,
  PowerClimatologyMonth,
  PowerDaily,
  PowerDailyPoint,
  PowerMonthly,
  PowerMonthlyPoint,
} from "@/types/nasa";

import {
  DEFAULT_CLIMATOLOGY_PARAMETERS,
  DEFAULT_DAILY_PARAMETERS,
  DEFAULT_MONTHLY_PARAMETERS,
  POWER_PARAMETER_IDS,
} from "./config";
import { ApiError, fetchJson } from "./http";
import {
  MONTH_DAYS,
  MONTH_KEYS,
  MONTH_MID_DOY,
  clamp,
  mean,
  round,
  slope,
  toNumber,
} from "./numbers";
import { formatCompactDate, formatDate } from "./query";

const BASE_URL = "https://power.larc.nasa.gov/api/temporal";
const SOURCE = "NASA POWER";

type PowerKind = "climatology" | "monthly" | "daily";
type PowerSeries = Record<string, Record<string, string | number>>;

type PowerRaw = {
  properties?: { parameter?: PowerSeries };
  header?: { range?: string; messages?: string[] };
  messages?: string[];
};

export function assertPowerParameters(parameters: string[]): void {
  const unknown = parameters.filter((parameter) => !POWER_PARAMETER_IDS.includes(parameter));
  if (unknown.length > 0) {
    throw new ApiError(
      400,
      "UNKNOWN_POWER_PARAMETER",
      `Unsupported POWER parameter(s): ${unknown.join(", ")}.`,
      `Available: ${POWER_PARAMETER_IDS.join(", ")}`,
    );
  }
  if (parameters.length === 0) {
    throw new ApiError(400, "NO_POWER_PARAMETERS", "Provide at least one POWER parameter.");
  }
}

function buildUrl(
  kind: PowerKind,
  lat: number,
  lon: number,
  parameters: string[],
  range?: { start: string; end: string },
): URL {
  const url = new URL(`${BASE_URL}/${kind}/point`);
  url.searchParams.set("parameters", parameters.join(","));
  url.searchParams.set("community", "AG");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("format", "JSON");
  if (range) {
    url.searchParams.set("start", range.start);
    url.searchParams.set("end", range.end);
  }
  return url;
}

async function requestPower(
  kind: PowerKind,
  lat: number,
  lon: number,
  parameters: string[],
  range?: { start: string; end: string },
): Promise<PowerRaw> {
  const raw = await fetchJson<PowerRaw>(buildUrl(kind, lat, lon, parameters, range), SOURCE);

  if (!raw.properties?.parameter) {
    const upstreamMessage =
      raw.messages?.[0] ??
      raw.header?.messages?.[0] ??
      "POWER returned no parameter data for this point.";
    throw new ApiError(502, "POWER_EMPTY", upstreamMessage);
  }

  return raw;
}

/**
 * Extraterrestrial radiation (Ra) in MJ/m^2/day for a latitude and day of year.
 * Standard FAO-56 formulation, used by the Hargreaves ET0 estimate.
 */
export function extraterrestrialRadiationMj(latDeg: number, dayOfYear: number): number {
  const phi = (clamp(latDeg, -89.9, 89.9) * Math.PI) / 180;
  const dr = 1 + 0.033 * Math.cos((2 * Math.PI * dayOfYear) / 365);
  const declination = 0.409 * Math.sin((2 * Math.PI * dayOfYear) / 365 - 1.39);
  const sunsetArgument = -Math.tan(phi) * Math.tan(declination);
  const sunsetHourAngle = Math.acos(clamp(sunsetArgument, -1, 1));

  return (
    ((24 * 60) / Math.PI) *
    0.082 *
    dr *
    (sunsetHourAngle * Math.sin(phi) * Math.sin(declination) +
      Math.cos(phi) * Math.cos(declination) * Math.sin(sunsetHourAngle))
  );
}

/**
 * Hargreaves-Samani reference evapotranspiration in mm/day. POWER does not
 * publish ET0 for the AG community, so it is derived from Tmin/Tmax/Ra.
 */
export function hargreavesEt0MmDay(
  latDeg: number,
  dayOfYear: number,
  tempMeanC: number | null,
  tempMaxC: number | null,
  tempMinC: number | null,
): number | null {
  if (tempMeanC === null || tempMaxC === null || tempMinC === null) return null;
  const radiationMm = extraterrestrialRadiationMj(latDeg, dayOfYear) * 0.408;
  const temperatureRange = Math.max(0, tempMaxC - tempMinC);
  const et0 = 0.0023 * radiationMm * (tempMeanC + 17.8) * Math.sqrt(temperatureRange);
  return Math.max(0, et0);
}

function daysInMonth(year: number, monthNumber: number): number {
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

function sum(values: Array<number | null>): number {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

/* ------------------------------------------------------------------ *
 * Climatology
 * ------------------------------------------------------------------ */

export async function getPowerClimatology(
  lat: number,
  lon: number,
  parameters: string[] = [...DEFAULT_CLIMATOLOGY_PARAMETERS],
): Promise<PowerClimatology> {
  "use cache";
  cacheLife("days");

  assertPowerParameters(parameters);
  const raw = await requestPower("climatology", lat, lon, parameters);
  const series = raw.properties?.parameter ?? {};

  const column = (parameter: string) => series[parameter] ?? {};

  const months: PowerClimatologyMonth[] = MONTH_KEYS.map((key, index) => {
    const days = MONTH_DAYS[index];
    const precipitationMmDay = toNumber(column("PRECTOTCORR")[key]);
    const tempMeanC = toNumber(column("T2M")[key]);
    const tempMaxC = toNumber(column("T2M_MAX")[key]);
    const tempMinC = toNumber(column("T2M_MIN")[key]);

    const et0MmDay = hargreavesEt0MmDay(lat, MONTH_MID_DOY[index], tempMeanC, tempMaxC, tempMinC);

    const precipitationMm = precipitationMmDay === null ? null : precipitationMmDay * days;
    const et0Mm = et0MmDay === null ? null : et0MmDay * days;
    const waterBalanceMm =
      precipitationMm !== null && et0Mm !== null ? precipitationMm - et0Mm : null;

    const growingDegreeDays =
      tempMeanC === null ? null : Math.max(0, tempMeanC - 10) * days;

    return {
      month: key,
      monthNumber: index + 1,
      precipitationMmDay: round(precipitationMmDay),
      precipitationMm: round(precipitationMm),
      et0MmDay: round(et0MmDay),
      et0Mm: round(et0Mm),
      waterBalanceMm: round(waterBalanceMm),
      tempMeanC: round(tempMeanC),
      tempMaxC: round(tempMaxC),
      tempMinC: round(tempMinC),
      humidityPct: round(toNumber(column("RH2M")[key])),
      windSpeedMs: round(toNumber(column("WS2M")[key])),
      solarMjM2Day: round(toNumber(column("ALLSKY_SFC_SW_DWN")[key])),
      soilWetnessSurface: round(toNumber(column("GWETTOP")[key])),
      soilWetnessRootZone: round(toNumber(column("GWETROOT")[key])),
      growingDegreeDays: round(growingDegreeDays, 0),
      frostDays: round(toNumber(column("FROST_DAYS")[key]), 0),
      isDryMonth:
        precipitationMm !== null &&
        tempMeanC !== null &&
        precipitationMm < 2 * tempMeanC,
    };
  });

  const annualPrecipitationMm = sum(months.map((month) => month.precipitationMm));
  const annualEt0Mm = sum(months.map((month) => month.et0Mm));
  const annualTemperatureMeanC = mean(
    months.map((month) => month.tempMeanC).filter((value): value is number => value !== null),
  );
  const annualGdd = sum(months.map((month) => month.growingDegreeDays));
  const annualFrostDays = sum(months.map((month) => month.frostDays));

  return {
    resolution: "climatology",
    period: raw.header?.range ?? "POWER climatology",
    months,
    annual: {
      precipitationMm: round(annualPrecipitationMm) ?? 0,
      et0Mm: round(annualEt0Mm) ?? 0,
      waterBalanceMm: round(annualPrecipitationMm - annualEt0Mm) ?? 0,
      temperatureMeanC: round(annualTemperatureMeanC) ?? 0,
      growingDegreeDays: round(annualGdd, 0) ?? 0,
      frostDays: round(annualFrostDays, 0) ?? 0,
      aridityIndex:
        annualEt0Mm > 0 ? round(annualPrecipitationMm / annualEt0Mm, 3) : null,
      growingSeasonMonths: months
        .filter(
          (month) =>
            month.tempMeanC !== null &&
            month.tempMeanC >= 10 &&
            (month.precipitationMm ?? 0) >= 20,
        )
        .map((month) => month.month),
      drySeasonMonths: months.filter((month) => month.isDryMonth).map((month) => month.month),
    },
  };
}

/* ------------------------------------------------------------------ *
 * Monthly series
 * ------------------------------------------------------------------ */

export async function getPowerMonthly(
  lat: number,
  lon: number,
  startYear: number,
  endYear: number,
  parameters: string[] = [...DEFAULT_MONTHLY_PARAMETERS],
): Promise<PowerMonthly> {
  "use cache";
  cacheLife("days");

  assertPowerParameters(parameters);

  const currentYear = new Date().getUTCFullYear();
  if (
    !Number.isInteger(startYear) ||
    !Number.isInteger(endYear) ||
    startYear < 1981 ||
    endYear > currentYear ||
    startYear > endYear ||
    endYear - startYear > 40
  ) {
    throw new ApiError(
      400,
      "INVALID_YEAR_RANGE",
      `Years must satisfy 1981 <= start <= end <= ${currentYear} and span at most 40 years.`,
    );
  }

  const raw = await requestPower("monthly", lat, lon, parameters, {
    start: String(startYear),
    end: String(endYear),
  });
  const series = raw.properties?.parameter ?? {};
  const column = (parameter: string) => series[parameter] ?? {};

  const monthKeys = Object.keys(column("PRECTOTCORR"))
    .filter((key) => /^\d{6}$/.test(key))
    .sort();

  const points: PowerMonthlyPoint[] = monthKeys.map((key) => {
    const year = Number(key.slice(0, 4));
    const monthNumber = Number(key.slice(4, 6));
    const precipitationMmDay = toNumber(column("PRECTOTCORR")[key]);

    return {
      month: `${key.slice(0, 4)}-${key.slice(4, 6)}`,
      precipitationMm: round(
        precipitationMmDay === null
          ? null
          : precipitationMmDay * daysInMonth(year, monthNumber),
      ),
      temperatureMeanC: round(toNumber(column("T2M")[key])),
      soilWetnessSurface: round(toNumber(column("GWETTOP")[key])),
    };
  });

  const byYear = new Map<number, PowerMonthlyPoint[]>();
  for (const point of points) {
    const year = Number(point.month.slice(0, 4));
    const bucket = byYear.get(year) ?? [];
    bucket.push(point);
    byYear.set(year, bucket);
  }

  const annual = [...byYear.entries()]
    .sort(([a], [b]) => a - b)
    .filter(([, months]) => months.length >= 10)
    .map(([year, months]) => ({
      year,
      precipitationMm: round(sum(months.map((month) => month.precipitationMm))) ?? 0,
      temperatureMeanC:
        round(
          mean(
            months
              .map((month) => month.temperatureMeanC)
              .filter((value): value is number => value !== null),
          ),
        ) ?? 0,
      growingDegreeDays:
        round(
          sum(
            months.map((month) =>
              month.temperatureMeanC === null
                ? null
                : Math.max(0, month.temperatureMeanC - 10) *
                  daysInMonth(year, Number(month.month.slice(5, 7))),
            ),
          ),
          0,
        ) ?? 0,
    }));

  const precipitationSlope = slope(annual.map((point) => ({ x: point.year, y: point.precipitationMm })));
  const temperatureSlope = slope(annual.map((point) => ({ x: point.year, y: point.temperatureMeanC })));

  const lastYear = annual.at(-1);
  const baseline = annual.slice(0, -1);
  const baselineMean = mean(baseline.map((point) => point.precipitationMm));

  return {
    resolution: "monthly",
    startYear,
    endYear,
    series: points,
    annual,
    trends: {
      precipitationMmPerDecade: round(precipitationSlope === null ? null : precipitationSlope * 10, 1),
      temperatureCPerDecade: round(temperatureSlope === null ? null : temperatureSlope * 10, 2),
    },
    anomaly:
      lastYear && baselineMean !== null && baselineMean !== 0
        ? {
            year: lastYear.year,
            precipitationMm: lastYear.precipitationMm,
            baselineMeanMm: round(baselineMean) ?? 0,
            percent: round(((lastYear.precipitationMm - baselineMean) / baselineMean) * 100, 1) ?? 0,
          }
        : null,
  };
}

/* ------------------------------------------------------------------ *
 * Daily series
 * ------------------------------------------------------------------ */

function dailyGrowingDegreeDays(tempMaxC: number | null, tempMinC: number | null): number {
  if (tempMaxC === null || tempMinC === null) return 0;
  const base = 10;
  const upper = 30;
  const cappedMax = Math.min(tempMaxC, upper);
  const cappedMin = Math.max(tempMinC, base);
  if (cappedMax <= cappedMin) return 0;
  return (cappedMax + cappedMin) / 2 - base;
}

export async function getPowerDaily(
  lat: number,
  lon: number,
  start: Date,
  end: Date,
  parameters: string[] = [...DEFAULT_DAILY_PARAMETERS],
): Promise<PowerDaily> {
  "use cache";
  cacheLife("days");

  assertPowerParameters(parameters);

  const raw = await requestPower("daily", lat, lon, parameters, {
    start: formatCompactDate(start),
    end: formatCompactDate(end),
  });
  const series = raw.properties?.parameter ?? {};
  const column = (parameter: string) => series[parameter] ?? {};

  const dateKeys = Object.keys(column("PRECTOTCORR"))
    .filter((key) => /^\d{8}$/.test(key))
    .sort();

  const points: PowerDailyPoint[] = dateKeys.map((key) => ({
    date: `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`,
    precipitationMm: round(toNumber(column("PRECTOTCORR")[key])),
    temperatureMeanC: round(toNumber(column("T2M")[key])),
    temperatureMaxC: round(toNumber(column("T2M_MAX")[key])),
    temperatureMinC: round(toNumber(column("T2M_MIN")[key])),
  }));

  const precipitation = points
    .map((point) => point.precipitationMm)
    .filter((value): value is number => value !== null);

  let longestDrySpell = 0;
  let currentDrySpell = 0;
  for (const point of points) {
    // A missing value is unknown, not evidence of a dry day; break the streak.
    if (point.precipitationMm === null) {
      currentDrySpell = 0;
      continue;
    }
    if (point.precipitationMm < 1) {
      currentDrySpell += 1;
      longestDrySpell = Math.max(longestDrySpell, currentDrySpell);
    } else {
      currentDrySpell = 0;
    }
  }

  const temperatures = points
    .map((point) => point.temperatureMeanC)
    .filter((value): value is number => value !== null);

  return {
    resolution: "daily",
    start: formatDate(start),
    end: formatDate(end),
    series: points,
    summary: {
      precipitationMm: round(sum(precipitation)) ?? 0,
      dryDays: precipitation.filter((value) => value < 1).length,
      heavyRainDays: precipitation.filter((value) => value >= 25).length,
      maxDailyPrecipitationMm: round(Math.max(0, ...precipitation)) ?? 0,
      longestDrySpellDays: longestDrySpell,
      temperatureMeanC: round(mean(temperatures)),
      growingDegreeDays:
        round(
          points.reduce(
            (total, point) =>
              total + dailyGrowingDegreeDays(point.temperatureMaxC, point.temperatureMinC),
            0,
          ),
          0,
        ) ?? 0,
    },
  };
}
