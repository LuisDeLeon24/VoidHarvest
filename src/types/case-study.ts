/**
 * Case Study contract. Only KNOWN FACTS are filled in; everything that needs a
 * field visit stays null / [] / "pending" until real data is recorded.
 */

import type { DataBadge, Provenance, SoilDepth } from "@/types/decision";

export type CaseStudyStatus = "planned" | "pending_data" | "available" | "validated";

export interface CaseStudySectionStatus {
  overview: CaseStudyStatus;
  location: CaseStudyStatus;
  methodology: CaseStudyStatus;
  measurements: CaseStudyStatus;
  satelliteVsGround: CaseStudyStatus;
  gallery: CaseStudyStatus;
  research: CaseStudyStatus;
  interview: CaseStudyStatus;
  findings: CaseStudyStatus;
}

export interface CaseStudyLocation {
  /** Only municipality-level precision is known. */
  precision: "municipality";
  municipality: string;
  department: string;
  country: string;
  /** Approximate centre of the municipal area, for map framing only. */
  mapCenter: { lat: number; lng: number };
  /** West, south, east, north — framing box, not a parcel. */
  mapBbox: [number, number, number, number];
  /** null until the team records the real parcel boundary. */
  parcelBounds: null;
  note: string;
}

export interface SamplingDesign {
  zones: number;
  pointsPerZone: number;
  totalPoints: number;
  depths: SoilDepth[];
  /** Plain description when the visit did not use the two planned depths. */
  depthNote?: string;
  plannedReadings: number;
  status: CaseStudyStatus;
  steps: string[];
}

export interface CaseMeasurement {
  id: string;
  zoneId: string;
  pointId: string;
  depth: SoilDepth;
  /** Shown instead of the surface / 30 cm label when the hole was different. */
  depthLabel?: string;
  variable: string;
  value: number | null;
  unit: string;
  recordedAt: string | null;
}

export interface SatelliteGroundRow {
  id: string;
  variable: string;
  satelliteValue: number | null;
  groundValue: number | null;
  unit: string;
  source: string;
  badge: DataBadge;
}

export interface GalleryItem {
  id: string;
  src: string;
  alt: string;
  caption: string;
  takenAt: string;
}

/** A note from building and applying the project. Not a hole reading. */
export interface ResearchNote {
  id: string;
  src: string;
  alt: string;
  caption: string;
  takenAt: string;
}

export interface CaseInterview {
  youtubeId: string;
  title: string;
  url: string;
}

export interface Finding {
  id: string;
  title: string;
  body: string;
  confidence: "low" | "medium" | "high";
}

export interface CaseStudy {
  slug: string;
  title: string;
  siteName: string;
  status: CaseStudyStatus;
  sectionStatus: CaseStudySectionStatus;
  visit: {
    plannedDate: string;
    status: CaseStudyStatus;
    note: string;
  };
  overview: string;
  knownFacts: Array<{ label: string; value: string }>;
  location: CaseStudyLocation;
  methodology: SamplingDesign;
  /** Empty until a visit happens. */
  measurements: CaseMeasurement[];
  satelliteVsGround: SatelliteGroundRow[];
  gallery: GalleryItem[];
  research: ResearchNote[];
  interview: CaseInterview;
  /** Empty until analysis exists. */
  findings: Finding[];
  provenance: Provenance;
}
