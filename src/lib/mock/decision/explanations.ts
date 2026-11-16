import type { Explanation, RiskGap } from "@/types/decision";
import { demo } from "./provenance";

export const explanations: Explanation[] = [
  {
    id: "exp-ranking",
    title: "Why the ranking changes with your priorities",
    body: "Each strategy gets a 0–100 score for water, income and soil. Your priority order sets how much each score counts. Put soil first and the cover-crop rotation rises. Put income first and current practice leads.",
    relatesTo: ["current", "soil-health", "water-resilience"],
    provenance: demo("Scores are invented. The weighting logic is real and runs in your browser."),
  },
  {
    id: "exp-satellite",
    title: "What satellites can and cannot tell you",
    body: "Satellites see the surface of a wide area. They do not see 30 cm into the soil or a single plot. That is why the plan pairs satellite context with a few local readings.",
    relatesTo: ["SMAP", "ECOSTRESS"],
    provenance: demo(),
  },
  {
    id: "exp-uncertainty",
    title: "How to read the uncertainty labels",
    body: "Low, medium and high describe how much to trust a number. A wide range or low confidence means: use this as a hint, then check in the field.",
    relatesTo: [],
    provenance: demo(),
  },
  {
    id: "exp-demo",
    title: "What 'Demo data' means here",
    body: "Everything on these screens is written by hand to show how the platform will look. Nothing was retrieved from NASA and nothing was measured on a farm.",
    relatesTo: [],
    provenance: demo(),
  },
];

export const risksAndGaps: RiskGap[] = [
  {
    id: "risk-erosion",
    kind: "risk",
    title: "Erosion on bare sloping ground",
    severity: "high",
    body: "Zones 1 and 2 have the steepest slopes. Heavy storms on uncovered soil can remove topsoil quickly.",
    nextStep: "Compare cover options on the Rotations page.",
  },
  {
    id: "risk-dry-spell",
    kind: "risk",
    title: "Dry spell after the rains",
    severity: "medium",
    body: "Soil moisture is falling week by week. A late dry spell would stress crops planted late.",
    nextStep: "Check the Planting Calendar for earlier windows.",
  },
  {
    id: "gap-30cm",
    kind: "data_gap",
    title: "No measurement at 30 cm",
    severity: "high",
    body: "Satellites do not see 30 cm into the soil. Root-zone values are modelled only.",
    nextStep: "Record moisture at 30 cm at each sampling point.",
  },
  {
    id: "gap-local",
    kind: "data_gap",
    title: "No local ground readings yet",
    severity: "high",
    body: "Every local value is pending. The Case Study field visit is designed to collect the first set.",
    nextStep: "Complete the planned field visit and record the readings.",
  },
  {
    id: "gap-history",
    kind: "data_gap",
    title: "No yield or rainfall history",
    severity: "medium",
    body: "Without past yields and a local rain record, results cannot be calibrated to this farm.",
    nextStep: "Add a few seasons of yield and rain notes.",
  },
];
