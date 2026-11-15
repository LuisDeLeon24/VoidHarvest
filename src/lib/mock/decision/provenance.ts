import type { DataBadge, NasaSourceId, Provenance, SourceMeta } from "@/types/decision";

/** Date the demonstration mocks were authored. Not an observation date. */
export const MOCK_AS_OF = "2026-11-01";

/** Standard demonstration provenance. Every mock in this folder uses it. */
export function demo(note = "Illustrative values written for UI design. Not an observation."): Provenance {
  return {
    kind: "demonstration",
    label: "Demo data",
    note,
    asOf: MOCK_AS_OF,
  };
}

const sourceLabels: Record<NasaSourceId, string> = {
  SMAP: "NASA SMAP",
  GPM: "NASA GPM IMERG",
  POWER: "NASA POWER",
  HLS_MODIS: "NASA HLS / MODIS",
  ECOSTRESS: "NASA ECOSTRESS",
  SRTM: "NASA SRTM",
};

/** Source metadata for a NASA layer: planned source, demonstration values. */
export function nasaSource(id: NasaSourceId, badge: DataBadge = "satellite"): SourceMeta {
  return {
    sourceId: id,
    badge,
    label: `${sourceLabels[id]} (planned source)`,
    provenance: demo(`Planned source: ${sourceLabels[id]}. No data has been retrieved; values are a demonstration.`),
  };
}

export const modelSource: SourceMeta = {
  sourceId: "model",
  badge: "model",
  label: "Crop-water model (planned)",
  provenance: demo("No model was run. Values illustrate the shape of future model output."),
};

export const localSourcePending: SourceMeta = {
  sourceId: "local",
  badge: "pending",
  label: "Local measurement (pending)",
  provenance: {
    kind: "field_measurement",
    label: "Pending",
    note: "Awaiting field visit. No local value exists yet.",
    asOf: MOCK_AS_OF,
  },
};
