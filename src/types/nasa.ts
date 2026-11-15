/**
 * Contract shared by every endpoint under /api/nasa.
 *
 * The dashboard (layer C) should only depend on these shapes, so upstream
 * providers can be swapped without touching the UI.
 */

export type Point = { lat: number; lon: number };

export type DataSourceInfo = {
  /** Machine id, e.g. "power". */
  id: string;
  /** Human label, e.g. "NASA POWER". */
  name: string;
  product?: string;
  resolution?: string;
  url: string;
};

export type ApiMeta = {
  generatedAt: string;
  elapsedMs: number;
  field: Point & { resolvedFrom: "query" | "default" };
};

export type ApiSuccess<T> = {
  ok: true;
  meta: ApiMeta;
  sources: DataSourceInfo[];
  data: T;
};

export type ApiFailure = {
  ok: false;
  error: { code: string; message: string; hint?: string };
};

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

/* ------------------------------------------------------------------ *
 * NASA POWER — agroclimatology
 * ------------------------------------------------------------------ */

export type PowerResolution = "climatology" | "monthly" | "daily";

export type PowerClimatologyMonth = {
  /** Three letter key used by POWER, e.g. "JAN". */
  month: string;
  monthNumber: number;
  precipitationMmDay: number | null;
  /** Month total, derived as precipitationMmDay x days in month. */
  precipitationMm: number | null;
  /** Reference ET0 computed with Hargreaves-Samani from POWER temperatures. */
  et0MmDay: number | null;
  et0Mm: number | null;
  waterBalanceMm: number | null;
  tempMeanC: number | null;
  tempMaxC: number | null;
  tempMinC: number | null;
  humidityPct: number | null;
  windSpeedMs: number | null;
  solarMjM2Day: number | null;
  /** GWETTOP: 0-1 volumetric surface wetness proxy. */
  soilWetnessSurface: number | null;
  /** GWETROOT: 0-1 root-zone wetness proxy. */
  soilWetnessRootZone: number | null;
  growingDegreeDays: number | null;
  frostDays: number | null;
  /** Walter-Lieth style dry month: precipitationMmTotal < 2 x tempMeanC. */
  isDryMonth: boolean;
};

export type PowerClimatology = {
  resolution: "climatology";
  period: string;
  months: PowerClimatologyMonth[];
  annual: {
    precipitationMm: number;
    et0Mm: number;
    waterBalanceMm: number;
    temperatureMeanC: number;
    growingDegreeDays: number;
    frostDays: number;
    /** UNEP aridity index P / ET0 (lower is drier). */
    aridityIndex: number | null;
    /** Heuristic: Tmean >= 10 C and >= 20 mm of rain. */
    growingSeasonMonths: string[];
    drySeasonMonths: string[];
  };
};

export type PowerMonthlyPoint = {
  /** YYYY-MM */
  month: string;
  precipitationMm: number | null;
  temperatureMeanC: number | null;
  soilWetnessSurface: number | null;
};

export type PowerMonthly = {
  resolution: "monthly";
  startYear: number;
  endYear: number;
  series: PowerMonthlyPoint[];
  annual: Array<{
    year: number;
    precipitationMm: number;
    temperatureMeanC: number;
    growingDegreeDays: number;
  }>;
  trends: {
    precipitationMmPerDecade: number | null;
    temperatureCPerDecade: number | null;
  };
  anomaly: {
    year: number;
    precipitationMm: number;
    baselineMeanMm: number;
    percent: number;
  } | null;
};

export type PowerDailyPoint = {
  /** YYYY-MM-DD */
  date: string;
  precipitationMm: number | null;
  temperatureMeanC: number | null;
  temperatureMaxC: number | null;
  temperatureMinC: number | null;
};

export type PowerDaily = {
  resolution: "daily";
  start: string;
  end: string;
  series: PowerDailyPoint[];
  summary: {
    precipitationMm: number;
    dryDays: number;
    heavyRainDays: number;
    maxDailyPrecipitationMm: number;
    longestDrySpellDays: number;
    temperatureMeanC: number | null;
    growingDegreeDays: number;
  };
};

export type PowerResult = PowerClimatology | PowerMonthly | PowerDaily;

/* ------------------------------------------------------------------ *
 * MODIS vegetation indices (ORNL MODISTools)
 * ------------------------------------------------------------------ */

export type VegetationSample = {
  /** YYYY-MM-DD */
  date: string;
  value: number | null;
};

export type VegetationSeries = {
  product: string;
  band: string;
  start: string;
  end: string;
  series: VegetationSample[];
  /** Time windows that could not be fetched from ORNL; other windows may still be usable. */
  gaps: Array<{ start: string; end: string; message: string }>;
  stats: {
    samples: number;
    latest: { date: string; value: number } | null;
    mean: number | null;
    min: number | null;
    max: number | null;
    stdDev: number | null;
    /** Least-squares slope in index units per year. */
    trendPerYear: number | null;
    stressFlag: "below_normal" | "normal" | "above_normal" | "unknown";
  };
};

/* ------------------------------------------------------------------ *
 * Soil (ISRIC SoilGrids, complements SSURGO/WSS for Guatemala)
 * ------------------------------------------------------------------ */

export type SoilLayer = {
  depth: string;
  clayPct: number | null;
  sandPct: number | null;
  siltPct: number | null;
  organicCarbonGkg: number | null;
  ph: number | null;
  bulkDensityKgDm3: number | null;
};

export type SoilProfile = {
  source: string;
  layers: SoilLayer[];
  topsoil: {
    textureClass: string | null;
    clayPct: number | null;
    sandPct: number | null;
    siltPct: number | null;
    ph: number | null;
    organicCarbonGkg: number | null;
    bulkDensityKgDm3: number | null;
  };
  derived: {
    /** Texture based estimate, mm of plant available water per metre of soil. */
    availableWaterCapacityMmPerM: number | null;
    /** Approximate NRCS hydrologic soil group (A wettest .. D driest). */
    hydrologicGroup: "A" | "B" | "C" | "D" | null;
    /** Organic carbon stock 0-30 cm, tonnes per hectare. */
    organicCarbonStockTPerHa: number | null;
  };
};

/* ------------------------------------------------------------------ *
 * CMR catalogue — what NASA granules exist for this field
 * ------------------------------------------------------------------ */

export type DatasetGranule = {
  /** NASA CMR granule concept id, used by the protected asset proxy. */
  cmrId?: string;
  title: string;
  start: string;
  end: string;
  cloudCoverPct?: number | null;
  sizeMb: number | null;
  downloadUrl: string | null;
};

export type DatasetAvailability = {
  id: string;
  shortName: string;
  label: string;
  mission: string;
  resolution: string;
  variables: string[];
  /** True when downloading the granule needs an Earthdata Login token. */
  requiresAuth: boolean;
  note?: string;
  available: boolean;
  granuleCount: number;
  granules: DatasetGranule[];
};

export type CatalogResult = {
  window: { start: string; end: string };
  datasets: DatasetAvailability[];
};

/* ------------------------------------------------------------------ *
 * Composite field profile
 * ------------------------------------------------------------------ */

export type FieldSignals = {
  water: {
    annualPrecipitationMm: number | null;
    annualEt0Mm: number | null;
    irrigationDemandMm: number | null;
    aridityIndex: number | null;
    precipitationTrendMmPerDecade: number | null;
    droughtRisk: "low" | "moderate" | "high" | "unknown";
  };
  soil: {
    textureClass: string | null;
    organicCarbonStockTPerHa: number | null;
    availableWaterCapacityMmPerM: number | null;
    hydrologicGroup: string | null;
  };
  vegetation: {
    latestNdvi: number | null;
    ndviTrendPerYear: number | null;
    stressFlag: string | null;
  };
  heat: {
    annualMeanTemperatureC: number | null;
    frostDays: number | null;
    heatRisk: "low" | "moderate" | "high" | "unknown";
  };
  terrain: {
    elevationMeters: number | null;
    slopeDegrees: number | null;
  };
};

export type FieldProfile = {
  field: { lat: number; lon: number };
  climate: PowerClimatology | null;
  seasonality: PowerMonthly | null;
  soil: SoilProfile | null;
  vegetation: VegetationSeries | null;
  hls: {
    product: string;
    resolution: string;
    samples: Array<{
      date: string;
      ndvi: number | null;
      cloudCoverPct: number | null;
      quality: "clear" | "masked" | "no_data";
      granuleId: string;
    }>;
  } | null;
  terrain: {
    elevationMeters: number;
    slopeDegrees: number;
    tile: string;
    source: string;
    resolution: string;
  } | null;
  availability: CatalogResult | null;
  signals: FieldSignals;
  /** Data the dashboard would need but this endpoint cannot supply yet. */
  gaps: string[];
  layerErrors: Array<{ layer: string; message: string }>;
};

/* ------------------------------------------------------------------ *
 * ECOSTRESS — land surface temperature (L2T LSTE) and
 * evapotranspiration (L3T JET), Collection 3 (V003)
 * ------------------------------------------------------------------ */

export type EcostressProduct = "lst" | "et";

/** How a pixel survived the cloud / QC / fill masks. */
export type EcostressQuality = "clear" | "masked" | "no_data";

export type EcostressLstSample = {
  /** YYYY-MM-DD of the overpass. */
  date: string;
  /** Land surface temperature in Celsius, only when the pixel is clear. */
  lstC: number | null;
  quality: EcostressQuality;
  granuleId: string;
};

export type EcostressEtSample = {
  /** YYYY-MM-DD of the overpass. */
  date: string;
  /** Daily evapotranspiration in mm/day, only when the pixel is clear. */
  etMmDay: number | null;
  quality: EcostressQuality;
  granuleId: string;
  /** Reference ET0 for the same day (NASA POWER + Hargreaves). Only with rwsi=1. */
  et0MmDay?: number | null;
  /** Relative Water Stress Index, 0 = no stress .. 1 = maximum stress. Only with rwsi=1. */
  rwsi?: number | null;
};

export type EcostressLstResult = {
  product: "lst";
  dataset: string;
  resolution: string;
  unit: "celsius";
  samples: EcostressLstSample[];
};

export type EcostressEtResult = {
  product: "et";
  dataset: string;
  resolution: string;
  unit: "mm/day";
  /** True when the caller asked for rwsi=1 and ET0/RWSI columns were computed. */
  rwsiRequested: boolean;
  samples: EcostressEtSample[];
};

export type EcostressResult = EcostressLstResult | EcostressEtResult;
