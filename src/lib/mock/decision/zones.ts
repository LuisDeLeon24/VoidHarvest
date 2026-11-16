import type {
  DataBadge,
  FieldPoint,
  FieldZone,
  MoistureStress,
  PointReading,
  Uncertainty,
} from "@/types/decision";
import { demo, nasaSource } from "./provenance";

/**
 * Five SCHEMATIC zones on a 0–100 canvas. Shapes and positions are
 * deliberately not geographic: they stand in for the five sampling zones
 * planned for a real visit.
 */
interface ZoneSeed {
  id: string;
  name: string;
  description: string;
  schematic: Array<[number, number]>;
  /** Demo surface moisture % for the zone. */
  surface: number;
  /** Demo 30 cm moisture % for the zone. */
  deep: number;
  stress: number;
}

const seeds: ZoneSeed[] = [
  {
    id: "zone-1",
    name: "Zone 1",
    description: "Upper slope. Drains quickly and dries first.",
    schematic: [[4, 6], [48, 4], [44, 34], [6, 38]],
    surface: 19,
    deep: 31,
    stress: 0.62,
  },
  {
    id: "zone-2",
    name: "Zone 2",
    description: "Upper right. Receives some runoff from above.",
    schematic: [[52, 4], [96, 8], [94, 36], [56, 34]],
    surface: 24,
    deep: 36,
    stress: 0.41,
  },
  {
    id: "zone-3",
    name: "Zone 3",
    description: "Middle band. Gentle slope, deeper soil.",
    schematic: [[6, 42], [94, 40], [92, 64], [8, 66]],
    surface: 27,
    deep: 41,
    stress: 0.28,
  },
  {
    id: "zone-4",
    name: "Zone 4",
    description: "Lower left. Compacted area near the path.",
    schematic: [[8, 70], [48, 68], [46, 96], [10, 94]],
    surface: 29,
    deep: 38,
    stress: 0.35,
  },
  {
    id: "zone-5",
    name: "Zone 5",
    description: "Lower right. Collects water after storms.",
    schematic: [[52, 68], [92, 70], [90, 94], [54, 96]],
    surface: 33,
    deep: 46,
    stress: 0.17,
  },
];

/** Five points per zone in a fixed pattern (relative to the zone centre). */
const pattern: Array<[number, number]> = [
  [-0.28, -0.24],
  [0.28, -0.24],
  [0, 0],
  [-0.28, 0.24],
  [0.28, 0.24],
];

function bounds(poly: Array<[number, number]>) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

function surfaceUncertainty(): Uncertainty {
  return {
    level: "medium",
    note: "A ~9 km satellite cell cannot resolve a single point. Treat as regional context.",
  };
}

function deepUncertainty(): Uncertainty {
  return {
    level: "low",
    note: "30 cm moisture is not seen by satellites. The model estimate needs a local reading to calibrate.",
  };
}

/** Small deterministic offset so points in a zone are not identical. */
function wobble(zoneIndex: number, pointIndex: number) {
  return ((zoneIndex * 7 + pointIndex * 3) % 5) - 2;
}

function buildPoint(seed: ZoneSeed, zoneIndex: number, pointIndex: number): FieldPoint {
  const b = bounds(seed.schematic);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const [dx, dy] = pattern[pointIndex];
  const w = wobble(zoneIndex, pointIndex);

  const surfaceBadges: DataBadge[] = ["satellite", "model", "pending"];
  const deepBadges: DataBadge[] = ["model", "pending"];

  const surface: PointReading = {
    depth: "surface",
    satelliteMoisturePct: seed.surface,
    localMoisturePct: null,
    modelMoisturePct: seed.surface + w,
    badges: surfaceBadges,
    uncertainty: surfaceUncertainty(),
  };
  const deep: PointReading = {
    depth: "30cm",
    satelliteMoisturePct: null,
    localMoisturePct: null,
    modelMoisturePct: seed.deep + w,
    badges: deepBadges,
    uncertainty: deepUncertainty(),
  };

  return {
    id: `${seed.id}-p${pointIndex + 1}`,
    zoneId: seed.id,
    label: `Point ${pointIndex + 1}`,
    x: Math.round(cx + dx * (b.maxX - b.minX)),
    y: Math.round(cy + dy * (b.maxY - b.minY)),
    surface,
    deep,
  };
}

function stressLevel(index: number): MoistureStress["stressLevel"] {
  if (index < 0.2) return "none";
  if (index < 0.4) return "mild";
  if (index < 0.6) return "moderate";
  return "severe";
}

export const fieldZones: FieldZone[] = seeds.map((seed, zoneIndex) => ({
  id: seed.id,
  name: seed.name,
  schematic: seed.schematic,
  description: seed.description,
  stress: {
    zoneId: seed.id,
    zoneName: seed.name,
    surfaceMoisturePct: seed.surface,
    rootZoneMoisturePct: seed.deep,
    stressIndex: seed.stress,
    stressLevel: stressLevel(seed.stress),
    uncertainty: {
      level: "medium",
      note: "Stress combines satellite context with a modelled root zone. No local data yet.",
    },
    source: nasaSource("SMAP"),
  },
  points: pattern.map((_, pointIndex) => buildPoint(seed, zoneIndex, pointIndex)),
  provenance: demo("Zone moisture readings for the decision screens."),
}));
