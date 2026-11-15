import { connection } from "next/server";

import { getCatalog } from "@/lib/nasa/cmr";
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

/**
 * GET /api/nasa/catalog?lat&lon&start&end&datasets=smap_l3,imerg_daily
 *
 * Lists which NASA granules exist over the field in a time window. Metadata is
 * public; downloading the files needs an Earthdata Login token.
 */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();

  try {
    const params = new URL(request.url).searchParams;
    const field = readField(params);

    const end = readDate(params, "end", new Date());
    const start = readDate(params, "start", addDays(end, -7));
    assertRange(start, end, 366, "Catalogue");

    const datasetIds = params
      .get("datasets")
      ?.split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    const data = await getCatalog({
      lat: field.lat,
      lon: field.lon,
      startIso: `${formatDate(start)}T00:00:00Z`,
      endIso: `${formatDate(end)}T23:59:59Z`,
      datasetIds: datasetIds && datasetIds.length > 0 ? datasetIds : undefined,
      limit: readInt(params, "limit", 3, 1, 10),
    });

    return jsonSuccess({
      data,
      field,
      startedAt,
      sources: [
        {
          id: "cmr",
          name: "NASA Common Metadata Repository",
          product: "granule search",
          resolution: "varies per dataset",
          url: "https://cmr.earthdata.nasa.gov/search/",
        },
      ],
    });
  } catch (error) {
    return jsonFailure(error);
  }
}
