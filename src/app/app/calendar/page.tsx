import type { Metadata } from "next";
import { PlantingStudio } from "@/components/decision/PlantingStudio";
import { StateNotice } from "@/components/decision/StateNotice";
import { PageHeader } from "@/components/layout/PageHeader";
import { getPlantingWindows, getRotationScenarios } from "@/lib/data/client";

export const metadata: Metadata = { title: "Planting Calendar" };

export default async function CalendarPage() {
  const [windows, scenarios] = await Promise.all([getPlantingWindows(), getRotationScenarios()]);

  return (
    <>
      <PageHeader title="Planting Calendar" subtitle="Choose a strategy and a month, then try planting a crop on each parcel" />
      {windows.length === 0 || scenarios.length === 0 ? (
        <StateNotice variant="insufficient" title="Not enough data to suggest planting windows">
          Windows need local rainfall history and a soil moisture reading at 30 cm.
        </StateNotice>
      ) : (
        <PlantingStudio windows={windows} scenarios={scenarios} />
      )}
    </>
  );
}
