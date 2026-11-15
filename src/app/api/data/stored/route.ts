import { getStoredData } from "@/lib/supabase/queries";

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

export async function GET() {
  try {
    const data = await getStoredData();
    return Response.json({ ok: true, data });
  } catch (error) {
    return Response.json({ ok: false, error: message(error) }, { status: 502 });
  }
}
