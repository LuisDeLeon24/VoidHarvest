import { getRegionReport } from "@/lib/services/reports";

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

export async function GET() {
  try {
    const data = await getRegionReport();
    return Response.json({ ok: true, data });
  } catch (error) {
    return Response.json({ ok: false, error: message(error) }, { status: 502 });
  }
}
