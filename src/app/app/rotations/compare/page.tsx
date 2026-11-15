import type { Metadata } from "next";
import { CompareBoard } from "@/components/decision/CompareBoard";
import { StateNotice } from "@/components/decision/StateNotice";
import { PageHeader } from "@/components/layout/PageHeader";
import { getRotationScenarios } from "@/lib/data/client";

export const metadata: Metadata = { title: "Compare rotations" };

export default async function ComparePage() {
  const scenarios = await getRotationScenarios();

  return (
    <>
      <PageHeader
        title="Compare"
        subtitle="Set your priorities, see which demonstration strategy fits, then judge the trade-offs"
      />
      {scenarios.length < 2 ? (
        <StateNotice variant="insufficient" title="At least two strategies are needed to compare">
          Only {scenarios.length} strategy is available, so there is nothing to rank.
        </StateNotice>
      ) : (
        <CompareBoard scenarios={scenarios} />
      )}
    </>
  );
}
