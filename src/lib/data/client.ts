/**
 * Decision-platform data client.
 *
 * Environment, planting windows, farm elevation and rotation yields come from
 * the backend when NASA, GAEZ or AquaCrop answer. Zones, the case study,
 * explanations and risk copy stay on local data because no backend covers them.
 */

import { liveEnvObservations, liveFarmContext, livePlantingWindows, liveRotationScenarios } from "@/lib/data/live";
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
  return (await liveFarmContext()) ?? farmContext;
}

export async function getNasaSources(): Promise<NasaSource[]> {
  return nasaSources;
}

export async function getEnvObservations(): Promise<EnvObservation[]> {
  return (await liveEnvObservations()) ?? envObservations;
}

export async function getFieldZones(): Promise<FieldZone[]> {
  return fieldZones;
}

export async function getRotationScenarios(): Promise<RotationScenario[]> {
  return (await liveRotationScenarios()) ?? rotationScenarios;
}

export async function getRotationScenario(id: string): Promise<RotationScenario | null> {
  const scenarios = await getRotationScenarios();
  return scenarios.find((scenario) => scenario.id === id) ?? null;
}

export async function getPlantingWindows(): Promise<PlantingWindow[]> {
  return (await livePlantingWindows()) ?? plantingWindows;
}

export async function getExplanations(): Promise<Explanation[]> {
  return explanations;
}

export async function getRisksAndGaps(): Promise<RiskGap[]> {
  return risksAndGaps;
}

/** Ranking stays local. It uses live scenario scores when a model answered. */
export async function getScenarioRanking(order: PriorityOrder): Promise<RankingResult> {
  const scenarios = await getRotationScenarios();
  return rankScenarios(scenarios, prioritiesFromOrder(order));
}

export async function rankWithPriorities(priorities: FarmerPriorities): Promise<RankingResult> {
  const scenarios = await getRotationScenarios();
  return rankScenarios(scenarios, priorities);
}

export async function getCaseStudy(): Promise<CaseStudy> {
  return caseStudy;
}

