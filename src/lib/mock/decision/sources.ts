import type { NasaSource } from "@/types/decision";

/**
 * NASA layers VoidHarvest plans to connect. Resolutions are nominal product
 * specifications. Nothing is retrieved today: the UI shows a demonstration.
 */
export const nasaSources: NasaSource[] = [
  {
    id: "SMAP",
    name: "SMAP",
    fullName: "Soil Moisture Active Passive",
    agency: "NASA",
    variable: "Surface and root-zone soil moisture",
    nominalResolution: "~9 km",
    cadence: "Every 2–3 days",
    farmerQuestion: "Is the soil wet or dry right now, and is it drying fast?",
    statuses: ["planned", "demo_visualization"],
  },
  {
    id: "GPM",
    name: "GPM IMERG",
    fullName: "Global Precipitation Measurement",
    agency: "NASA / JAXA",
    variable: "Rainfall estimates",
    nominalResolution: "~10 km",
    cadence: "Every 30 minutes",
    farmerQuestion: "How much rain fell, and did it come in a few heavy storms?",
    statuses: ["planned", "demo_visualization"],
  },
  {
    id: "POWER",
    name: "POWER",
    fullName: "Prediction Of Worldwide Energy Resources",
    agency: "NASA",
    variable: "Sunlight, temperature, humidity, wind",
    nominalResolution: "~50 km grid",
    cadence: "Daily",
    farmerQuestion: "Is it hotter or sunnier than usual for this crop stage?",
    statuses: ["planned", "demo_visualization"],
  },
  {
    id: "HLS_MODIS",
    name: "HLS / MODIS",
    fullName: "Harmonized Landsat Sentinel-2 and MODIS",
    agency: "NASA",
    variable: "Crop greenness (vegetation index)",
    nominalResolution: "30 m (HLS) · 250 m (MODIS)",
    cadence: "Every 2–5 days (cloud permitting)",
    farmerQuestion: "Are my plants growing as green and fast as they should?",
    statuses: ["planned", "demo_visualization"],
  },
  {
    id: "ECOSTRESS",
    name: "ECOSTRESS",
    fullName: "ECOsystem Spaceborne Thermal Radiometer Experiment on Space Station",
    agency: "NASA",
    variable: "Plant and land surface temperature",
    nominalResolution: "~70 m",
    cadence: "Irregular passes",
    farmerQuestion: "Are my plants running hot, a sign they are short of water?",
    statuses: ["planned", "demo_visualization"],
  },
  {
    id: "SRTM",
    name: "SRTM",
    fullName: "Shuttle Radar Topography Mission",
    agency: "NASA / NGA",
    variable: "Elevation and slope",
    nominalResolution: "~30 m",
    cadence: "Static (2000)",
    farmerQuestion: "Where does water run off, and where does it collect?",
    statuses: ["planned", "demo_visualization"],
  },
];
