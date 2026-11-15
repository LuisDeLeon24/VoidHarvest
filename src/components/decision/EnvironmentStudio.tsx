"use client";

import { MissingBadge, SourceStatusNote } from "@/components/decision/DataBadges";
import { EnvCard } from "@/components/decision/EnvCard";
import { FarmViewport } from "@/components/farm/FarmViewport";
import { LayerToggles } from "@/components/farm/LayerToggles";
import { twinLayerMeta } from "@/components/farm/viewportModes";
import { Icon } from "@/components/ui/Icon";
import { InformationPanel } from "@/components/ui/InformationPanel";
import { RiskIndicator } from "@/components/ui/RiskIndicator";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { useReducedMotionPreference } from "@/lib/useMediaQuery";
import type { EnvObservation, EnvTheme, NasaSource, RiskGap, RotationScenario, Severity, Trend } from "@/types/decision";
import type { TwinLayerId } from "@/types/farm-twin";

/** Which twin layer draws each environment theme on the farm. */
const themeLayer: Record<EnvTheme, TwinLayerId> = {
  rain: "rain",
  soil_moisture: "moisture",
  heat_sun: "temp",
  crop_greenness: "ndvi",
  plant_stress: "stress",
  slope_runoff: "erosion",
};

/** The direction that is bad news for each theme. A reading moving that way raises a visible alert. */
const adverse: Record<EnvTheme, Trend> = {
  rain: "falling",
  soil_moisture: "falling",
  heat_sun: "rising",
  crop_greenness: "falling",
  plant_stress: "rising",
  slope_runoff: "rising",
};

const groups: Array<{ id: string; title: string; blurb: string; themes: EnvTheme[] }> = [
  { id: "water", title: "Water", blurb: "Rain that arrives and moisture that stays.", themes: ["rain", "soil_moisture"] },
  { id: "climate", title: "Climate", blurb: "Heat and sunlight over the season.", themes: ["heat_sun"] },
  { id: "vegetation", title: "Vegetation", blurb: "How the crop looks and how it is coping.", themes: ["crop_greenness", "plant_stress"] },
  { id: "terrain", title: "Terrain", blurb: "Where water runs off and soil can wash away.", themes: ["slope_runoff"] },
];

interface Alert {
  id: string;
  title: string;
  body: string;
  severity: Severity;
  layer?: TwinLayerId;
  gap?: boolean;
}

/** Alerts come from the data itself: adverse trends first, then the most severe risks and data gaps. */
function buildAlerts(observations: EnvObservation[], risks: RiskGap[]): Alert[] {
  const fromTrends: Alert[] = observations
    .filter((o) => o.trend === adverse[o.theme])
    .map((o) => ({
      id: `trend-${o.id}`,
      title: `${o.title}: ${o.trend}`,
      body: o.meaning,
      severity: "medium" as const,
      layer: themeLayer[o.theme],
    }));
  const rank = { high: 0, medium: 1, low: 2 } as const;
  const fromRisks: Alert[] = risks
    .filter((r) => r.severity !== "low")
    .sort((a, b) => rank[a.severity] - rank[b.severity])
    .map((r) => ({ id: r.id, title: r.title, body: r.body, severity: r.severity, gap: r.kind === "data_gap" }));
  return [...fromRisks.filter((r) => r.severity === "high").slice(0, 1), ...fromTrends, ...fromRisks.filter((r) => r.severity !== "high")].slice(0, 5);
}

/**
 * Environment screen on the farm twin: visible alerts first, the farm with switchable layers, then readings grouped
 * Water / Climate / Vegetation / Terrain as flat rows. "Show on farm" turns on the matching twin layer.
 */
export function EnvironmentStudio({
  observations,
  sources,
  risks,
  scenarios,
}: {
  observations: EnvObservation[];
  sources: NasaSource[];
  risks: RiskGap[];
  scenarios: RotationScenario[];
}) {
  const setLayer = useFarmTwin((s) => s.setLayer);
  const layers = useFarmTwin((s) => s.layers);
  const reduced = useReducedMotionPreference();
  const alerts = buildAlerts(observations, risks);

  function showOnFarm(layer: TwinLayerId) {
    setLayer(layer, true);
    document.getElementById("env-farm")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  }

  return (
    <div className="space-y-12">
      {/* Alerts */}
      {alerts.length > 0 && (
        <section aria-labelledby="alerts-title">
          <h2 id="alerts-title" className="mb-3 flex items-center gap-2 text-[17px] font-medium tracking-wide text-ink">
            <Icon name="alert" className="h-[18px] w-[18px] text-harvest" />
            Needs your attention
          </h2>
          <ul className="divide-y divide-sand-300/70 border-y border-sand-300/70">
            {alerts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start gap-x-5 gap-y-2 py-3.5">
                <div className="min-w-0 flex-1 basis-72">
                  <p className="text-[14.5px] font-medium text-ink">{a.title}</p>
                  <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">{a.body}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  <RiskIndicator severity={a.severity} />
                  {a.gap && <MissingBadge>Data gap</MissingBadge>}
                  {a.layer && (
                    <button
                      type="button"
                      onClick={() => showOnFarm(a.layer!)}
                      aria-pressed={layers[a.layer]}
                      className="focus-ring neu-interactive px-3 py-1.5 text-[12.5px] text-ink"
                    >
                      Show on farm
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* The farm with layers */}
      <section id="env-farm" aria-labelledby="env-farm-title" className="scroll-mt-6 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="env-farm-title" className="text-[17px] font-medium tracking-wide text-ink">
              The farm, layer by layer
            </h2>
            <p className="mt-0.5 max-w-2xl text-[13px] leading-snug text-ink-soft">Switch a layer on to see where it matters on your parcels.</p>
          </div>
        </div>
        <LayerToggles />
        <FarmViewport
          mode="environment"
          scenarios={scenarios}
          caption="Demonstration layers drawn from the demo parcels. They show how each product would look over a farm: they are not retrieved NASA data or field measurements."
        />
      </section>

      {/* Readings by group */}
      {groups.map((g) => {
        const items = observations.filter((o) => g.themes.includes(o.theme));
        if (items.length === 0) return null;
        return (
          <section key={g.id} aria-labelledby={`group-${g.id}`}>
            <div className="mb-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h2 id={`group-${g.id}`} className="text-[20px] font-light tracking-wide text-ink">
                {g.title}
              </h2>
              <p className="text-[13px] text-ink-muted">{g.blurb}</p>
            </div>
            <div className="mt-3 grid gap-x-10 gap-y-8 md:grid-cols-2">
              {items.map((o) => {
                const layer = themeLayer[o.theme];
                return (
                  <EnvCard
                    key={o.id}
                    obs={o}
                    action={
                      <button
                        type="button"
                        onClick={() => showOnFarm(layer)}
                        aria-pressed={layers[layer]}
                        className="focus-ring neu-interactive px-3 py-1.5 text-[12.5px] text-ink"
                      >
                        Show {twinLayerMeta[layer].label.toLowerCase()} on farm
                      </button>
                    }
                  />
                );
              })}
            </div>
          </section>
        );
      })}

      <InformationPanel title="Where each theme is meant to come from" summary="Planned NASA sources. Nothing retrieved yet." icon="satellite">
        <ul className="space-y-3">
          {sources.map((s) => (
            <li key={s.id} className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-ink">
                  {s.name} <span className="font-normal text-ink-soft">· {s.variable}</span>
                </p>
                <p className="text-[12.5px] text-ink-soft">
                  {s.nominalResolution} · {s.cadence}
                </p>
              </div>
              <SourceStatusNote statuses={s.statuses} />
            </li>
          ))}
        </ul>
      </InformationPanel>
    </div>
  );
}
