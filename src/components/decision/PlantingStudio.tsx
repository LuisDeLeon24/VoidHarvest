"use client";

import { useMemo } from "react";
import { UncertaintyNote } from "@/components/decision/DataBadges";
import { FarmViewport } from "@/components/farm/FarmViewport";
import { Button } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import {
  PLAYBACK_LABEL,
  calendarMonthName,
  calendarMonthOf,
  monthIndexForCalendarMonth,
  monthLabel,
  playbackFor,
  stageText,
} from "@/lib/farm/playback";
import { cn } from "@/lib/utils";
import type { PlantingWindow, RotationScenario, Suitability } from "@/types/decision";

const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
/** Typical rainy season for the region (demonstration): May to October. */
const rainy = (i: number) => i >= 4 && i <= 9;

const cell: Record<Suitability, { label: string; symbol: string; className: string; dot: string }> = {
  best: { label: "Best", symbol: "●", className: "bg-leaf-soft text-leaf font-semibold", dot: "bg-leaf" },
  good: { label: "Good", symbol: "◐", className: "bg-amber-soft/80 text-[#6d5300]", dot: "bg-[#c9b04a]" },
  risky: { label: "Risky", symbol: "▲", className: "bg-harvest-soft text-[#8a4c06]", dot: "bg-harvest" },
  avoid: { label: "Avoid", symbol: "–", className: "bg-surface-inset text-ink-muted", dot: "bg-sand-300" },
};

const order: Suitability[] = ["best", "good", "risky", "avoid"];
const FOLLOW = "__follow__";

/**
 * Planting calendar tied to the farm twin. Choosing the strategy and the month drives the same 3D farm as the Rotations
 * screen; you can also mock-plant a crop on a parcel and watch it grow as you move through the months.
 * A mock planting is YOUR choice, never an optimum: the chip next to it only reports how that month rates in the demo windows.
 */
export function PlantingStudio({ windows, scenarios }: { windows: PlantingWindow[]; scenarios: RotationScenario[] }) {
  const scenarioId = useFarmTwin((s) => s.scenarioId);
  const monthIndex = useFarmTwin((s) => s.monthIndex);
  const parcels = useFarmTwin((s) => s.parcels);
  const cropAssignment = useFarmTwin((s) => s.cropAssignment);
  const setScenario = useFarmTwin((s) => s.setScenario);
  const setMonth = useFarmTwin((s) => s.setMonth);
  const setCrop = useFarmTwin((s) => s.setCrop);
  const clearCrops = useFarmTwin((s) => s.clearCrops);

  const scenario = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0];
  const calMonth = calendarMonthOf(monthIndex);
  const year = Math.floor(monthIndex / 12);
  const scenarioWindows = useMemo(() => windows.filter((w) => w.scenarioId === scenario?.id), [windows, scenario]);
  const states = useMemo(() => playbackFor(scenario, monthIndex, parcels, cropAssignment), [scenario, monthIndex, parcels, cropAssignment]);
  const planted = Object.keys(cropAssignment).length;

  /** Best rating any crop of this strategy has in each calendar month. */
  const monthBest = useMemo(
    () =>
      monthLabels.map((_, i) => {
        const ratings = scenarioWindows.map((w) => w.months[i]);
        return order.find((r) => ratings.includes(r)) ?? "avoid";
      }),
    [scenarioWindows],
  );

  const windowFor = (crop: string) => windows.find((w) => w.crop === crop);

  if (!scenario) return null;

  return (
    <div className="space-y-10">
      {/* Controls */}
      <section aria-label="Strategy and month" className="space-y-5">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
          <div>
            <h2 className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-ink-soft">Strategy</h2>
            <SegmentedControl
              label="Rotation strategy"
              className="mt-2"
              value={scenario.id}
              onChange={setScenario}
              options={scenarios.map((s) => ({ value: s.id, label: s.name.replace(" rotation", ""), hint: s.tagline }))}
            />
          </div>
          <div>
            <h2 className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-ink-soft">Year</h2>
            <SegmentedControl
              label="Year of the 24-month window"
              className="mt-2"
              value={String(year)}
              onChange={(v) => setMonth(Number(v) * 12 + (monthIndex % 12))}
              options={[
                { value: "0", label: "Year 1" },
                { value: "1", label: "Year 2" },
              ]}
            />
          </div>
        </div>

        <div>
          <h2 id="month-strip-title" className="mb-2 text-[12.5px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
            Month
          </h2>
          <ol aria-labelledby="month-strip-title" className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {monthLabels.map((m, i) => {
              const on = i === calMonth;
              return (
                <li key={m}>
                  <button
                    type="button"
                    aria-pressed={on}
                    title={`${m}: best rating for this strategy is ${cell[monthBest[i]].label.toLowerCase()}`}
                    onClick={() => setMonth(monthIndexForCalendarMonth(i, monthIndex))}
                    className={cn(
                      "focus-ring flex w-full flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-[12.5px]",
                      on ? "neu-pressed font-medium text-ink" : "neu-interactive text-ink-soft",
                      rainy(i) && !on && "bg-river-soft/30",
                    )}
                  >
                    {m}
                    <span aria-hidden="true" className={cn("h-1.5 w-5 rounded-full", cell[monthBest[i]].dot)} />
                    <span className="sr-only">best rating: {cell[monthBest[i]].label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-[12px] text-ink-muted">The dot is the best rating any crop of this strategy gets that month. Blue-tinted months are the rainy season.</p>
        </div>
      </section>

      {/* Farm from above */}
      <section aria-label="Planting on the farm" className="space-y-3">
        <FarmViewport
          mode="calendar"
          scenarios={scenarios}
          caption={`${PLAYBACK_LABEL} Mock plantings are your choice, not an optimal plan.`}
        >
          <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-xl bg-surface-base/85 px-3.5 py-2 backdrop-blur-sm">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">{monthLabel(monthIndex)}</p>
            <p className="text-[14px] font-medium text-ink">{scenario.name}</p>
          </div>
        </FarmViewport>

        <SectionHeader
          title="Mock planting by parcel"
          description="Pick a crop for a parcel. It is sown in the month selected above, then grows as you move through the months."
          action={
            <Button variant="ghost" onClick={clearCrops} disabled={planted === 0}>
              Clear plantings
            </Button>
          }
          className="mt-6"
        />
        <ul className="divide-y divide-sand-300/70 border-y border-sand-300/70">
          {parcels.map((p, i) => {
            const a = cropAssignment[p.id];
            const s = states[i];
            const sowRating = a ? windowFor(a.crop)?.months[calendarMonthOf(a.sowMonthIndex)] : undefined;
            const selectId = `crop-${p.id}`;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3">
                <label htmlFor={selectId} className="w-24 shrink-0 text-[14px] font-medium text-ink">
                  {p.name}
                </label>
                <select
                  id={selectId}
                  value={a?.crop ?? FOLLOW}
                  onChange={(e) => setCrop(p.id, e.target.value === FOLLOW ? null : e.target.value, monthIndex)}
                  className="focus-ring neu-inset min-w-[14rem] rounded-xl! px-3 py-2 text-[13.5px] text-ink"
                >
                  <option value={FOLLOW}>Follow the strategy</option>
                  {scenarioWindows.map((w) => (
                    <option key={w.id} value={w.crop}>
                      {w.crop}
                    </option>
                  ))}
                </select>
                <p className="min-w-0 flex-1 text-[13px] text-ink-soft">
                  {s ? (
                    <>
                      <span className="font-medium text-ink">{s.crop}</span> · {stageText[s.stage].toLowerCase()} · {Math.round(s.cover * 100)}% cover
                    </>
                  ) : null}
                </p>
                {a && (
                  <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-soft">
                    <span>Sown {monthLabel(a.sowMonthIndex)}</span>
                    {sowRating && (
                      <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5", cell[sowRating].className)}>
                        <span aria-hidden="true">{cell[sowRating].symbol}</span>
                        {cell[sowRating].label} month to sow
                      </span>
                    )}
                    {a.sowMonthIndex !== monthIndex && (
                      <button
                        type="button"
                        onClick={() => setCrop(p.id, a.crop, monthIndex)}
                        className="focus-ring neu-interactive px-2.5 py-1 text-[12px] text-ink"
                      >
                        Sow in {calendarMonthName(calMonth)} instead
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Suitability by month */}
      <section aria-labelledby="calendar-grid-title">
        <SectionHeader
          id="calendar-grid-title"
          title="Planting suitability by month"
          description={`Crops in the ${scenario.name}. The selected month is outlined. Symbols repeat the colour.`}
          action={
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-soft" aria-label="Legend">
              {order.map((k) => (
                <li key={k}>
                  <span aria-hidden="true" className={cn("mr-1 inline-block min-w-5 rounded-md px-1 text-center", cell[k].className)}>
                    {cell[k].symbol}
                  </span>
                  {cell[k].label}
                </li>
              ))}
            </ul>
          }
        />
        <TableWrap>
          <Table className="min-w-[860px]">
            <caption className="sr-only">Planting suitability for each crop of the chosen strategy in each month of the year. Demonstration values.</caption>
            <THead>
              <tr>
                <Th rowSpan={2} className="align-bottom">
                  Crop
                </Th>
                <Th colSpan={4} className="text-center normal-case tracking-wide">
                  Dry · Jan–Apr
                </Th>
                <Th colSpan={6} className="bg-river-soft/60 text-center normal-case tracking-wide text-[#3856a8]">
                  Rainy season · May–Oct
                </Th>
                <Th colSpan={2} className="text-center normal-case tracking-wide">
                  Dry · Nov–Dec
                </Th>
              </tr>
              <tr>
                {monthLabels.map((m, i) => (
                  <Th key={m} className={cn("text-center", rainy(i) && "bg-river-soft/40", i === calMonth && "text-ink underline underline-offset-4")}>
                    {m}
                  </Th>
                ))}
              </tr>
            </THead>
            <tbody>
              {scenarioWindows.map((w) => (
                <Tr key={w.id}>
                  <Td className="font-medium text-ink">
                    {w.crop}
                    <span className="block text-[11.5px] font-normal text-ink-muted">Best: {w.bestWindow}</span>
                  </Td>
                  {w.months.map((s, i) => (
                    <Td key={i} className={cn("px-1 py-1.5", rainy(i) && "bg-river-soft/20")}>
                      <span
                        className={cn(
                          "flex h-8 items-center justify-center rounded-lg text-[12px]",
                          cell[s].className,
                          i === calMonth && "ring-2 ring-ink/70",
                        )}
                      >
                        <span aria-hidden="true">{cell[s].symbol}</span>
                        <span className="sr-only">
                          {monthLabels[i]}: {cell[s].label}
                          {i === calMonth ? " (selected month)" : ""}
                        </span>
                      </span>
                    </Td>
                  ))}
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </section>

      {/* Notes per crop: flat rows, no cards */}
      <section aria-labelledby="windows-title">
        <SectionHeader id="windows-title" title="Best window for each crop" />
        <ul className="divide-y divide-sand-300/70 border-y border-sand-300/70">
          {scenarioWindows.map((w) => (
            <li key={w.id} className="grid gap-x-8 gap-y-2 py-5 md:grid-cols-[minmax(0,15rem)_1fr]">
              <div>
                <h3 className="text-[12.5px] font-medium uppercase tracking-[0.08em] text-ink-muted">{w.crop}</h3>
                <p className="mt-1 text-[22px] font-light tracking-wide text-ink">{w.bestWindow}</p>
              </div>
              <div>
                <p className="text-[13.5px] leading-relaxed text-ink-soft">{w.rationale}</p>
                {w.riskFlags.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {w.riskFlags.map((r) => (
                      <li key={r} className="flex gap-2 text-[13px] text-ink-soft">
                        <span aria-hidden="true" className="text-harvest">
                          ▲
                        </span>
                        <span>
                          <span className="sr-only">Risk: </span>
                          {r}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <UncertaintyNote uncertainty={w.uncertainty} className="mt-2" />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
