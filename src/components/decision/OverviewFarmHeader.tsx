"use client";

import { Badge } from "@/components/ui/Badge";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { formatNumber } from "@/lib/utils";

/** Overview title reads the session twin so a wizard-built farm replaces the demo name. */
export function OverviewFarmHeader() {
  const farm = useFarmTwin((s) => s.farm);

  return (
    <header className="mb-7">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted">Farm intelligence</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-[30px] font-light leading-tight tracking-[0.05em] text-ink">{farm.name || "My farm"}</h1>
        {farm.isIllustrative && <Badge tone="muted">Illustrative farm</Badge>}
        {farm.source === "wizard" && farm.setupComplete && <Badge tone="muted">Session setup</Badge>}
      </div>
      <p className="mt-1 text-[14.5px] tracking-wide text-ink-soft">
        {farm.municipality || (farm.source === "seed" ? "Guatemalan highlands" : "Location not set")}
        {farm.areaHa != null ? ` · ${formatNumber(farm.areaHa)} ha` : ""}
        {farm.season ? ` · ${farm.season}` : ""}
        {farm.currentCrop ? ` · ${farm.currentCrop}` : ""}
      </p>
    </header>
  );
}
