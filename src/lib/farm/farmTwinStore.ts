import { create } from "zustand";
import { clampPoint, defaultPoints, findFreeRect, remapPoints, ringBounds, validateRing, type RingProblem } from "@/lib/farm/ringGeometry";
import { createSampleWizardTwin, createSeedTwin } from "@/lib/farm/seedTwin";
import type { PriorityOrder } from "@/types/decision";
import {
  OVERLAY_LAYER_IDS,
  SCHEMATIC_SIZE,
  TWIN_LIMITS,
  type FarmProfilePatch,
  type FarmTwinData,
  type SchematicPoint,
  type TwinLayerId,
  type TwinParcel,
} from "@/types/farm-twin";

/**
 * Farm digital twin store (Zustand).
 *
 * One store, one geometry: every spatial screen reads `parcels` from here. Geometry actions validate the
 * ring (3+ corners, no twisting, minimum size) and return the problem instead of storing a broken parcel.
 * Nothing is persisted: a reload returns to the demonstration farm.
 */

export interface FarmTwinActions {
  /* ---- parcel geometry CRUD ---- */
  /** Adds a rectangular parcel in free space. Returns its id, or null when the canvas or the limit is full. */
  addParcel: () => string | null;
  removeParcel: (id: string) => void;
  renameParcel: (id: string, name: string) => void;
  /** Replaces a parcel's outline. Returns what was wrong, or null when it was applied. */
  updateParcelRing: (id: string, ring: SchematicPoint[]) => RingProblem | null;
  moveVertex: (id: string, index: number, to: SchematicPoint) => RingProblem | null;
  /** Inserts a corner at the midpoint of the edge that starts at `afterIndex`. */
  insertVertex: (id: string, afterIndex: number) => RingProblem | null;
  removeVertex: (id: string, index: number) => RingProblem | null;
  translateParcel: (id: string, dx: number, dy: number) => RingProblem | null;
  /** Back to the demonstration parcels (geometry only). */
  resetGeometry: () => void;

  /* ---- rotation playback ---- */
  setScenario: (scenarioId: string) => void;
  setMonth: (monthIndex: number) => void;
  /** Mock planting. `crop = null` clears the parcel's choice. */
  setCrop: (parcelId: string, crop: string | null, sowMonthIndex?: number) => void;
  clearCrops: () => void;

  /* ---- layers & selection ---- */
  setLayer: (layer: TwinLayerId, on: boolean) => void;
  selectParcel: (parcelId: string | null) => void;
  selectPoint: (parcelId: string, pointId: string) => void;

  /* ---- compare priorities (demo ranking) ---- */
  /** Most important first. Updates the shared DEMO priority order used by Compare. */
  setPriorityOrder: (order: PriorityOrder) => void;

  /* ---- setup wizard (session only) ---- */
  /** Clears the twin to an empty wizard farm so Create Farm starts blank. */
  beginWizardFarm: () => void;
  /** Merges profile fields from the wizard / My Farm forms. */
  setFarmProfile: (patch: FarmProfilePatch) => void;
  /** Marks the wizard finished; other screens then treat this twin as the active farm. */
  completeWizardSetup: () => void;
  /** Reloads the demonstration seed farm for this session. */
  restoreDemoFarm: () => void;
}

export type FarmTwinState = FarmTwinData & FarmTwinActions;

function nextParcelId(parcels: TwinParcel[]) {
  let max = 0;
  for (const p of parcels) {
    const m = /^parcel-(\d+)$/.exec(p.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `parcel-${max + 1}`;
}

function nextParcelName(parcels: TwinParcel[]) {
  const taken = new Set(parcels.map((p) => p.name));
  for (let n = parcels.length + 1; n < 100; n++) {
    const name = `Zone ${n}`;
    if (!taken.has(name)) return name;
  }
  return `Zone ${parcels.length + 1}`;
}

function replaceRing(state: FarmTwinState, id: string, ring: SchematicPoint[]): Partial<FarmTwinState> | RingProblem {
  const parcel = state.parcels.find((p) => p.id === id);
  if (!parcel) return "too-few-vertices";
  const clamped = ring.map(clampPoint);
  const problem = validateRing(clamped);
  if (problem) return problem;
  return {
    parcels: state.parcels.map((p) => (p.id === id ? { ...p, ring: clamped, points: remapPoints(p.points, p.ring, clamped) } : p)),
  };
}

export const useFarmTwin = create<FarmTwinState>()((set, get) => {
  /** Applies a ring change and reports the validation problem, if any. */
  function applyRing(id: string, ring: SchematicPoint[]): RingProblem | null {
    const result = replaceRing(get(), id, ring);
    if (typeof result === "string") return result;
    set(result);
    return null;
  }

  return {
    ...createSeedTwin(),

    addParcel() {
      const { parcels } = get();
      if (parcels.length >= TWIN_LIMITS.maxParcels) return null;
      const ring = findFreeRect(parcels.map((p) => p.ring));
      if (!ring) return null;
      const id = nextParcelId(parcels);
      const parcel: TwinParcel = {
        id,
        name: nextParcelName(parcels),
        description: "New parcel drawn in the editor. It has no readings planned yet.",
        ring,
        points: defaultPoints(id, ring),
        demo: { stressIndex: 0.35, surfaceMoisturePct: 27, rootZoneMoisturePct: 38 },
        origin: "user",
      };
      set({ parcels: [...parcels, parcel], selection: { parcelId: id, pointId: null } });
      return id;
    },

    removeParcel(id) {
      const { parcels, cropAssignment, selection } = get();
      if (!parcels.some((p) => p.id === id)) return;
      const rest = { ...cropAssignment };
      delete rest[id];
      set({
        parcels: parcels.filter((p) => p.id !== id),
        cropAssignment: rest,
        selection: selection.parcelId === id ? { parcelId: null, pointId: null } : selection,
      });
    },

    renameParcel(id, name) {
      const clean = name.trim().slice(0, 28);
      if (!clean) return;
      set((s) => ({ parcels: s.parcels.map((p) => (p.id === id ? { ...p, name: clean } : p)) }));
    },

    updateParcelRing: (id, ring) => applyRing(id, ring),

    moveVertex(id, index, to) {
      const parcel = get().parcels.find((p) => p.id === id);
      if (!parcel || index < 0 || index >= parcel.ring.length) return "too-few-vertices";
      return applyRing(id, parcel.ring.map((p, i) => (i === index ? to : p)));
    },

    insertVertex(id, afterIndex) {
      const parcel = get().parcels.find((p) => p.id === id);
      if (!parcel) return "too-few-vertices";
      const a = parcel.ring[afterIndex];
      const b = parcel.ring[(afterIndex + 1) % parcel.ring.length];
      if (!a || !b) return "too-few-vertices";
      const mid: SchematicPoint = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const ring = [...parcel.ring.slice(0, afterIndex + 1), mid, ...parcel.ring.slice(afterIndex + 1)];
      return applyRing(id, ring);
    },

    removeVertex(id, index) {
      const parcel = get().parcels.find((p) => p.id === id);
      if (!parcel) return "too-few-vertices";
      return applyRing(id, parcel.ring.filter((_, i) => i !== index));
    },

    translateParcel(id, dx, dy) {
      const parcel = get().parcels.find((p) => p.id === id);
      if (!parcel) return "too-few-vertices";
      const b = ringBounds(parcel.ring);
      // Keep the whole parcel inside the canvas instead of squashing it against an edge.
      const mx = Math.min(Math.max(dx, -b.minX), SCHEMATIC_SIZE - b.maxX);
      const my = Math.min(Math.max(dy, -b.minY), SCHEMATIC_SIZE - b.maxY);
      return applyRing(id, parcel.ring.map(([x, y]): SchematicPoint => [x + mx, y + my]));
    },

    resetGeometry() {
      const seed = createSeedTwin();
      set({ parcels: seed.parcels, cropAssignment: {}, selection: { parcelId: null, pointId: null } });
    },

    setScenario(scenarioId) {
      set({ scenarioId });
    },

    setMonth(monthIndex) {
      set({ monthIndex: Math.min(23, Math.max(0, Math.round(monthIndex))) });
    },

    setCrop(parcelId, crop, sowMonthIndex) {
      const { cropAssignment, monthIndex, parcels } = get();
      if (!parcels.some((p) => p.id === parcelId)) return;
      const next = { ...cropAssignment };
      if (crop === null) delete next[parcelId];
      else next[parcelId] = { parcelId, crop, sowMonthIndex: sowMonthIndex ?? cropAssignment[parcelId]?.sowMonthIndex ?? monthIndex };
      set({ cropAssignment: next });
    },

    clearCrops() {
      set({ cropAssignment: {} });
    },

    setLayer(layer, on) {
      set((s) => {
        const layers = { ...s.layers, [layer]: on };
        // Raster overlays are exclusive: one story on the terrain at a time.
        if (on && (OVERLAY_LAYER_IDS as readonly string[]).includes(layer)) {
          for (const other of OVERLAY_LAYER_IDS) if (other !== layer) layers[other] = false;
        }
        return { layers };
      });
    },

    selectParcel(parcelId) {
      set({ selection: { parcelId, pointId: null } });
    },

    selectPoint(parcelId, pointId) {
      set({ selection: { parcelId, pointId } });
    },

    setPriorityOrder(order) {
      set({ priorityOrder: order });
    },

    beginWizardFarm() {
      set({ ...createSampleWizardTwin() });
    },

    setFarmProfile(patch) {
      set((s) => ({ farm: { ...s.farm, ...patch } }));
    },

    completeWizardSetup() {
      set((s) => ({
        farm: {
          ...s.farm,
          setupComplete: true,
          source: "wizard",
          name: s.farm.name.trim() || "My farm",
          currentCrop:
            s.farm.currentCrop.trim() ||
            Object.values(s.cropAssignment)
              .map((c) => c.crop)
              .filter(Boolean)
              .slice(0, 3)
              .join(", ") ||
            "Not set",
        },
      }));
    },

    restoreDemoFarm() {
      set({ ...createSeedTwin() });
    },
  };
});
