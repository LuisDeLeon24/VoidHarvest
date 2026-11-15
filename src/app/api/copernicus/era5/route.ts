import { connection } from "next/server";

import { ApiError } from "@/lib/nasa/http";
import { DEMO_FIELD } from "@/lib/nasa/config";
import { jsonFailure, jsonSuccess, parseDate, readField } from "@/lib/nasa/query";

const ERA5_PROCESS = "reanalysis-era5-single-levels";
const ERA5_API = `https://cds.climate.copernicus.eu/api/retrieve/v1/processes/${ERA5_PROCESS}`;

type ProcessMetadata = { id: string; title: string; description: string; inputs?: Record<string, unknown> };

async function requestJson(url: string, token?: string, init?: RequestInit) {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}), ...(token ? { "PRIVATE-TOKEN": token } : {}), ...init?.headers },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(504, "UPSTREAM_TIMEOUT", "Copernicus Climate Data Store did not answer in time.");
  }
  const body = await response.text();
  if (!response.ok) throw new ApiError(response.status === 401 || response.status === 403 ? 502 : 502, "UPSTREAM_ERROR", `Copernicus CDS responded with HTTP ${response.status}.`, body.slice(0, 400));
  try { return JSON.parse(body) as Record<string, unknown>; }
  catch { throw new ApiError(502, "UPSTREAM_NOT_JSON", "Copernicus CDS returned invalid JSON."); }
}

/** GET checks the live ERA5 process metadata; POST submits a small retrieval job. */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const params = new URL(request.url).searchParams;
    const jobId = params.get("jobId");
    if (jobId) {
      const token = process.env.CDS_API_KEY;
      if (!token) throw new ApiError(503, "CDS_CREDENTIALS_REQUIRED", "Set CDS_API_KEY to inspect an ERA5 retrieval job.");
      const job = await requestJson(`https://cds.climate.copernicus.eu/api/retrieve/v1/jobs/${encodeURIComponent(jobId)}`, token) as unknown as ProcessMetadata;
      return jsonSuccess({
        data: { connected: true, jobId, job },
        field: { lat: DEMO_FIELD.lat, lon: DEMO_FIELD.lon, resolvedFrom: "default" },
        startedAt,
        sources: [{ id: "copernicus-era5", name: "Copernicus Climate Data Store", product: ERA5_PROCESS, url: ERA5_API }],
      });
    }
    const metadata = await requestJson(ERA5_API) as unknown as ProcessMetadata;
    return jsonSuccess({
      data: { connected: true, retrievalConfigured: Boolean(process.env.CDS_API_KEY), dataset: metadata.id, title: metadata.title, description: metadata.description, inputs: metadata.inputs, retrieval: "POST this route with lat, lon and date; the CDS returns an asynchronous job." },
      field: { lat: DEMO_FIELD.lat, lon: DEMO_FIELD.lon, resolvedFrom: "default" },
      startedAt,
      sources: [{ id: "copernicus-era5", name: "Copernicus Climate Data Store", product: ERA5_PROCESS, resolution: "hourly, 0.25° grid", url: ERA5_API }],
    });
  } catch (error) { return jsonFailure(error); }
}

export async function POST(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const token = process.env.CDS_API_KEY;
    if (!token) throw new ApiError(503, "CDS_CREDENTIALS_REQUIRED", "Set CDS_API_KEY in the server environment to submit ERA5 retrievals.", "Create a CDS account, copy its personal API token, and accept the ERA5 dataset terms.");
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const date = parseDate(params.get("date") ?? "");
    if (!date) throw new ApiError(400, "INVALID_DATE", "Provide date as YYYY-MM-DD.");
    const year = String(date.getUTCFullYear());
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    const inputs = {
      product_type: ["reanalysis"],
      variable: ["2m_temperature", "total_precipitation", "volumetric_soil_water_layer_1", "surface_solar_radiation_downwards"],
      year: [year], month: [month], day: [day],
      time: Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`),
      area: [field.lat + 0.1, field.lon - 0.1, field.lat - 0.1, field.lon + 0.1],
      data_format: "netcdf", download_format: "unarchived",
    };
    const job = await requestJson(`${ERA5_API}/execution`, token, { method: "POST", body: JSON.stringify({ inputs }) });
    return jsonSuccess({
      data: { dataset: ERA5_PROCESS, date: `${year}-${month}-${day}`, job, note: "CDS jobs are asynchronous. This connector submits the request; decoding the returned NetCDF into formula-ready series is a later step." },
      field,
      startedAt,
      sources: [{ id: "copernicus-era5", name: "Copernicus Climate Data Store", product: ERA5_PROCESS, resolution: "hourly, 0.25° grid", url: ERA5_API }],
    });
  } catch (error) { return jsonFailure(error); }
}
