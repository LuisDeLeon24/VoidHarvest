import { connection } from "next/server";

import { ApiError } from "@/lib/nasa/http";
import { jsonFailure } from "@/lib/nasa/query";

const BASE_URL = process.env.AQUACROP_API_URL;
const TIMEOUT_MS = 120_000;
const PATH_SEGMENT = /^[A-Za-z0-9_-]+$/;

type RouteContext = { params: Promise<{ path?: string[] }> };

function upstreamUrl(path: string[], search: string): URL {
  if (!BASE_URL) {
    throw new ApiError(
      500,
      "AQUACROP_NOT_CONFIGURED",
      "AQUACROP_API_URL is not set.",
      "Add the AquaCrop API URL to .env.local (server-side only).",
    );
  }
  const segments = path.filter((segment) => segment.length > 0);
  for (const segment of segments) {
    if (!PATH_SEGMENT.test(segment)) {
      throw new ApiError(400, "INVALID_PATH", "The AquaCrop path contains invalid segments.");
    }
  }
  const url = new URL(`${BASE_URL.replace(/\/+$/, "")}/${segments.join("/")}`);
  url.search = search;
  return url;
}

function upstreamMessage(body: string, status: number): string {
  try {
    const parsed = JSON.parse(body) as { detail?: unknown };
    if (typeof parsed.detail === "string") return parsed.detail;
    if (Array.isArray(parsed.detail)) {
      return parsed.detail
        .map((entry) =>
          typeof entry === "object" && entry !== null && "msg" in entry
            ? String((entry as { msg: unknown }).msg)
            : JSON.stringify(entry),
        )
        .join("; ");
    }
  } catch {
    // Fall through to the generic message.
  }
  return `AquaCrop API responded with HTTP ${status}.`;
}

async function proxy(request: Request, context: RouteContext): Promise<Response> {
  await connection();
  const startedAt = performance.now();

  try {
    const { path = [] } = await context.params;
    const target = upstreamUrl(path, new URL(request.url).search);
    const method = request.method.toUpperCase();
    const body = method === "GET" || method === "HEAD" ? undefined : await request.text();

    let response: Response;
    try {
      response = await fetch(target, {
        method,
        headers: {
          Accept: "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (error) {
      throw new ApiError(
        504,
        "AQUACROP_TIMEOUT",
        "The AquaCrop API did not answer in time.",
        error instanceof Error ? error.message : undefined,
      );
    }

    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(
        response.status,
        "AQUACROP_ERROR",
        upstreamMessage(text, response.status),
      );
    }

    const data = text ? (JSON.parse(text) as unknown) : null;
    return Response.json(
      {
        ok: true,
        meta: { generatedAt: new Date().toISOString(), elapsedMs: Math.round(performance.now() - startedAt) },
        data,
      },
      {
        headers: {
          "Cache-Control": method === "GET" ? "public, s-maxage=300, stale-while-revalidate=3600" : "no-store",
        },
      },
    );
  } catch (error) {
    return jsonFailure(error);
  }
}

export const GET = proxy;
export const POST = proxy;
