import type { FarmContext } from "@/types/decision";
import { demo } from "./provenance";

/**
 * Illustrative smallholder farm used to demonstrate the decision platform.
 * It is NOT a real plot and is unrelated to the Case Study site.
 */
export const farmContext: FarmContext = {
  id: "demo-farm",
  name: "Highland milpa farm",
  isIllustrative: true,
  region: "Guatemalan highlands",
  country: "Guatemala",
  currentCrop: "Maize (rainfed)",
  soilNote: "Loam over volcanic ash, erosion-prone on slopes.",
  elevationM: 1520,
  meanSlopePct: 14,
  areaHa: 2.4,
  season: "Rainy season (May–October) then dry season",
  provenance: demo("Starter farm profile for the decision screens."),
};
