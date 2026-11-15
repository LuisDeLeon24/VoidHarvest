import { connection } from "next/server";

import { getVegetationSeries } from "@/lib/nasa/modis";
import { getHlsNdvi } from "@/lib/nasa/hls";
import { ApiError } from "@/lib/nasa/http";
import { getPowerDaily, hargreavesEt0MmDay } from "@/lib/nasa/power";
import { addDays, assertRange, formatDate, jsonFailure, jsonSuccess, parseDate, readField } from "@/lib/nasa/query";
import { getSoilProfile } from "@/lib/nasa/soil";
import { mean, round, slope, stdDev } from "@/lib/nasa/numbers";

async function capture<T>(fn: () => Promise<T>): Promise<{ value: T | null; error?: string }> {
  try { return { value: await fn() }; }
  catch (error) { return { value: null, error: error instanceof Error ? error.message : "Source unavailable" }; }
}

function doy(date: string): number {
  return Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.UTC(Number(date.slice(0, 4)), 0, 1)) / 86_400_000) + 1;
}

function decimalYear(date: string): number {
  const value = new Date(`${date}T00:00:00.000Z`);
  const year = value.getUTCFullYear();
  return year + (value.getTime() - Date.UTC(year, 0, 1)) / 31_557_600_000;
}

async function getFormulaVegetation(args: { lat: number; lon: number; start: Date; end: Date }) {
  try {
    const modis = await getVegetationSeries({ ...args, index: "NDVI", timeoutMs: 12_000 });
    return {
      source: { id: "modis", name: "NASA MODIS via ORNL MODISTools", resolution: "250 m, 16 days" },
      stats: modis.stats,
      fallback: null as { reason: string } | null,
    };
  } catch (modisError) {
    // HLS is a higher-resolution backup when ORNL is unavailable. It requires
    // Earthdata and supports at most one year, matching this endpoint's range.
    if (!process.env.EARTHDATA_TOKEN) throw modisError;
    let hls: Awaited<ReturnType<typeof getHlsNdvi>>;
    try {
      hls = await getHlsNdvi({ ...args, limit: 12 });
    } catch (hlsError) {
      throw new ApiError(
        502,
        "VEGETATION_SOURCES_UNAVAILABLE",
        "MODIS/ORNL failed and the HLS fallback could not provide data.",
        `MODIS: ${modisError instanceof Error ? modisError.message : "upstream failed."} HLS: ${hlsError instanceof Error ? hlsError.message : "fallback failed."}`,
      );
    }
    const valid = hls.samples.flatMap((sample) =>
      sample.ndvi === null ? [] : [{ date: sample.date, value: sample.ndvi }],
    );
    if (valid.length === 0) {
      throw new ApiError(
        502,
        "VEGETATION_FALLBACK_EMPTY",
        "MODIS/ORNL failed and HLS returned no clear NDVI samples.",
        modisError instanceof Error ? modisError.message : "MODIS upstream failed.",
      );
    }
    const values = valid.map((sample) => sample.value);
    const average = mean(values);
    const deviation = stdDev(values);
    const latest = valid.at(-1) ?? null;
    let stressFlag: "below_normal" | "normal" | "above_normal" | "unknown" = "unknown";
    if (latest && average !== null && deviation !== null) {
      if (latest.value < average - deviation) stressFlag = "below_normal";
      else if (latest.value > average + deviation) stressFlag = "above_normal";
      else stressFlag = "normal";
    }
    return {
      source: { id: "hls-sentinel", name: "NASA HLS Sentinel-2", resolution: hls.resolution },
      stats: {
        samples: valid.length,
        latest,
        mean: round(average, 4),
        min: round(values.length ? Math.min(...values) : null, 4),
        max: round(values.length ? Math.max(...values) : null, 4),
        stdDev: round(deviation, 4),
        trendPerYear: round(slope(valid.map((sample) => ({ x: decimalYear(sample.date), y: sample.value }))), 4),
        stressFlag,
      },
      fallback: { reason: modisError instanceof Error ? modisError.message : "MODIS upstream failed." },
    };
  }
}

/** GET /api/formulas?lat&lon&start&end — calculate the executive-summary indicators supported by current data. */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const rawEnd = params.get("end");
    const rawStart = params.get("start");
    const parsedEnd = rawEnd ? parseDate(rawEnd) : null;
    const parsedStart = rawStart ? parseDate(rawStart) : null;
    if (rawEnd && !parsedEnd) throw new ApiError(400, "INVALID_DATE", "`end` must use YYYY-MM-DD.");
    if (rawStart && !parsedStart) throw new ApiError(400, "INVALID_DATE", "`start` must use YYYY-MM-DD.");
    const end = parsedEnd ?? addDays(new Date(), -2);
    const start = parsedStart ?? addDays(end, -364);
    assertRange(start, end, 366, "Formula daily data");
    const startText = formatDate(start);
    const endText = formatDate(end);

    const [daily, soil, vegetation] = await Promise.all([
      capture(() => getPowerDaily(field.lat, field.lon, start, end)),
      capture(() => getSoilProfile(field.lat, field.lon)),
      capture(() => getFormulaVegetation({ lat: field.lat, lon: field.lon, start, end })),
    ]);

    const days = daily.value?.series ?? [];
    const et0Series = days.map((point) => hargreavesEt0MmDay(field.lat, doy(point.date), point.temperatureMeanC, point.temperatureMaxC, point.temperatureMinC));
    const validRain = days.filter((point) => point.precipitationMm !== null);
    const rainMm = validRain.reduce((total, point) => total + (point.precipitationMm ?? 0), 0);
    const et0Mm = et0Series.reduce<number>((total, value) => total + (value ?? 0), 0);
    const waterBalance = validRain.length && et0Series.some((value) => value !== null) ? rainMm - et0Mm : null;
    const aridity = et0Mm > 0 && validRain.length ? rainMm / et0Mm : null;
    const vegetationStats = vegetation.value?.stats;
    const ndviSamples = vegetationStats?.samples ?? 0;
    const ndviAnomaly = ndviSamples >= 2 && vegetationStats?.latest && vegetationStats.mean !== null
      ? vegetationStats.latest.value - vegetationStats.mean
      : null;
    const ndviTrend = ndviSamples >= 3 ? vegetationStats?.trendPerYear ?? null : null;
    const ndviStatus = !vegetationStats ? "unavailable" : ndviSamples < 2 ? "insufficient_samples" : ndviSamples < 3 ? "partial" : "calculated";

    const formulas = [
      { id: 1, name: "Déficit hídrico climático de la ventana", symbol: "D_clim", value: round(waterBalance), unit: "mm", status: waterBalance === null ? "unavailable" : "calculated", equation: "Σ(P_d − ET0_d)", interpretation: "Más negativo indica mayor presión climática; no es riego requerido ni déficit de agua en el suelo." },
      { id: 2, name: "Índice de aridez", symbol: "AI", value: round(aridity, 3), unit: "1", status: aridity === null ? "unavailable" : "calculated", equation: "ΣP / ΣET0", interpretation: "Menor valor indica mayor aridez climática; no determina por sí solo aptitud de un cultivo." },
      { id: 3, name: "Racha seca máxima", symbol: "CDD_max", value: daily.value?.summary.longestDrySpellDays ?? null, unit: "días", status: daily.value ? "calculated" : "unavailable", equation: "máxima longitud consecutiva con P_d < 1 mm", interpretation: "El umbral de 1 mm/día es configurable en una siguiente iteración." },
      { id: 4, name: "Días de lluvia intensa", symbol: "R_heavy", value: daily.value?.summary.heavyRainDays ?? null, unit: "días", status: daily.value ? "calculated" : "unavailable", equation: "conteo(P_d ≥ 25 mm)", interpretation: "Indicador de lluvia intensa; no equivale a erosión observada." },
      { id: 5, name: "Grados-día de crecimiento", symbol: "GDD", value: daily.value?.summary.growingDegreeDays ?? null, unit: "°C·día", status: daily.value ? "calculated" : "unavailable", equation: "Σ max(0, (Tmax* + Tmin*)/2 − 10°C), límites 10–30°C", interpretation: "Umbrales genéricos; deben ajustarse a especie y variedad." },
      { id: 6, name: "Capacidad de agua disponible estimada", symbol: "PAWC", value: soil.value?.derived.availableWaterCapacityMmPerM ?? null, unit: "mm/m", status: soil.value ? "calculated_estimate" : "unavailable", equation: "estimación por textura SoilGrids", interpretation: "Estimación de mapa global a 250 m, no medición de parcela." },
      { id: 7, name: "Stock de carbono orgánico 0–30 cm", symbol: "SOC_0_30", value: soil.value?.derived.organicCarbonStockTPerHa ?? null, unit: "t/ha", status: soil.value ? "calculated_estimate" : "unavailable", equation: "Σ[0.1 × espesor_cm × densidad_kg/dm³ × SOC_g/kg]", interpretation: "Derivado de predicciones SoilGrids; requiere validación con muestreo local." },
      { id: 8, name: "Anomalía y tendencia de NDVI", symbol: "ΔNDVI, b_NDVI", value: vegetationStats ? { anomalyFromWindowMean: round(ndviAnomaly, 4), trendPerYear: ndviTrend, samples: ndviSamples, source: vegetation.value?.source ?? null, fallback: vegetation.value?.fallback ?? null } : null, unit: "NDVI; NDVI/año", status: ndviStatus, equation: "NDVI_último − media_ventana (≥2 muestras); pendiente temporal (≥3 muestras)", interpretation: "Verdor remoto; NDVI no mide rendimiento ni identifica por sí solo la causa del estrés." },
      { id: 9, name: "Erosión hídrica relativa (RUSLE)", symbol: "A_rel", value: null, unit: "t/ha/año (no calculado)", status: "needs_local_inputs", equation: "A = R × K × LS × C × P", interpretation: "No se estima hasta contar con longitud de ladera, factores R/K adecuados, cobertura y prácticas de conservación. Pendiente sola no es erosión." },
      { id: 10, name: "Índice compuesto de resiliencia de rotación", symbol: "RSI", value: null, unit: "0–1 (no calculado)", status: "needs_rotation_scenarios", equation: "RSI_r = Σ(w_k × x̃_rk) / Σw_k", interpretation: "Requiere datos por rotación candidata, normalización comparable y pesos validados con agricultores; no se inventa un ranking con un solo punto." },
    ];

    const layerErrors = [daily, soil, vegetation].flatMap((layer, index) => layer.error ? [{ layer: ["power_daily", "soilgrids", "vegetation_ndvi"][index], message: layer.error }] : []);
    return jsonSuccess({
      data: { window: { start: startText, end: endText }, formulas, dataCoverage: { observedRainDays: validRain.length, requestedDays: days.length, ndviSamples, ndviSource: vegetation.value?.source ?? null }, layerErrors },
      field,
      startedAt,
      sources: [
        { id: "power", name: "NASA POWER", product: "daily precipitation and temperature; ET0 derived with Hargreaves-Samani", resolution: "daily point series", url: "https://power.larc.nasa.gov/" },
        ...(vegetation.value ? [{ id: vegetation.value.source.id, name: vegetation.value.source.name, product: vegetation.value.source.id === "modis" ? "MOD13Q1 NDVI" : "HLS Sentinel-2 NDVI", resolution: vegetation.value.source.resolution, url: vegetation.value.source.id === "modis" ? "https://modis.ornl.gov/rst/api/v1/" : "https://hls.gsfc.nasa.gov/" }] : [{ id: "modis", name: "NASA MODIS via ORNL MODISTools", product: "MOD13Q1 NDVI", resolution: "250 m, 16 days", url: "https://modis.ornl.gov/rst/api/v1/" }]),
        { id: "soilgrids", name: "ISRIC SoilGrids 2.0", product: "soil properties", resolution: "250 m", url: "https://soilgrids.org/" },
      ],
    });
  } catch (error) { return jsonFailure(error); }
}

type RotationScenario = {
  id: string;
  name?: string;
  waterBalanceMm?: number;
  drySpellDays?: number;
  pawcMmPerM?: number;
  socTPerHa?: number;
  ndviTrendPerYear?: number;
  erosionRisk?: number;
};

/** POST /api/formulas — compare supplied rotation scenarios with transparent min-max scaling. */
export async function POST(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const field = readField(new URL(request.url).searchParams);
    const body = await request.json() as { scenarios?: RotationScenario[] };
    if (!Array.isArray(body.scenarios) || body.scenarios.length < 2 || body.scenarios.length > 20) {
      throw new Error("Provide between 2 and 20 rotation scenarios to calculate RSI.");
    }
    const keys = ["waterBalanceMm", "drySpellDays", "pawcMmPerM", "socTPerHa", "ndviTrendPerYear", "erosionRisk"] as const;
    const directions: Record<(typeof keys)[number], "higher" | "lower"> = {
      waterBalanceMm: "higher", drySpellDays: "lower", pawcMmPerM: "higher", socTPerHa: "higher", ndviTrendPerYear: "higher", erosionRisk: "lower",
    };
    const weights = { water: 0.35, soil: 0.25, vegetation: 0.2, erosion: 0.2 };
    const groups: Record<string, (typeof keys)[number][]> = {
      water: ["waterBalanceMm", "drySpellDays"], soil: ["pawcMmPerM", "socTPerHa"], vegetation: ["ndviTrendPerYear"], erosion: ["erosionRisk"],
    };
    const ids = new Set<string>();
    for (const scenario of body.scenarios) {
      if (!scenario || typeof scenario.id !== "string" || !scenario.id.trim()) throw new Error("Every scenario needs a non-empty id.");
      if (ids.has(scenario.id)) throw new Error("Scenario ids must be unique.");
      ids.add(scenario.id);
      for (const key of keys) {
        const value = scenario[key];
        if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value))) throw new Error(`${key} must be a finite number when provided.`);
      }
    }
    const normalized = new Map<string, Partial<Record<(typeof keys)[number], number>>>();
    for (const key of keys) {
      const values = body.scenarios.map((scenario) => scenario[key]).filter((value): value is number => typeof value === "number");
      if (!values.length) continue;
      const min = Math.min(...values);
      const max = Math.max(...values);
      for (const scenario of body.scenarios) {
        const value = scenario[key];
        if (typeof value !== "number") continue;
        const ratio = max === min ? 0.5 : (value - min) / (max - min);
        const score = directions[key] === "higher" ? ratio : 1 - ratio;
        normalized.set(scenario.id, { ...normalized.get(scenario.id), [key]: score });
      }
    }
    const results = body.scenarios.map((scenario) => {
      const scores = normalized.get(scenario.id) ?? {};
      const availableGroups = Object.entries(groups).flatMap(([group, groupKeys]) => {
        const values = groupKeys.map((key) => scores[key]).filter((value): value is number => typeof value === "number");
        return values.length ? [[group, values.reduce((sum, value) => sum + value, 0) / values.length] as const] : [];
      });
      const weightSum = availableGroups.reduce((sum, [group]) => sum + weights[group as keyof typeof weights], 0);
      const score = weightSum ? availableGroups.reduce((sum, [group, value]) => sum + weights[group as keyof typeof weights] * value, 0) / weightSum : null;
      return { id: scenario.id, name: scenario.name ?? scenario.id, rsi: round(score, 3), completeness: round(weightSum, 2), normalizedIndicators: scores };
    }).sort((a, b) => (b.rsi ?? -1) - (a.rsi ?? -1));
    return jsonSuccess({
      data: { method: "min-max normalization across submitted scenarios", weights, results, warning: "Exploratory comparison only. Inputs and weights need agronomic review and local validation; the score is not a crop recommendation." },
      field, startedAt,
      sources: [],
    });
  } catch (error) {
    if (error instanceof ApiError) return jsonFailure(error);
    return jsonFailure(new ApiError(400, "INVALID_SCENARIOS", error instanceof Error ? error.message : "Invalid scenario payload."));
  }
}
