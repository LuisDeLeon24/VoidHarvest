/** Shared TypeScript types for the app. Contract between UI and mock data. */

/* ------------------------------------------------------------------ */
/* Organization & people                                               */
/* ------------------------------------------------------------------ */

export type RoleId = "executive" | "agronomist" | "analyst";

export interface Role {
  id: RoleId;
  label: string;
  description: string;
  /** Module route prefixes this role can see (display only). */
  access: string[];
}

export interface AppUser {
  id: string;
  name: string;
  title: string;
  role: RoleId;
  email: string;
  lastActive: string;
  department: string;
}

export interface Organization {
  id: string;
  name: string;
  legalName: string;
  taxId: string;
  headquarters: string;
  reportingSeason: string;
  currency: string;
  mill: {
    name: string;
    nominalCrushingTcd: number;
    cogenerationMw: number;
    foundedYear: number;
  };
}

/* ------------------------------------------------------------------ */
/* Geometry & farms                                                    */
/* ------------------------------------------------------------------ */

export type Point = [number, number];

export type IrrigationMethod =
  | "Drip"
  | "Center pivot"
  | "Furrow"
  | "Sprinkler"
  | "Rain-fed";

export type Ownership = "Owned" | "Leased" | "Contract grower";

export interface FarmZone {
  id: string;
  name: string;
  cropId: string;
  areaHa: number;
  polygon: Point[];
  plantedOn: string;
  expectedHarvest: string;
  slopePct: number;
  status: "Growing" | "Harvested" | "Fallow" | "Establishing";
}

export interface Farm {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  municipality: string;
  areaHa: number;
  altitudeM: number;
  annualRainfallMm: number;
  meanSlopePct: number;
  soil: string;
  ownership: Ownership;
  irrigation: IrrigationMethod;
  manager: string;
  lat: number;
  lng: number;
  certifications: string[];
  acquiredYear: number;
  outline: Point[];
  zones: FarmZone[];
}

/* ------------------------------------------------------------------ */
/* Plants / crops                                                      */
/* ------------------------------------------------------------------ */

export type CropCategory =
  | "Sugar"
  | "Grain"
  | "Legume"
  | "Tree crop"
  | "Fruit"
  | "Industrial"
  | "Oil crop"
  | "Spice";

export type DemandLevel = "Low" | "Medium" | "High";

export interface Plant {
  id: string;
  commonName: string;
  scientificName: string;
  variety: string;
  category: CropCategory;
  cycleMonths: number;
  altitudeM: [number, number];
  rainfallMm: [number, number];
  tempC: [number, number];
  waterNeedMm: number;
  irrigationDemand: DemandLevel;
  soil: string;
  yieldTPerHa: number;
  priceQPerT: number;
  costQPerHa: number;
  rusleC: number;
  status: "Active" | "Pilot" | "Catalogued";
  notes: string;
}

/* ------------------------------------------------------------------ */
/* Regions                                                             */
/* ------------------------------------------------------------------ */

export interface Municipality {
  name: string;
  altitudeM: number;
  rainfallMm: number;
}

export interface Department {
  id: string;
  name: string;
  region: string;
  capital: string;
  areaKm2: number;
  curatedCropIds: string[];
  note: string;
  municipalities: Municipality[];
}

export interface CropRecommendation {
  plant: Plant;
  score: number;
  reason: string;
}

/* ------------------------------------------------------------------ */
/* Finance                                                             */
/* ------------------------------------------------------------------ */

export type CostCategory =
  | "Land preparation"
  | "Planting material"
  | "Fertilization"
  | "Crop protection"
  | "Irrigation"
  | "Labor"
  | "Harvest & transport"
  | "Overhead";

export interface ProfitabilityRow {
  id: string;
  farmId: string;
  zoneId: string;
  zoneName: string;
  cropId: string;
  areaHa: number;
  yieldTPerHa: number;
  productionT: number;
  priceQPerT: number;
  revenue: number;
  costs: Record<CostCategory, number>;
  totalCost: number;
  margin: number;
  marginPct: number;
}

export interface SeasonSummary {
  season: string;
  areaHa: number;
  productionT: number;
  revenue: number;
  cost: number;
  irrigationCost: number;
  margin: number;
  marginPct: number;
  forecast?: boolean;
}

export interface MonthlyCashflow {
  month: string;
  revenue: number;
  cost: number;
}

/* ------------------------------------------------------------------ */
/* Metrics                                                             */
/* ------------------------------------------------------------------ */

export interface Kpi {
  id: string;
  label: string;
  value: string;
  unit?: string;
  delta: string;
  trend: "up" | "down" | "flat";
  /** Whether the trend direction is good news. */
  good: boolean;
  spark: number[];
}

export interface MillKpi {
  id: string;
  area: string;
  label: string;
  unit: string;
  actual: number;
  target: number;
  higherIsBetter: boolean;
  decimals: number;
}

/* ------------------------------------------------------------------ */
/* Erosion                                                             */
/* ------------------------------------------------------------------ */

export type RiskClass = "Low" | "Moderate" | "High" | "Severe";

export interface ErosionZone {
  zoneId: string;
  farmId: string;
  zoneName: string;
  cropId: string;
  areaHa: number;
  slopePct: number;
  /** SMAP root-zone soil moisture, m³/m³. */
  soilMoisture: number;
  /** GPM accumulated rainfall, last 30 days, mm. */
  rainfall30d: number;
  rFactor: number;
  kFactor: number;
  lsFactor: number;
  cFactor: number;
  pFactor: number;
  /** Predicted soil loss, t/ha/yr. */
  soilLoss: number;
  risk: RiskClass;
}

export interface ErosionSeries {
  farmId: string;
  /** Weekly SMAP moisture, oldest first. */
  moistureWeekly: number[];
  /** Daily GPM rainfall for the last 30 days, mm. */
  rainfallDaily: number[];
}

export interface ErosionSuggestion {
  id: string;
  farmId: string;
  priority: "High" | "Medium" | "Low";
  title: string;
  detail: string;
  expectedReductionPct: number;
  estimatedCostQ: number;
}

/* ------------------------------------------------------------------ */
/* Compliance                                                          */
/* ------------------------------------------------------------------ */

export type ComplianceStatus =
  | "Compliant"
  | "In progress"
  | "Minor gap"
  | "Major gap"
  | "Not started";

export interface ChecklistItem {
  id: string;
  standard: string;
  clause: string;
  category: string;
  title: string;
  requirement: string;
  owner: string;
  status: ComplianceStatus;
  lastReview: string;
  dueDate: string;
  evidence: string;
  farmsCompliant?: [number, number];
}

/* ------------------------------------------------------------------ */
/* Traceability                                                        */
/* ------------------------------------------------------------------ */

export type LotStatus =
  | "Harvested"
  | "In transit"
  | "Received"
  | "Processed"
  | "Dispatched"
  | "On hold";

export interface TraceEvent {
  at: string;
  step: string;
  location: string;
  actor: string;
}

export interface Lot {
  id: string;
  farmId: string;
  zoneId: string;
  cropId: string;
  harvestDate: string;
  weightT: number;
  grade: "A" | "B" | "C";
  destination: string;
  destinationType: "Mill" | "Export" | "Processor" | "Domestic";
  carrier: string;
  vehicle: string;
  status: LotStatus;
  certifications: string[];
  events: TraceEvent[];
}

/* ------------------------------------------------------------------ */
/* Irrigation                                                          */
/* ------------------------------------------------------------------ */

export interface IrrigationRecord {
  farmId: string;
  method: IrrigationMethod;
  source: string;
  irrigatedHa: number;
  allocatedM3: number;
  usedM3: number;
  costPerM3: number;
  totalCost: number;
  energyKwh: number;
  efficiencyPct: number;
  licence: string;
  usagePct: number;
  compliance: "Within limit" | "Near limit" | "Exceeded";
}

export interface MonthlyWater {
  month: string;
  usedM3: number;
  limitM3: number;
  rainfallMm: number;
}

/* ------------------------------------------------------------------ */
/* Quality                                                             */
/* ------------------------------------------------------------------ */

export type SampleType =
  | "Cane juice"
  | "Soil"
  | "Irrigation water"
  | "Residue screening"
  | "Raw sugar";

export type SampleStatus = "Pass" | "Warning" | "Fail" | "Pending";

export interface QualitySample {
  id: string;
  type: SampleType;
  farmId: string;
  lotId: string | null;
  collectedOn: string;
  lab: string;
  method: string;
  analyte: string;
  value: number | null;
  unit: string;
  limitMin: number | null;
  limitMax: number | null;
  decimals: number;
  status: SampleStatus;
}

export * from "./aquacrop";
export * from "./data-sources";
export type {
  ApiFailure,
  ApiMeta,
  ApiResponse,
  ApiSuccess,
  CatalogResult,
  DataSourceInfo,
  DatasetAvailability,
  DatasetGranule,
  EcostressEtResult,
  EcostressEtSample,
  EcostressLstResult,
  EcostressLstSample,
  EcostressProduct,
  EcostressQuality,
  EcostressResult,
  FieldProfile,
  FieldSignals,
  PowerClimatology,
  PowerClimatologyMonth,
  PowerDaily,
  PowerDailyPoint,
  PowerMonthly,
  PowerMonthlyPoint,
  PowerResolution,
  PowerResult,
  SoilLayer,
  SoilProfile,
  VegetationSample,
  VegetationSeries,
} from "./nasa";
export * from "./field-measurements";
