import type { Metadata } from "next";
import { RotationStudio } from "@/components/decision/RotationStudio";
import { StateNotice } from "@/components/decision/StateNotice";
import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { getRotationScenarios } from "@/lib/data/client";

export const metadata: Metadata = { title: "Rotations" };

export default async function RotationsPage() {
  const scenarios = await getRotationScenarios();

  return (
    <>
      <PageHeader
        title="Rotations"
        subtitle="Pick a strategy and scrub through 24 months to see what each parcel would look like"
        actions={
          <ButtonLink href="/app/rotations/compare" variant="secondary">
            Compare by priority
          </ButtonLink>
        }
      />

      {scenarios.length === 0 ? (
        <StateNotice variant="insufficient" title="Not enough data to propose rotations">
          We need farm context and at least one local soil reading before strategies can be compared.
        </StateNotice>
      ) : (
        <RotationStudio scenarios={scenarios} />
      )}
    </>
  );
}
