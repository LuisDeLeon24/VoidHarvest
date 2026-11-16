import { connection } from "next/server";
import { inflateRawSync } from "node:zlib";

import { ApiError } from "@/lib/nasa/http";
import { DEMO_FIELD } from "@/lib/nasa/config";
import { jsonFailure, jsonSuccess, parseDate, readField } from "@/lib/nasa/query";

const ERA5_PROCESS = "reanalysis-era5-single-levels-timeseries";
const ERA5_API = `https://cds.climate.copernicus.eu/api/retrieve/v1/processes/${ERA5_PROCESS}`;
const CDS_API = "https://cds.climate.copernicus.eu/api/retrieve/v1";
const MAX_CSV_BYTES = 20 * 1024 * 1024;

type ProcessMetadata = { id: string; title: string; description: string; inputs?: Record<string, unknown> };

async function requestJson(url: string, token?: string, init?: RequestInit) {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}), ...(token ? { "PRIVATE-TOKEN": token } : {}), ...init?.headers },
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(504, "UPSTREAM_TIMEOUT", "Copernicus Climate Data Store did not answer in time.");
  }
  const body = await response.text();
  if (!response.ok) {
    const authFailure = response.status === 401 || response.status === 403;
    throw new ApiError(502, authFailure ? "CDS_AUTH_FAILED" : "UPSTREAM_ERROR", `Copernicus CDS responded with HTTP ${response.status}.`, body.slice(0, 400));
  }
  try { return JSON.parse(body) as Record<string, unknown>; }
  catch { throw new ApiError(502, "UPSTREAM_NOT_JSON", "Copernicus CDS returned invalid JSON.", body.slice(0, 300)); }
}

function csvCells(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"' && quoted && line[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { cells.push(cell); cell = ""; }
    else cell += char;
  }
  cells.push(cell);
  return cells;
}

function parseCdsCsv(csv: string) {
  const lines = csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) throw new ApiError(502, "CDS_EMPTY_RESULT", "ERA5 returned an empty time series.");
  const headers = csvCells(lines[0]).map((header) => header.trim());
  const normalizedHeaders = headers.map((header) => header.toLowerCase().replaceAll(" ", "_"));
  const timeIndex = normalizedHeaders.findIndex((header) => header.startsWith("valid_time") || header === "time" || header.startsWith("datetime") || header.startsWith("date"));
  if (timeIndex < 0) throw new ApiError(502, "CDS_INVALID_CSV", "ERA5 CSV does not include a recognizable time column.", headers.join(", "));
  const variableIndex = (names: string[]) => normalizedHeaders.findIndex((header) => names.some((name) => header.includes(name)));
  const indices = {
    temperature: variableIndex(["2m_temperature", "t2m"]),
    dewpoint: variableIndex(["2m_dewpoint_temperature", "d2m"]),
    precipitation: variableIndex(["total_precipitation", "tp"]),
    solarRadiation: variableIndex(["surface_solar_radiation_downwards", "ssrd"]),
  };
  const numeric = (cells: string[], index: number) => {
    if (index < 0) return null;
    const value = Number(cells[index]);
    return Number.isFinite(value) ? value : null;
  };
  const hourly = lines.slice(1).flatMap((line) => {
    const cells = csvCells(line);
    const rawTime = cells[timeIndex]?.trim();
    if (!rawTime) return [];
    const kelvinToCelsius = (value: number | null) => value === null ? null : Math.round((value > 150 ? value - 273.15 : value) * 100) / 100;
    const metersToMm = (value: number | null) => value === null ? null : Math.round(value * 1000 * 1000) / 1000;
    const joulesToMj = (value: number | null) => value === null ? null : Math.round(value / 1_000_000 * 1000) / 1000;
    return [{
      time: rawTime,
      temperatureC: kelvinToCelsius(numeric(cells, indices.temperature)),
      dewpointC: kelvinToCelsius(numeric(cells, indices.dewpoint)),
      precipitationMm: metersToMm(numeric(cells, indices.precipitation)),
      solarRadiationMjM2: joulesToMj(numeric(cells, indices.solarRadiation)),
    }];
  });
  if (!hourly.length) throw new ApiError(502, "CDS_EMPTY_RESULT", "ERA5 returned no hourly rows.");
  const days = new Map<string, { hours: number; temperatureSum: number; temperatureCount: number; precipitationSum: number; precipitationCount: number; solarSum: number; solarCount: number }>();
  for (const row of hourly) {
    const day = row.time.slice(0, 10);
    const summary = days.get(day) ?? { hours: 0, temperatureSum: 0, temperatureCount: 0, precipitationSum: 0, precipitationCount: 0, solarSum: 0, solarCount: 0 };
    summary.hours += 1;
    if (row.temperatureC !== null) { summary.temperatureSum += row.temperatureC; summary.temperatureCount += 1; }
    if (row.precipitationMm !== null) { summary.precipitationSum += row.precipitationMm; summary.precipitationCount += 1; }
    if (row.solarRadiationMjM2 !== null) { summary.solarSum += row.solarRadiationMjM2; summary.solarCount += 1; }
    days.set(day, summary);
  }
  const daily = Array.from(days, ([date, v]) => ({
    date,
    meanTemperatureC: v.temperatureCount ? Math.round(v.temperatureSum / v.temperatureCount * 100) / 100 : null,
    precipitationMm: v.precipitationCount ? Math.round(v.precipitationSum * 1000) / 1000 : null,
    solarRadiationMjM2: v.solarCount ? Math.round(v.solarSum * 1000) / 1000 : null,
    hours: v.hours,
  }));
  return { variables: headers, hourly, daily, recordCount: hourly.length };
}

function extractCdsCsv(bytes: Buffer): string {
  if (bytes.length < 4 || bytes.readUInt32LE(0) !== 0x04034b50) return bytes.toString("utf8");
  const minEocd = Math.max(0, bytes.length - 65_557);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= minEocd; offset -= 1) {
    if (bytes.readUInt32LE(offset) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0) throw new ApiError(502, "CDS_INVALID_ARCHIVE", "ERA5 returned a ZIP archive without a central directory.");
  const entries = bytes.readUInt16LE(eocd + 10);
  let cursor = bytes.readUInt32LE(eocd + 16);
  for (let entry = 0; entry < entries; entry += 1) {
    if (bytes.readUInt32LE(cursor) !== 0x02014b50) break;
    const method = bytes.readUInt16LE(cursor + 10);
    const compressedSize = bytes.readUInt32LE(cursor + 20);
    const filenameLength = bytes.readUInt16LE(cursor + 28);
    const extraLength = bytes.readUInt16LE(cursor + 30);
    const commentLength = bytes.readUInt16LE(cursor + 32);
    const localOffset = bytes.readUInt32LE(cursor + 42);
    const filename = bytes.subarray(cursor + 46, cursor + 46 + filenameLength).toString("utf8");
    if (filename.toLowerCase().endsWith(".csv")) {
      if (compressedSize > MAX_CSV_BYTES) throw new ApiError(413, "CDS_RESULT_TOO_LARGE", "ERA5 CSV result exceeds the 20 MB limit.");
      if (bytes.readUInt32LE(localOffset) !== 0x04034b50) throw new ApiError(502, "CDS_INVALID_ARCHIVE", "ERA5 ZIP entry has an invalid local header.");
      const localNameLength = bytes.readUInt16LE(localOffset + 26);
      const localExtraLength = bytes.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
      let file: Buffer;
      if (method === 0) file = compressed;
      else if (method === 8) file = inflateRawSync(compressed, { maxOutputLength: MAX_CSV_BYTES });
      else throw new ApiError(502, "CDS_UNSUPPORTED_COMPRESSION", `ERA5 ZIP uses unsupported compression method ${method}.`);
      if (file.length > MAX_CSV_BYTES) throw new ApiError(413, "CDS_RESULT_TOO_LARGE", "ERA5 CSV result exceeds the 20 MB limit.");
      return file.toString("utf8");
    }
    cursor += 46 + filenameLength + extraLength + commentLength;
  }
  throw new ApiError(502, "CDS_CSV_NOT_FOUND", "ERA5 ZIP archive did not contain a CSV file.");
}

function findResultUrls(value: unknown, found = new Set<string>()): string[] {
  if (Array.isArray(value)) { for (const item of value) findResultUrls(item, found); return [...found]; }
  if (typeof value !== "object" || value === null) return [...found];
  for (const [key, child] of Object.entries(value)) {
    if ((key === "href" || key === "url" || key === "output" || key === "download") && typeof child === "string") {
      try {
        const parsed = new URL(child);
        if (parsed.protocol === "https:" && (parsed.hostname.endsWith("copernicus.eu") || parsed.hostname.endsWith("ecmwf.int"))) found.add(parsed.toString());
      } catch { /* ignore non-URL result metadata */ }
    }
    findResultUrls(child, found);
  }
  return [...found];
}

async function downloadCsv(url: string, token: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { "PRIVATE-TOKEN": token, Accept: "text/csv, application/octet-stream, */*" }, signal: AbortSignal.timeout(60_000), cache: "no-store" });
  } catch { throw new ApiError(504, "CDS_RESULT_TIMEOUT", "ERA5 result download did not answer in time."); }
  if (!response.ok) throw new ApiError(502, "CDS_RESULT_DOWNLOAD_FAILED", `ERA5 result download responded with HTTP ${response.status}.`);
  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > MAX_CSV_BYTES) throw new ApiError(413, "CDS_RESULT_TOO_LARGE", "ERA5 CSV result exceeds the 20 MB limit.");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_CSV_BYTES) throw new ApiError(413, "CDS_RESULT_TOO_LARGE", "ERA5 result exceeds the 20 MB limit.");
  return extractCdsCsv(bytes);
}

async function requestResults(url: string, token: string): Promise<{ json?: Record<string, unknown>; csv?: string }> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { "PRIVATE-TOKEN": token, Accept: "application/json, text/csv, application/octet-stream" }, signal: AbortSignal.timeout(60_000), cache: "no-store" });
  } catch { throw new ApiError(504, "CDS_RESULT_TIMEOUT", "ERA5 results endpoint did not answer in time."); }
  if (!response.ok) throw new ApiError(502, "CDS_RESULT_FAILED", `ERA5 results endpoint responded with HTTP ${response.status}.`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_CSV_BYTES) throw new ApiError(413, "CDS_RESULT_TOO_LARGE", "ERA5 result exceeds the 20 MB limit.");
  const body = bytes.toString("utf8");
  try {
    const json = JSON.parse(body) as Record<string, unknown>;
    return { json };
  } catch {
    return { csv: extractCdsCsv(bytes) };
  }
}

async function jobWithResults(jobId: string, token: string) {
  const job = await requestJson(`${CDS_API}/jobs/${encodeURIComponent(jobId)}`, token);
  const status = String(job.status ?? "").toLowerCase();
  if (status !== "successful") return { job, result: null };
  const resultResponse = await requestResults(`${CDS_API}/jobs/${encodeURIComponent(jobId)}/results`, token);
  if (resultResponse.csv) return { job, result: parseCdsCsv(resultResponse.csv) };
  const resultEnvelope = resultResponse.json ?? {};
  const urls = findResultUrls(resultEnvelope);
  const csvUrl = urls.find((url) => /\.csv(?:\?|$)/i.test(url))
    ?? urls.find((url) => /object-store|download|\/assets?\//i.test(url))
    ?? urls.find((url) => !/\/jobs\/[^/]+\/results(?:\?|$)/i.test(url));
  if (!csvUrl) return { job, result: { links: resultEnvelope, note: "ERA5 job succeeded; no downloadable CSV link was found in the results response." } };
  const csv = await downloadCsv(csvUrl, token);
  return { job, result: parseCdsCsv(csv) };
}

/** GET reads process metadata or a job; successful jobs include normalized hourly/daily values. */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const params = new URL(request.url).searchParams;
    const jobId = params.get("jobId");
    const token = process.env.CDS_API_KEY?.trim();
    const field = readField(params);
    if (jobId) {
      if (!token) throw new ApiError(503, "CDS_CREDENTIALS_REQUIRED", "Set CDS_API_KEY to inspect an ERA5 retrieval job.");
      const { job, result } = await jobWithResults(jobId, token);
      return jsonSuccess({
        data: { connected: true, jobId, job, result },
        field,
        startedAt,
        sources: [{ id: "copernicus-era5", name: "Copernicus Climate Data Store", product: ERA5_PROCESS, resolution: "hourly, nearest 0.25° grid cell", url: ERA5_API }],
      });
    }
    const metadata = await requestJson(ERA5_API) as unknown as ProcessMetadata;
    return jsonSuccess({
      data: { connected: true, retrievalConfigured: Boolean(token), dataset: metadata.id, title: metadata.title, description: metadata.description, inputs: metadata.inputs, retrieval: "POST with start/end to request a point time series; poll the job with GET ?jobId=... until successful to receive hourly and daily values." },
      field: { lat: DEMO_FIELD.lat, lon: DEMO_FIELD.lon, resolvedFrom: "default" },
      startedAt,
      sources: [{ id: "copernicus-era5", name: "Copernicus Climate Data Store", product: ERA5_PROCESS, resolution: "hourly, nearest 0.25° grid cell", url: ERA5_API }],
    });
  } catch (error) { return jsonFailure(error); }
}

/** Submit a bounded point time-series request; `date` remains supported for one-day compatibility. */
export async function POST(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const token = process.env.CDS_API_KEY?.trim();
    if (!token) throw new ApiError(503, "CDS_CREDENTIALS_REQUIRED", "Set CDS_API_KEY in the server environment to submit ERA5 retrievals.", "Create a CDS account, copy its personal API token, and accept the ERA5 time-series dataset terms.");
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const rawDate = params.get("date");
    const start = parseDate(params.get("start") ?? rawDate ?? "");
    const end = parseDate(params.get("end") ?? rawDate ?? "");
    if (!start || !end) throw new ApiError(400, "INVALID_DATE", "Provide `start` and `end` as YYYY-MM-DD, or `date` for one day.");
    if (end < start) throw new ApiError(400, "INVALID_RANGE", "`end` must be on or after `start`.");
    if (end.getTime() - start.getTime() > 366 * 86_400_000) throw new ApiError(400, "RANGE_TOO_LONG", "ERA5 time-series requests are limited to 366 days per job.");
    const startDate = start.toISOString().slice(0, 10);
    const endDate = end.toISOString().slice(0, 10);
    const inputs = {
      variable: ["2m_temperature", "2m_dewpoint_temperature", "total_precipitation", "surface_solar_radiation_downwards"],
      date: [`${startDate}/${endDate}`],
      location: { longitude: field.lon, latitude: field.lat },
      data_format: "csv",
    };
    const job = await requestJson(`${ERA5_API}/execution`, token, { method: "POST", body: JSON.stringify({ inputs }) });
    return jsonSuccess({
      data: { dataset: ERA5_PROCESS, period: { start: startDate, end: endDate }, variables: inputs.variable, outputFormat: "CSV normalized to hourly and daily JSON after job completion", job, note: "CDS retrieval is asynchronous. Poll GET /api/copernicus/era5?jobId=<jobId>; successful jobs include the parsed time series." },
      field,
      startedAt,
      sources: [{ id: "copernicus-era5", name: "Copernicus Climate Data Store", product: ERA5_PROCESS, resolution: "hourly, nearest 0.25° grid cell", url: ERA5_API }],
    });
  } catch (error) { return jsonFailure(error); }
}
