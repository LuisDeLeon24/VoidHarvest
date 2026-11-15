import { WfsConnector } from "@/lib/connectors";
import { listAgronomyLayers } from "@/lib/services/agronomy-feed";

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const connector = new WfsConnector();

  if (searchParams.get("list") === "1") {
    const all = searchParams.get("all") === "1";
    try {
      const layers = all
        ? await connector.listLayers()
        : await listAgronomyLayers();
      return Response.json({
        ok: true,
        filtered: !all,
        count: layers.length,
        data: layers,
      });
    } catch (error) {
      return Response.json(
        { ok: false, error: message(error) },
        { status: 502 },
      );
    }
  }

  const layer = searchParams.get("layer");
  if (!layer) {
    return Response.json(
      { ok: false, error: "Missing required 'layer' query parameter." },
      { status: 400 },
    );
  }

  const maxFeatures = Math.min(
    Math.max(Number(searchParams.get("maxFeatures") ?? 5) || 5, 1),
    25,
  );

  try {
    const collection = await connector.fetchGeoJsonLayer(layer, {
      maxFeatures,
    });
    return Response.json({
      ok: true,
      layer,
      count: collection.features.length,
      data: collection.features,
    });
  } catch (error) {
    return Response.json({ ok: false, error: message(error) }, { status: 502 });
  }
}
