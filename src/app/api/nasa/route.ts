import { DEMO_FIELD, NASA_DATASETS, POWER_PARAMETER_IDS } from "@/lib/nasa/config";
import { IMAGERY_LAYER_IDS } from "@/lib/nasa/imagery";

const DEMO_POINT = `lat=${DEMO_FIELD.lat}&lon=${DEMO_FIELD.lon}`;

const ENDPOINTS = [
  {
    path: "/api/formulas",
    method: "GET|POST",
    summary: "GET calculates formulas 1–8 from live datasets; formula 8 falls back from MODIS/ORNL to NASA HLS when Earthdata is configured. POST calculates exploratory RSI from 2–20 user-supplied rotation scenarios. RUSLE remains pending local factors.",
    params: ["lat", "lon", "start", "end (GET); scenarios[] (POST)"],
    example: `/api/formulas?${DEMO_POINT}&start=2024-01-01&end=2024-12-31`,
    upstream: ["NASA POWER", "MODIS via ORNL (NASA HLS fallback)", "ISRIC SoilGrids", "NASA SRTM"],
  },
  {
    path: "/api/copernicus/sentinel-2",
    method: "GET",
    summary: "Searches Copernicus Sentinel-2 L2A STAC items at a point and returns cloud-filtered scene metadata and asset links. This does not yet calculate band indices.",
    params: ["lat", "lon", "start", "end", "limit", "maxCloud"],
    example: `/api/copernicus/sentinel-2?${DEMO_POINT}&start=2026-10-01&end=2026-11-01`,
    upstream: ["Copernicus Data Space STAC"],
  },
  {
    path: "/api/copernicus/era5",
    method: "GET|POST",
    summary: "GET checks live ERA5 process metadata or retrieves a submitted job by jobId; POST submits a one-day hourly point-area retrieval. NetCDF decoding is not included yet.",
    params: ["lat", "lon", "date (POST)", "jobId (GET)"],
    example: `/api/copernicus/era5?${DEMO_POINT}&date=2024-01-01`,
    upstream: ["Copernicus Climate Data Store"],
    authentication: "POST requires server-side CDS_API_KEY and accepted ERA5 dataset terms.",
  },
  {
    path: "/api/nasa/field-profile",
    method: "GET",
    summary: "One call with climate, soil, vegetation, data availability and derived risk signals.",
    params: ["lat", "lon"],
    example: `/api/nasa/field-profile?${DEMO_POINT}`,
    upstream: ["NASA POWER", "MODIS (ORNL)", "ISRIC SoilGrids", "NASA CMR"],
  },
  {
    path: "/api/nasa/power",
    method: "GET",
    summary:
      "Agroclimatology. `climatology` adds ET0 (Hargreaves), aridity index and dry/growing seasons; `monthly` adds trends and last-year anomaly; `daily` adds dry spells and heavy rain counts.",
    params: ["lat", "lon", "resolution=climatology|monthly|daily", "parameters", "start", "end"],
    example: `/api/nasa/power?${DEMO_POINT}&resolution=climatology`,
    upstream: ["NASA POWER"],
    alternatives: [
      `/api/nasa/power?${DEMO_POINT}&resolution=monthly&start=2005&end=2024`,
      `/api/nasa/power?${DEMO_POINT}&resolution=daily&start=2024-01-01&end=2024-12-31`,
    ],
  },
  {
    path: "/api/nasa/ndvi",
    method: "GET",
    summary:
      "MODIS 16 day NDVI or EVI series with mean, min, max, trend per year and a stress flag. No Earthdata token needed.",
    params: ["lat", "lon", "index=NDVI|EVI", "product=MOD13Q1|MYD13Q1", "windowKm", "start", "end"],
    example: `/api/nasa/ndvi?${DEMO_POINT}&index=NDVI&start=2023-01-01&end=2024-12-31`,
    upstream: ["MODIS via ORNL MODISTools"],
  },
  {
    path: "/api/nasa/soil",
    method: "GET",
    summary:
      "Clay, sand, silt, organic carbon, pH and bulk density for 0-30 cm, plus texture class, available water capacity, hydrologic group and SOC stock.",
    params: ["lat", "lon"],
    example: `/api/nasa/soil?${DEMO_POINT}`,
    upstream: ["ISRIC SoilGrids"],
  },
  {
    path: "/api/nasa/catalog",
    method: "GET",
    summary:
      "Which NASA granules actually exist over the field in a time window (SMAP, IMERG, ECOSTRESS, HLS, MODIS, SRTM, GEDI, GRACE). Metadata is public.",
    params: ["lat", "lon", "start", "end", "datasets", "limit"],
    example: `/api/nasa/catalog?${DEMO_POINT}&start=2024-06-01&end=2024-06-05`,
    upstream: ["NASA CMR"],
  },
  {
    path: "/api/nasa/assets",
    method: "GET",
    summary:
      "Searches CMR for scientific data files (HDF5, NetCDF, GeoTIFF, HGT ZIP) and returns NASA-authenticated download paths.",
    params: ["lat", "lon", "start", "end", "datasets", "limit"],
    example: `/api/nasa/assets?${DEMO_POINT}&datasets=smap_l3,hls_sentinel,srtm`,
    upstream: ["NASA CMR", "NASA Earthdata Cloud"],
    authentication: "Set EARTHDATA_TOKEN in the server environment to download protected files.",
  },
  {
    path: "/api/nasa/hls",
    method: "GET",
    summary: "Downloads HLS Sentinel-2 COG bands and returns cloud-masked NDVI samples at the requested field point.",
    params: ["lat", "lon", "start", "end", "limit"],
    example: `/api/nasa/hls?${DEMO_POINT}`,
    upstream: ["NASA CMR", "NASA HLS Earthdata Cloud"],
    authentication: "Requires EARTHDATA_TOKEN.",
  },
  {
    path: "/api/nasa/ecostress",
    method: "GET",
    summary:
      "Point samples from ECOSTRESS Collection 3 (V003), cloud and QC masked. `product=lst` returns land surface temperature in Celsius (ECO_L2T_LSTE); `product=et` returns daily evapotranspiration in mm/day (ECO_L3T_JET). Add `rwsi=1` to the ET product for a NASA POWER ET0 baseline and the RWSI.",
    params: ["product=lst|et", "lat", "lon", "start", "end", "limit", "rwsi"],
    example: `/api/nasa/ecostress?${DEMO_POINT}&product=lst&start=2024-06-01&end=2024-06-30`,
    upstream: ["NASA CMR", "NASA ECOSTRESS Earthdata Cloud", "NASA POWER (rwsi=1)"],
    authentication: "Requires EARTHDATA_TOKEN.",
  },
  {
    path: "/api/nasa/terrain",
    method: "GET",
    summary: "Reads the SRTM elevation tile and estimates local slope from neighboring pixels.",
    params: ["lat", "lon"],
    example: `/api/nasa/terrain?${DEMO_POINT}`,
    upstream: ["NASA CMR", "NASA SRTM Earthdata Cloud"],
    authentication: "Requires EARTHDATA_TOKEN.",
  },
  {
    path: "/api/nasa/imagery",
    method: "GET",
    summary:
      "PNG snapshot around the field: true colour, NDVI or IMERG precipitation. Useful as a visual sanity check during the demo.",
    params: ["lat", "lon", "layer", "date", "sizeKm", "width", "height"],
    example: `/api/nasa/imagery?${DEMO_POINT}&layer=ndvi8Day&date=2024-06-01`,
    upstream: ["NASA GIBS / Worldview Snapshots"],
    layers: IMAGERY_LAYER_IDS,
  },
];

/**
 * GET /api/nasa
 * Self documenting index for the team. Open it in a browser to discover the
 * endpoints, their parameters and a working example for the demo field.
 */
export async function GET() {
  return Response.json({
    name: "VoidHarvest NASA data endpoints",
    challenge: "Field Shift: Adapting Farms with NASA Data",
    demoField: DEMO_FIELD,
    conventions: {
      envelope: "{ ok: true, meta, sources, data }",
      error: "{ ok: false, error: { code, message, hint } }",
      defaultPoint: "Omit lat and lon to use the demo field in Jocotenango, Guatemala.",
      upstreamCaching: "Responses are cached on the server (days for climate and soil, hours for CMR).",
      noCredentialEndpoints: ["/api/nasa/power", "/api/nasa/ndvi", "/api/nasa/soil", "/api/nasa/catalog", "/api/nasa/assets", "/api/nasa/imagery", "/api/nasa/field-profile"],
      earthdataProtectedDownloadEndpoint: "/api/nasa/assets/download",
      earthdataAnalyticEndpoints: ["/api/nasa/hls", "/api/nasa/terrain", "/api/nasa/ecostress"],
    },
    endpoints: ENDPOINTS,
    powerParameters: POWER_PARAMETER_IDS,
    datasets: NASA_DATASETS.map((dataset) => ({
      id: dataset.id,
      shortName: dataset.shortName,
      label: dataset.label,
      resolution: dataset.resolution,
      requiresAuthForDownload: dataset.requiresAuth,
      coverage: dataset.coverage,
    })),
  });
}
