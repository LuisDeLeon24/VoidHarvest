import type { RotationPhase, RotationScenario } from "@/types/decision";
import type { CropAssignment, CropLook, TwinParcel } from "@/types/farm-twin";

/**
 * DEMONSTRATION playback: scenario x month x parcel -> what each parcel's crop cover looks like.
 *
 * This is NOT a crop model. It reads the invented timelines in `rotations.ts`, evaluates a simple, smooth
 * canopy curve for each kind of crop, and thins the canopy a little on parcels the demo marks as water-stressed.
 * The farmer-facing screens must label it as a demonstration.
 */

export const PLAYBACK_LABEL = "Demonstration playback of the strategy timeline. Crop cover is illustrative, not simulated.";

/** The 24-month window starts at the beginning of the rainy season: month 0 = May. */
const MONTH_NAMES = ["May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr"] as const;
const CALENDAR_MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export const WINDOW_MONTHS = 24;

export function monthName(monthIndex: number) {
  return MONTH_NAMES[((monthIndex % 12) + 12) % 12];
}

export function monthLabel(monthIndex: number) {
  return `${monthName(monthIndex)} · Year ${Math.floor(monthIndex / 12) + 1}`;
}

/** Calendar month 0-11 (Jan = 0) for a window index. */
export function calendarMonthOf(monthIndex: number) {
  return (monthIndex + 4) % 12;
}

export function calendarMonthName(calendarMonth: number) {
  return CALENDAR_MONTH_NAMES[calendarMonth];
}

/** Window index for a calendar month, staying in the year of `currentIndex`. */
export function monthIndexForCalendarMonth(calendarMonth: number, currentIndex: number) {
  const year = Math.floor(currentIndex / 12);
  return year * 12 + ((calendarMonth - 4 + 12) % 12);
}

/* ---------------------------------- crops --------------------------------- */

export type CropKind = "main" | "intercrop" | "cover" | "second" | "mulch" | "bare";

export interface CropProfile {
  kind: CropKind;
  /** Typical months from sowing to harvest, for mock planting. */
  durationMonths: number;
}

/** Maps a crop name from the timelines or planting windows to a canopy curve. */
export function profileForCrop(crop: string): CropProfile {
  const c = crop.toLowerCase();
  if (/bare/.test(c)) return { kind: "bare", durationMonths: 6 };
  if (/mulch/.test(c)) return { kind: "mulch", durationMonths: 4 };
  if (/oat|vetch|cover/.test(c)) return { kind: "cover", durationMonths: 5 };
  if (/bean/.test(c) && !/maize/.test(c)) return { kind: "second", durationMonths: 3 };
  if (/\+/.test(c)) return { kind: "intercrop", durationMonths: 6 };
  if (/short/.test(c)) return { kind: "main", durationMonths: 5 };
  return { kind: "main", durationMonths: 6 };
}

export type CropStage = "bare" | "awaiting" | "sowing" | "growing" | "mature" | "stubble";

export const stageText: Record<CropStage, string> = {
  bare: "Bare soil",
  awaiting: "Not sown yet",
  sowing: "Just sown",
  growing: "Growing",
  mature: "Mature, near harvest",
  stubble: "Harvested, residue",
};

export interface ParcelCropState extends CropLook {
  parcelId: string;
  crop: string;
  kind: CropKind;
  stage: CropStage;
  /** 0-1 position inside the current phase. */
  progress: number;
  source: "scenario" | "mock-planting";
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function curve(kind: CropKind, p: number): CropLook {
  switch (kind) {
    case "main":
      return { cover: 0.12 + 0.83 * ease(0, 0.55, p), height: 0.34 + 1.06 * ease(0, 0.6, p), maturity: ease(0.62, 1, p), hue: 0 };
    case "intercrop":
      return { cover: 0.14 + 0.86 * ease(0, 0.5, p), height: 0.34 + 1.0 * ease(0, 0.6, p), maturity: ease(0.68, 1, p), hue: 2 };
    case "cover":
      return { cover: 0.14 + 0.78 * ease(0, 0.45, p), height: 0.3 + 0.4 * ease(0, 0.5, p), maturity: 0.25 * p, hue: 1 };
    case "second":
      return { cover: 0.1 + 0.7 * ease(0, 0.6, p), height: 0.3 + 0.45 * ease(0, 0.6, p), maturity: ease(0.7, 1, p), hue: 2 };
    case "mulch":
      return { cover: 0.2, height: 0.3, maturity: 1, hue: 0 };
    case "bare":
      return { cover: 0.03, height: 0.3, maturity: 1, hue: 0 };
  }
}

function stageFor(kind: CropKind, p: number): CropStage {
  if (kind === "bare") return "bare";
  if (kind === "mulch") return "stubble";
  if (p < 0.12) return "sowing";
  if (p > 0.82 && kind !== "cover") return "mature";
  return "growing";
}

/** Water-stressed parcels establish a thinner canopy. A strategy with a stronger water score cushions that. */
function stressPenalty(stressIndex: number, waterScore: number) {
  return stressIndex * (0.5 - 0.3 * (waterScore / 100));
}

/** The phase of a scenario that is active in a given month (window index 0-23). */
export function activePhase(scenario: RotationScenario, monthIndex: number): RotationPhase | null {
  return scenario.timeline.find((p) => monthIndex >= p.startMonth && monthIndex < p.startMonth + p.durationMonths) ?? null;
}

function applyStress(look: CropLook, kind: CropKind, stressIndex: number, waterScore: number): CropLook {
  if (kind === "bare" || kind === "mulch") return look;
  const penalty = stressPenalty(stressIndex, waterScore);
  return {
    ...look,
    cover: clamp01(look.cover * (1 - penalty)),
    height: look.height * (1 - penalty * 0.35),
    maturity: clamp01(look.maturity + penalty * 0.25),
  };
}

export function scenarioCropState(scenario: RotationScenario, monthIndex: number, parcel: Pick<TwinParcel, "id" | "demo">): ParcelCropState {
  const phase = activePhase(scenario, monthIndex);
  const crop = phase?.crop ?? "Bare fallow";
  const { kind } = profileForCrop(crop);
  const progress = phase ? clamp01((monthIndex - phase.startMonth + 0.5) / phase.durationMonths) : 0;
  const look = applyStress(curve(kind, progress), kind, parcel.demo.stressIndex, scenario.scores.water);
  return { parcelId: parcel.id, crop, kind, stage: stageFor(kind, progress), progress, source: "scenario", ...look };
}

/** What a parcel looks like when the user mock-planted a crop on it (calendar screen). */
export function plantingCropState(assignment: CropAssignment, monthIndex: number, parcel: Pick<TwinParcel, "id" | "demo">): ParcelCropState {
  const { kind, durationMonths } = profileForCrop(assignment.crop);
  const since = monthIndex - assignment.sowMonthIndex;
  const base = { parcelId: parcel.id, crop: assignment.crop, kind, source: "mock-planting" as const };
  if (since < 0) return { ...base, stage: "awaiting", progress: 0, ...curve("bare", 0) };
  if (since >= durationMonths) return { ...base, stage: "stubble", progress: 1, cover: 0.06, height: 0.3, maturity: 1, hue: 0 };
  const progress = clamp01((since + 0.5) / durationMonths);
  const look = applyStress(curve(kind, progress), kind, parcel.demo.stressIndex, 50);
  return { ...base, stage: stageFor(kind, progress), progress, ...look };
}

/** Scenario x month x parcel, with the user's mock plantings overriding the scenario on their parcels. */
export function playbackFor(
  scenario: RotationScenario | undefined,
  monthIndex: number,
  parcels: TwinParcel[],
  assignments: Record<string, CropAssignment>,
): ParcelCropState[] {
  return parcels.map((parcel) => {
    const planted = assignments[parcel.id];
    if (planted) return plantingCropState(planted, monthIndex, parcel);
    if (scenario) return scenarioCropState(scenario, monthIndex, parcel);
    return { parcelId: parcel.id, crop: "Bare fallow", kind: "bare", stage: "bare", progress: 0, source: "scenario", ...curve("bare", 0) };
  });
}

/** Mean ground cover across parcels, 0-100. */
export function averageCoverPct(states: ParcelCropState[]) {
  if (states.length === 0) return 0;
  return Math.round((states.reduce((a, s) => a + s.cover, 0) / states.length) * 100);
}
