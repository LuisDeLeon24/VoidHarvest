import type { PlantingWindow, Suitability } from "@/types/decision";
import { demo } from "./provenance";

const B: Suitability = "best";
const G: Suitability = "good";
const R: Suitability = "risky";
const A: Suitability = "avoid";

/** Planting windows by month (Jan–Dec). Demonstration values only. */
export const plantingWindows: PlantingWindow[] = [
  {
    id: "win-maize",
    crop: "Maize (conventional)",
    scenarioId: "current",
    months: [A, A, R, R, B, B, G, A, A, A, A, A],
    bestWindow: "Mid-May to mid-June",
    rationale: "Sowing after the rains are established gives seedlings moisture without early-season waterlogging.",
    riskFlags: ["Planting in March–April depends on early rain that may not arrive", "Late planting shortens the grain-fill period"],
    uncertainty: { level: "medium", note: "Rain onset varies by several weeks between years." },
    provenance: demo(),
  },
  {
    id: "win-maize-bean",
    crop: "Maize + climbing bean",
    scenarioId: "soil-health",
    months: [A, A, R, G, B, B, G, A, A, A, A, A],
    bestWindow: "Mid-May to mid-June",
    rationale: "Beans should go in about two weeks after maize so they climb without shading young plants.",
    riskFlags: ["Dense bean sowing can compete with maize"],
    uncertainty: { level: "medium", note: "Intercrop timing needs local validation." },
    provenance: demo(),
  },
  {
    id: "win-oat-vetch",
    crop: "Oat–vetch cover crop",
    scenarioId: "soil-health",
    months: [A, A, A, A, A, R, R, G, B, B, G, A],
    bestWindow: "September to mid-October",
    rationale: "Sowing into still-moist soil after the main crop gives cover before the dry season.",
    riskFlags: ["Very late sowing may not establish before soils dry"],
    uncertainty: { level: "low", note: "Depends on late-season rain that is hard to predict." },
    provenance: demo(),
  },
  {
    id: "win-short-maize",
    crop: "Short-cycle maize",
    scenarioId: "water-resilience",
    months: [A, A, R, G, B, B, G, R, A, A, A, A],
    bestWindow: "May to early June",
    rationale: "A shorter cycle finishes before the dry spell that often follows in late summer.",
    riskFlags: ["Lower yield potential in very wet years"],
    uncertainty: { level: "medium", note: "Variety performance is not confirmed locally." },
    provenance: demo(),
  },
  {
    id: "win-bean-residual",
    crop: "Common bean (residual moisture)",
    scenarioId: "water-resilience",
    months: [R, A, A, A, A, A, R, G, B, B, G, R],
    bestWindow: "September to mid-October",
    rationale: "Planting right after the maize harvest uses moisture still stored in the soil.",
    riskFlags: ["Stored moisture at 30 cm is unmeasured", "Early frost risk at higher elevations"],
    uncertainty: { level: "low", note: "Needs a 30 cm moisture reading before committing." },
    provenance: demo(),
  },
];
