/**
 * Versioned configuration for the composite agricultural sustainability score.
 *
 * The score follows the FAO SAFA dimensions and the OECD/JRC composite-indicator
 * methodology (min-max normalization + weighted aggregation). The water dimension
 * is intentionally omitted: INE `recursos-hidricos*` and the WFS `hidrografia`
 * layers are not ingested yet.
 */

export type SustainabilityDirection = "beneficial" | "detrimental";

export interface SustainabilityDimension {
  id: string;
  label: string;
  /** Weight across dimensions; must sum to 1 over all dimensions. */
  weight: number;
}

export interface SustainabilityIndicator {
  id: string;
  dimension: string;
  label: string;
  /** "beneficial" = higher is better; "detrimental" = lower is better. */
  direction: SustainabilityDirection;
  /** Weight within the dimension; must sum to 1 over the dimension's indicators. */
  weight: number;
  /** Where the raw value comes from in our schema. */
  source: string;
}

export interface SustainabilityConfig {
  version: string;
  dimensions: SustainabilityDimension[];
  indicators: SustainabilityIndicator[];
}

export const SUSTAINABILITY_CONFIG: SustainabilityConfig = {
  version: "1.0.0",
  dimensions: [
    { id: "environmental", label: "Environmental integrity", weight: 1 / 3 },
    { id: "economic", label: "Economic resilience", weight: 1 / 3 },
    { id: "social", label: "Social well-being", weight: 1 / 3 },
  ],
  indicators: [
    {
      id: "land_capability_concordance",
      dimension: "environmental",
      label: "Concordance between land use and land capability",
      direction: "beneficial",
      weight: 0.3,
      source:
        "spatial_features (cobertura_vegetal_uso_tierra_2020 ∩ clasificacion_tierras_capacidad_uso_*)",
    },
    {
      id: "forest_cover_share",
      dimension: "environmental",
      label: "Forest / agroforestry cover share",
      direction: "beneficial",
      weight: 0.25,
      source: "spatial_features (potencial_forestal_con_bosque, bosques_uso_tierra_2012)",
    },
    {
      id: "organic_operator_density",
      dimension: "environmental",
      label: "Density of registered organic operators",
      direction: "beneficial",
      weight: 0.2,
      source: "ckan_packages (senacyt: Operadores orgánicos agrícolas/pecuarios)",
    },
    {
      id: "climate_exposure",
      dimension: "environmental",
      label: "Climate hazard exposure (drought/flood/landslide)",
      direction: "detrimental",
      weight: 0.25,
      source: "spatial_features (indicadores_cc:areas_agricolas_*) via risk exposure",
    },
    {
      id: "gross_margin",
      dimension: "economic",
      label: "Rotation gross margin",
      direction: "beneficial",
      weight: 0.6,
      source: "economics.ts (income − costs) using MAGA/INE prices and yields",
    },
    {
      id: "crop_diversity",
      dimension: "economic",
      label: "Crop diversity in the rotation",
      direction: "beneficial",
      weight: 0.4,
      source: "rotation definition (number of distinct crops)",
    },
    {
      id: "land_access",
      dimension: "social",
      label: "Land access (equity of distribution)",
      direction: "beneficial",
      weight: 0.5,
      source: "ckan_packages (ine: 8-acceso-a-la-tierra)",
    },
    {
      id: "food_availability",
      dimension: "social",
      label: "Caloric availability",
      direction: "beneficial",
      weight: 0.5,
      source: "ckan_packages (ine: hoja-de-balance-de-alimentos-hba)",
    },
  ],
};

export interface IndicatorBounds {
  min: number;
  max: number;
}

/** Min-max normalization; detrimental indicators are inverted. */
export function normalize(
  value: number,
  min: number,
  max: number,
  direction: SustainabilityDirection,
): number {
  if (max === min) return 0.5;
  const scaled =
    direction === "beneficial"
      ? (value - min) / (max - min)
      : (max - value) / (max - min);
  return Math.min(1, Math.max(0, scaled));
}

export interface SustainabilityResult {
  score: number;
  byDimension: Record<string, number>;
}

/**
 * Weighted composite score in [0, 1] from raw indicator values and their bounds.
 * Missing indicators are skipped and the remaining weights are re-normalized.
 */
export function computeSustainabilityScore(
  values: Record<string, number>,
  bounds: Record<string, IndicatorBounds>,
  config: SustainabilityConfig = SUSTAINABILITY_CONFIG,
): SustainabilityResult {
  const byDimension: Record<string, number> = {};
  let score = 0;

  for (const dimension of config.dimensions) {
    const indicators = config.indicators.filter(
      (indicator) => indicator.dimension === dimension.id,
    );
    let dimensionScore = 0;
    let dimensionWeight = 0;

    for (const indicator of indicators) {
      const value = values[indicator.id];
      const bound = bounds[indicator.id];
      if (value === undefined || !bound) continue;
      dimensionScore +=
        indicator.weight *
        normalize(value, bound.min, bound.max, indicator.direction);
      dimensionWeight += indicator.weight;
    }

    const normalizedDimension =
      dimensionWeight > 0 ? dimensionScore / dimensionWeight : 0;
    byDimension[dimension.id] = normalizedDimension;
    score += dimension.weight * normalizedDimension;
  }

  return { score, byDimension };
}
