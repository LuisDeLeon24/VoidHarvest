"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PriorityOrderList } from "@/components/decision/PriorityOrderList";
import { Icon } from "@/components/ui/Icon";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { prioritiesFromOrder, priorityLabels, rankScenarios } from "@/lib/demo/rankScenarios";
import { cn, formatNumber, formatQ } from "@/lib/utils";
import type { PriorityKey, PriorityOrder, RotationScenario, ScenarioScore } from "@/types/decision";

const RANK_WORD = ["Best match", "Second", "Third"] as const;

const EROSION_SCORE: Record<"low" | "moderate" | "high", number> = {
  low: 100,
  moderate: 55,
  high: 20,
};

const CONFIDENCE_SCORE: Record<"low" | "medium" | "high", number> = {
  high: 100,
  medium: 55,
  low: 25,
};

type MetricId = "stress" | "soil" | "yield" | "margin" | "erosion" | "confidence";

interface MetricSpec {
  id: MetricId;
  label: string;
  unit: string;
  /** Plain-language note: which direction favours the farmer. */
  betterLabel: string;
  value: (s: RotationScenario) => number;
  /** 0–100 bar fill derived from the same unit as `value` (never mixed across metrics). */
  bar: (s: RotationScenario, maxAbs: number) => number;
  format: (s: RotationScenario) => string;
}

const metrics: MetricSpec[] = [
  {
    id: "stress",
    label: "Water stress",
    unit: "dry-spell days / season",
    betterLabel: "Fewer days is better · longer bar = fewer days",
    value: (s) => s.results.droughtStressDays,
    bar: (s, max) => (max <= 0 ? 0 : (1 - s.results.droughtStressDays / max) * 100),
    format: (s) => `${s.results.droughtStressDays} days`,
  },
  {
    id: "soil",
    label: "Soil health",
    unit: "index 0–100",
    betterLabel: "Higher is better",
    value: (s) => s.sustainability.soilHealthIndex,
    bar: (s) => s.sustainability.soilHealthIndex,
    format: (s) => `${s.sustainability.soilHealthIndex}`,
  },
  {
    id: "yield",
    label: "Expected yield",
    unit: "t/ha over the window",
    betterLabel: "Higher is better",
    value: (s) => s.results.yieldTHa,
    bar: (s, max) => (max <= 0 ? 0 : (s.results.yieldTHa / max) * 100),
    format: (s) => `${formatNumber(s.results.yieldTHa, 1)} t/ha`,
  },
  {
    id: "margin",
    label: "Net margin",
    unit: "Q / ha (demo prices)",
    betterLabel: "Higher is better",
    value: (s) => s.profitability.netMarginQHa,
    bar: (s, max) => (max <= 0 ? 0 : (s.profitability.netMarginQHa / max) * 100),
    format: (s) => `${formatQ(s.profitability.netMarginQHa)} / ha`,
  },
  {
    id: "erosion",
    label: "Erosion risk",
    unit: "risk class",
    betterLabel: "Lower risk is better · longer bar = lower risk",
    value: (s) => EROSION_SCORE[s.sustainability.erosionRisk],
    bar: (s) => EROSION_SCORE[s.sustainability.erosionRisk],
    format: (s) => s.sustainability.erosionRisk,
  },
  {
    id: "confidence",
    label: "Confidence",
    unit: "how sure we are of the demo numbers",
    betterLabel: "Higher confidence is better",
    value: (s) => CONFIDENCE_SCORE[s.uncertainty.level],
    bar: (s) => CONFIDENCE_SCORE[s.uncertainty.level],
    format: (s) => `${s.uncertainty.level} confidence`,
  },
];

function strongestWeakest(scenario: RotationScenario, order: PriorityOrder) {
  const ranked = ([...order] as PriorityKey[]).sort((a, b) => scenario.scores[b] - scenario.scores[a]);
  return { strongest: ranked[0], weakest: ranked[ranked.length - 1] };
}

function MetricRow({
  spec,
  ranked,
  byId,
  selectedId,
}: {
  spec: MetricSpec;
  ranked: ScenarioScore[];
  byId: Map<string, RotationScenario>;
  selectedId: string | null;
}) {
  const scenarios = ranked.map((r) => byId.get(r.scenarioId)!).filter(Boolean);
  const maxAbs = Math.max(...scenarios.map((s) => Math.abs(spec.value(s))), 0.0001);

  return (
    <div className="hairline-b py-5 first:pt-0 last:border-b-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-medium tracking-wide text-ink">{spec.label}</h3>
          <p className="text-[12px] text-ink-muted">
            {spec.unit} · {spec.betterLabel}
          </p>
        </div>
      </div>
      <ul className="space-y-2.5" aria-label={`${spec.label} by strategy`}>
        {ranked.map((r) => {
          const s = byId.get(r.scenarioId);
          if (!s) return null;
          const fill = Math.max(4, Math.min(100, spec.bar(s, maxAbs)));
          const selected = r.scenarioId === selectedId;
          return (
            <li key={r.scenarioId} className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3 sm:grid-cols-[minmax(0,12rem)_1fr_7.5rem]">
              <span className={cn("truncate text-[13px]", selected ? "font-medium text-ink" : "text-ink-soft")}>
                <span className="mr-1.5 tabular-nums text-ink-muted">#{r.rank}</span>
                {s.name}
              </span>
              <div className="h-2.5 bg-sand-200/80" role="presentation">
                <div
                  className={cn("h-full transition-[width] duration-300", selected ? "bg-harvest" : "bg-ink/55")}
                  style={{ width: `${fill}%` }}
                />
              </div>
              <span className={cn("text-right text-[13px] tabular-nums capitalize", selected ? "font-medium text-ink" : "text-ink-soft")}>
                {spec.format(s)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Compare strategies by farmer priorities.
 * Uses the DEMO weighted ranker only — scores are invented; not a verified recommendation.
 */
export function CompareBoard({ scenarios }: { scenarios: RotationScenario[] }) {
  const order = useFarmTwin((s) => s.priorityOrder);
  const setPriorityOrder = useFarmTwin((s) => s.setPriorityOrder);
  const setScenario = useFarmTwin((s) => s.setScenario);

  const result = useMemo(() => rankScenarios(scenarios, prioritiesFromOrder(order)), [scenarios, order]);
  const byId = useMemo(() => new Map(scenarios.map((s) => [s.id, s])), [scenarios]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const topId = result.ranked[0]?.scenarioId ?? null;

  useEffect(() => {
    if (!selectedId || !result.ranked.some((r) => r.scenarioId === selectedId)) {
      setSelectedId(topId);
    }
  }, [result.ranked, selectedId, topId]);

  const selectedRank = result.ranked.find((r) => r.scenarioId === selectedId) ?? null;
  const selected = selectedId ? byId.get(selectedId) : null;
  const strengths = selected ? strongestWeakest(selected, order) : null;

  return (
    <div className="space-y-14 md:space-y-16">
      {/* ---- 1. Priorities ---- */}
      <section aria-labelledby="priorities-title" className="max-w-xl">
        <h2 id="priorities-title" className="text-[22px] font-light tracking-wide text-ink md:text-[26px]">
          What matters most?
        </h2>
        <p className="mt-2 max-w-prose text-[14.5px] leading-relaxed text-ink-soft">
          First place counts most in the demonstration ranking. Weights stay fixed; only the order changes.
        </p>
        <PriorityOrderList className="mt-6" order={order} onChange={setPriorityOrder} />
      </section>

      {/* ---- 2. Ranking ---- */}
      <section aria-labelledby="ranking-title" aria-live="polite">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-ink-muted">Demo ranking</p>
            <h2 id="ranking-title" className="mt-1 text-[22px] font-light tracking-wide text-ink md:text-[26px]">
              Strategies for {order.map((k) => priorityLabels[k].toLowerCase()).join(" › ")}
            </h2>
          </div>
          <p className="max-w-sm text-[12.5px] leading-snug text-ink-muted">
            Demonstration only — not a verified recommendation. Scores are invented suitability points, not model output.
          </p>
        </div>

        <ol className="hairline-t">
          {result.ranked.map((r) => {
            const s = byId.get(r.scenarioId);
            if (!s) return null;
            const selected = r.scenarioId === selectedId;
            const { strongest, weakest } = strongestWeakest(s, order);
            return (
              <li key={r.scenarioId} className="hairline-b">
                <button
                  type="button"
                  onClick={() => setSelectedId(r.scenarioId)}
                  aria-pressed={selected}
                  className={cn(
                    "focus-ring flex w-full flex-wrap items-baseline gap-x-6 gap-y-2 py-5 text-left transition-colors",
                    selected ? "bg-sand-100/50" : "hover:bg-sand-50/80",
                  )}
                >
                  <span
                    className={cn(
                      "w-10 shrink-0 text-[34px] font-light leading-none tabular-nums",
                      r.rank === 1 ? "text-harvest" : "text-ink-muted",
                    )}
                  >
                    {r.rank}
                  </span>
                  <span className="min-w-[12rem] flex-1">
                    <span className="block text-[17px] font-medium text-ink">{s.name}</span>
                    <span className="mt-0.5 block text-[13px] text-ink-soft">
                      {RANK_WORD[r.rank - 1] ?? `Rank ${r.rank}`}
                      {" · "}
                      Strong on {priorityLabels[strongest].toLowerCase()}
                      {" · "}
                      Weaker on {priorityLabels[weakest].toLowerCase()}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-[28px] font-light leading-none tabular-nums text-ink">{r.score}</span>
                    <span className="text-[11.5px] text-ink-muted">weighted / 100</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 text-[12.5px] leading-relaxed text-ink-soft">
          {result.provenance.note} A real ranking would come from backend model results and must show its uncertainty.
        </p>
      </section>

      {/* ---- 3. Large metrics ---- */}
      <section aria-labelledby="metrics-title">
        <div className="mb-2">
          <h2 id="metrics-title" className="text-[22px] font-light tracking-wide text-ink md:text-[26px]">
            Side by side
          </h2>
          <p className="mt-2 max-w-prose text-[14.5px] leading-relaxed text-ink-soft">
            Each metric keeps its own scale. Bars show relative standings within that metric only.
            Exact values sit on the right. All figures are demonstration values.
          </p>
        </div>
        <div className="mt-6">
          {metrics.map((spec) => (
            <MetricRow key={spec.id} spec={spec} ranked={result.ranked} byId={byId} selectedId={selectedId} />
          ))}
        </div>
      </section>

      {/* ---- 4. Insight ---- */}
      {selected && selectedRank && strengths && (
        <section aria-labelledby="insight-title" className="max-w-2xl">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-ink-muted">Selected strategy</p>
          <h2 id="insight-title" className="mt-1 text-[22px] font-light tracking-wide text-ink md:text-[26px]">
            {selected.name}
          </h2>
          <p className="mt-2 text-[14.5px] leading-relaxed text-ink-soft">{selectedRank.headline}</p>

          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="hairline-t pt-3">
              <dt className="text-[11.5px] uppercase tracking-[0.12em] text-ink-muted">Rank</dt>
              <dd className="mt-1 text-[20px] font-light tabular-nums text-ink">#{selectedRank.rank}</dd>
            </div>
            <div className="hairline-t pt-3">
              <dt className="text-[11.5px] uppercase tracking-[0.12em] text-ink-muted">Strongest</dt>
              <dd className="mt-1 text-[15px] text-ink">{priorityLabels[strengths.strongest]}</dd>
              <dd className="text-[12.5px] tabular-nums text-ink-muted">{selected.scores[strengths.strongest]} / 100</dd>
            </div>
            <div className="hairline-t pt-3">
              <dt className="text-[11.5px] uppercase tracking-[0.12em] text-ink-muted">Weakest</dt>
              <dd className="mt-1 text-[15px] text-ink">{priorityLabels[strengths.weakest]}</dd>
              <dd className="text-[12.5px] tabular-nums text-ink-muted">{selected.scores[strengths.weakest]} / 100</dd>
            </div>
          </dl>

          <details className="mt-6 group hairline-t pt-4" open>
            <summary className="focus-ring flex cursor-pointer list-none items-center gap-2 text-[14px] font-medium text-ink [&::-webkit-details-marker]:hidden">
              Why this position
              <Icon name="chevron-down" className="ml-auto h-4 w-4 text-ink-soft transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3 space-y-3 text-[13.5px] leading-relaxed text-ink-soft">
              <p>
                Weighted demo score {selectedRank.score}: water {selectedRank.components.water}, income{" "}
                {selectedRank.components.income}, soil {selectedRank.components.soil} (each component = suitability ×
                priority weight).
              </p>
              <p>{selected.summary}</p>
            </div>
          </details>

          <details className="mt-2 group hairline-t pt-4">
            <summary className="focus-ring flex cursor-pointer list-none items-center gap-2 text-[14px] font-medium text-ink [&::-webkit-details-marker]:hidden">
              Advantages
              <Icon name="chevron-down" className="ml-auto h-4 w-4 text-ink-soft transition-transform group-open:rotate-180" />
            </summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-ink-soft">
              {selected.benefits.slice(0, 3).map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </details>

          <details className="mt-2 group hairline-t pt-4">
            <summary className="focus-ring flex cursor-pointer list-none items-center gap-2 text-[14px] font-medium text-ink [&::-webkit-details-marker]:hidden">
              Risks and trade-offs
              <Icon name="chevron-down" className="ml-auto h-4 w-4 text-ink-soft transition-transform group-open:rotate-180" />
            </summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-ink-soft">
              {selected.risks.slice(0, 3).map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </details>

          <details className="mt-2 group hairline-t pt-4">
            <summary className="focus-ring flex cursor-pointer list-none items-center gap-2 text-[14px] font-medium text-ink [&::-webkit-details-marker]:hidden">
              Evidence still needed
              <Icon name="chevron-down" className="ml-auto h-4 w-4 text-ink-soft transition-transform group-open:rotate-180" />
            </summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-ink-soft">
              {selected.evidence.slice(0, 2).map((b) => (
                <li key={b}>{b}</li>
              ))}
              {selected.missingData.slice(0, 2).map((b) => (
                <li key={b}>Missing: {b}</li>
              ))}
            </ul>
            <p className="mt-3 text-[12.5px] text-ink-muted">{selected.uncertainty.note}</p>
          </details>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/app/rotations"
              onClick={() => setScenario(selected.id)}
              className="focus-ring inline-flex items-center gap-2 bg-ink px-5 py-2.5 text-[14px] font-medium text-white transition-opacity hover:opacity-90"
            >
              Open in Rotations
              <Icon name="arrow-right" className="h-4 w-4" />
            </Link>
            <p className="text-[12.5px] text-ink-muted">Keeps this strategy selected on the twin timeline.</p>
          </div>
        </section>
      )}
    </div>
  );
}
