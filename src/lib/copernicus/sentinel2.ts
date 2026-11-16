import { ApiError } from "@/lib/nasa/http";

const STAC_SEARCH = "https://stac.dataspace.copernicus.eu/v1/search";
const SENTINELHUB_TOKEN_URL = "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token";
const SENTINELHUB_STATS_URL = "https://sh.dataspace.copernicus.eu/statistics/v1";

export type Sentinel2Item = {
  id: string;
  collection: string;
  datetime: string | null;
  cloudCoverPct: number | null;
  platform: string | null;
  assets: Record<string, { href: string; type?: string; title?: string }>;
};

export type Sentinel2NdviResult = {
  interval: { from: string; to: string };
  ndvi: { mean: number | null; min: number | null; max: number | null; stDev: number | null; sampleCount: number; noDataCount: number };
};

async function requestJson(url: string, init: RequestInit, provider: string) {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000), cache: "no-store" });
  } catch {
    throw new ApiError(504, "UPSTREAM_TIMEOUT", `${provider} did not answer in time.`);
  }
  const body = await response.text();
  if (!response.ok) {
    throw new ApiError(response.status === 401 || response.status === 403 ? 502 : 502, "UPSTREAM_ERROR", `${provider} responded with HTTP ${response.status}.`, body.slice(0, 400));
  }
  try { return JSON.parse(body) as Record<string, unknown>; }
  catch { throw new ApiError(502, "UPSTREAM_NOT_JSON", `${provider} returned invalid JSON.`, body.slice(0, 300)); }
}

/** Gets point-scale Sentinel-2 NDVI statistics using the Copernicus Statistical API. */
export async function calculateSentinel2Ndvi(args: {
  lat: number;
  lon: number;
  start: string;
  end: string;
  maxCloud: number;
}): Promise<Sentinel2NdviResult[]> {
  const clientId = process.env.SENTINELHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.SENTINELHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new ApiError(503, "SENTINELHUB_CREDENTIALS_REQUIRED", "Set SENTINELHUB_CLIENT_ID and SENTINELHUB_CLIENT_SECRET to calculate Sentinel-2 NDVI.", "Create an OAuth client in the Copernicus Data Space Sentinel Hub dashboard. The public STAC search does not require credentials.");
  }

  const tokenBody = new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret });
  const token = await requestJson(SENTINELHUB_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: tokenBody,
  }, "Copernicus authentication");
  if (typeof token.access_token !== "string") throw new ApiError(502, "SENTINELHUB_AUTH_FAILED", "Copernicus authentication did not return an access token.");

  // Build a 10 m pixel-sized metric bbox around the point. Stats API expects
  // resolution in the units of its CRS, so geographic degrees are unsuitable.
  const earthRadiusM = 6_378_137;
  const latitudeRad = args.lat * Math.PI / 180;
  const x = earthRadiusM * args.lon * Math.PI / 180;
  const clampedLatitude = Math.max(-85.05112878, Math.min(85.05112878, args.lat));
  const y = earthRadiusM * Math.log(Math.tan(Math.PI / 4 + clampedLatitude * Math.PI / 360));
  const halfPixelM = 5 / Math.max(Math.cos(latitudeRad), 0.01);
  const evalscript = `//VERSION=3\nfunction setup(){return {input:[{bands:["B04","B08","SCL","dataMask"]}],output:[{id:"data",bands:1,sampleType:"FLOAT32"},{id:"dataMask",bands:1}]};}\nfunction evaluatePixel(s){const sum=s.B08+s.B04;const ndvi=sum===0?-9999:(s.B08-s.B04)/sum;const valid=s.dataMask===1 && s.SCL!==0 && s.SCL!==1 && s.SCL!==3 && s.SCL!==6 && s.SCL!==8 && s.SCL!==9 && s.SCL!==10 && s.SCL!==11 && sum!==0;return {data:[ndvi],dataMask:[valid?1:0]};}`;
  const stats = await requestJson(SENTINELHUB_STATS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${token.access_token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      input: {
        bounds: { bbox: [x - halfPixelM, y - halfPixelM, x + halfPixelM, y + halfPixelM], properties: { crs: "http://www.opengis.net/def/crs/EPSG/0/3857" } },
        data: [{ type: "sentinel-2-l2a", dataFilter: { maxCloudCoverage: args.maxCloud, mosaickingOrder: "leastCC" } }],
      },
      aggregation: {
        timeRange: { from: `${args.start}T00:00:00Z`, to: `${args.end}T23:59:59Z` },
        aggregationInterval: { of: "P10D" },
        lastIntervalBehavior: "SHORTEN",
        resx: 10,
        resy: 10,
        evalscript,
      },
    }),
  }, "Copernicus Sentinel Hub Statistical API");

  const data = Array.isArray(stats.data) ? stats.data as Array<Record<string, unknown>> : [];
  return data.map((entry) => {
    const interval = entry.interval as { from?: unknown; to?: unknown } | undefined;
    const outputs = entry.outputs as Record<string, unknown> | undefined;
    const output = outputs?.data as { bands?: Record<string, { stats?: Record<string, unknown> }> } | undefined;
    const statsMap = output?.bands?.B0?.stats ?? Object.values(output?.bands ?? {})[0]?.stats ?? {};
    const numberOrNull = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;
    return {
      interval: { from: typeof interval?.from === "string" ? interval.from : "", to: typeof interval?.to === "string" ? interval.to : "" },
      ndvi: {
        mean: numberOrNull(statsMap.mean), min: numberOrNull(statsMap.min), max: numberOrNull(statsMap.max), stDev: numberOrNull(statsMap.stDev),
        sampleCount: typeof statsMap.sampleCount === "number" ? statsMap.sampleCount : 0,
        noDataCount: typeof statsMap.noDataCount === "number" ? statsMap.noDataCount : 0,
      },
    };
  });
}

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
