import { timingSafeEqual } from "node:crypto";

import { PipelineService } from "@/lib/services/pipeline";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { DataSourceId } from "@/types";

const SOURCES: DataSourceId[] = ["hdx", "ckan", "wfs", "prices"];

function isSource(value: string): value is DataSourceId {
  return SOURCES.includes(value as DataSourceId);
}

function isAuthorized(request: Request): boolean {
  const expected = process.env.SYNC_API_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ source: string }> },
) {
  if (!process.env.SYNC_API_TOKEN) {
    return Response.json({ ok: false, error: "Sync API is disabled: SYNC_API_TOKEN is not configured." }, { status: 503 });
  }
  if (!isAuthorized(request)) {
    return Response.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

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
    const results = await new PipelineService(createAdminSupabaseClient()).run(source, {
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
