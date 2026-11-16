import type { PriorityOrder } from "@/types/decision";

/**
 * Farm digital twin: the single source of truth for farm geometry and the "what if" view state.
 *
 * Every spatial screen (Overview, Rotations, Zones, Calendar, Environment, landing scenes) renders the
 * SAME parcels through `FarmViewport`, so editing a parcel in the Zones map changes it everywhere.
 *
 * Honesty rules:
 *  - Geometry lives on a 0-100 SCHEMATIC canvas. It is not geographic and not surveyed.
 *  - Crop cover shown over time is a DEMONSTRATION playback of a rotation strategy. Nothing is simulated.
 *  - Layer values are drawn from demo parcel values; they are not retrieved NASA data or field measurements.
 */

/** A point on the 0-100 schematic canvas: [x, y]. */
export type SchematicPoint = [number, number];

/** Size of the schematic canvas on both axes. */
export const SCHEMATIC_SIZE = 100;

/** A planned sampling point inside a parcel (schematic 0-100, never geographic). */
export interface TwinPoint {
  id: string;
  x: number;
  y: number;
}

/** Demonstration water state of a parcel. Invented values that make the screens coherent. */
export interface ParcelDemoState {
  /** 0 = no stress, 1 = severe. */
  stressIndex: number;
  surfaceMoisturePct: number;
  rootZoneMoisturePct: number;
}

export interface TwinParcel {
  /** Stable for the life of the parcel: never derived from array position or geometry. */
  id: string;
  name: string;
  description: string;
  /** Closed ring (the last vertex is NOT repeated), clockwise or counter-clockwise, 3+ vertices. */
  ring: SchematicPoint[];
  points: TwinPoint[];
  demo: ParcelDemoState;
  /** "seed" parcels come from the demonstration farm; "user" parcels were drawn in the Zones editor. */
  origin: "seed" | "user";
}

/** A crop the user chose for one parcel in the planting calendar (mock planting, not an optimum). */
export interface CropAssignment {
  parcelId: string;
  crop: string;
  /** Month index 0-23 (0 = May of year 1) in which the crop is sown. */
  sowMonthIndex: number;
}

/**
 * Environment layers the twin can show. The first six are raster-style overlays and are mutually
 * exclusive (turning one on turns the others off); `coverage` and `points` are independent toggles.
 */
export type TwinLayerId = "moisture" | "rain" | "temp" | "ndvi" | "stress" | "erosion" | "coverage" | "points";

export const OVERLAY_LAYER_IDS = ["moisture", "rain", "temp", "ndvi", "stress", "erosion"] as const satisfies readonly TwinLayerId[];
export type OverlayLayerId = (typeof OVERLAY_LAYER_IDS)[number];

export type TwinLayers = Record<TwinLayerId, boolean>;

export interface TwinSelection {
  parcelId: string | null;
  pointId: string | null;
}

/**
 * How the crops of one parcel look in 3D at one moment. Produced by the (demo) rotation playback and consumed
 * by the 3D scene. `hue` picks the leaf palette: 0 = maize green, 1 = cool cover-crop green, 2 = bean yellow-green.
 */
export interface CropLook {
  /** 0-1 density of plants / ground cover. 0 = bare soil. */
  cover: number;
  /** Plant height multiplier, roughly 0.3 (seedling) to 1.4 (tall maize). */
  height: number;
  /** 0 = fresh green, 1 = dry straw. */
  maturity: number;
  hue: 0 | 1 | 2;
}

/** Which screen is drawing the twin. Each mode picks its own camera framing and default layers. */
export type FarmViewportMode = "overview" | "rotations" | "zones" | "calendar" | "environment" | "landing";

/** Where the current twin came from for this browser session. */
export type FarmTwinSource = "seed" | "wizard";

/**
 * Farm identity + setup profile held in the twin (session only — nothing is persisted).
 * Seed farms fill this from the demo mocks; the setup wizard writes it from empty fields.
 */
export interface FarmTwinMeta {
  id: string;
  name: string;
  /** Always true today: the farm is an illustration / session mockup. */
  isIllustrative: boolean;
  source: FarmTwinSource;
  /** True after the wizard Confirm, or for the demo seed. */
  setupComplete: boolean;
  departmentId: string;
  municipality: string;
  areaHa: number | null;
  elevationM: number | null;
  meanSlopePct: number | null;
  soilNote: string;
  season: string;
  currentCrop: string;
  irrigationNote: string;
  /** Crop catalog ids picked in the setup wizard (before / alongside parcel assignment). */
  catalogCropIds: string[];
}

/** Partial profile update from the wizard or My Farm. */
export type FarmProfilePatch = Partial<Omit<FarmTwinMeta, "id" | "isIllustrative" | "source">>;

/** Serializable twin data (everything except actions). */
export interface FarmTwinData {
  farm: FarmTwinMeta;
  parcels: TwinParcel[];
  /** Keyed by parcel id. */
  cropAssignment: Record<string, CropAssignment>;
  scenarioId: string;
  /** 0-23 over the 24-month rotation window (0 = May of year 1). */
  monthIndex: number;
  layers: TwinLayers;
  selection: TwinSelection;
  /**
   * Farmer priority order shared by Compare (and any client ranking UI).
   * Most important first. Feeds the DEMO ranker weights; not a verified recommendation.
   */
  priorityOrder: PriorityOrder;
}

/** Limits enforced by the geometry actions so the 3D scene always gets valid parcels. */
export const TWIN_LIMITS = {
  maxParcels: 8,
  minVertices: 3,
  maxVertices: 12,
  /** Smallest parcel area on the schematic canvas (square units of the 100 x 100 canvas). */
  minArea: 60,
} as const;
