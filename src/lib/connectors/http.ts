import { get as httpsGet } from "node:https";

/** Minimal fetch helpers shared by every connector. */

export class HttpError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export interface FetchOptions {
  timeoutMs?: number;
  headers?: Record<string, string>;
}

async function request(
  url: string,
  options: FetchOptions,
): Promise<Response> {
  const { timeoutMs = 30_000, headers } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { headers, signal: controller.signal });
    if (!response.ok) {
      throw new HttpError(
        `Request failed with status ${response.status}`,
        response.status,
      );
    }
    return response;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new HttpError(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson<T>(
  url: string,
  options: FetchOptions = {},
): Promise<T> {
  const response = await request(url, options);
  return (await response.json()) as T;
}

export async function fetchText(
  url: string,
  options: FetchOptions = {},
): Promise<string> {
  const response = await request(url, options);
  return response.text();
}

/**
 * Downloads text but stops after `maxBytes`, so large public files can be
 * previewed without buffering the whole payload in memory.
 */
export async function fetchTextLimited(
  url: string,
  maxBytes = 512 * 1024,
  options: FetchOptions = {},
): Promise<string> {
  const { timeoutMs = 30_000, headers } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { headers, signal: controller.signal });
    if (!response.ok) {
      throw new HttpError(
        `Request failed with status ${response.status}`,
        response.status,
      );
    }
    if (!response.body) return await response.text();

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      const remaining = maxBytes - total;
      const chunk =
        value.byteLength > remaining ? value.slice(0, remaining) : value;
      chunks.push(chunk);
      total += chunk.byteLength;

      if (chunk.byteLength < value.byteLength) {
        await reader.cancel().catch(() => undefined);
        break;
      }
    }

    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(merged);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new HttpError(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * HTTPS GET that tolerates servers with an incomplete certificate chain.
 * Some Guatemalan government geoservers (e.g. IDEG/SEGEPLAN) do not send the
 * intermediate certificate, which makes Node's fetch fail with
 * UNABLE_TO_VERIFY_LEAF_SIGNATURE. This is server-side only.
 */
function insecureRequest(
  url: string,
  options: FetchOptions,
): Promise<string> {
  const { timeoutMs = 30_000, headers } = options;
  return new Promise((resolve, reject) => {
    const req = httpsGet(url, { rejectUnauthorized: false, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => {
        const status = res.statusCode ?? 0;
        if (status >= 400) {
          reject(new HttpError(`Request failed with status ${status}`, status));
          return;
        }
        resolve(Buffer.concat(chunks).toString("utf8"));
      });
    });

    req.setTimeout(timeoutMs, () => {
      req.destroy(new HttpError(`Request timed out after ${timeoutMs}ms`));
    });
    req.on("error", reject);
  });
}

export function fetchTextInsecure(
  url: string,
  options: FetchOptions = {},
): Promise<string> {
  return insecureRequest(url, options);
}

export async function fetchJsonInsecure<T>(
  url: string,
  options: FetchOptions = {},
): Promise<T> {
  const body = await insecureRequest(url, options);
  return JSON.parse(body) as T;
}
