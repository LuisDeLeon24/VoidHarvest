/**
 * Fills the decision screens from backend sources when they answer.
 * Screens without a backend (zones, case study, explanations) stay on their mocks.
 * Server-only: these helpers call NASA, GAEZ and AquaCrop directly.
 */

import { connection } from "next/server";

import { GET as getSmap } from "@/app/api/nasa/smap/route";
import { getGaezPoint } from "@/lib/agronomy/gaez";
import { listAquacropPresets } from "@/lib/aquacrop/client";
import { getEcostressLst } from "@/lib/nasa/ecostress";
import { getVegetationSeries } from "@/lib/nasa/modis";
import { getPowerClimatology } from "@/lib/nasa/power";
import { getTerrainSample } from "@/lib/nasa/terrain";
import { envObservations } from "@/lib/mock/decision/environment";
import { plantingWindows } from "@/lib/mock/decision/calendar";
import { farmContext } from "@/lib/mock/decision/farm";
import { rotationScenarios } from "@/lib/mock/decision/rotations";
import type { GaezCropCode, GaezCropResult, GaezPointResult } from "@/types/agronomy";
import type { AquacropPresetSummary } from "@/types/aquacrop";
import type {
  EnvObservation,
  FarmContext,
  NasaSourceId,
  PlantingWindow,
  Provenance,
  RotationScenario,
  SourceMeta,
  Suitability,
  Trend,
} from "@/types/decision";
import type { PowerClimatology } from "@/types/nasa";

/** Case-study field: Jocotenango, Sacatepéquez. */
const FIELD = { lat: 14.5736, lon: -90.7439 };
/** The bundled SMAP sample only covers this AppEEARS point. */
const SMAP_FIELD = { lat: 14.5861, lon: -90.8031 };

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const SCENARIO_CROP: Record<string, GaezCropCode> = {
  current: "MAIZ",
  "soil-health": "BEAN",
  "water-resilience": "COFF",
};

type SmapReading = { surfacePct: number[]; rootPct: number[] };

type LiveBundle = {
  climate: PowerClimatology | null;
  smap: SmapReading | null;
  ndvi: number[];
  lstC: number[];
  elevationM: number | null;
  slopePct: number | null;
  gaez: GaezPointResult | null;
  aquacrop: AquacropPresetSummary[];
};

let inflight: Promise<LiveBundle> | null = null;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function retrieved(kind: Provenance["kind"], label: string, note: string): Provenance {
  return { kind, label, note, asOf: today() };
}

function satellite(id: NasaSourceId, note: string): SourceMeta {
  const labels: Record<NasaSourceId, string> = {
    SMAP: "NASA SMAP",
    GPM: "NASA GPM IMERG",
    POWER: "NASA POWER",
    HLS_MODIS: "NASA MODIS",
    ECOSTRESS: "NASA ECOSTRESS",
    SRTM: "NASA SRTM",
  };
  return {
    sourceId: id,
    badge: "satellite",
    label: labels[id],
    provenance: retrieved("satellite_retrieval", "Satellite data", note),
  };
}

function trendOf(series: number[]): Trend {
  if (series.length < 2) return "steady";
  const mid = Math.floor(series.length / 2);
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const delta = mean(series.slice(mid)) - mean(series.slice(0, mid));
  const scale = Math.max(Math.abs(mean(series)), 1);
  if (delta > scale * 0.05) return "rising";
  if (delta < -scale * 0.05) return "falling";
  return "steady";
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function tryGet<T>(task: () => Promise<T>): Promise<T | null> {
  try {
    return await withTimeout(task(), 12_000);
  } catch (error) {
    if (typeof error === "object" && error !== null && "digest" in error) throw error;
    return null;
  }
}

async function readSmap(): Promise<SmapReading | null> {
  const response = await getSmap(
    new Request(`http://localhost/api/nasa/smap?lat=${SMAP_FIELD.lat}&lon=${SMAP_FIELD.lon}`),
  );
  const body = (await response.json()) as {
    ok?: boolean;
    data?: {
      observations?: Array<{ smSurfaceM3M3: number; smRootzoneM3M3: number }>;
    };
  };
  const observations = body.ok ? body.data?.observations : undefined;
  if (!observations?.length) return null;
  const recent = observations.slice(-12);
  return {
    surfacePct: recent.map((item) => Math.round(item.smSurfaceM3M3 * 1000) / 10),
    rootPct: recent.map((item) => Math.round(item.smRootzoneM3M3 * 1000) / 10),
  };
}

async function fetchLive(): Promise<LiveBundle> {
  await connection();
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 10);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 180);

  const [climate, smap, vegetation, terrain, lst, gaez, aquacrop] = await Promise.all([
    tryGet(() => getPowerClimatology(FIELD.lat, FIELD.lon)),
    tryGet(readSmap),
    tryGet(() => getVegetationSeries({ lat: FIELD.lat, lon: FIELD.lon, start, end, index: "NDVI", timeoutMs: 10_000 })),
    tryGet(() => getTerrainSample(FIELD.lat, FIELD.lon)),
    tryGet(() => getEcostressLst({ lat: FIELD.lat, lon: FIELD.lon, start, end, limit: 6 })),
    tryGet(() =>
      getGaezPoint({
        lat: FIELD.lat,
        lon: FIELD.lon,
        crops: ["MAIZ", "BEAN", "COFF"],
        waterManagement: "LRLM",
        actualYieldKgHa: null,
      }),
    ),
    tryGet(() => listAquacropPresets()),
  ]);

  const ndvi = (vegetation?.series ?? [])
    .map((sample) => sample.value)
    .filter((value): value is number => value !== null)
    .slice(-8);

  const lstC = (lst?.samples ?? [])
    .map((sample) => sample.lstC)
    .filter((value): value is number => value !== null);

  const slopePct =
    terrain && Number.isFinite(terrain.slopeDegrees)
      ? Math.round(Math.tan((terrain.slopeDegrees * Math.PI) / 180) * 1000) / 10
      : null;

  return {
    climate,
    smap,
    ndvi,
    lstC,
    elevationM: terrain?.elevationMeters ?? null,
    slopePct,
    gaez,
    aquacrop: aquacrop?.presets ?? [],
  };
}

function loadLive(): Promise<LiveBundle> {
  inflight ??= fetchLive().finally(() => {
    inflight = null;
  });
  return inflight;
}

function replaceObservation(base: EnvObservation, patch: Partial<EnvObservation>): EnvObservation {
  return { ...base, ...patch };
}

export async function liveEnvObservations(): Promise<EnvObservation[] | null> {
  const live = await loadLive();
  if (!live.climate && !live.smap && live.ndvi.length === 0 && live.lstC.length === 0 && live.slopePct === null) {
    return null;
  }

  return envObservations.map((observation) => {
    if (observation.theme === "rain" && live.climate) {
      const series = live.climate.months.map((month) => month.precipitationMm ?? 0);
      const value = Math.round(series.reduce((sum, item) => sum + item, 0) / series.length);
      return replaceObservation(observation, {
        metric: "Typical monthly rain",
        value,
        unit: "mm",
        series,
        seriesLabel: "Long-term monthly rain, January to December",
        trend: trendOf(series),
        meaning: `At this field, a typical month brings about ${value} mm. Annual rain is about ${Math.round(live.climate.annual.precipitationMm)} mm.`,
        suggestion: "Use the wetter months as the sowing window. Drier months need stored moisture or irrigation.",
        source: satellite("POWER", "NASA POWER long-term precipitation for Jocotenango."),
        uncertainty: { level: "medium", note: "POWER rain is a coarse grid. A single storm on the farm can differ from the cell." },
      });
    }

    if (observation.theme === "soil_moisture" && live.smap) {
      const series = live.smap.surfacePct;
      const value = series[series.length - 1] ?? series[0] ?? observation.value;
      const root = live.smap.rootPct[live.smap.rootPct.length - 1];
      return replaceObservation(observation, {
        metric: "Surface soil moisture",
        value,
        unit: "% volume",
        series,
        seriesLabel: "SMAP surface moisture, oldest to newest",
        trend: trendOf(series),
        meaning: `The SMAP cell around Jocotenango reads ${value}% at the surface${root !== undefined ? ` and ${root}% in the root zone` : ""}.`,
        suggestion: "This is a 9 km pixel, not one parcel. Check the soil by hand before irrigating.",
        source: satellite("SMAP", "NASA SMAP L4 sample for the Jocotenango point, January–March 2025."),
        uncertainty: { level: "medium", note: "One SMAP pixel covers many farms. Local moisture at 30 cm can differ." },
      });
    }

    if (observation.theme === "heat_sun" && live.climate) {
      const series = live.climate.months.map((month) => month.tempMeanC ?? 0);
      const value = Math.round(live.climate.annual.temperatureMeanC * 10) / 10;
      return replaceObservation(observation, {
        metric: "Mean temperature",
        value,
        unit: "°C",
        series,
        seriesLabel: "Long-term monthly temperature, January to December",
        trend: trendOf(series),
        meaning: `The typical year averages ${value} °C, with ${Math.round(live.climate.annual.frostDays)} frost days.`,
        suggestion: "Match crop cycles to the cooler, wetter months rather than the hottest ones.",
        source: satellite("POWER", "NASA POWER temperature climatology for Jocotenango."),
        uncertainty: { level: "high", note: "The grid smooths valleys and slopes. The farm can be a few degrees different." },
      });
    }

    if (observation.theme === "crop_greenness" && live.ndvi.length > 0) {
      const series = live.ndvi.map((value) => Math.round(value * 100) / 100);
      const value = series[series.length - 1] ?? observation.value;
      return replaceObservation(observation, {
        metric: "Vegetation index (NDVI)",
        value,
        unit: "index",
        series,
        seriesLabel: "Recent MODIS greenness, oldest to newest",
        trend: trendOf(series),
        meaning: value >= 0.5 ? "The canopy is green and established." : "Greenness is modest, which can mean young, sparse or stressed cover.",
        suggestion: "Compare this curve with what you see in the field before changing the rotation.",
        source: satellite("HLS_MODIS", "NASA MODIS NDVI for the last six months at this point."),
        uncertainty: { level: "medium", note: "Clouds hide some dates. The pixel is 250 m, wider than one parcel." },
      });
    }

    if (observation.theme === "plant_stress" && live.lstC.length > 0) {
      const series = live.lstC.map((value) => Math.round(value * 10) / 10);
      const value = series[series.length - 1] ?? observation.value;
      return replaceObservation(observation, {
        metric: "Land surface temperature",
        value,
        unit: "°C",
        series,
        seriesLabel: "Clear ECOSTRESS passes, oldest to newest",
        trend: trendOf(series),
        meaning: `The latest clear pass read ${value} °C at the surface. Hotter canopies often mean the plants are short of water.`,
        suggestion: "Scout the hottest zones first. A single pass is not a full-season record.",
        source: satellite("ECOSTRESS", "NASA ECOSTRESS land surface temperature, cloud-masked."),
        uncertainty: { level: "high", note: "Overpasses are irregular. Few clear views means a wide uncertainty." },
      });
    }

    if (observation.theme === "slope_runoff" && live.slopePct !== null) {
      return replaceObservation(observation, {
        metric: "Local slope",
        value: live.slopePct,
        unit: "%",
        series: [live.slopePct],
        seriesLabel: "SRTM slope at the field point",
        trend: "steady",
        meaning: `Elevation is about ${live.elevationM ?? "—"} m and the local slope is ${live.slopePct}%. Steeper ground sheds heavy rain faster.`,
        suggestion: "Keep cover on the steeper side of the farm so storms do not strip the topsoil.",
        source: satellite("SRTM", "NASA SRTM elevation and slope at the Jocotenango point."),
        uncertainty: { level: "medium", note: "30 m elevation smooths terraces and field edges that control real runoff." },
      });
    }

    return observation;
  });
}

export async function liveFarmContext(): Promise<FarmContext | null> {
  const live = await loadLive();
  if (live.elevationM === null && live.slopePct === null) return null;
  return {
    ...farmContext,
    elevationM: live.elevationM ?? farmContext.elevationM,
    meanSlopePct: live.slopePct ?? farmContext.meanSlopePct,
    provenance: retrieved("satellite_retrieval", "Satellite data", "Elevation and slope come from NASA SRTM at the Jocotenango point. The farm name is still a demonstration."),
  };
}

function gaezCrop(gaez: GaezPointResult | null, code: GaezCropCode): GaezCropResult | undefined {
  return gaez?.crops.find((crop) => crop.crop.code === code && crop.quality === "available");
}

function patchScenario(scenario: RotationScenario, live: LiveBundle): RotationScenario {
  const crop = gaezCrop(live.gaez, SCENARIO_CROP[scenario.id] ?? "MAIZ");
  const preset = live.aquacrop[rotationScenarios.findIndex((item) => item.id === scenario.id)] ?? null;
  const yieldFromGaez = crop?.attainableYieldKgHa != null ? crop.attainableYieldKgHa / 1000 : null;
  const yieldTHa = preset?.mean_dry_yield_tonne_ha ?? yieldFromGaez;
  if (yieldTHa === null) return scenario;

  const suitability = crop?.suitabilityIndex ?? null;
  const score = suitability === null ? scenario.scores.income : Math.max(0, Math.min(100, suitability > 100 ? suitability / 100 : suitability));
  const note = preset
    ? `Dry yield from the AquaCrop preset “${preset.name}”.`
    : `Attainable yield from FAO GAEZ v5 for ${crop?.crop.name ?? "this crop"} at this point.`;

  return {
    ...scenario,
    results: {
      ...scenario.results,
      yieldTHa: Math.round(yieldTHa * 100) / 100,
      irrigationMm: crop?.cropWaterDeficitMm ?? scenario.results.irrigationMm,
      provenance: retrieved("model_output", "Model result", note),
      uncertainty: { level: "medium", note: "Model output for this location, not a measured harvest." },
    },
    scores: {
      ...scenario.scores,
      income: Math.round(score),
      water: crop?.cropWaterDeficitMm != null ? Math.max(0, Math.min(100, 100 - crop.cropWaterDeficitMm / 10)) : scenario.scores.water,
    },
    evidence: [note, ...scenario.evidence],
    provenance: retrieved("model_output", "Model result", note),
  };
}

export async function liveRotationScenarios(): Promise<RotationScenario[] | null> {
  const live = await loadLive();
  if (!live.gaez && live.aquacrop.length === 0) return null;
  const next = rotationScenarios.map((scenario) => patchScenario(scenario, live));
  return next.some((scenario, index) => scenario !== rotationScenarios[index]) ? next : null;
}

function suitabilityFor(value: number, cuts: [number, number, number]): Suitability {
  const [low, mid, high] = cuts;
  if (value >= high) return "best";
  if (value >= mid) return "good";
  if (value >= low) return "risky";
  return "avoid";
}

export async function livePlantingWindows(): Promise<PlantingWindow[] | null> {
  const live = await loadLive();
  if (!live.climate) return null;
  const rain = live.climate.months.map((month) => month.precipitationMm ?? 0);
  const ordered = [...rain].sort((a, b) => a - b);
  const cuts: [number, number, number] = [
    ordered[Math.floor(ordered.length * 0.25)] ?? 0,
    ordered[Math.floor(ordered.length * 0.5)] ?? 0,
    ordered[Math.floor(ordered.length * 0.75)] ?? 0,
  ];
  const months = rain.map((value) => suitabilityFor(value, cuts));
  const best = months.flatMap((rating, index) => (rating === "best" ? [MONTH_NAMES[index]] : []));

  return plantingWindows.map((window) => ({
    ...window,
    months,
    bestWindow: best.length > 0 ? best.join(", ") : window.bestWindow,
    rationale: "Sowing months follow NASA POWER rainfall at this field. Wetter months are marked better; dry months are marked avoid.",
    riskFlags: ["The rating is rainfall only. It does not include frost, price or a measured soil profile."],
    uncertainty: { level: "medium", note: "Long-term climate, not a forecast for the coming season." },
    provenance: retrieved("satellite_retrieval", "Satellite data", "Monthly rain from NASA POWER climatology."),
  }));
}
