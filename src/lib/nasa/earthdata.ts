import { ApiError } from "./http";

const MAX_RASTER_BYTES = 100 * 1024 * 1024;

export function requireEarthdataToken(): string {
  const token = process.env.EARTHDATA_TOKEN?.trim();
  if (!token) {
    throw new ApiError(
      503,
      "EARTHDATA_AUTH_REQUIRED",
      "Set EARTHDATA_TOKEN in .env.local to retrieve NASA science data.",
      "Metadata search is public; scientific file access requires an Earthdata Login token.",
    );
  }
  return token;
}

export function assertNasaAssetUrl(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new ApiError(502, "INVALID_NASA_ASSET_URL", "CMR returned an invalid file URL.");
  }
  if (url.protocol !== "https:" || !url.hostname.endsWith(".nasa.gov")) {
    throw new ApiError(502, "UNTRUSTED_NASA_ASSET_URL", "CMR returned a file outside NASA Earthdata.");
  }
  return url;
}

export async function fetchEarthdataBytes(url: string, token: string): Promise<ArrayBuffer> {
  const safeUrl = assertNasaAssetUrl(url);
  let response: Response;
  try {
    response = await fetch(safeUrl, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new ApiError(
      504,
      "EARTHDATA_TIMEOUT",
      "NASA Earthdata did not provide the file in time.",
      error instanceof Error ? error.message : undefined,
    );
  }

  if (!response.ok) {
    const authFailure = response.status === 401 || response.status === 403;
    throw new ApiError(
      authFailure ? 401 : 502,
      authFailure ? "EARTHDATA_TOKEN_REJECTED" : "EARTHDATA_DOWNLOAD_FAILED",
      `NASA Earthdata responded with HTTP ${response.status}.`,
      authFailure ? "Check the token and confirm Earthdata access to this archive." : undefined,
    );
  }

  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > MAX_RASTER_BYTES) {
    throw new ApiError(413, "ASSET_TOO_LARGE", "This endpoint processes science files up to 100 MB.");
  }
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > MAX_RASTER_BYTES) {
    throw new ApiError(413, "ASSET_TOO_LARGE", "This endpoint processes science files up to 100 MB.");
  }
  return bytes;
}
