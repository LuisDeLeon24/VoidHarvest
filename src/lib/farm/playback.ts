import { rotationScenarios } from "@/lib/mock/decision";
import type { RotationScenario } from "@/types/decision";

/**
 * Components import the (demo) rotation playback through here, not from `@/lib/mock/*` directly.
 * A backend that returns real cover over time would replace the source behind this single module.
 */
export * from "@/lib/mock/decision/rotationPlayback";

/** Scenarios the playback falls back to when a screen did not receive them as props. */
export const fallbackScenarios: RotationScenario[] = rotationScenarios;
