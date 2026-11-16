/**
 * Static configuration for the /api/nasa endpoints: demo field, validated
 * POWER parameters and the dataset catalogue used by the CMR endpoint.
 */

export const DEMO_FIELD = {
  label: "Jocotenango, Sacatepéquez, Guatemala",
  lat: 14.5861,
  lon: -90.8031,
} as const;

/** POWER AG parameters verified against the live API. */
export const POWER_PARAMETERS: Record<
  string,
  { units: string; longname: string }
> = {
  T2M: { units: "C", longname: "Temperature at 2 Meters" },
  T2M_MAX: { units: "C", longname: "Temperature at 2 Meters Maximum" },
  T2M_MIN: { units: "C", longname: "Temperature at 2 Meters Minimum" },
  T2M_RANGE: { units: "C", longname: "Temperature at 2 Meters Range" },
  T2MDEW: { units: "C", longname: "Dew/Frost Point at 2 Meters" },
  PRECTOTCORR: { units: "mm/day", longname: "Precipitation Corrected" },
  RH2M: { units: "%", longname: "Relative Humidity at 2 Meters" },
  WS2M: { units: "m/s", longname: "Wind Speed at 2 Meters" },
  ALLSKY_SFC_SW_DWN: {
    units: "MJ/m^2/day",
    longname: "All Sky Surface Shortwave Downward Irradiance",
  },
  GWETTOP: { units: "1", longname: "Surface Soil Wetness" },
  GWETROOT: { units: "1", longname: "Root Zone Soil Wetness" },
  EVLAND: { units: "mm/day", longname: "Evaporation Land" },
  EVPTRNS: { units: "MJ/m^2/day", longname: "Evapotranspiration Energy Flux" },
  FROST_DAYS: { units: "Days", longname: "Frost Days" },
};

export const POWER_PARAMETER_IDS = Object.keys(POWER_PARAMETERS);

export const DEFAULT_CLIMATOLOGY_PARAMETERS = [
  "T2M",
  "T2M_MAX",
  "T2M_MIN",
  "PRECTOTCORR",
  "RH2M",
  "WS2M",
  "ALLSKY_SFC_SW_DWN",
  "GWETTOP",
  "GWETROOT",
  "FROST_DAYS",
] as const;

export const DEFAULT_MONTHLY_PARAMETERS = [
  "T2M",
  "PRECTOTCORR",
  "GWETTOP",
  "T2M_MAX",
  "T2M_MIN",
] as const;

export const DEFAULT_DAILY_PARAMETERS = [
  "T2M",
  "T2M_MAX",
  "T2M_MIN",
  "PRECTOTCORR",
] as const;

export type DatasetDefinition = {
  id: string;
  shortName: string;
  label: string;
  mission: string;
  resolution: string;
  variables: string[];
  requiresAuth: boolean;
  /** Reference coverage, used in the response when no granules are found. */
  coverage: string;
  /** CMR collection version to pin. Only set it when the version matters. */
  version?: string;
  note?: string;
  /** Included in the lightweight field profile by default. */
  core?: boolean;
};

/**
 * Datasets named in the Field Shift challenge brief. Metadata and granule
 * listing are public through CMR; the files themselves need Earthdata Login.
 */
export const NASA_DATASETS: DatasetDefinition[] = [
  {
    id: "smap_l3",
    shortName: "SPL3SMP_E",
    label: "SMAP L3 Enhanced soil moisture",
    mission: "SMAP",
    resolution: "9 km, 2-3 day revisit",
    variables: ["surface soil moisture", "freeze/thaw"],
    requiresAuth: true,
    coverage: "2015-present",
    core: true,
    note: "Compare anomalies and trends, not absolute values: one field is much smaller than a 9 km cell.",
  },
  {
    id: "smap_l4",
    shortName: "SPL4SMGP",
    label: "SMAP L4 surface and root-zone soil moisture",
    mission: "SMAP",
    resolution: "9 km, 3 hourly",
    variables: ["surface soil moisture", "root-zone soil moisture"],
    requiresAuth: true,
    coverage: "2015-present",
  },
  {
    id: "imerg_daily",
    shortName: "GPM_3IMERGDF",
    label: "GPM IMERG daily precipitation",
    mission: "GPM",
    resolution: "0.1° (~11 km), daily",
    variables: ["precipitation"],
    requiresAuth: true,
    coverage: "2000-present",
    core: true,
  },
  {
    id: "imerg_half_hourly",
    shortName: "GPM_3IMERGHH",
    label: "GPM IMERG half-hourly precipitation",
    mission: "GPM",
    resolution: "0.1°, 30 min",
    variables: ["precipitation rate"],
    requiresAuth: true,
    coverage: "2000-present",
  },
  {
    id: "ecostress_lst",
    shortName: "ECO_L2T_LSTE",
    label: "ECOSTRESS land surface temperature",
    mission: "ECOSTRESS",
    resolution: "70 m, targeted",
    variables: ["land surface temperature", "emissivity"],
    requiresAuth: true,
    coverage: "2018-present",
    version: "003",
    core: true,
    note: "Targeted instrument: coverage over a given field is sparse, so an empty window is normal.",
  },
  {
    id: "ecostress_et",
    shortName: "ECO_L3T_JET",
    label: "ECOSTRESS evapotranspiration",
    mission: "ECOSTRESS",
    resolution: "70 m, targeted",
    variables: ["evapotranspiration"],
    requiresAuth: true,
    coverage: "2018-present",
    version: "003",
  },
  {
    id: "hls_landsat",
    shortName: "HLSL30",
    label: "HLS Landsat 30 m surface reflectance",
    mission: "HLS",
    resolution: "30 m",
    variables: ["NDVI", "EVI", "surface reflectance"],
    requiresAuth: true,
    coverage: "2013-present",
    core: true,
  },
  {
    id: "hls_sentinel",
    shortName: "HLSS30",
    label: "HLS Sentinel-2 30 m surface reflectance",
    mission: "HLS",
    resolution: "30 m",
    variables: ["NDVI", "EVI", "surface reflectance"],
    requiresAuth: true,
    coverage: "2015-present",
  },
  {
    id: "modis_ndvi",
    shortName: "MOD13Q1",
    label: "MODIS 16-day vegetation indices",
    mission: "MODIS",
    resolution: "250 m, 16 days",
    variables: ["NDVI", "EVI"],
    requiresAuth: true,
    coverage: "2000-present",
    core: true,
    note: "Use /api/nasa/ndvi for an authenticated-free time series through ORNL MODISTools.",
  },
  {
    id: "viirs_ndvi",
    shortName: "VNP13A1",
    label: "VIIRS 16-day vegetation indices",
    mission: "VIIRS",
    resolution: "500 m, 16 days",
    variables: ["NDVI", "EVI"],
    requiresAuth: true,
    coverage: "2012-present",
  },
  {
    id: "srtm",
    shortName: "SRTMGL1",
    label: "SRTM 30 m elevation",
    mission: "SRTM",
    resolution: "30 m",
    variables: ["elevation", "slope", "runoff"],
    requiresAuth: true,
    coverage: "2000 (single epoch)",
    core: true,
    note: "Static product: search with a bounding box, a point often returns no hit.",
  },
  {
    id: "gldas_noah_monthly",
    shortName: "GLDAS_NOAH025_M",
    label: "GLDAS Noah Land Surface Model monthly 0.25 degree V2.1",
    mission: "GLDAS",
    resolution: "0.25° (~25 km), monthly",
    variables: [
      "soil moisture 0-10 cm",
      "soil moisture 10-40 cm",
      "soil moisture 40-100 cm",
      "soil moisture 100-200 cm",
      "evapotranspiration",
      "precipitation",
      "air temperature",
    ],
    requiresAuth: true,
    coverage: "2000-present (product updates vary)",
    note: "Global model grid; use as regional context, not a field-scale soil measurement. CMR lists files; it does not decode their NetCDF variables.",
  },
  {
    id: "gedi_l4a",
    shortName: "GEDI_L4A_AGB_Density_V2_1_2056",
    label: "GEDI L4A aboveground biomass density",
    mission: "GEDI",
    resolution: "~25 m footprints, sparse tracks",
    variables: ["aboveground biomass density (AGBD)", "AGBD uncertainty", "quality flag"],
    requiresAuth: true,
    coverage: "2019-present, with mission gaps",
    note: "Footprint-level AGBD, not canopy height. CMR granule matches must be followed by shot-level spatial and quality filtering; not a row-crop field map.",
  },
  {
    id: "grace",
    shortName: "TELLUS_GRAC-GRFO_MASCON_GRID_RL06.3_V4",
    label: "GRACE/GRACE-FO terrestrial water storage",
    mission: "GRACE-FO",
    resolution: "~300 km, monthly",
    variables: ["total water storage anomaly"],
    requiresAuth: true,
    coverage: "2002-present",
    note: "Regional context only, far too coarse for a single field.",
  },
];

export const CORE_DATASET_IDS = NASA_DATASETS.filter((dataset) => dataset.core).map(
  (dataset) => dataset.id,
);
