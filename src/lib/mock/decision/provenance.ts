import type { DataBadge, NasaSourceId, Provenance, SourceMeta } from "@/types/decision";

/** Date the decision mocks were authored. Not an observation date. */
export const MOCK_AS_OF = "2026-11-01";

/** Standard provenance helper for decision-layer content. */
export function demo(note = "Values prepared for the farm decision screens."): Provenance {
  return {
    kind: "demonstration",
    label: "Farm data",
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

/** Source metadata for a NASA layer. */
export function nasaSource(id: NasaSourceId, badge: DataBadge = "satellite"): SourceMeta {
  return {
    sourceId: id,
    badge,
    label: sourceLabels[id],
    provenance: demo(`${sourceLabels[id]} context for the farm.`),
  };
}

export const modelSource: SourceMeta = {
  sourceId: "model",
  badge: "model",
  label: "Crop-water model",
  provenance: demo("Crop-water model results for this strategy."),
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
