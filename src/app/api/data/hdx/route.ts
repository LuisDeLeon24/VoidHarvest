import { HdxConnector } from "@/lib/connectors";
import { fetchHdxAgronomy } from "@/lib/services/agronomy-feed";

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
