"use client";

import { useEffect, useMemo, useState } from "react";
import { DataKindBadge, UncertaintyNote } from "@/components/decision/DataBadges";
import { phaseStyle } from "@/components/decision/RotationTimeline";
import { FarmViewport } from "@/components/farm/FarmViewport";
import { Badge } from "@/components/ui/Badge";
import { Disclosure } from "@/components/ui/Disclosure";
import { Icon } from "@/components/ui/Icon";
import { MetricStrip } from "@/components/ui/MetricStrip";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import {
  PLAYBACK_LABEL,
  WINDOW_MONTHS,
  activePhase,
  averageCoverPct,
  monthLabel,
  monthName,
  playbackFor,
  stageText,
} from "@/lib/farm/playback";
import { cn, formatNumber, formatQ } from "@/lib/utils";
import type { RotationScenario } from "@/types/decision";

const TICK_MS = 700;

/** Short names for the segmented control (the full name stays in the heading and tooltip). */
const shortName: Record<string, string> = {
  current: "Current practice",
  "soil-health": "Soil Health",
  "water-resilience": "Water Resilience",
};

const erosionTone = { low: "good", moderate: "warn", high: "bad" } as const;

function BulletList({ items, tone }: { items: string[]; tone: "good" | "bad" | "neutral" }) {
  const dot = { good: "bg-leaf", bad: "bg-crimson", neutral: "bg-sand-500" }[tone];
  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li key={item} className="flex gap-2 text-[13.5px] leading-snug text-ink-soft">
          <span aria-hidden="true" className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
          {item}
        </li>
      ))}
    </ul>
  );
}

/** Round icon-only control with a tooltip and an accessible name. */
function RoundButton({ label, icon, onClick, disabled }: { label: string; icon: "play" | "pause" | "reset"; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="focus-ring neu-interactive flex h-10 w-10 shrink-0 items-center justify-center text-ink disabled:opacity-50"
    >
      <Icon name={icon} className="h-[18px] w-[18px]" />
    </button>
  );
}

/**
 * Rotations as a studio, not a stack of cards.
 *  strategy (segmented) -> twin scenario | 24-month timeline (scrub / play / pause / reset) -> twin month
 *  full-width FarmViewport | compact metrics | accordions for benefits, risks and evidence.
 * Everything on the farm is a demonstration playback of the strategy timeline, not a simulation.
 */
export function RotationStudio({ scenarios }: { scenarios: RotationScenario[] }) {
  const scenarioId = useFarmTwin((s) => s.scenarioId);
  const monthIndex = useFarmTwin((s) => s.monthIndex);
  const parcels = useFarmTwin((s) => s.parcels);
  const cropAssignment = useFarmTwin((s) => s.cropAssignment);
  const selection = useFarmTwin((s) => s.selection);
  const setScenario = useFarmTwin((s) => s.setScenario);
  const setMonth = useFarmTwin((s) => s.setMonth);
  const selectParcel = useFarmTwin((s) => s.selectParcel);
  const [playing, setPlaying] = useState(false);

  const scenario = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0];

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const { monthIndex: m, setMonth: set } = useFarmTwin.getState();
      if (m >= WINDOW_MONTHS - 1) {
        setPlaying(false);
        return;
      }
      set(m + 1);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [playing]);

  const states = useMemo(() => playbackFor(scenario, monthIndex, parcels, cropAssignment), [scenario, monthIndex, parcels, cropAssignment]);
  const phase = scenario ? activePhase(scenario, monthIndex) : null;

  if (!scenario) return null;
  const { results, profitability, sustainability } = scenario;
  const atEnd = monthIndex >= WINDOW_MONTHS - 1;

  function togglePlay() {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setMonth(0);
    setPlaying(true);
  }

  return (
    <div className="space-y-8">
      {/* Strategy */}
      <section aria-labelledby="strategy-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="strategy-title" className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
              Strategy
            </h2>
            <SegmentedControl
              label="Rotation strategy"
              className="mt-2"
              value={scenario.id}
              onChange={setScenario}
              options={scenarios.map((s) => ({ value: s.id, label: shortName[s.id] ?? s.name, hint: s.tagline }))}
            />
          </div>
          <DataKindBadge kind="model" detail="Crop-water model (planned)" />
        </div>
        <div>
          <p className="text-[22px] font-light tracking-wide text-ink">{scenario.name}</p>
          <p className="mt-0.5 text-[14px] text-ink-soft">{scenario.tagline}</p>
          <p className="mt-2 max-w-3xl text-[14.5px] leading-relaxed text-ink-soft">{scenario.summary}</p>
        </div>
      </section>

      {/* The farm */}
      <section aria-label="Farm playback" className="space-y-4">
        <FarmViewport
          mode="rotations"
          scenarios={scenarios}
          caption={`${PLAYBACK_LABEL} Parcels with more demonstration water stress establish a thinner canopy.`}
        >
          <div className="pointer-events-none absolute left-3 top-3 z-20 max-w-[70%] rounded-xl bg-surface-base/85 px-3.5 py-2 backdrop-blur-sm">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">{monthLabel(monthIndex)}</p>
            <p className="text-[14px] font-medium text-ink">{phase ? phase.crop : "Between phases"}</p>
          </div>
        </FarmViewport>

        {/* Timeline */}
        <div>
          <div className="flex items-center gap-3">
            <RoundButton label={playing ? "Pause playback" : atEnd ? "Replay from the start" : "Play the 24 months"} icon={playing ? "pause" : "play"} onClick={togglePlay} />
            <RoundButton
              label="Reset to month 1"
              icon="reset"
              onClick={() => {
                setPlaying(false);
                setMonth(0);
              }}
              disabled={monthIndex === 0 && !playing}
            />
            <div className="min-w-0 flex-1" aria-live="polite">
              <p className="truncate text-[14px] font-medium text-ink">
                Month {monthIndex + 1} of {WINDOW_MONTHS} · {monthLabel(monthIndex)}
              </p>
              <p className="truncate text-[12.5px] text-ink-soft">
                {phase ? `${phase.period}: ${phase.crop} (${phase.role.toLowerCase()})` : "No phase scheduled"}
              </p>
            </div>
          </div>

          <div className="mt-4 px-2">
            <ol aria-hidden="true" className="mb-1.5 grid gap-px" style={{ gridTemplateColumns: `repeat(${WINDOW_MONTHS}, minmax(0, 1fr))` }}>
              {scenario.timeline.map((p) => (
                <li
                  key={p.id}
                  title={`${p.crop} · ${p.period}`}
                  className={cn(
                    "flex h-8 items-center justify-center truncate rounded-md px-1 text-center text-[11px] font-medium leading-none",
                    phaseStyle(p.role),
                    p.id === phase?.id ? "ring-2 ring-ink/60" : "opacity-80",
                  )}
                  style={{ gridColumn: `${p.startMonth + 1} / span ${p.durationMonths}` }}
                >
                  <span className="truncate">{p.crop}</span>
                </li>
              ))}
            </ol>
            <input
              type="range"
              min={0}
              max={WINDOW_MONTHS - 1}
              step={1}
              value={monthIndex}
              onChange={(e) => {
                setPlaying(false);
                setMonth(Number(e.target.value));
              }}
              aria-label="Month in the 24-month rotation"
              aria-valuetext={`Month ${monthIndex + 1}, ${monthLabel(monthIndex)}${phase ? `: ${phase.crop}` : ""}`}
              className="focus-ring h-6 w-full cursor-pointer accent-[#d9780f]"
            />
            <div aria-hidden="true" className="grid text-[10.5px] text-ink-muted" style={{ gridTemplateColumns: `repeat(${WINDOW_MONTHS}, minmax(0, 1fr))` }}>
              {Array.from({ length: WINDOW_MONTHS }, (_, i) => (
                <span key={i} className={cn("text-center", i % 12 === 0 && "font-semibold text-ink-soft")}>
                  {i % 3 === 0 ? monthName(i) : ""}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Per-parcel readout: the text twin of the colours in 3D */}
        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-ink-soft">This month on each parcel</h3>
            <p className="text-[12.5px] text-ink-muted">Average ground cover {averageCoverPct(states)}%</p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Crop on each parcel">
            {parcels.map((p, i) => {
              const s = states[i];
              const on = selection.parcelId === p.id;
              if (!s) return null;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => selectParcel(on ? null : p.id)}
                    className={cn(
                      "focus-ring flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13px]",
                      on ? "neu-pressed" : "neu-interactive",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block font-medium text-ink">{p.name}</span>
                      <span className="block truncate text-ink-soft">
                        {s.crop} · {stageText[s.stage].toLowerCase()}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[18px] font-light text-ink">
                      {Math.round(s.cover * 100)}
                      <span className="text-[12px] text-ink-muted">% cover</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Compact metrics */}
      <section aria-label="Strategy results" className="space-y-2">
        <MetricStrip
          label="Strategy results over 24 months"
          items={[
            {
              label: "Grain yield",
              value: String(results.yieldTHa),
              unit: "t/ha",
              hint: results.uncertainty.low && results.uncertainty.high ? `Range ${results.uncertainty.low}–${results.uncertainty.high}` : undefined,
            },
            { label: "Water stress", value: String(results.droughtStressDays), unit: "days", hint: `Irrigation ${results.irrigationMm} mm` },
            { label: "Soil health", value: `${sustainability.soilHealthIndex}`, unit: "/ 100", hint: `Covered ${sustainability.soilCoverMonthsPerYear} mo/yr` },
            { label: "Net margin", value: formatQ(profitability.netMarginQHa), hint: "per ha, 24 months" },
          ]}
        />
        <p className="text-[12.5px] text-ink-muted">
          Water productivity {results.waterProductivityKgM3} kg/m³ · Rain used {formatNumber(results.rainfallUsedMm)} mm · Erosion risk{" "}
          <Badge tone={erosionTone[sustainability.erosionRisk]}>{sustainability.erosionRisk}</Badge>
        </p>
      </section>

      {/* Accordions */}
      <section aria-label="Benefits, risks and evidence">
        <Disclosure title="Benefits" icon="check" summary={scenario.benefits[0]}>
          <BulletList items={scenario.benefits} tone="good" />
        </Disclosure>
        <Disclosure title={`Risks (${scenario.risks.length})`} icon="alert" summary={scenario.risks[0]}>
          <BulletList items={scenario.risks} tone="bad" />
        </Disclosure>
        <Disclosure title="Evidence, uncertainty and missing data" icon="layers">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h4 className="mb-1.5 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Evidence that would support this</h4>
              <BulletList items={scenario.evidence} tone="neutral" />
            </div>
            <div>
              <h4 className="mb-1.5 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Missing data</h4>
              <BulletList items={scenario.missingData} tone="neutral" />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <UncertaintyNote uncertainty={scenario.uncertainty} />
            <UncertaintyNote uncertainty={results.uncertainty} unit="t/ha" />
          </div>
          <p className="mt-3 text-[12px] text-ink-muted">
            Provenance: {scenario.provenance.label}. {results.provenance.note}
          </p>
        </Disclosure>
      </section>
    </div>
  );
}
