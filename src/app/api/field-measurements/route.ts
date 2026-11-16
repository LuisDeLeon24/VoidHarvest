import { FIELD_BASELINE_ID } from "@/lib/field-measurements/baseline";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { FieldCampaign, FieldCampaignResponse, FieldQuadrantMeasurement } from "@/types";

export async function GET(request: Request) {
  const campaignId = new URL(request.url).searchParams.get("campaignId") ?? FIELD_BASELINE_ID;
  if (!/^[a-z0-9-]{1,100}$/i.test(campaignId)) {
    return Response.json({ ok: false, error: "campaignId has an invalid format." }, { status: 400 });
  }

  try {
    const supabase = createServerSupabaseClient();
    const [campaignResult, quadrantResult] = await Promise.all([
      supabase.from("field_campaigns")
        .select("id,title,project,site,municipality,department,measured_on,report,created_at,updated_at")
        .eq("id", campaignId)
        .maybeSingle(),
      supabase.from("field_quadrant_measurements")
        .select("quadrant_code,crop,neighboring_unmeasured_crop,soil_depth_cm,moisture_sensor_1_pct,moisture_sensor_2_pct,relative_moisture_avg_pct,soil_temperature_c,infiltration_seconds,tube_insertion_depth_cm,measured_on")
        .eq("campaign_id", campaignId)
        .order("quadrant_code", { ascending: true }),
    ]);

    if (campaignResult.error) throw campaignResult.error;
    if (quadrantResult.error) throw quadrantResult.error;
    if (!campaignResult.data) {
      return Response.json({ ok: false, error: "Field measurement campaign not found." }, { status: 404 });
    }

    const data: FieldCampaignResponse = {
      campaign: campaignResult.data as unknown as FieldCampaign,
      quadrants: (quadrantResult.data ?? []) as FieldQuadrantMeasurement[],
    };
    return Response.json({ ok: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown database error.";
    return Response.json({ ok: false, error: `Field measurement query failed: ${message}` }, { status: 502 });
  }
}
