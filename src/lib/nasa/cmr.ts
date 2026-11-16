import { cacheLife } from "next/cache";

import type {
  CatalogResult,
  DatasetAvailability,
  DatasetGranule,
} from "@/types/nasa";

import { NASA_DATASETS, type DatasetDefinition } from "./config";
import { ApiError, fetchJsonWithMeta } from "./http";

const BASE_URL = "https://cmr.earthdata.nasa.gov/search/granules.json";
const SOURCE = "NASA CMR";

type CmrLink = { rel?: string; href?: string; title?: string };

type CmrEntry = {
  id?: string;
  title?: string;
  time_start?: string;
  time_end?: string;
  granule_size?: string;
  cloud_cover?: string | number;
  links?: CmrLink[];
};

type CmrRaw = { feed?: { entry?: CmrEntry[] } };

const METADATA_SUFFIX = /\.(iso\.xml|xml|qa|png|jpe?g|gif)$/i;
const DATA_SUFFIX = /\.(h5|hdf5|nc|nc4|tif|tiff|zip)$/i;

function setSpatialFilter(url: URL, dataset: DatasetDefinition, lat: number, lon: number): void {
  // GEDI is a sparse lidar swath product. A CMR point filter is more useful
  // than returning every orbit whose very large granule polygon overlaps a box.
  if (dataset.mission === "GEDI") {
    url.searchParams.set("point", `${lon},${lat}`);
    return;
  }

  const padding = 0.05;
  url.searchParams.set(
    "bounding_box",
    [lon - padding, lat - padding, lon + padding, lat + padding]
      .map((value) => value.toFixed(4))
      .join(","),
  );
}

export type DataAsset = {
  filename: string;
  url: string;
  format: string;
  datasetId?: string;
  granuleId?: string;
  downloadPath?: string;
};

export type GranuleAssets = DatasetAvailability & {
  assets: DataAsset[];
};

function pickDownloadUrl(links: CmrLink[]): string | null {
  const https = links.filter(
    (link): link is CmrLink & { href: string } =>
      typeof link.href === "string" && link.href.startsWith("https://"),
  );

  const dataLink = https.find(
    (link) => (link.rel ?? "").includes("data#") && !METADATA_SUFFIX.test(link.href),
  );
  const fallback = https.find((link) => !METADATA_SUFFIX.test(link.href));

  return dataLink?.href ?? fallback?.href ?? null;
}

function toGranule(entry: CmrEntry): DatasetGranule {
  const size = Number(entry.granule_size);

  return {
    cmrId: entry.id,
    title: entry.title ?? "untitled granule",
    start: entry.time_start ?? "",
    end: entry.time_end ?? "",
    cloudCoverPct: Number.isFinite(Number(entry.cloud_cover)) ? Number(entry.cloud_cover) : null,
    sizeMb: Number.isFinite(size) ? Math.round(size * 10) / 10 : null,
    downloadUrl: pickDownloadUrl(entry.links ?? []),
  };
}

function toDataAssets(links: CmrLink[]): DataAsset[] {
  const assets = links.flatMap((link) => {
    if (!link.href || !link.href.startsWith("https://")) return [];
    let url: URL;
    try {
      url = new URL(link.href);
    } catch {
      return [];
    }
    const filename = decodeURIComponent(url.pathname.split("/").at(-1) ?? "");
    if (!DATA_SUFFIX.test(filename) || METADATA_SUFFIX.test(filename)) return [];
    return [{ filename, url: url.toString(), format: filename.split(".").at(-1)?.toLowerCase() ?? "unknown" }];
  });
  return [...new Map(assets.map((asset) => [asset.filename, asset])).values()];
}

/** Search CMR for data files covering a point and time window. */
export async function searchDatasetAssets(args: {
  datasetId: string;
  lat: number;
  lon: number;
  startIso?: string;
  endIso?: string;
  limit?: number;
}): Promise<GranuleAssets> {
  const dataset = findDataset(args.datasetId);
  const { lat, lon } = args;
  const url = new URL(BASE_URL);
  url.searchParams.set("short_name", dataset.shortName);
  if (dataset.version) url.searchParams.set("version", dataset.version);
  setSpatialFilter(url, dataset, lat, lon);
  if (dataset.shortName !== "SRTMGL1" && args.startIso && args.endIso) {
    url.searchParams.set("temporal", `${args.startIso},${args.endIso}`);
  }
  url.searchParams.set("page_size", String(args.limit ?? 3));
  url.searchParams.set("sort_key", "-start_date");

  const { data, headers } = await fetchJsonWithMeta<CmrRaw>(url, SOURCE);
  const entries = data.feed?.entry ?? [];
  const granuleCount = Number(headers.get("cmr-hits") ?? entries.length);

  return {
    id: dataset.id,
    shortName: dataset.shortName,
    label: dataset.label,
    mission: dataset.mission,
    resolution: dataset.resolution,
    variables: dataset.variables,
    requiresAuth: dataset.requiresAuth,
    note: dataset.note,
    available: granuleCount > 0,
    granuleCount,
    assets: entries.flatMap((entry) =>
      toDataAssets(entry.links ?? []).map((asset) => ({
        ...asset,
        datasetId: dataset.id,
        granuleId: entry.id,
        downloadPath: entry.id
          ? `/api/nasa/assets/download?dataset=${encodeURIComponent(dataset.id)}&granuleId=${encodeURIComponent(entry.id)}&filename=${encodeURIComponent(asset.filename)}`
          : undefined,
      })),
    ),
    granules: entries.map(toGranule),
  };
}

/** Resolve one data file only after checking it belongs to an allowed CMR product. */
export async function resolveDatasetAsset(args: {
  datasetId: string;
  granuleId: string;
  filename: string;
}): Promise<{ asset: DataAsset; dataset: DatasetDefinition }> {
  const dataset = findDataset(args.datasetId);
  if (!/^G\d+-[A-Z0-9_]+$/i.test(args.granuleId)) {
    throw new ApiError(400, "INVALID_GRANULE_ID", "Provide a NASA CMR granule id.");
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,240}$/.test(args.filename)) {
    throw new ApiError(400, "INVALID_ASSET_NAME", "Provide a filename, not a path.");
  }

  const url = new URL(BASE_URL);
  url.searchParams.set("concept_id", args.granuleId);
  url.searchParams.set("short_name", dataset.shortName);
  if (dataset.version) url.searchParams.set("version", dataset.version);
  url.searchParams.set("page_size", "1");
  const { data } = await fetchJsonWithMeta<CmrRaw>(url, SOURCE);
  const entry = data.feed?.entry?.[0];
  if (!entry) {
    throw new ApiError(404, "GRANULE_NOT_FOUND", "The granule was not found for this dataset.");
  }
  const asset = toDataAssets(entry.links ?? []).find((candidate) => candidate.filename === args.filename);
  if (!asset) {
    throw new ApiError(404, "ASSET_NOT_FOUND", "That data file is not listed for this granule.");
  }
  return { asset, dataset };
}

function findDataset(datasetId: string): DatasetDefinition {
  const dataset = NASA_DATASETS.find((candidate) => candidate.id === datasetId);
  if (!dataset) {
    throw new ApiError(
      400,
      "UNKNOWN_DATASET",
      `Unknown dataset: ${datasetId}.`,
      `Available ids: ${NASA_DATASETS.map((entry) => entry.id).join(", ")}`,
    );
  }
  return dataset;
}

/**
 * Ask CMR which granules of a dataset intersect a small box around the field.
 * Metadata is public; downloading the granules themselves needs Earthdata Login.
 */
export async function searchDataset(args: {
  datasetId: string;
  lat: number;
  lon: number;
  startIso: string;
  endIso: string;
  limit?: number;
}): Promise<DatasetAvailability> {
  "use cache";
  cacheLife("hours");

  const dataset = findDataset(args.datasetId);
  const { lat, lon } = args;

  const url = new URL(BASE_URL);
  url.searchParams.set("short_name", dataset.shortName);
  if (dataset.version) url.searchParams.set("version", dataset.version);
  setSpatialFilter(url, dataset, lat, lon);
  url.searchParams.set("temporal", `${args.startIso},${args.endIso}`);
  url.searchParams.set("page_size", String(args.limit ?? 3));
  url.searchParams.set("sort_key", "-start_date");

  const { data, headers } = await fetchJsonWithMeta<CmrRaw>(url, SOURCE);
  const granuleCount = Number(headers.get("cmr-hits") ?? 0);

  return {
    id: dataset.id,
    shortName: dataset.shortName,
    label: dataset.label,
    mission: dataset.mission,
    resolution: dataset.resolution,
    variables: dataset.variables,
    requiresAuth: dataset.requiresAuth,
    note: dataset.note,
    available: granuleCount > 0,
    granuleCount,
    granules: (data.feed?.entry ?? []).map(toGranule),
  };
}

export async function getCatalog(args: {
  lat: number;
  lon: number;
  startIso: string;
  endIso: string;
  datasetIds?: string[];
  limit?: number;
}): Promise<CatalogResult> {
  "use cache";
  cacheLife("hours");

  const selected = args.datasetIds?.length
    ? args.datasetIds.map(findDataset)
    : NASA_DATASETS;

  const settled = await Promise.allSettled(
    selected.map((dataset) =>
      searchDataset({
        datasetId: dataset.id,
        lat: args.lat,
        lon: args.lon,
        startIso: args.startIso,
        endIso: args.endIso,
        limit: args.limit,
      }),
    ),
  );

  const datasets = selected.map((dataset, index) => {
    const result = settled[index];
    if (result.status === "fulfilled") return result.value;

    return {
      id: dataset.id,
      shortName: dataset.shortName,
      label: dataset.label,
      mission: dataset.mission,
      resolution: dataset.resolution,
      variables: dataset.variables,
      requiresAuth: dataset.requiresAuth,
      note: `CMR search failed: ${
        result.reason instanceof Error ? result.reason.message : "unknown error"
      }`,
      available: false,
      granuleCount: 0,
      granules: [],
    } satisfies DatasetAvailability;
  });

  return {
    window: { start: args.startIso, end: args.endIso },
    datasets,
  };
}
