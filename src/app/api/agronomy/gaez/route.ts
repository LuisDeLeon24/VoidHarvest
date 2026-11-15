import { connection } from "next/server";

import {
  GaezError,
  getGaezPoint,
  parseActualYield,
  parseGaezCrops,
  parseGaezPoint,
  parseWaterManagement,
} from "@/lib/agronomy/gaez";

const SOURCES = [
  {
    id: "fao-gaez-v5-res05",
    name: "FAO / IIASA GAEZ v5 — Suitability and Attainable Yield",
    url: "https://data.apps.fao.org/gaez/",
  },
  {
    id: "fao-gaez-v5-res02",
    name: "FAO / IIASA GAEZ v5 — Agro-climatic water deficit",
    url: "https://data.apps.fao.org/gaez/",
  },
];

/** GET /api/agronomy/gaez?lat&lon&crops=MAIZ,BEAN&waterManagement=LRLM[&actualYieldKgHa=...] */
export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();
  try {
    const params = new URL(request.url).searchParams;
    const { lat, lon } = parseGaezPoint(params);
    const crops = parseGaezCrops(params.get("crops"));
    const waterManagement = parseWaterManagement(params.get("waterManagement"));
    const actualYieldKgHa = parseActualYield(params.get("actualYieldKgHa"), crops.length);
    const data = await getGaezPoint({ lat, lon, crops, waterManagement, actualYieldKgHa });

    return Response.json(
      {
        ok: true,
        meta: {
          generatedAt: new Date().toISOString(),
          elapsedMs: Math.round(performance.now() - startedAt),
          field: { lat, lon, resolvedFrom: "query" },
        },
        sources: SOURCES,
        data,
      },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch (error) {
    if (error instanceof GaezError) {
      return Response.json(
        { ok: false, error: { code: error.code, message: error.message, ...(error.hint ? { hint: error.hint } : {}) } },
        { status: error.status },
      );
    }
    console.error("[gaez-api] unexpected error", error);
    return Response.json(
      { ok: false, error: { code: "GAEZ_UPSTREAM_ERROR", message: "Could not read FAO GAEZ v5 data." } },
      { status: 502 },
    );
  }
}
