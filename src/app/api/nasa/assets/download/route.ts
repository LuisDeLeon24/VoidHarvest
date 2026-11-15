import { connection } from "next/server";

import { ApiError } from "@/lib/nasa/http";
import { jsonFailure } from "@/lib/nasa/query";
import { resolveDatasetAsset } from "@/lib/nasa/cmr";

const MAX_ASSET_BYTES = 100 * 1024 * 1024;

/**
 * GET /api/nasa/assets/download?dataset=srtm&granuleId=G...&filename=...
 * Streams one CMR-listed science asset through the server. Earthdata token stays server-side.
 */
export async function GET(request: Request) {
  await connection();
  try {
    const params = new URL(request.url).searchParams;
    const datasetId = params.get("dataset") ?? "";
    const granuleId = params.get("granuleId") ?? "";
    const filename = params.get("filename") ?? "";
    const { asset } = await resolveDatasetAsset({ datasetId, granuleId, filename });

    const token = process.env.EARTHDATA_TOKEN;
    if (!token) {
      throw new ApiError(
        503,
        "EARTHDATA_AUTH_REQUIRED",
        "Set EARTHDATA_TOKEN in .env.local to download NASA science files.",
        "CMR discovery is public; downloading protected granules requires an Earthdata Login token.",
      );
    }

    let upstream: Response;
    try {
      upstream = await fetch(asset.url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(60_000),
        cache: "no-store",
        redirect: "follow",
      });
    } catch (error) {
      throw new ApiError(
        504,
        "EARTHDATA_TIMEOUT",
        "NASA Earthdata did not provide the file in time.",
        error instanceof Error ? error.message : undefined,
      );
    }

    if (!upstream.ok || !upstream.body) {
      const status = upstream.status === 401 || upstream.status === 403 ? 401 : 502;
      throw new ApiError(
        status,
        status === 401 ? "EARTHDATA_TOKEN_REJECTED" : "EARTHDATA_DOWNLOAD_FAILED",
        `NASA Earthdata responded with HTTP ${upstream.status}.`,
        status === 401 ? "Check that the Earthdata token is valid and has access to this archive." : undefined,
      );
    }

    const contentLength = Number(upstream.headers.get("content-length") ?? 0);
    if (contentLength > MAX_ASSET_BYTES) {
      throw new ApiError(413, "ASSET_TOO_LARGE", "This endpoint streams files up to 100 MB.");
    }

    return new Response(upstream.body, {
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Asset-Source": "NASA Earthdata",
      },
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
