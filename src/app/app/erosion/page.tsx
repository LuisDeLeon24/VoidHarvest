import type { Metadata } from "next";
import { Suspense } from "react";
import { ErosionExplorer } from "@/components/erosion/ErosionExplorer";
import { PageHeader } from "@/components/layout/PageHeader";
import { farms } from "@/lib/mock/farms";

export const metadata: Metadata = { title: "Erosion" };

export default function ErosionPage({ searchParams }: { searchParams: Promise<{ farm?: string | string[] }> }) {
  return (
    <>
      <PageHeader
        title="Erosion"
        subtitle="Soil-loss risk by lot · RUSLE-style demo using planned NASA layers (SMAP, SRTM, GPM)"
      />
      <Suspense fallback={<p className="py-10 text-center text-ink-muted">Loading erosion model…</p>}>
        <ErosionContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ErosionContent({ searchParams }: { searchParams: Promise<{ farm?: string | string[] }> }) {
  const { farm } = await searchParams;
  const requested = Array.isArray(farm) ? farm[0] : farm;
  const initialFarmId = farms.some((f) => f.id === requested) ? (requested as string) : "6";
  return <ErosionExplorer key={initialFarmId} initialFarmId={initialFarmId} />;
}
