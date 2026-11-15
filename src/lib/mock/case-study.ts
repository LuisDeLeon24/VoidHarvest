import type { CaseStudy } from "@/types/case-study";

/**
 * Case Study: KNOWN FACTS ONLY.
 * Measurements, satellite-vs-ground comparison, gallery and findings stay
 * empty until a field visit produces real data. Do not add placeholder numbers.
 */
export const caseStudy: CaseStudy = {
  slug: "jocotenango-bad-voids",
  title: "Jocotenango, Sacatepéquez — Bad Voids",
  siteName: "Bad Voids",
  status: "planned",
  sectionStatus: {
    overview: "available",
    location: "planned",
    methodology: "planned",
    measurements: "pending_data",
    satelliteVsGround: "pending_data",
    gallery: "pending_data",
    findings: "pending_data",
  },
  visit: {
    plannedDate: "2026-11-15",
    status: "planned",
    note: "Field visit is planned. No data has been collected yet.",
  },
  overview:
    "This Case Study will compare what satellites suggest about soil moisture with what we measure on the ground at Bad Voids, in the municipality of Jocotenango, Sacatepéquez, Guatemala. It is a plan today: the visit has not happened, so there are no measurements, photos or findings to show.",
  knownFacts: [
    { label: "Municipality", value: "Jocotenango" },
    { label: "Department", value: "Sacatepéquez" },
    { label: "Country", value: "Guatemala" },
    { label: "Site", value: "Bad Voids" },
    { label: "Planned visit", value: "15 November 2026" },
    { label: "Measurements recorded", value: "None yet" },
  ],
  location: {
    precision: "municipality",
    municipality: "Jocotenango",
    department: "Sacatepéquez",
    country: "Guatemala",
    mapCenter: { lat: 14.5736, lng: -90.7439 },
    mapBbox: [-90.78, 14.55, -90.71, 14.6],
    parcelBounds: null,
    note: "Only the municipality is known. The parcel boundary will be added after the visit.",
  },
  methodology: {
    zones: 5,
    pointsPerZone: 5,
    totalPoints: 25,
    depths: ["surface", "30cm"],
    plannedReadings: 50,
    status: "planned",
    steps: [
      "Divide the site into 5 zones.",
      "Choose 5 sampling points in each zone (25 points in total).",
      "At every point, record soil moisture at the surface and at 30 cm.",
      "Note the time, weather and anything unusual about the point.",
      "Compare ground readings with satellite context for the same dates.",
    ],
  },
  measurements: [],
  satelliteVsGround: [],
  gallery: [],
  findings: [],
  provenance: {
    kind: "planned_source",
    label: "Planned",
    note: "Only planning facts are filled in. Nothing has been measured.",
    asOf: "2026-11-01",
  },
};
