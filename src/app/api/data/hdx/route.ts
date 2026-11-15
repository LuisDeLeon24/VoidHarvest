import { HdxConnector } from "@/lib/connectors";
import { parseCsvPreview } from "@/lib/connectors/csv";
import { fetchTextLimited } from "@/lib/connectors/http";
import { fetchHdxAgronomy } from "@/lib/services/agronomy-feed";

const HDX_HOST = "data.humdata.org";
const CSV_PREVIEW_BYTES = 512 * 1024;

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rows = Math.min(
    Math.max(Number(searchParams.get("rows") ?? 12) || 12, 1),
    50,
  );
  const all = searchParams.get("all") === "1";
  const datasetId = searchParams.get("datasetId");
  const resourceId = searchParams.get("resourceId");

  if (datasetId || resourceId) {
    if (!datasetId || !resourceId) {
      return Response.json(
        {
          ok: false,
          error: "Both 'datasetId' and 'resourceId' are required.",
        },
        { status: 400 },
      );
    }

    const limit = Math.min(
      Math.max(Number(searchParams.get("limit") ?? 10) || 10, 1),
      50,
    );

    try {
      const connector = new HdxConnector();
      const dataset = await connector.getDataset(datasetId);
      const resource = dataset.resources?.find((item) => item.id === resourceId);

      if (!resource?.url) {
        return Response.json(
          { ok: false, error: "Resource not found in the dataset." },
          { status: 404 },
        );
      }

      const format = (resource.format ?? "").trim();
      const pathname = new URL(resource.url).pathname.toLowerCase();
      const isCsv = format.toLowerCase() === "csv" || pathname.endsWith(".csv");

      if (!isCsv) {
        return Response.json(
          {
            ok: false,
            error: `Resource format '${format || "unknown"}' cannot be previewed as a table.`,
          },
          { status: 415 },
        );
      }

      const resourceUrl = new URL(resource.url);
      if (
        resourceUrl.protocol !== "https:" ||
        resourceUrl.hostname !== HDX_HOST
      ) {
        return Response.json(
          { ok: false, error: "Resource URL is not an allowed HDX address." },
          { status: 400 },
        );
      }

      const text = await fetchTextLimited(
        resourceUrl.toString(),
        CSV_PREVIEW_BYTES,
        { timeoutMs: 60_000 },
      );
      const preview = parseCsvPreview(text, limit);

      return Response.json({
        ok: true,
        dataset: datasetId,
        resource: resourceId,
        resourceName: resource.name ?? null,
        format: format || "CSV",
        fields: preview.fields,
        total: null,
        data: preview.records,
      });
    } catch (error) {
      return Response.json(
        { ok: false, error: message(error) },
        { status: 502 },
      );
    }
  }

  try {
    const datasets = all
      ? await new HdxConnector().searchGuatemalaDatasets(rows)
      : await fetchHdxAgronomy(rows);
    return Response.json({
      ok: true,
      filtered: !all,
      count: datasets.length,
      data: datasets,
    });
  } catch (error) {
    return Response.json({ ok: false, error: message(error) }, { status: 502 });
  }
}
