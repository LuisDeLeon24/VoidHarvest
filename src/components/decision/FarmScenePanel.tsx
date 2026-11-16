"use client";

import { DataKindBadge } from "@/components/decision/DataBadges";
import { FarmViewport } from "@/components/farm/FarmViewport";
import { RiskIndicator } from "@/components/ui/RiskIndicator";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { cn } from "@/lib/utils";
import type { Severity } from "@/types/decision";

type Level = "none" | "mild" | "moderate" | "severe";

const stressWord: Record<Level, string> = { none: "No stress", mild: "Mild stress", moderate: "Moderate stress", severe: "Severe stress" };
const stressSeverity: Record<Level, Severity | null> = { none: null, mild: "low", moderate: "medium", severe: "high" };
const levelOf = (i: number): Level => (i < 0.2 ? "none" : i < 0.4 ? "mild" : i < 0.6 ? "moderate" : "severe");

/**
 * Panoramic 3D farm (full width) from the farm twin, with parcel chips. Clicking a parcel in 3D and pressing a chip do
 * the same thing: both write the twin selection, and the chips are the keyboard and screen-reader path.
 */
export function FarmScenePanel({ className }: { className?: string }) {
  const parcels = useFarmTwin((s) => s.parcels);
  const selection = useFarmTwin((s) => s.selection);
  const selectParcel = useFarmTwin((s) => s.selectParcel);
  const parcel = parcels.find((p) => p.id === selection.parcelId) ?? null;
  const level = parcel ? levelOf(parcel.demo.stressIndex) : null;

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <FarmViewport
        mode="overview"
        label="Conceptual panoramic 3D schematic of the demo farm's parcels on rolling terrain, tinted by demonstration water stress. Drag to orbit. Use the zone buttons below to select a zone."
        caption="Conceptual schematic, not a map. Drier-looking soil and straw-coloured crops mean more demonstration water stress."
      />

      <div>
        <ul className="flex flex-wrap gap-2" aria-label="Select a zone">
          {parcels.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={selection.parcelId === p.id}
                onClick={() => selectParcel(selection.parcelId === p.id ? null : p.id)}
                className={cn(
                  "focus-ring rounded-xl px-3.5 py-2 text-[13px] transition-[box-shadow,color]",
                  selection.parcelId === p.id ? "neu-pressed font-medium text-ink" : "neu-interactive text-ink-soft",
                )}
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>

        <div aria-live="polite" className="mt-3 min-h-[3.25rem]">
          {parcel && level ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-sand-300/70 py-3 text-[13px]">
              <div className="min-w-[10rem]">
                <p className="font-medium text-ink">{parcel.name}</p>
                <p className="text-ink-soft">{parcel.description}</p>
              </div>
              <p className="text-ink-soft">
                <span className="text-[18px] font-light text-ink">{parcel.demo.surfaceMoisturePct}%</span> surface moisture
                <DataKindBadge kind="satellite" className="ml-1.5" />
              </p>
              <p className="flex items-center gap-2 text-ink-soft">
                {stressSeverity[level] ? <RiskIndicator severity={stressSeverity[level]!} prefix="Water stress" /> : stressWord[level]}
              </p>
              <p className="flex items-center gap-1.5 text-ink-soft">
                Local reading <DataKindBadge kind="pending" />
              </p>
            </div>
          ) : (
            <p className="px-1 text-[12.5px] text-ink-muted">Select a zone to see its moisture and water stress.</p>
          )}
        </div>
      </div>
    </div>
  );
}
