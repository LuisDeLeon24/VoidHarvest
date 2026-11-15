import type { Metadata } from "next";
import { ZoneExplorer } from "@/components/decision/ZoneExplorer";
import { PageHeader } from "@/components/layout/PageHeader";
import { getFieldZones } from "@/lib/data/client";

export const metadata: Metadata = { title: "Field Zones" };

export default async function ZonesPage() {
  const zones = await getFieldZones();

  return (
    <>
      <PageHeader
        title="Field Zones"
        subtitle="Explore the parcels in 3D or reshape them in 2D. Planned readings: five points per zone, at the surface and at 30 cm"
      />
      <ZoneExplorer zones={zones} />
    </>
  );
}
