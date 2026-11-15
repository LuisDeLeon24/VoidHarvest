import { connection } from "next/server";

import { searchDatasetAssets } from "@/lib/nasa/cmr";
import {
  addDays,
  assertRange,
  formatDate,
  jsonFailure,
  jsonSuccess,
  readDate,
  readField,
  readInt,
} from "@/lib/nasa/query";

const DEFAULT_ASSET_DATASETS = [
  "smap_l3",
  "imerg_daily",
  "hls_sentinel",
  "srtm",
  "ecostress_lst",
];

/**
 * GET /api/nasa/assets?datasets=smap_l3,hls_sentinel&lat&lon&start&end
 * Finds scientific granule files in CMR; it does not download them.
 */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();

  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);
    const end = readDate(params, "end", new Date());
    const start = readDate(params, "start", addDays(end, -30));
    assertRange(start, end, 366, "NASA asset search");

    const requested = params
      .get("datasets")
      ?.split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    const datasetIds = requested?.length ? requested : DEFAULT_ASSET_DATASETS;
    const limit = readInt(params, "limit", 2, 1, 5);
    const startIso = `${formatDate(start)}T00:00:00Z`;
    const endIso = `${formatDate(end)}T23:59:59Z`;

    const settled = await Promise.allSettled(
      datasetIds.map((datasetId) =>
        searchDatasetAssets({
          datasetId,
          lat: field.lat,
          lon: field.lon,
          startIso,
          endIso,
          limit,
        }),
      ),
    );

    const data = settled.map((result, index) =>
      result.status === "fulfilled"
        ? result.value
        : {
            datasetId: datasetIds[index],
            error: result.reason instanceof Error ? result.reason.message : "CMR search failed.",
          },
    );

    return jsonSuccess({
      data: { window: { start: startIso, end: endIso }, datasets: data },
      field,
      startedAt,
      sources: [
        {
          id: "cmr-assets",
          name: "NASA Common Metadata Repository",
          product: "science data file discovery",
          resolution: "varies per dataset",
          url: "https://cmr.earthdata.nasa.gov/search/",
        },
      ],
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
