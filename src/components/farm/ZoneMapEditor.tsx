"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import {
  clampPoint,
  ringBounds,
  ringCentroid,
  ringProblemText,
  validateRing,
  type RingProblem,
} from "@/lib/farm/ringGeometry";
import { cn } from "@/lib/utils";
import { SCHEMATIC_SIZE, TWIN_LIMITS, type SchematicPoint } from "@/types/farm-twin";

const PAD = 4;
const VIEW = `${-PAD} ${-PAD} ${SCHEMATIC_SIZE + PAD * 2} ${SCHEMATIC_SIZE + PAD * 2}`;

function mix(a: [number, number, number], b: [number, number, number], t: number) {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(", ")})`;
}
const MOIST: [number, number, number] = [150, 168, 112];
const DRY: [number, number, number] = [214, 184, 124];

const points = (ring: SchematicPoint[]) => ring.map((p) => p.join(",")).join(" ");

type Drag =
  | { kind: "vertex"; parcelId: string; index: number; ring: SchematicPoint[] }
  | { kind: "body"; parcelId: string; origin: SchematicPoint; base: SchematicPoint[]; ring: SchematicPoint[] };

/**
 * 2D editor for the twin's parcels. The SVG IS the schematic 0-100 canvas, so what you draw is exactly what the 3D
 * scene gets. Dragging previews locally and commits to the twin on release (one 3D rebuild per edit, not per pixel).
 * Everything draggable also works with the keyboard: arrows nudge, Delete removes a corner.
 */
export function ZoneMapEditor({ className }: { className?: string }) {
  const parcels = useFarmTwin((s) => s.parcels);
  const selection = useFarmTwin((s) => s.selection);
  const selectParcel = useFarmTwin((s) => s.selectParcel);
  const updateParcelRing = useFarmTwin((s) => s.updateParcelRing);
  const moveVertex = useFarmTwin((s) => s.moveVertex);
  const insertVertex = useFarmTwin((s) => s.insertVertex);
  const removeVertex = useFarmTwin((s) => s.removeVertex);
  const translateParcel = useFarmTwin((s) => s.translateParcel);

  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [problem, setProblem] = useState<RingProblem | null>(null);
  const [announce, setAnnounce] = useState("");

  const selected = parcels.find((p) => p.id === selection.parcelId) ?? null;

  /** Ring to draw: the live draft while dragging, the stored ring otherwise. */
  const ringOf = (id: string, stored: SchematicPoint[]) => (drag && drag.parcelId === id ? drag.ring : stored);
  const draftProblem = drag ? validateRing(drag.ring) : null;

  function toCanvas(e: PointerEvent): SchematicPoint {
    const svg = svgRef.current!;
    const m = svg.getScreenCTM();
    if (!m) return [0, 0];
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return clampPoint([pt.x, pt.y]);
  }

  function report(result: RingProblem | null, ok: string) {
    setProblem(result);
    setAnnounce(result ? ringProblemText[result] : ok);
  }

  function startVertex(e: PointerEvent, parcelId: string, index: number, ring: SchematicPoint[]) {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setProblem(null);
    setDrag({ kind: "vertex", parcelId, index, ring });
  }

  function startBody(e: PointerEvent, parcelId: string, ring: SchematicPoint[]) {
    selectParcel(parcelId);
    e.currentTarget.setPointerCapture(e.pointerId);
    setProblem(null);
    setDrag({ kind: "body", parcelId, origin: toCanvas(e), base: ring, ring });
  }

  function onMove(e: PointerEvent) {
    if (!drag) return;
    const p = toCanvas(e);
    if (drag.kind === "vertex") {
      setDrag({ ...drag, ring: drag.ring.map((v, i) => (i === drag.index ? p : v)) });
    } else {
      const b = ringBounds(drag.base);
      const dx = Math.min(Math.max(p[0] - drag.origin[0], -b.minX), SCHEMATIC_SIZE - b.maxX);
      const dy = Math.min(Math.max(p[1] - drag.origin[1], -b.minY), SCHEMATIC_SIZE - b.maxY);
      setDrag({ ...drag, ring: drag.base.map(([x, y]): SchematicPoint => [x + dx, y + dy]) });
    }
  }

  function onUp() {
    if (!drag) return;
    const moved = drag.kind === "vertex" ? drag.ring.some((v, i) => v !== parcels.find((p) => p.id === drag.parcelId)?.ring[i]) : true;
    setDrag(null);
    if (!moved) return;
    const result = updateParcelRing(drag.parcelId, drag.ring);
    report(result, "Parcel updated. The 3D view uses this outline.");
  }

  function onVertexKey(e: KeyboardEvent, parcelId: string, index: number, ring: SchematicPoint[]) {
    const step = e.shiftKey ? 5 : 1;
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (d[e.key]) {
      e.preventDefault();
      const [dx, dy] = d[e.key];
      report(moveVertex(parcelId, index, [ring[index][0] + dx, ring[index][1] + dy]), `Corner ${index + 1} moved.`);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      report(removeVertex(parcelId, index), `Corner ${index + 1} removed.`);
    }
  }

  function onBodyKey(e: KeyboardEvent, parcelId: string) {
    const step = e.shiftKey ? 5 : 1;
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      selectParcel(parcelId);
    } else if (d[e.key] && selection.parcelId === parcelId) {
      e.preventDefault();
      report(translateParcel(parcelId, d[e.key][0], d[e.key][1]), "Parcel moved.");
    }
  }

  const shownProblem = draftProblem ?? problem;

  return (
    <div className={className}>
      <div className="neu-inset overflow-hidden rounded-2xl! p-2">
        <svg
          ref={svgRef}
          viewBox={VIEW}
          role="group"
          aria-label="Schematic parcel editor on a 0 to 100 canvas. Not a geographic map."
          className="mx-auto block aspect-square max-h-[600px] w-full touch-none select-none rounded-xl bg-[#e9e3d0]"
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => setDrag(null)}
          onPointerDown={(e) => {
            // Click on empty canvas clears the selection.
            if (e.target === e.currentTarget) selectParcel(null);
          }}
        >
          {/* canvas + grid */}
          <rect x="0" y="0" width={SCHEMATIC_SIZE} height={SCHEMATIC_SIZE} fill="#f1ecdc" stroke="#a89c76" strokeWidth="0.4" pointerEvents="none" />
          {Array.from({ length: 9 }, (_, i) => (i + 1) * 10).map((v) => (
            <g key={v} stroke="#c8bd99" strokeWidth="0.18" pointerEvents="none">
              <line x1={v} y1="0" x2={v} y2={SCHEMATIC_SIZE} />
              <line x1="0" y1={v} x2={SCHEMATIC_SIZE} y2={v} />
            </g>
          ))}
          {[0, 50, 100].map((v) => (
            <g key={`t${v}`} fontSize="2.6" fill="#5f5a48" pointerEvents="none">
              <text x={v} y={SCHEMATIC_SIZE + 3.2} textAnchor="middle">{v}</text>
              <text x={-1.2} y={v + 0.9} textAnchor="end">{v}</text>
            </g>
          ))}

          {/* parcels */}
          {parcels.map((p) => {
            const ring = ringOf(p.id, p.ring);
            const on = p.id === selection.parcelId;
            const [cx, cy] = ringCentroid(ring);
            const invalid = on && draftProblem !== null;
            return (
              <g key={p.id}>
                <polygon
                  points={points(ring)}
                  fill={mix(MOIST, DRY, p.demo.stressIndex)}
                  fillOpacity={on ? 0.95 : 0.8}
                  stroke={invalid ? "#b03a48" : on ? "#d9780f" : "#3a2f1c"}
                  strokeOpacity={on ? 1 : 0.4}
                  strokeWidth={on ? 0.9 : 0.4}
                  strokeLinejoin="round"
                  style={{ cursor: on ? "move" : "pointer" }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${p.name}${on ? ", selected. Arrow keys move the parcel." : ". Press Enter to select."}`}
                  aria-pressed={on}
                  className="focus:outline-none focus-visible:stroke-[#1f1d18] focus-visible:[stroke-width:1.2]"
                  onPointerDown={(e) => startBody(e, p.id, p.ring)}
                  onKeyDown={(e) => onBodyKey(e, p.id)}
                />
                <text x={cx} y={cy + 1} textAnchor="middle" fontSize="3.4" fontWeight="600" fill="#1f1d18" pointerEvents="none" paintOrder="stroke" stroke="#f6f1e2" strokeWidth="0.9">
                  {p.name}
                </text>
                {/* planned sampling pins (follow the parcel) */}
                {p.points.map((q) => (
                  <circle key={q.id} cx={q.x} cy={q.y} r="0.9" fill="#d9780f" stroke="#f6f1e2" strokeWidth="0.3" pointerEvents="none" />
                ))}
              </g>
            );
          })}

          {/* handles of the selected parcel */}
          {selected &&
            (() => {
              const ring = ringOf(selected.id, selected.ring);
              return (
                <g>
                  {ring.length < TWIN_LIMITS.maxVertices &&
                    ring.map((a, i) => {
                      const b = ring[(i + 1) % ring.length];
                      const mx = (a[0] + b[0]) / 2;
                      const my = (a[1] + b[1]) / 2;
                      return (
                        <g
                          key={`m${i}`}
                          role="button"
                          tabIndex={0}
                          aria-label={`Add a corner between corner ${i + 1} and corner ${((i + 1) % ring.length) + 1}`}
                          className="cursor-copy focus:outline-none focus-visible:[&>circle:last-child]:stroke-[#1f1d18]"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            report(insertVertex(selected.id, i), "Corner added. Drag it into place.");
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              report(insertVertex(selected.id, i), "Corner added.");
                            }
                          }}
                        >
                          <circle cx={mx} cy={my} r="3.4" fill="transparent" />
                          <circle cx={mx} cy={my} r="1.5" fill="#f6f1e2" stroke="#d9780f" strokeWidth="0.4" />
                          <path d={`M${mx - 0.7} ${my}h1.4M${mx} ${my - 0.7}v1.4`} stroke="#d9780f" strokeWidth="0.35" strokeLinecap="round" pointerEvents="none" />
                        </g>
                      );
                    })}
                  {ring.map((v, i) => (
                    <g
                      key={`v${i}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`${selected.name}, corner ${i + 1} of ${ring.length}. Arrow keys move it, Delete removes it.`}
                      className="cursor-grab focus:outline-none focus-visible:[&>circle:last-child]:stroke-[#1f1d18] focus-visible:[&>circle:last-child]:[stroke-width:0.9]"
                      onPointerDown={(e) => startVertex(e, selected.id, i, selected.ring)}
                      onDoubleClick={() => report(removeVertex(selected.id, i), `Corner ${i + 1} removed.`)}
                      onKeyDown={(e) => onVertexKey(e, selected.id, i, ring)}
                    >
                      <circle cx={v[0]} cy={v[1]} r="4.2" fill="transparent" />
                      <circle cx={v[0]} cy={v[1]} r="2.1" fill="#d9780f" stroke="#f6f1e2" strokeWidth="0.6" />
                    </g>
                  ))}
                </g>
              );
            })()}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-[12.5px] text-ink-soft">
        <p>Schematic coordinates 0–100. Not geographic: shapes are not a survey.</p>
        <p className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-harvest" /> Planned sampling pin
        </p>
      </div>

      <p
        role="status"
        aria-live="polite"
        className={cn("mt-2 min-h-[1.25rem] px-1 text-[13px]", shownProblem ? "flex items-center gap-1.5 text-crimson" : "text-ink-soft")}
      >
        {shownProblem && <Icon name="alert" className="h-4 w-4 shrink-0" />}
        {shownProblem ? ringProblemText[shownProblem] : announce}
      </p>
    </div>
  );
}
