import { demo } from "@/lib/mock/decision/provenance";
import type {
  FarmerPriorities,
  PriorityKey,
  PriorityOrder,
  RankingResult,
  RotationScenario,
  ScenarioScore,
} from "@/types/decision";

/**
 * DEMO ranker: reorders scenarios from farmer priorities (Water / Income / Soil).
 *
 * It is a plain weighted sum over invented 0–100 suitability scores. It is NOT
 * a crop model, an optimisation or a forecast. A real backend ranker must return
 * the same `RankingResult` shape.
 */

export const priorityLabels: Record<PriorityKey, string> = {
  water: "Water conservation",
  income: "Farm income",
  soil: "Soil health",
};

export const priorityHints: Record<PriorityKey, string> = {
  water: "Fewer dry-spell days, better use of rain",
  income: "Higher margin over 24 months",
  soil: "Cover, organic matter, less erosion",
};

/**
 * Weight given to the 1st, 2nd and 3rd priority. Sums to 1.
 * Exported so the Compare UI can show how order becomes weights — do not change without updating that copy.
 */
export const rankWeights = [0.6, 0.25, 0.15] as const;

/** @deprecated Prefer the single drag-and-drop list on Compare. Kept for any leftover callers. */
export const priorityPresets: Array<{ id: string; label: string; order: PriorityOrder }> = [
  { id: "water-first", label: "Water first", order: ["water", "soil", "income"] },
  { id: "income-first", label: "Income first", order: ["income", "water", "soil"] },
  { id: "soil-first", label: "Soil first", order: ["soil", "water", "income"] },
];

export const defaultPriorityOrder: PriorityOrder = ["water", "soil", "income"];

export function prioritiesFromOrder(order: PriorityOrder): FarmerPriorities {
  const weights = { water: 0, income: 0, soil: 0 } satisfies Record<PriorityKey, number>;
  order.forEach((key, index) => {
    weights[key] = rankWeights[index];
  });
  return { order, weights };
}

/** Equal weights, used for the "balanced" overview. */
export function balancedPriorities(): FarmerPriorities {
  return {
    order: ["water", "soil", "income"],
    weights: { water: 1 / 3, income: 1 / 3, soil: 1 / 3 },
  };
}

function headline(scenario: RotationScenario, rank: number, priorities: FarmerPriorities): string {
  const first = priorities.order[0];
  const strongest = (Object.keys(scenario.scores) as PriorityKey[]).sort(
    (a, b) => scenario.scores[b] - scenario.scores[a],
  )[0];
  if (rank === 1) {
    return `Best match for "${priorityLabels[first]} first" in this demonstration. Strongest on ${priorityLabels[strongest].toLowerCase()}.`;
  }
  return `Ranks #${rank}. Strongest on ${priorityLabels[strongest].toLowerCase()}, behind on ${priorityLabels[first].toLowerCase()}.`;
}

export function rankScenarios(
  scenarios: RotationScenario[],
  priorities: FarmerPriorities,
): RankingResult {
  const scored = scenarios.map((scenario) => {
    const components = {
      water: scenario.scores.water * priorities.weights.water,
      income: scenario.scores.income * priorities.weights.income,
      soil: scenario.scores.soil * priorities.weights.soil,
    };
    const score = components.water + components.income + components.soil;
    return { scenario, components, score };
  });

  // Highest score first. Tie-break on id so ordering is stable.
  scored.sort((a, b) => b.score - a.score || a.scenario.id.localeCompare(b.scenario.id));

  const ranked: ScenarioScore[] = scored.map(({ scenario, components, score }, index) => ({
    scenarioId: scenario.id,
    rank: index + 1,
    score: Math.round(score * 10) / 10,
    components: {
      water: Math.round(components.water * 10) / 10,
      income: Math.round(components.income * 10) / 10,
      soil: Math.round(components.soil * 10) / 10,
    },
    headline: headline(scenario, index + 1, priorities),
  }));

  return {
    priorities,
    ranked,
    provenance: demo("Weighted sum of invented scores computed locally. Not a model result."),
  };
}
