import { defaultStress, defaultZones } from "@/components/three/terrain";
import { defaultPriorityOrder, prioritiesFromOrder, rankScenarios } from "@/lib/demo/rankScenarios";
import { defaultPoints } from "@/lib/farm/ringGeometry";
import { farmContext, fieldZones, rotationScenarios } from "@/lib/mock/decision";
import type { FarmTwinData, FarmTwinMeta, SchematicPoint, TwinLayers, TwinParcel } from "@/types/farm-twin";

/**
 * Seeds the farm twin from the existing demonstration mocks (`@/lib/mock/decision`), falling back to the
 * terrain defaults if the mocks are ever empty. Pure and deterministic: server and client build the same twin.
 */

export const DEFAULT_LAYERS: TwinLayers = {
  moisture: false,
  rain: false,
  temp: false,
  ndvi: false,
  stress: false,
  erosion: false,
  coverage: false,
  points: true,
};

/** Month shown first: September, mid rainy season, when the main crop is visibly growing. */
export const DEFAULT_MONTH_INDEX = 4;

function stressWord(index: number) {
  return index < 0.2 ? "none" : index < 0.4 ? "mild" : index < 0.6 ? "moderate" : "severe";
}

function seedParcels(): TwinParcel[] {
  if (fieldZones.length > 0) {
    return fieldZones.map((z) => ({
      id: z.id,
      name: z.name,
      description: z.description,
      ring: z.schematic.map((p): SchematicPoint => [p[0], p[1]]),
      points: z.points.map((p) => ({ id: p.id, x: p.x, y: p.y })),
      demo: {
        stressIndex: z.stress.stressIndex,
        surfaceMoisturePct: z.stress.surfaceMoisturePct,
        rootZoneMoisturePct: z.stress.rootZoneMoisturePct,
      },
      origin: "seed" as const,
    }));
  }
  return defaultZones.map((z, i) => {
    const id = `zone-${i + 1}`;
    const ring = z.schematic.map((p): SchematicPoint => [p[0], p[1]]);
    const stress = defaultStress[i] ?? 0.4;
    return {
      id,
      name: `Zone ${i + 1}`,
      description: `Demonstration parcel (${stressWord(stress)} water stress).`,
      ring,
      points: defaultPoints(id, ring),
      demo: { stressIndex: stress, surfaceMoisturePct: Math.round(36 - stress * 28), rootZoneMoisturePct: Math.round(50 - stress * 30) },
      origin: "seed" as const,
    };
  });
}

/** Scenario the twin opens on: the top suggestion of the default "water first" demo ranking. */
export function defaultScenarioId() {
  const ranking = rankScenarios(rotationScenarios, prioritiesFromOrder(defaultPriorityOrder));
  return ranking.ranked[0]?.scenarioId ?? rotationScenarios[0]?.id ?? "current";
}

export function seedFarmMeta(): FarmTwinMeta {
  return {
    id: farmContext.id,
    name: farmContext.name,
    isIllustrative: true,
    source: "seed",
    setupComplete: true,
    departmentId: "",
    municipality: "",
    areaHa: farmContext.areaHa,
    elevationM: farmContext.elevationM,
    meanSlopePct: farmContext.meanSlopePct,
    soilNote: farmContext.soilNote,
    season: farmContext.season,
    currentCrop: farmContext.currentCrop,
    irrigationNote: "Rainfed (demonstration).",
    catalogCropIds: [],
  };
}

/** Empty profile for the setup wizard. Geometry starts with no parcels. */
export function emptyWizardFarmMeta(): FarmTwinMeta {
  return {
    id: `wizard-farm-${Date.now()}`,
    name: "",
    isIllustrative: true,
    source: "wizard",
    setupComplete: false,
    departmentId: "",
    municipality: "",
    areaHa: null,
    elevationM: null,
    meanSlopePct: null,
    soilNote: "",
    season: "",
    currentCrop: "",
    irrigationNote: "",
    catalogCropIds: [],
  };
}

export function createSeedTwin(): FarmTwinData {
  return {
    farm: seedFarmMeta(),
    parcels: seedParcels(),
    cropAssignment: {},
    scenarioId: defaultScenarioId(),
    monthIndex: DEFAULT_MONTH_INDEX,
    layers: { ...DEFAULT_LAYERS },
    selection: { parcelId: null, pointId: null },
    priorityOrder: defaultPriorityOrder,
  };
}

/** Blank twin used when the farmer starts Create Farm (session only). */
export function createEmptyWizardTwin(): FarmTwinData {
  return {
    farm: emptyWizardFarmMeta(),
    parcels: [],
    cropAssignment: {},
    scenarioId: defaultScenarioId(),
    monthIndex: DEFAULT_MONTH_INDEX,
    layers: { ...DEFAULT_LAYERS },
    selection: { parcelId: null, pointId: null },
    priorityOrder: defaultPriorityOrder,
  };
}

const SAMPLE_PARCELS: ReadonlyArray<{ name: string; crop: string }> = [
  { name: "North slope", crop: "Coffee" },
  { name: "Valley floor", crop: "Avocado" },
  { name: "East edge", crop: "Maize" },
];

/**
 * Wizard twin already filled so every step can be continued immediately.
 * Values are invented test data for the Jocotenango demonstration, not a real farm.
 */
export function createSampleWizardTwin(): FarmTwinData {
  const blank = createEmptyWizardTwin();
  const parcels = seedParcels()
    .slice(0, SAMPLE_PARCELS.length)
    .map((parcel, index) => ({
      ...parcel,
      name: SAMPLE_PARCELS[index]?.name ?? parcel.name,
      description: "Test parcel. Schematic only, not a surveyed field.",
      origin: "user" as const,
    }));

  const cropAssignment = Object.fromEntries(
    parcels.map((parcel, index) => [
      parcel.id,
      {
        parcelId: parcel.id,
        crop: SAMPLE_PARCELS[index]?.crop ?? "Maize",
        sowMonthIndex: DEFAULT_MONTH_INDEX,
      },
    ]),
  );

  return {
    ...blank,
    farm: {
      ...blank.farm,
      id: "wizard-test-farm",
      name: "Jocotenango test farm",
      departmentId: "sacatepequez",
      municipality: "Jocotenango",
      areaHa: 2.4,
      elevationM: 1520,
      meanSlopePct: 14,
      season: "Rainy season (May–October) then dry season",
      soilNote: "Test data: loam over volcanic ash, erosion-prone on slopes.",
      irrigationNote: "Rainfed (test data).",
      currentCrop: "Coffee, Avocado, Maize",
      catalogCropIds: ["coffee", "avocado", "corn"],
    },
    parcels,
    cropAssignment,
    selection: { parcelId: parcels[0]?.id ?? null, pointId: null },
  };
}
