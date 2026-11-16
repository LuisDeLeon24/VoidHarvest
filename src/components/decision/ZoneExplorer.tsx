"use client";

import { useState } from "react";
import { DataKindBadge, UncertaintyNote } from "@/components/decision/DataBadges";
import { StateNotice } from "@/components/decision/StateNotice";
import { FarmViewport } from "@/components/farm/FarmViewport";
import { ZoneMapEditor } from "@/components/farm/ZoneMapEditor";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { RiskIndicator } from "@/components/ui/RiskIndicator";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { cn } from "@/lib/utils";
import { TWIN_LIMITS, type TwinParcel } from "@/types/farm-twin";
import type { DataBadge, FieldPoint, FieldZone, Severity, SoilDepth } from "@/types/decision";

type StressLevel = FieldZone["stress"]["stressLevel"];

const stressWord: Record<StressLevel, string> = { none: "No stress", mild: "Mild stress", moderate: "Moderate stress", severe: "Severe stress" };
const stressSeverity: Record<StressLevel, Severity | null> = { none: null, mild: "low", moderate: "medium", severe: "high" };

function levelOf(index: number): StressLevel {
  return index < 0.2 ? "none" : index < 0.4 ? "mild" : index < 0.6 ? "moderate" : "severe";
}

function pct(v: number | null) {
  return v === null ? null : `${v}%`;
}

function ReadingRow({ label, badge, value, emptyText }: { label: string; badge: DataBadge; value: string | null; emptyText: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-sand-300/70 py-2.5 first:border-t-0">
      <div className="flex min-w-0 items-center gap-2">
        <p className="text-[13.5px] font-medium text-ink">{label}</p>
        <DataKindBadge kind={badge} />
      </div>
      <p className={cn("text-right", value ? "text-[20px] font-light text-ink" : "text-[12.5px] text-ink-soft")}>{value ?? emptyText}</p>
    </div>
  );
}

function PointDetails({ point, depth, onDepth }: { point: FieldPoint; depth: SoilDepth; onDepth: (d: SoilDepth) => void }) {
  const reading = depth === "surface" ? point.surface : point.deep;
  return (
    <div>
      <SegmentedControl
        label="Soil depth"
        value={depth}
        onChange={onDepth}
        className="mb-3"
        options={[
          { value: "surface", label: "Surface" },
          { value: "30cm", label: "30 cm" },
        ]}
      />
      <div>
        <ReadingRow label="Satellite context" badge="satellite" value={pct(reading.satelliteMoisturePct)} emptyText="Not visible at this depth" />
        <ReadingRow label="Local measurement" badge="pending" value={pct(reading.localMoisturePct)} emptyText="Awaiting field visit" />
        <ReadingRow label="Model estimate" badge="model" value={pct(reading.modelMoisturePct)} emptyText="No estimate" />
      </div>
      <p className="mt-2 text-[12px] text-ink-muted">Soil moisture, % of saturation.</p>
      <UncertaintyNote uncertainty={reading.uncertainty} className="mt-3" />
    </div>
  );
}

/** Zone summary from the twin parcel (demo water state) plus, for seed parcels, the readings plan from the data layer. */
function ParcelSummary({ parcel, zone }: { parcel: TwinParcel; zone: FieldZone | undefined }) {
  const level = levelOf(parcel.demo.stressIndex);
  return (
    <div>
      <p className="mb-2 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Zone summary</p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
        <div>
          <dt className="text-[11.5px] uppercase tracking-[0.08em] text-ink-muted">Surface moisture</dt>
          <dd className="mt-1 flex items-center gap-2 text-[22px] font-light text-ink">
            {parcel.demo.surfaceMoisturePct}%
            <DataKindBadge kind="satellite" />
          </dd>
        </div>
        <div>
          <dt className="text-[11.5px] uppercase tracking-[0.08em] text-ink-muted">Root zone</dt>
          <dd className="mt-1 flex items-center gap-2 text-[22px] font-light text-ink">
            {parcel.demo.rootZoneMoisturePct}%
            <DataKindBadge kind="model" />
          </dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {stressSeverity[level] ? (
          <RiskIndicator severity={stressSeverity[level]!} prefix="Water stress" />
        ) : (
          <span className="text-[12px] font-medium text-leaf">No water stress</span>
        )}
        <DataKindBadge kind="pending" />
        <span className="text-[12px] text-ink-muted">local readings</span>
      </div>
      {zone ? (
        <UncertaintyNote uncertainty={zone.stress.uncertainty} className="mt-3" />
      ) : (
        <p className="mt-3 text-[12.5px] text-ink-soft">
          This parcel was drawn here. Its moisture values are placeholders and no readings are planned for it yet.
        </p>
      )}
    </div>
  );
}

export function ZoneExplorer({ zones }: { zones: FieldZone[] }) {
  const parcels = useFarmTwin((s) => s.parcels);
  const selection = useFarmTwin((s) => s.selection);
  const selectParcel = useFarmTwin((s) => s.selectParcel);
  const selectPoint = useFarmTwin((s) => s.selectPoint);
  const addParcel = useFarmTwin((s) => s.addParcel);
  const removeParcel = useFarmTwin((s) => s.removeParcel);
  const renameParcel = useFarmTwin((s) => s.renameParcel);
  const resetGeometry = useFarmTwin((s) => s.resetGeometry);

  const [view, setView] = useState<"explore" | "edit">("explore");
  const [depth, setDepth] = useState<SoilDepth>("surface");
  const [note, setNote] = useState("");

  const parcel = parcels.find((p) => p.id === selection.parcelId) ?? null;
  const zone = parcel ? zones.find((z) => z.id === parcel.id) : undefined;
  const point = zone?.points.find((p) => p.id === selection.pointId) ?? null;

  if (parcels.length === 0) {
    return (
      <StateNotice variant="empty" title="No zones defined">
        <p className="mb-4">Add a parcel on the schematic canvas, or restore the demonstration farm.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              addParcel();
              setView("edit");
            }}
          >
            <Icon name="plus" className="h-4 w-4" /> Add parcel
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              resetGeometry();
              setNote("Back to the demonstration parcels.");
            }}
          >
            <Icon name="reset" className="h-4 w-4" /> Reset to demo
          </Button>
        </div>
      </StateNotice>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          label="Zones view"
          value={view}
          onChange={setView}
          options={[
            { value: "explore", label: "Explore 3D", hint: "Orbit the farm and open a zone or pin" },
            { value: "edit", label: "Edit 2D", hint: "Draw and reshape parcels on the schematic canvas" },
          ]}
        />
        <p className="text-[12.5px] text-ink-soft">
          {view === "explore" ? "Select a parcel or a pin to read its moisture." : "Drag corners, click + to add one. The 3D view updates with every change."}
        </p>
      </div>

      {view === "explore" ? (
        <FarmViewport
          mode="zones"
          caption="Conceptual schematic, not a map. Drier soil and straw-coloured crops show more demonstration water stress; orange pins are the planned sampling points."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <ZoneMapEditor />

          <div className="space-y-5">
            <div>
              <h2 className="mb-2 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Parcels ({parcels.length})</h2>
              <ul className="flex flex-wrap gap-2" aria-label="Parcels">
                {parcels.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-pressed={p.id === selection.parcelId}
                      onClick={() => selectParcel(p.id === selection.parcelId ? null : p.id)}
                      className={cn("focus-ring px-3.5 py-2 text-[13px]", p.id === selection.parcelId ? "neu-pressed font-medium text-ink" : "neu-interactive text-ink-soft")}
                    >
                      {p.name}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setNote(addParcel() ? "Parcel added in free space. Drag its corners to shape it." : `No room left, or the ${TWIN_LIMITS.maxParcels}-parcel limit is reached.`)}
                  disabled={parcels.length >= TWIN_LIMITS.maxParcels}
                >
                  <Icon name="plus" className="h-4 w-4" /> Add parcel
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    resetGeometry();
                    setNote("Back to the demonstration parcels.");
                  }}
                >
                  <Icon name="reset" className="h-4 w-4" /> Reset to demo
                </Button>
              </div>
              <p role="status" aria-live="polite" className="mt-2 min-h-[1.25rem] text-[12.5px] text-ink-soft">
                {note}
              </p>
            </div>

            {parcel ? (
              <div className="border-t border-sand-300/70 pt-4">
                <label className="block text-[12.5px] font-semibold uppercase tracking-[0.08em] text-ink-soft" htmlFor="parcel-name">
                  Parcel name
                </label>
                <input
                  id="parcel-name"
                  key={parcel.id + parcel.name}
                  defaultValue={parcel.name}
                  maxLength={28}
                  onBlur={(e) => renameParcel(parcel.id, e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  className="focus-ring neu-inset mt-1.5 w-full rounded-xl! px-3 py-2 text-[14px] text-ink"
                />
                <p className="mt-2 text-[12.5px] text-ink-soft">
                  {parcel.ring.length} corners · {parcel.points.length} planned pins · {parcel.origin === "seed" ? "demo parcel" : "drawn by you"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => setView("explore")}>
                    <Icon name="cube" className="h-4 w-4" /> See in 3D
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      removeParcel(parcel.id);
                      setNote(`${parcel.name} deleted.`);
                    }}
                  >
                    <Icon name="close" className="h-4 w-4" /> Delete parcel
                  </Button>
                </div>
              </div>
            ) : (
              <p className="border-t border-sand-300/70 pt-4 text-[13px] text-ink-soft">Select a parcel to rename, reshape or delete it.</p>
            )}

            <ul className="space-y-1.5 border-t border-sand-300/70 pt-4 text-[12.5px] text-ink-soft">
              <li>Drag an orange corner to reshape. Double-click a corner to remove it.</li>
              <li>Click a + on an edge to add a corner.</li>
              <li>Keyboard: Tab to a corner, arrows nudge (Shift for bigger steps), Delete removes it.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Details (explore view): chips + readings */}
      {view === "explore" && (
        <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
          <section aria-label="Zones">
            <h2 className="mb-2 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Zones</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Select a zone">
              {parcels.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={p.id === selection.parcelId}
                    onClick={() => selectParcel(p.id === selection.parcelId ? null : p.id)}
                    className={cn("focus-ring w-full px-3 py-2.5 text-left text-[13px]", p.id === selection.parcelId ? "neu-pressed" : "neu-interactive")}
                  >
                    <span className="block font-medium text-ink">{p.name}</span>
                    <span className="block text-[11.5px] text-ink-soft">{stressWord[levelOf(p.demo.stressIndex)]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <aside aria-label="Zone and point details" aria-live="polite" className="min-h-[12rem]">
            {!parcel ? (
              <StateNotice variant="empty" title="Select a zone or point">
                Choose a zone to see its moisture and stress, then a point to compare surface and 30 cm readings.
              </StateNotice>
            ) : (
              <>
                <header className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[17px] font-medium tracking-wide text-ink">
                      {parcel.name}
                      {point ? ` · ${point.label}` : ""}
                    </h2>
                    <p className="text-[13px] text-ink-soft">{parcel.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectParcel(null)}
                    aria-label="Close details"
                    title="Close details"
                    className="focus-ring neu-interactive flex h-8 w-8 shrink-0 items-center justify-center text-ink"
                  >
                    <Icon name="close" className="h-4 w-4" />
                  </button>
                </header>

                {point ? <PointDetails point={point} depth={depth} onDepth={setDepth} /> : <ParcelSummary parcel={parcel} zone={zone} />}

                {zone && (
                  <div className="mt-5">
                    <p className="mb-2 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Points in {parcel.name}</p>
                    <ul className="flex flex-wrap gap-2">
                      {zone.points.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            aria-pressed={p.id === selection.pointId}
                            onClick={() => selectPoint(parcel.id, p.id)}
                            className={cn("focus-ring min-w-10 px-3 py-1.5 text-[13px]", p.id === selection.pointId ? "neu-pressed font-medium text-ink" : "neu-interactive text-ink-soft")}
                          >
                            {p.label.replace("Point ", "P")}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
