import { PipelineService } from "@/lib/services/pipeline";
import type { DataSourceId } from "@/types";

const SOURCES: DataSourceId[] = ["hdx", "ckan", "wfs", "prices"];

function isSource(value: string): value is DataSourceId {
  return SOURCES.includes(value as DataSourceId);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ source: string }> },
) {
  const { source } = await params;

  if (!isSource(source)) {
    return Response.json(
      { ok: false, error: `Unknown source. Use one of: ${SOURCES.join(", ")}` },
      { status: 400 },
    );
  }

  let options: Record<string, unknown> = {};
  try {
    options = (await request.json()) as Record<string, unknown>;
  } catch {
    // Body is optional.
  }

  try {
    const results = await new PipelineService().run(source, {
      hdxRows: typeof options.hdxRows === "number" ? options.hdxRows : undefined,
      ckanRows:
        typeof options.ckanRows === "number" ? options.ckanRows : undefined,
      ckanQuery:
        typeof options.ckanQuery === "string" ? options.ckanQuery : undefined,
      wfsLayer:
        typeof options.wfsLayer === "string" ? options.wfsLayer : undefined,
      wfsMaxFeatures:
        typeof options.wfsMaxFeatures === "number"
          ? options.wfsMaxFeatures
          : undefined,
      all: options.all === true,
    });
    return Response.json({ ok: true, source, results });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
