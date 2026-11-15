/**
 * Replaceable data client.
 *
 * Every screen reads data through these async getters. Today they resolve typed
 * local mocks (all provenance.kind = "demonstration"). To connect a backend,
 * change the bodies to `fetch(...)` calls that return the same types from
 * `@/types/decision` and `@/types/case-study`. No component needs to change.
 *
 * Do not import `@/lib/mock/*` from components. Go through this file.
 */

import { rankScenarios, prioritiesFromOrder } from "@/lib/demo/rankScenarios";
import { caseStudy } from "@/lib/mock/case-study";
import {
  envObservations,
  explanations,
  farmContext,
  fieldZones,
  nasaSources,
  plantingWindows,
  risksAndGaps,
  rotationScenarios,
} from "@/lib/mock/decision";
import type { CaseStudy } from "@/types/case-study";
import type {
  EnvObservation,
  Explanation,
  FarmContext,
  FarmerPriorities,
  FieldZone,
  NasaSource,
  PlantingWindow,
  PriorityOrder,
  RankingResult,
  RiskGap,
  RotationScenario,
} from "@/types/decision";

export async function getFarmContext(): Promise<FarmContext> {
  return farmContext;
}

export async function getNasaSources(): Promise<NasaSource[]> {
  return nasaSources;
}

export async function getEnvObservations(): Promise<EnvObservation[]> {
  return envObservations;
}

export async function getFieldZones(): Promise<FieldZone[]> {
  return fieldZones;
}

export async function getRotationScenarios(): Promise<RotationScenario[]> {
  return rotationScenarios;
}

export async function getRotationScenario(id: string): Promise<RotationScenario | null> {
  return rotationScenarios.find((s) => s.id === id) ?? null;
}

export async function getPlantingWindows(): Promise<PlantingWindow[]> {
  return plantingWindows;
}

export async function getExplanations(): Promise<Explanation[]> {
  return explanations;
}

export async function getRisksAndGaps(): Promise<RiskGap[]> {
  return risksAndGaps;
}

/** Ranking is local and demonstrative today. A backend would compute it. */
export async function getScenarioRanking(order: PriorityOrder): Promise<RankingResult> {
  return rankScenarios(rotationScenarios, prioritiesFromOrder(order));
}

export async function rankWithPriorities(priorities: FarmerPriorities): Promise<RankingResult> {
  return rankScenarios(rotationScenarios, priorities);
}

export async function getCaseStudy(): Promise<CaseStudy> {
  return caseStudy;
}
