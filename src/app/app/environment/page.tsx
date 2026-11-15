import type { Metadata } from "next";
import { EnvironmentStudio } from "@/components/decision/EnvironmentStudio";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { getEnvObservations, getNasaSources, getRisksAndGaps, getRotationScenarios } from "@/lib/data/client";

export const metadata: Metadata = { title: "Environment" };

export default async function EnvironmentPage() {
  const [observations, sources, risks, scenarios] = await Promise.all([
    getEnvObservations(),
    getNasaSources(),
    getRisksAndGaps(),
    getRotationScenarios(),
  ]);

  return (
    <>
      <PageHeader title="Environment" subtitle="What the sky and soil are doing, in plain language" />

      {observations.length === 0 ? (
        <EmptyState title="No environment data yet" icon="environment">
          Connect a data source to see rain, soil moisture, heat, greenness, plant stress and slope.
        </EmptyState>
      ) : (
        <EnvironmentStudio observations={observations} sources={sources} risks={risks} scenarios={scenarios} />
      )}
    </>
  );
}
