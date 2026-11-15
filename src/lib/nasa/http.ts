/** HTTP helpers shared by the NASA adapters. */

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly hint?: string;

  constructor(status: number, code: string, message: string, hint?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.hint = hint;
  }
}

const USER_AGENT = "VoidHarvest/0.1 (NASA Space Apps Challenge)";

type FetchOptions = {
  timeoutMs?: number;
  accept?: string;
};

export type JsonWithMeta = { data: unknown; headers: Headers; status: number };

/**
 * Fetch JSON from an upstream provider, turning network and parsing failures
 * into ApiError so the route handlers can answer with a useful message instead
 * of a stack trace.
 */
export async function fetchJson<T>(
  url: URL | string,
  source: string,
  options: FetchOptions = {},
): Promise<T> {
  const { data } = await fetchJsonWithMeta<T>(url, source, options);
  return data;
}

export async function fetchJsonWithMeta<T>(
  url: URL | string,
  source: string,
  options: FetchOptions = {},
): Promise<{ data: T; headers: Headers; status: number }> {
  const { timeoutMs = 20_000, accept = "application/json" } = options;

  let response: Response;
  try {
    response = await fetch(url instanceof URL ? url.toString() : url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: accept, "User-Agent": USER_AGENT },
      cache: "no-store",
    });
  } catch (error) {
    throw new ApiError(
      504,
      "UPSTREAM_TIMEOUT",
      `${source} did not answer in time.`,
      error instanceof Error ? error.message : undefined,
    );
  }

  const body = await response.text();

  if (!response.ok) {
    throw new ApiError(
      response.status === 404 ? 404 : 502,
      "UPSTREAM_ERROR",
      `${source} responded with HTTP ${response.status}.`,
      body.slice(0, 400),
    );
  }

  try {
    return {
      data: JSON.parse(body) as T,
      headers: response.headers,
      status: response.status,
    };
  } catch {
    throw new ApiError(
      502,
      "UPSTREAM_NOT_JSON",
      `${source} returned a non-JSON payload.`,
      body.slice(0, 400),
    );
  }
}

/** Fetch a binary asset (used by the imagery proxy). */
export async function fetchBinary(
  url: URL | string,
  source: string,
  timeoutMs = 25_000,
): Promise<{ bytes: ArrayBuffer; contentType: string }> {
  let response: Response;
  try {
    response = await fetch(url instanceof URL ? url.toString() : url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "User-Agent": USER_AGENT },
      cache: "no-store",
    });
  } catch (error) {
    throw new ApiError(
      504,
      "UPSTREAM_TIMEOUT",
      `${source} did not answer in time.`,
      error instanceof Error ? error.message : undefined,
    );
  }

  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(
      502,
      "UPSTREAM_ERROR",
      `${source} responded with HTTP ${response.status}.`,
      body.slice(0, 300),
    );
  }

  return {
    bytes: await response.arrayBuffer(),
    contentType: response.headers.get("content-type") ?? "application/octet-stream",
  };
}
