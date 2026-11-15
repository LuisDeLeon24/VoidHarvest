import { connection } from "next/server";

import { CORE_DATASET_IDS } from "@/lib/nasa/config";
import { getCatalog } from "@/lib/nasa/cmr";
import { getHlsNdvi } from "@/lib/nasa/hls";
import { getVegetationSeries } from "@/lib/nasa/modis";
import { round } from "@/lib/nasa/numbers";
import { getPowerClimatology, getPowerMonthly } from "@/lib/nasa/power";
import { addDays, formatDate, jsonFailure, jsonSuccess, readField } from "@/lib/nasa/query";
import { getSoilProfile } from "@/lib/nasa/soil";
import { getTerrainSample } from "@/lib/nasa/terrain";
import type { FieldProfile, FieldSignals } from "@/types/nasa";

type Captured<T> = {
  value: T | null;
  error: { layer: string; message: string } | null;
};

async function capture<T>(layer: string, promise: Promise<T>): Promise<Captured<T>> {
  try {
    return { value: await promise, error: null };
  } catch (error) {
    return {
      value: null,
      error: { layer, message: error instanceof Error ? error.message : "Unknown error" },
    };
  }
}

/**
 * GET /api/nasa/field-profile?lat&lon
 *
 * Everything the dashboard needs for one field in a single request: climate
 * normals, 5 year seasonality, soil, vegetation and data availability, plus the
 * derived signals the ranking will consume.
 */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();

  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);

    const now = new Date();
    const vegetationEnd = addDays(now, -10);
    const vegetationStart = addDays(vegetationEnd, -730);
    const hlsStart = addDays(now, -365);
    const hlsEnd = addDays(now, -3);
    const currentYear = now.getUTCFullYear();

    const [climate, seasonality, soil, vegetation, hls, terrain, availability] = await Promise.all([
      capture("power_climatology", getPowerClimatology(field.lat, field.lon)),
      capture(
        "power_monthly",
        getPowerMonthly(field.lat, field.lon, currentYear - 5, currentYear),
      ),
      capture("soilgrids", getSoilProfile(field.lat, field.lon)),
      capture(
        "modis_ndvi",
        getVegetationSeries({
          lat: field.lat,
          lon: field.lon,
          start: vegetationStart,
          end: vegetationEnd,
          index: "NDVI",
        }),
      ),
      capture(
        "hls_sentinel_ndvi",
        getHlsNdvi({ lat: field.lat, lon: field.lon, start: hlsStart, end: hlsEnd, limit: 3 }),
      ),
      capture("srtm_terrain", getTerrainSample(field.lat, field.lon)),
      capture(
        "cmr_catalog",
        getCatalog({
          lat: field.lat,
          lon: field.lon,
          startIso: `${formatDate(addDays(now, -7))}T00:00:00Z`,
          endIso: `${formatDate(now)}T23:59:59Z`,
          datasetIds: CORE_DATASET_IDS,
          limit: 1,
        }),
      ),
    ]);

    const layerErrors = [climate, seasonality, soil, vegetation, hls, terrain, availability]
      .map((entry) => entry.error)
      .filter((entry): entry is { layer: string; message: string } => entry !== null);

    const annualPrecipitationMm = climate.value?.annual.precipitationMm ?? null;
    const annualEt0Mm = climate.value?.annual.et0Mm ?? null;
    const aridity = climate.value?.annual.aridityIndex ?? null;
    const annualMeanTemperature = climate.value?.annual.temperatureMeanC ?? null;
    const frostDays = climate.value?.annual.frostDays ?? null;

    const hlsLatest = hls.value?.samples.slice().reverse().find((sample) => sample.ndvi !== null) ?? null;
    const signals: FieldSignals = {
      water: {
        annualPrecipitationMm,
        annualEt0Mm,
        irrigationDemandMm:
          annualPrecipitationMm !== null && annualEt0Mm !== null
            ? round(Math.max(0, annualEt0Mm - annualPrecipitationMm))
            : null,
        aridityIndex: aridity,
        precipitationTrendMmPerDecade:
          seasonality.value?.trends.precipitationMmPerDecade ?? null,
        droughtRisk:
          aridity === null ? "unknown" : aridity < 0.65 ? "high" : aridity < 0.85 ? "moderate" : "low",
      },
      soil: {
        textureClass: soil.value?.topsoil.textureClass ?? null,
        organicCarbonStockTPerHa: soil.value?.derived.organicCarbonStockTPerHa ?? null,
        availableWaterCapacityMmPerM:
          soil.value?.derived.availableWaterCapacityMmPerM ?? null,
        hydrologicGroup: soil.value?.derived.hydrologicGroup ?? null,
      },
      vegetation: {
        latestNdvi: hlsLatest?.ndvi ?? vegetation.value?.stats.latest?.value ?? null,
        ndviTrendPerYear: vegetation.value?.stats.trendPerYear ?? null,
        stressFlag: vegetation.value?.stats.stressFlag ?? null,
      },
      heat: {
        annualMeanTemperatureC: annualMeanTemperature,
        frostDays,
        heatRisk:
          annualMeanTemperature === null
            ? "unknown"
            : annualMeanTemperature > 25
              ? "high"
              : annualMeanTemperature > 20
                ? "moderate"
                : "low",
      },
      terrain: {
        elevationMeters: terrain.value?.elevationMeters ?? null,
        slopeDegrees: terrain.value?.slopeDegrees ?? null,
      },
    };

    const gaps = [
      "Live SMAP soil moisture values are not fetched: L3/L4 granules need an Earthdata Login token. Use /api/nasa/catalog to confirm availability.",
      "Soil values come from ISRIC SoilGrids at 250 m, not from the 25 field samples. Treat them as a regional prior for v2 calibration.",
      "Local prices, costs and yields (MAGA, ICTA/INTA) are not part of the NASA layer and are still missing for the profitability score.",
    ];

    if (!hls.value || hls.value.samples.every((sample) => sample.ndvi === null)) {
      gaps.push("No cloud-free HLS Sentinel-2 NDVI sample was available for this field and time window.");
    }
    if (!terrain.value) {
      gaps.push("SRTM terrain values are unavailable until Earthdata access is configured or the tile can be retrieved.");
    }

    if (availability.value) {
      const missing = availability.value.datasets.filter((dataset) => !dataset.available);
      if (missing.length > 0) {
        gaps.push(
          `No granules in the last 7 days for: ${missing
            .map((dataset) => dataset.shortName)
            .join(", ")}. For targeted instruments (ECOSTRESS) this is expected.`,
        );
      }
    }

    const profile: FieldProfile = {
      field: { lat: field.lat, lon: field.lon },
      climate: climate.value,
      seasonality: seasonality.value,
      soil: soil.value,
      vegetation: vegetation.value,
      hls: hls.value,
      terrain: terrain.value,
      availability: availability.value,
      signals,
      gaps,
      layerErrors,
    };

    return jsonSuccess({
      data: profile,
      field,
      startedAt,
      sources: [
        {
          id: "power",
          name: "NASA POWER",
          product: "climatology + monthly",
          resolution: "0.5° x 0.625°",
          url: "https://power.larc.nasa.gov/",
        },
        {
          id: "modis",
          name: "NASA MODIS via ORNL MODISTools",
          product: "MOD13Q1 NDVI",
          resolution: "250 m, 16 days",
          url: "https://modis.ornl.gov/rst/api/v1/",
        },
        {
          id: "soilgrids",
          name: "ISRIC SoilGrids 2.0",
          product: "topsoil properties",
          resolution: "250 m",
          url: "https://soilgrids.org/",
        },
        {
          id: "hls",
          name: "NASA Harmonized Landsat and Sentinel-2",
          product: "HLSS30 v2.0 NDVI",
          resolution: "30 m",
          url: "https://hls.gsfc.nasa.gov/",
        },
        {
          id: "srtm",
          name: "NASA Shuttle Radar Topography Mission",
          product: "SRTMGL1 v003 elevation and local slope",
          resolution: "1 arc-second (~30 m)",
          url: "https://www.earthdata.nasa.gov/data/instruments/srtm",
        },
        {
          id: "cmr",
          name: "NASA CMR",
          product: "granule availability",
          resolution: "varies per dataset",
          url: "https://cmr.earthdata.nasa.gov/search/",
        },
      ],
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
