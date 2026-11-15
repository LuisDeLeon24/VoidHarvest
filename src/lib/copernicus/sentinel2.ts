import { ApiError } from "@/lib/nasa/http";

const STAC_SEARCH = "https://stac.dataspace.copernicus.eu/v1/search";

export type Sentinel2Item = {
  id: string;
  collection: string;
  datetime: string | null;
  cloudCoverPct: number | null;
  platform: string | null;
  assets: Record<string, { href: string; type?: string; title?: string }>;
};

export async function searchSentinel2(args: {
  lat: number;
  lon: number;
  start: string;
  end: string;
  limit: number;
  maxCloud: number;
}): Promise<Sentinel2Item[]> {
  let response: Response;
  try {
    response = await fetch(STAC_SEARCH, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/geo+json" },
      body: JSON.stringify({
        collections: ["sentinel-2-l2a"],
        intersects: { type: "Point", coordinates: [args.lon, args.lat] },
        datetime: `${args.start}T00:00:00Z/${args.end}T23:59:59Z`,
        limit: args.limit,
        query: { "eo:cloud_cover": { lte: args.maxCloud } },
      }),
      signal: AbortSignal.timeout(25_000),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(504, "UPSTREAM_TIMEOUT", "Copernicus STAC did not answer in time.");
  }
  const body = await response.text();
  if (!response.ok) {
    throw new ApiError(502, "UPSTREAM_ERROR", `Copernicus STAC responded with HTTP ${response.status}.`, body.slice(0, 300));
  }
  let json: { features?: Array<Record<string, unknown>> };
  try {
    json = JSON.parse(body) as typeof json;
  } catch {
    throw new ApiError(502, "UPSTREAM_NOT_JSON", "Copernicus STAC returned invalid JSON.");
  }
  return (json.features ?? []).map((feature) => {
    const properties = feature.properties as Record<string, unknown> | undefined;
    const rawAssets = feature.assets as Record<string, Record<string, unknown>> | undefined;
    const assets = Object.fromEntries(
      Object.entries(rawAssets ?? {}).flatMap(([key, asset]) =>
        typeof asset.href === "string"
          ? [[key, { href: asset.href, type: typeof asset.type === "string" ? asset.type : undefined, title: typeof asset.title === "string" ? asset.title : undefined }]]
          : [],
      ),
    );
    return {
      id: String(feature.id ?? ""),
      collection: String(feature.collection ?? "sentinel-2-l2a"),
      datetime: typeof properties?.datetime === "string" ? properties.datetime : null,
      cloudCoverPct: typeof properties?.["eo:cloud_cover"] === "number" ? properties["eo:cloud_cover"] as number : null,
      platform: typeof properties?.platform === "string" ? properties.platform : null,
      assets,
    };
  });
}
