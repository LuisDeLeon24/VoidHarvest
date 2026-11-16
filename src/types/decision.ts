/**
 * Decision-platform contract between the UI and the data layer.
 *
 * Everything here describes DEMONSTRATION content today. A future backend
 * (NASA retrieval, crop-water modelling, ranking) must return these same
 * shapes, so the UI never has to change when real data arrives.
 *
 * Honesty rule: every payload carries `provenance`. The UI must never present
 * `kind: "demonstration"` as a verified NASA observation or a field measurement.
 */

/* ------------------------------------------------------------------ */
/* Provenance & sources                                                */
/* ------------------------------------------------------------------ */

/**
 * - demonstration:      hand-written mock for UI design. Not real.
 * - planned_source:     a real dataset we intend to connect, nothing retrieved yet.
 * - model_output:       produced by a backend model (future).
 * - field_measurement:  measured on the ground (future, case study).
 * - satellite_retrieval: retrieved from a NASA product (future).
 */
export type ProvenanceKind =
  | "demonstration"
  | "planned_source"
  | "model_output"
  | "field_measurement"
  | "satellite_retrieval";

export interface Provenance {
  kind: ProvenanceKind;
  /** Short label shown to the farmer, e.g. "Demo data". */
  label: string;
  /** Plain-language caveat. */
  note: string;
  /** ISO date the mock was authored or the record produced. */
  asOf: string;
}

export type NasaSourceId = "SMAP" | "GPM" | "POWER" | "HLS_MODIS" | "ECOSTRESS" | "SRTM";

/** Where a number on screen is meant to come from. */
export type DataBadge = "satellite" | "local" | "model" | "pending";

/** "planned" = dataset we will connect. "demo_visualization" = what the UI shows today. */
export type SourceStatus = "planned" | "demo_visualization";

export interface NasaSource {
  id: NasaSourceId;
  name: string;
  fullName: string;
  agency: string;
  variable: string;
  nominalResolution: string;
  cadence: string;
  /** What this layer answers for a farmer. */
  farmerQuestion: string;
  /** Statuses shown as badges. Always both: planned source + demo visualization. */
  statuses: SourceStatus[];
}

export interface SourceMeta {
  sourceId: NasaSourceId | "local" | "model";
  badge: DataBadge;
  /** Human label, e.g. "NASA SMAP (planned source)". */
  label: string;
  provenance: Provenance;
}

/* ------------------------------------------------------------------ */
/* Uncertainty                                                         */
/* ------------------------------------------------------------------ */

export type ConfidenceLevel = "low" | "medium" | "high";

export interface Uncertainty {
  level: ConfidenceLevel;
  /** Optional plausible range for the headline value. */
  low?: number;
  high?: number;
  note: string;
}

/* ------------------------------------------------------------------ */
/* Farm context                                                        */
/* ------------------------------------------------------------------ */

export interface FarmContext {
  id: string;
  name: string;
  /** Always flagged: this is an illustrative farm, not a real plot. */
  isIllustrative: boolean;
  region: string;
  country: string;
  currentCrop: string;
  soilNote: string;
  elevationM: number;
  meanSlopePct: number;
  areaHa: number;
  season: string;
  provenance: Provenance;
}

/* ------------------------------------------------------------------ */
/* Environment                                                         */
/* ------------------------------------------------------------------ */

export type EnvTheme =
  | "rain"
  | "soil_moisture"
  | "heat_sun"
  | "crop_greenness"
  | "plant_stress"
  | "slope_runoff";

export type Trend = "rising" | "steady" | "falling";

export interface EnvObservation {
  id: string;
  theme: EnvTheme;
  /** Farmer-facing title, e.g. "Rain and water supply". */
  title: string;
  metric: string;
  value: number;
  unit: string;
  /** Recent values, oldest first, for a sparkline. */
  series: number[];
  seriesLabel: string;
  trend: Trend;
  /** Plain-language meaning for the farmer. */
  meaning: string;
  /** What to do or watch. */
  suggestion: string;
  source: SourceMeta;
  uncertainty: Uncertainty;
}

export interface MoistureStress {
  zoneId: string;
  zoneName: string;
  surfaceMoisturePct: number;
  rootZoneMoisturePct: number;
  /** 0 = no stress, 1 = severe. */
  stressIndex: number;
  stressLevel: "none" | "mild" | "moderate" | "severe";
  uncertainty: Uncertainty;
  source: SourceMeta;
}

/* ------------------------------------------------------------------ */
/* Field zones & measurements                                          */
/* ------------------------------------------------------------------ */

export type SoilDepth = "surface" | "30cm";

export type MeasurementStatus = "pending" | "recorded";

export interface FieldMeasurement {
  id: string;
  zoneId: string;
  pointId: string;
  depth: SoilDepth;
  variable: "soil_moisture" | "soil_temperature" | "penetration_resistance";
  /** null until someone measures it. */
  value: number | null;
  unit: string;
  status: MeasurementStatus;
  measuredAt: string | null;
  provenance: Provenance;
}

export interface PointReading {
  depth: SoilDepth;
  /** Satellite-context estimate (demo). */
  satelliteMoisturePct: number | null;
  /** Local measurement. null = pending. */
  localMoisturePct: number | null;
  /** Modelled estimate (demo). */
  modelMoisturePct: number | null;
  /** Which badges apply to this reading. */
  badges: DataBadge[];
  uncertainty: Uncertainty;
}

export interface FieldPoint {
  id: string;
  zoneId: string;
  label: string;
  /** Schematic position inside the zone, 0–100 (NOT geographic). */
  x: number;
  y: number;
  surface: PointReading;
  deep: PointReading;
}

export interface FieldZone {
  id: string;
  name: string;
  /** Schematic polygon in a 0–100 canvas (NOT geographic). */
  schematic: Array<[number, number]>;
  description: string;
  stress: MoistureStress;
  points: FieldPoint[];
  provenance: Provenance;
}

/* ------------------------------------------------------------------ */
/* Rotation scenarios                                                  */
/* ------------------------------------------------------------------ */

export type PriorityKey = "water" | "income" | "soil";

export type ScenarioKind = "current" | "soil_health" | "water_resilience";

export interface RotationPhase {
  id: string;
  /** e.g. "Year 1 · May–Oct" */
  period: string;
  crop: string;
  role: string;
  /** Start month index 0–23 over a 24-month window. */
  startMonth: number;
  durationMonths: number;
}

export interface ProfitabilityMetrics {
  /** Quetzales per hectare over the 24-month window. */
  revenueQHa: number;
  costQHa: number;
  netMarginQHa: number;
  breakEvenYieldTHa: number;
  uncertainty: Uncertainty;
}

export interface SustainabilityMetrics {
  /** 0–100, higher is better. */
  soilHealthIndex: number;
  soilCoverMonthsPerYear: number;
  /** 0–100 index, higher is better. */
  waterUseEfficiency: number;
  erosionRisk: "low" | "moderate" | "high";
  uncertainty: Uncertainty;
}

/** Shape of what a crop-water simulation would return. Nothing was simulated. */
export interface AquaCropLikeResult {
  yieldTHa: number;
  biomassTHa: number;
  irrigationMm: number;
  rainfallUsedMm: number;
  waterProductivityKgM3: number;
  droughtStressDays: number;
  peakCanopyCoverPct: number;
  uncertainty: Uncertainty;
  provenance: Provenance;
}

/** 0–100 demo suitability per farmer priority. */
export type ScenarioScores = Record<PriorityKey, number>;

export interface RotationScenario {
  id: string;
  kind: ScenarioKind;
  name: string;
  tagline: string;
  summary: string;
  timeline: RotationPhase[];
  results: AquaCropLikeResult;
  profitability: ProfitabilityMetrics;
  sustainability: SustainabilityMetrics;
  scores: ScenarioScores;
  benefits: string[];
  risks: string[];
  /** What would support this claim once real data exists. */
  evidence: string[];
  missingData: string[];
  uncertainty: Uncertainty;
  provenance: Provenance;
}

/* ------------------------------------------------------------------ */
/* Planting calendar                                                   */
/* ------------------------------------------------------------------ */

export type Suitability = "best" | "good" | "risky" | "avoid";

export interface PlantingWindow {
  id: string;
  crop: string;
  scenarioId: string;
  /** Suitability for each calendar month, Jan–Dec. */
  months: Suitability[];
  /** Best window label, e.g. "Mid-May to mid-June". */
  bestWindow: string;
  rationale: string;
  riskFlags: string[];
  uncertainty: Uncertainty;
  provenance: Provenance;
}

/* ------------------------------------------------------------------ */
/* Priorities, ranking, explanations                                   */
/* ------------------------------------------------------------------ */

/** Priorities listed most important first. */
export type PriorityOrder = [PriorityKey, PriorityKey, PriorityKey];

export interface FarmerPriorities {
  order: PriorityOrder;
  /** Normalised weights (sum to 1) derived from `order`. */
  weights: Record<PriorityKey, number>;
}

export interface ScenarioScore {
  scenarioId: string;
  rank: number;
  /** 0–100 weighted demo score. */
  score: number;
  components: Record<PriorityKey, number>;
  headline: string;
}

export interface RankingResult {
  priorities: FarmerPriorities;
  ranked: ScenarioScore[];
  /** Always "demonstration" for the local ranker. */
  provenance: Provenance;
}

export interface Explanation {
  id: string;
  title: string;
  body: string;
  /** Ids of scenarios / sources the explanation leans on. */
  relatesTo: string[];
  provenance: Provenance;
}

export type RiskGapKind = "risk" | "data_gap";
export type Severity = "low" | "medium" | "high";

export interface RiskGap {
  id: string;
  kind: RiskGapKind;
  title: string;
  severity: Severity;
  body: string;
  /** How to close the gap or reduce the risk. */
  nextStep: string;
}
