import type { RotationScenario } from "@/types/decision";
import { demo, modelSource } from "./provenance";

/**
 * Three demonstration rotation strategies over a 24-month window that starts
 * at the beginning of the rainy season (month 0 = May).
 * Names are demo labels. Nothing was simulated: results only show the shape
 * a crop-water model would return.
 */
export const rotationScenarios: RotationScenario[] = [
  {
    id: "current",
    kind: "current",
    name: "Current practice",
    tagline: "Maize every rainy season, bare soil in the dry season",
    summary:
      "Baseline to compare against. Familiar and low-cost, but leaves soil uncovered for half of each year on sloping ground.",
    timeline: [
      { id: "c1", period: "Year 1 · May–Nov", crop: "Maize", role: "Main crop", startMonth: 0, durationMonths: 6 },
      { id: "c2", period: "Year 1 · Nov–Apr", crop: "Bare fallow", role: "Bare soil", startMonth: 6, durationMonths: 6 },
      { id: "c3", period: "Year 2 · May–Nov", crop: "Maize", role: "Main crop", startMonth: 12, durationMonths: 6 },
      { id: "c4", period: "Year 2 · Nov–Apr", crop: "Bare fallow", role: "Bare soil", startMonth: 18, durationMonths: 6 },
    ],
    results: {
      yieldTHa: 3.1,
      biomassTHa: 7.4,
      irrigationMm: 40,
      rainfallUsedMm: 780,
      waterProductivityKgM3: 0.38,
      droughtStressDays: 14,
      peakCanopyCoverPct: 78,
      uncertainty: {
        level: "medium",
        low: 2.6,
        high: 3.6,
        note: "Range reflects rainfall variability between seasons.",
      },
      provenance: modelSource.provenance,
    },
    profitability: {
      revenueQHa: 21000,
      costQHa: 14500,
      netMarginQHa: 6500,
      breakEvenYieldTHa: 2.1,
      uncertainty: { level: "medium", note: "Prices and input costs are invented for the demonstration." },
    },
    sustainability: {
      soilHealthIndex: 34,
      soilCoverMonthsPerYear: 5,
      waterUseEfficiency: 38,
      erosionRisk: "high",
      uncertainty: { level: "medium", note: "Index is a placeholder until soil is sampled." },
    },
    scores: { water: 38, income: 90, soil: 34 },
    benefits: [
      "Lowest upfront cost and labour.",
      "Known management with no new skills to learn.",
      "Highest short-term margin in this demonstration.",
    ],
    risks: [
      "Bare soil in the dry season invites erosion on slopes.",
      "Soil organic matter tends to decline without cover or legumes.",
      "More days of crop water stress in dry spells.",
    ],
    evidence: [
      "Would be supported by SMAP moisture and ECOSTRESS stress compared across seasons.",
      "Ground check: soil moisture at surface and 30 cm in each zone.",
    ],
    missingData: ["Real yield history for the plot", "Soil organic matter", "Local rainfall record"],
    uncertainty: {
      level: "medium",
      note: "Baseline is the best understood option, but all numbers here are still a demonstration.",
    },
    provenance: demo("Invented baseline for the demonstration."),
  },
  {
    id: "soil-health",
    kind: "soil_health",
    name: "Soil Health rotation",
    tagline: "Maize and beans together, then an oat–vetch cover crop",
    summary:
      "Keeps living roots and residue on the soil year-round. Costs more at first and pays back through steadier yields and less erosion.",
    timeline: [
      { id: "s1", period: "Year 1 · May–Nov", crop: "Maize + climbing bean", role: "Main crops (intercrop)", startMonth: 0, durationMonths: 6 },
      { id: "s2", period: "Year 1 · Nov–Apr", crop: "Oat–vetch cover", role: "Soil cover", startMonth: 6, durationMonths: 6 },
      { id: "s3", period: "Year 2 · May–Nov", crop: "Maize (residue kept)", role: "Main crop", startMonth: 12, durationMonths: 6 },
      { id: "s4", period: "Year 2 · Nov–Apr", crop: "Oat–vetch cover", role: "Soil cover", startMonth: 18, durationMonths: 6 },
    ],
    results: {
      yieldTHa: 3.4,
      biomassTHa: 8.1,
      irrigationMm: 30,
      rainfallUsedMm: 800,
      waterProductivityKgM3: 0.41,
      droughtStressDays: 8,
      peakCanopyCoverPct: 84,
      uncertainty: {
        level: "medium",
        low: 2.9,
        high: 3.9,
        note: "Benefits build over several seasons, so year-2 values are less certain than year 1.",
      },
      provenance: modelSource.provenance,
    },
    profitability: {
      revenueQHa: 22200,
      costQHa: 17000,
      netMarginQHa: 5200,
      breakEvenYieldTHa: 2.5,
      uncertainty: { level: "low", note: "Extra seed and labour costs are rough guesses." },
    },
    sustainability: {
      soilHealthIndex: 88,
      soilCoverMonthsPerYear: 11,
      waterUseEfficiency: 62,
      erosionRisk: "low",
      uncertainty: { level: "medium", note: "Index is a placeholder until soil is sampled." },
    },
    scores: { water: 62, income: 58, soil: 92 },
    benefits: [
      "Soil is covered almost all year, which slows runoff and erosion.",
      "Beans and vetch add nitrogen and organic matter over time.",
      "Better water infiltration keeps more rain in the soil.",
    ],
    risks: [
      "Extra seed and labour in the first season.",
      "Cover crop needs enough late-season moisture to establish.",
      "Climbing beans can compete with maize if planted too densely.",
    ],
    evidence: [
      "Would be supported by HLS/MODIS greenness showing longer ground cover.",
      "Ground check: penetration resistance and moisture at 30 cm before and after.",
    ],
    missingData: ["Seed availability and price for oat–vetch", "Soil organic matter", "Labour availability"],
    uncertainty: {
      level: "medium",
      note: "Gains depend on seasons of management. A single visit cannot confirm them.",
    },
    provenance: demo("Invented strategy for the demonstration."),
  },
  {
    id: "water-resilience",
    kind: "water_resilience",
    name: "Water Resilience rotation",
    tagline: "Short-cycle crops, mulch and a second crop on stored moisture",
    summary:
      "Built around dry spells: earlier, shorter crops, thick mulch, and a post-rainy bean crop that uses residual moisture.",
    timeline: [
      { id: "w1", period: "Year 1 · May–Oct", crop: "Short-cycle maize", role: "Main crop", startMonth: 0, durationMonths: 5 },
      { id: "w2", period: "Year 1 · Oct–Jan", crop: "Common bean (residual moisture)", role: "Second crop", startMonth: 5, durationMonths: 3 },
      { id: "w3", period: "Year 1 · Jan–Apr", crop: "Mulched fallow", role: "Moisture saving", startMonth: 8, durationMonths: 4 },
      { id: "w4", period: "Year 2 · May–Oct", crop: "Short-cycle maize", role: "Main crop", startMonth: 12, durationMonths: 5 },
      { id: "w5", period: "Year 2 · Oct–Jan", crop: "Common bean (residual moisture)", role: "Second crop", startMonth: 17, durationMonths: 3 },
      { id: "w6", period: "Year 2 · Jan–Apr", crop: "Mulched fallow", role: "Moisture saving", startMonth: 20, durationMonths: 4 },
    ],
    results: {
      yieldTHa: 3.3,
      biomassTHa: 7.6,
      irrigationMm: 15,
      rainfallUsedMm: 770,
      waterProductivityKgM3: 0.42,
      droughtStressDays: 4,
      peakCanopyCoverPct: 80,
      uncertainty: {
        level: "low",
        low: 2.4,
        high: 4.0,
        note: "Wide range: the second crop depends on how much moisture the soil retains after the rains.",
      },
      provenance: modelSource.provenance,
    },
    profitability: {
      revenueQHa: 20600,
      costQHa: 16100,
      netMarginQHa: 4500,
      breakEvenYieldTHa: 2.7,
      uncertainty: { level: "low", note: "Second-crop income is very uncertain." },
    },
    sustainability: {
      soilHealthIndex: 68,
      soilCoverMonthsPerYear: 9,
      waterUseEfficiency: 90,
      erosionRisk: "moderate",
      uncertainty: { level: "medium", note: "Index is a placeholder until soil is sampled." },
    },
    scores: { water: 90, income: 52, soil: 72 },
    benefits: [
      "Fewest days of crop water stress in this demonstration.",
      "Mulch cuts evaporation and keeps topsoil in place.",
      "Short cycles reduce exposure to late-season dry spells.",
    ],
    risks: [
      "Second crop can fail if residual moisture is lower than expected.",
      "Mulch needs a reliable source of residue.",
      "Short-cycle varieties may yield less in very wet years.",
    ],
    evidence: [
      "Would be supported by SMAP moisture decline rates after the last rains.",
      "Ground check: moisture at 30 cm at the end of the rainy season.",
    ],
    missingData: ["Variety seed access", "Mulch supply", "Soil water holding capacity at 30 cm"],
    uncertainty: {
      level: "low",
      note: "Most sensitive to rainfall timing. Treat as a hypothesis to test, not a forecast.",
    },
    provenance: demo("Invented strategy for the demonstration."),
  },
];
