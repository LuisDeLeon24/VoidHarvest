import { cacheLife } from "next/cache";

import type { SoilLayer, SoilProfile } from "@/types/nasa";

import { ApiError, fetchJson } from "./http";
import { round } from "./numbers";

const BASE_URL = "https://rest.isric.org/soilgrids/v2.0/properties/query";
const SOURCE = "ISRIC SoilGrids";

const PROPERTIES = ["clay", "sand", "silt", "soc", "phh2o", "bdod"] as const;
const DEPTHS = ["0-5cm", "5-15cm", "15-30cm"] as const;

type SoilRaw = {
  properties?: {
    layers?: Array<{
      name: string;
      unit_measure?: { d_factor?: number; target_units?: string };
      depths?: Array<{
        label: string;
        range?: { top_depth: number; bottom_depth: number };
        values?: { mean?: number | null };
      }>;
    }>;
  };
};

/**
 * Approximate USDA texture class from sand/silt/clay percentages.
 * Boundaries follow the USDA soil texture triangle; edge cases are rare at
 * SoilGrids resolution and are reported as "unclassified".
 */
export function usdaTextureClass(
  clay: number | null,
  silt: number | null,
  sand: number | null,
): string | null {
  if (clay === null || silt === null || sand === null) return null;

  if (silt >= 80 && clay < 12) return "silt";
  if (clay >= 40 && silt >= 40) return "silty clay";
  if (clay >= 40 && sand <= 45) return "clay";
  if (clay >= 35 && sand >= 45) return "sandy clay";
  if (clay >= 27 && sand <= 20) return "silty clay loam";
  if (clay >= 27 && sand > 20 && sand <= 45) return "clay loam";
  if (clay >= 20 && sand > 45 && sand <= 65) return "sandy clay loam";
  if (silt >= 50 && clay >= 12 && clay < 27) return "silt loam";
  if (clay >= 7 && clay < 27 && silt >= 28 && silt < 50 && sand <= 52) return "loam";
  if (sand >= 85 && clay < 10) return "sand";
  if (sand >= 70 && clay < 15) return "loamy sand";
  if (clay < 20 && sand > 52) return "sandy loam";

  const dominant = Math.max(clay, silt, sand);
  if (dominant === sand) return "sandy loam";
  if (dominant === silt) return "silt loam";
  return "clay loam";
}

/** Texture based available water capacity, mm per metre of soil. */
const AVAILABLE_WATER_CAPACITY: Record<string, number> = {
  sand: 60,
  "loamy sand": 80,
  "sandy loam": 110,
  loam: 170,
  "silt loam": 200,
  silt: 190,
  "sandy clay loam": 150,
  "clay loam": 180,
  "silty clay loam": 190,
  "sandy clay": 140,
  "silty clay": 150,
  clay: 150,
};

/** Approximate NRCS hydrologic soil group from texture. */
const HYDROLOGIC_GROUP: Record<string, "A" | "B" | "C" | "D"> = {
  sand: "A",
  "loamy sand": "A",
  "sandy loam": "A",
  loam: "B",
  "silt loam": "B",
  silt: "B",
  "sandy clay loam": "C",
  "clay loam": "C",
  "silty clay loam": "C",
  "sandy clay": "D",
  "silty clay": "D",
  clay: "D",
};

const DEPTH_THICKNESS_CM: Record<string, number> = {
  "0-5cm": 5,
  "5-15cm": 10,
  "15-30cm": 15,
};

const SOIL_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SOIL_RESULT_CACHE = new Map<string, { savedAt: number; value: SoilProfile }>();

export async function getSoilProfile(lat: number, lon: number): Promise<SoilProfile> {
  "use cache";
  cacheLife("weeks");

  const cacheKey = `${lat.toFixed(4)}:${lon.toFixed(4)}`;
  const cached = SOIL_RESULT_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < SOIL_CACHE_TTL_MS) return cached.value;

  const url = new URL(BASE_URL);
  url.searchParams.set("lon", lon.toFixed(4));
  url.searchParams.set("lat", lat.toFixed(4));
  for (const property of PROPERTIES) url.searchParams.append("property", property);
  for (const depth of DEPTHS) url.searchParams.append("depth", depth);
  url.searchParams.set("value", "mean");

  // SoilGrids can take longer than the default 20s on point-property queries.
  const raw = await fetchJson<SoilRaw>(url, SOURCE, { timeoutMs: 45_000 });
  const layers = raw.properties?.layers;

  if (!layers || layers.length === 0) {
    throw new ApiError(
      404,
      "SOIL_NOT_FOUND",
      "SoilGrids returned no soil properties for this point.",
      "SoilGrids covers land areas only; check that the coordinates are not over water.",
    );
  }

  const byProperty = new Map(layers.map((layer) => [layer.name, layer]));

  const read = (property: string, depth: string): number | null => {
    const layer = byProperty.get(property);
    if (!layer) return null;
    const depthEntry = layer.depths?.find((entry) => entry.label === depth);
    const mean = depthEntry?.values?.mean;
    if (mean === null || mean === undefined || !Number.isFinite(mean)) return null;
    const factor = layer.unit_measure?.d_factor;
    return factor && factor !== 0 ? mean / factor : mean;
  };

  const soilLayers: SoilLayer[] = DEPTHS.map((depth) => ({
    depth,
    clayPct: round(read("clay", depth)),
    sandPct: round(read("sand", depth)),
    siltPct: round(read("silt", depth)),
    organicCarbonGkg: round(read("soc", depth)),
    ph: round(read("phh2o", depth)),
    bulkDensityKgDm3: round(read("bdod", depth)),
  }));

  /** Thickness-weighted average over the 0-30 cm profile. */
  const weighted = (readValue: (layer: SoilLayer) => number | null): number | null => {
    let totalWeight = 0;
    let total = 0;
    for (const layer of soilLayers) {
      const value = readValue(layer);
      const weight = DEPTH_THICKNESS_CM[layer.depth] ?? 0;
      if (value === null) continue;
      total += value * weight;
      totalWeight += weight;
    }
    return totalWeight > 0 ? total / totalWeight : null;
  };

  const clayPct = round(weighted((layer) => layer.clayPct));
  const sandPct = round(weighted((layer) => layer.sandPct));
  const siltPct = round(weighted((layer) => layer.siltPct));
  const textureClass = usdaTextureClass(clayPct, siltPct, sandPct);

  let organicCarbonStockTPerHa: number | null = null;
  for (const layer of soilLayers) {
    if (
      layer.organicCarbonGkg === null ||
      layer.bulkDensityKgDm3 === null
    ) {
      continue;
    }
    const thickness = DEPTH_THICKNESS_CM[layer.depth] ?? 0;
    // t/ha = 0.1 * thickness(cm) * bulkDensity(kg/dm3) * SOC(g/kg)
    organicCarbonStockTPerHa =
      (organicCarbonStockTPerHa ?? 0) +
      0.1 * thickness * layer.bulkDensityKgDm3 * layer.organicCarbonGkg;
  }

  const profile: SoilProfile = {
    source: "ISRIC SoilGrids 2.0 (250 m)",
    layers: soilLayers,
    topsoil: {
      textureClass,
      clayPct,
      sandPct,
      siltPct,
      ph: round(weighted((layer) => layer.ph)),
      organicCarbonGkg: round(weighted((layer) => layer.organicCarbonGkg)),
      bulkDensityKgDm3: round(weighted((layer) => layer.bulkDensityKgDm3)),
    },
    derived: {
      availableWaterCapacityMmPerM: textureClass
        ? (AVAILABLE_WATER_CAPACITY[textureClass] ?? null)
        : null,
      hydrologicGroup: textureClass ? (HYDROLOGIC_GROUP[textureClass] ?? null) : null,
      organicCarbonStockTPerHa: round(organicCarbonStockTPerHa, 1),
    },
  };
  SOIL_RESULT_CACHE.set(cacheKey, { savedAt: Date.now(), value: profile });
  if (SOIL_RESULT_CACHE.size > 64) {
    const oldest = SOIL_RESULT_CACHE.keys().next().value;
    if (oldest) SOIL_RESULT_CACHE.delete(oldest);
  }
  return profile;
}
