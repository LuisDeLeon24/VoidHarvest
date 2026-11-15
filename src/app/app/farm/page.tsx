"use client";

import Link from "next/link";
import { FarmViewport } from "@/components/farm/FarmViewport";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { priorityLabels } from "@/lib/demo/rankScenarios";
import { departments } from "@/lib/mock/departments";
import { useSession } from "@/lib/session/sessionStore";
import { formatNumber } from "@/lib/utils";

/**
 * Farm Settings — discrete post-onboarding edits.
 * Full onboarding lives at /onboarding only. Parcel geometry: Field Zones.
 */
export default function FarmSettingsPage() {
  const farm = useFarmTwin((s) => s.farm);
  const parcels = useFarmTwin((s) => s.parcels);
  const cropAssignment = useFarmTwin((s) => s.cropAssignment);
  const priorityOrder = useFarmTwin((s) => s.priorityOrder);
  const restoreDemoFarm = useFarmTwin((s) => s.restoreDemoFarm);
  const enterDemo = useSession((s) => s.enterDemo);
  const phase = useSession((s) => s.phase);

  const department = departments.find((d) => d.id === farm.departmentId);

  return (
    <>
      <PageHeader
        title="Farm Settings"
        subtitle="Session farm profile. Reshape parcels in Field Zones — the registration wizard is not repeated here."
      />

      <div className="mb-6 flex flex-wrap gap-2">
        <ButtonLink href="/app/zones">Edit parcels</ButtonLink>
        <ButtonLink href="/app/rotations/compare" variant="secondary">
          Priorities
        </ButtonLink>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            if (window.confirm("Load the demonstration seed farm for this session?")) {
              enterDemo();
            }
          }}
        >
          Load demo farm
        </Button>
        <Link href="/app" className="focus-ring inline-flex items-center px-3 text-[13.5px] text-ink-soft hover:text-ink">
          Overview
        </Link>
      </div>

      <p className="mb-6 text-[12.5px] text-ink-muted">
        {phase === "ready" && farm.source === "wizard"
          ? "Your onboarding farm for this browser session."
          : phase === "demo" || farm.source === "seed"
            ? "Demonstration seed farm. New accounts use Create account → onboarding instead."
            : "Session farm."}
      </p>

      <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <FarmViewport
          mode="zones"
          chrome="bare"
          heightClassName="aspect-[16/10] min-h-[260px]"
          showLabels
          caption={parcels.length ? "Shared twin used across the platform." : "No parcels — open Field Zones or load the demo."}
        />

        <div>
          <h2 className="text-[18px] font-light tracking-wide text-ink">{farm.name || "Untitled farm"}</h2>
          <dl className="mt-4 space-y-3 text-[13.5px]">
            <div>
              <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Location</dt>
              <dd className="mt-0.5 text-ink-soft">
                {farm.municipality || department?.name
                  ? `${farm.municipality || "—"}${department ? `, ${department.name}` : ""}`
                  : farm.source === "seed"
                    ? "Guatemalan highlands (demo)"
                    : "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Area</dt>
              <dd className="mt-0.5 text-ink-soft">{farm.areaHa != null ? `${formatNumber(farm.areaHa, 1)} ha` : "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Parcels</dt>
              <dd className="mt-0.5 text-ink-soft">
                {parcels.length
                  ? parcels.map((p) => `${p.name}${cropAssignment[p.id]?.crop ? ` (${cropAssignment[p.id].crop})` : ""}`).join(", ")
                  : "None"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Priorities</dt>
              <dd className="mt-0.5 text-ink-soft">{priorityOrder.map((k) => priorityLabels[k]).join(" › ")}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Conditions</dt>
              <dd className="mt-0.5 leading-relaxed text-ink-soft">
                {farm.soilNote || "—"}
                {farm.irrigationNote ? ` · ${farm.irrigationNote}` : ""}
              </dd>
            </div>
          </dl>
          {farm.source === "seed" && (
            <button
              type="button"
              className="focus-ring mt-4 text-[12.5px] text-ink-muted hover:text-ink"
              onClick={() => restoreDemoFarm()}
            >
              Reset demo geometry
            </button>
          )}
        </div>
      </div>
    </>
  );
}
