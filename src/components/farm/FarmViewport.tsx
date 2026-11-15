"use client";

import { useMemo, type ReactNode } from "react";
import { activeOverlay, twinLayerMeta, viewportModes } from "@/components/farm/viewportModes";
import { Scene3D } from "@/components/three/Scene3D";
import type { LayerMode } from "@/components/three/SceneCanvas";
import { layerKeys } from "@/components/three/layerModes";
import type { SceneZone } from "@/components/three/terrain";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { hashString, ringKey } from "@/lib/farm/ringGeometry";
import { fallbackScenarios, playbackFor, type ParcelCropState } from "@/lib/farm/playback";
import { cn } from "@/lib/utils";
import type { RotationScenario } from "@/types/decision";
import type { CropLook, FarmViewportMode } from "@/types/farm-twin";

export interface FarmViewportProps {
  mode: FarmViewportMode;
  /** Wrapper classes (width, margins). */
  className?: string;
  /** Overrides the mode's default frame size. */
  heightClassName?: string;
  /** Accessible description of the scene. Defaults to the mode's description. */
  label?: string;
  /** Visible caption under the scene. */
  caption?: string;
  /** Scenarios for the crop playback. Defaults to the demonstration scenarios. */
  scenarios?: RotationScenario[];
  /** Content laid over the frame (HUD). Give it `pointer-events-none` unless it has controls. */
  children?: ReactNode;
  chrome?: "framed" | "bare";
  allowZoom?: boolean;
  minimalChrome?: boolean;
  /* ---- landing story overrides: when set they win over the twin's own layers, and never write to it ---- */
  layerMode?: LayerMode | null;
  showPoints?: boolean;
  showStress?: boolean;
  showLabels?: boolean;
  /** Parcel index to highlight regardless of the twin selection. */
  highlightParcel?: number | null;
  viewShift?: number;
  fitPadding?: number;
  /** Show the small colour key for the active overlay (default: on whenever an overlay is visible). */
  showLegend?: boolean;
}

/**
 * The ONE farm scene. Every spatial screen renders the same parcels from the twin store through this
 * component; only the camera framing and a few defaults change with `mode`.
 *
 * Memoisation: the 3D geometry is rebuilt only when a parcel's id, outline or pins change. Selecting a parcel,
 * scrubbing the month, toggling a layer or renaming a parcel never rebuild the terrain or refit the camera.
 */
export function FarmViewport({
  mode,
  className,
  heightClassName,
  label,
  caption,
  scenarios = fallbackScenarios,
  children,
  chrome = "framed",
  allowZoom = true,
  minimalChrome,
  layerMode: layerOverride,
  showPoints: pointsOverride,
  showStress = true,
  showLabels: labelsOverride,
  highlightParcel,
  viewShift,
  fitPadding,
  showLegend,
}: FarmViewportProps) {
  const spec = viewportModes[mode];
  const parcels = useFarmTwin((s) => s.parcels);
  const layers = useFarmTwin((s) => s.layers);
  const selection = useFarmTwin((s) => s.selection);
  const scenarioId = useFarmTwin((s) => s.scenarioId);
  const monthIndex = useFarmTwin((s) => s.monthIndex);
  const cropAssignment = useFarmTwin((s) => s.cropAssignment);
  const selectParcel = useFarmTwin((s) => s.selectParcel);
  const selectPoint = useFarmTwin((s) => s.selectPoint);

  /* ---- geometry, memoised by parcel id + ring hash + pin hash ---- */
  const geometryKey = parcels
    .map((p) => `${p.id}:${hashString(ringKey(p.ring))}:${hashString(p.points.map((q) => `${q.id}@${q.x},${q.y}`).join(";"))}`)
    .join("|");
  const zones = useMemo<SceneZone[]>(
    () =>
      parcels.map((p) => ({
        id: p.id,
        schematic: p.ring.map((v): [number, number] => [v[0], v[1]]),
        points: p.points.map((q) => ({ id: q.id, x: q.x, y: q.y })),
      })),
    // Content-keyed on purpose: a rename or a selection must not rebuild the terrain.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [geometryKey],
  );

  const stressKey = parcels.map((p) => p.demo.stressIndex).join(",");
  const stress = useMemo(
    () => (stressKey ? stressKey.split(",").map(Number) : []),
    [stressKey],
  );

  /* ---- crop playback (scenario x month x parcel, plus the user's mock plantings) ---- */
  const playbackOn = spec.playback === "always" || (spec.playback === "when-coverage-layer" && layers.coverage);
  const scenario = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0];
  const states = useMemo<ParcelCropState[] | null>(
    () => (playbackOn ? playbackFor(scenario, monthIndex, parcels, cropAssignment) : null),
    [playbackOn, scenario, monthIndex, parcels, cropAssignment],
  );
  const cropLook = useMemo<CropLook[] | undefined>(
    () => states?.map(({ cover, height, maturity, hue }) => ({ cover, height, maturity, hue })),
    [states],
  );

  /* ---- labels ---- */
  const showLabels = labelsOverride ?? spec.labels !== "none";
  const labelsKey = parcels.map((p, i) => (spec.labels === "crop" && states ? `${p.name}\n${states[i]?.crop ?? ""}` : p.name)).join("§");
  const zoneLabels = useMemo(() => labelsKey.split("§"), [labelsKey]);

  /* ---- layers: the twin decides unless a landing story overrides ---- */
  const overlay = spec.overlays ? activeOverlay(layers) : null;
  const twinLayerMode = overlay ? twinLayerMeta[overlay].overlay : null;
  const layerMode = layerOverride !== undefined ? layerOverride : twinLayerMode;
  const legendKey = layerMode ? layerKeys[layerMode] : null;
  const legendVisible = (showLegend ?? true) && legendKey !== null && layerMode !== "context";
  const points = pointsOverride ?? (spec.points === "layer" ? layers.points : spec.points === "on");

  /* ---- selection ---- */
  const selectedIndex =
    highlightParcel !== undefined
      ? (highlightParcel ?? -1)
      : selection.parcelId
        ? parcels.findIndex((p) => p.id === selection.parcelId)
        : -1;
  const selectedParcel = selectedIndex >= 0 ? parcels[selectedIndex] : null;
  const pointIndex = selectedParcel && selection.pointId ? selectedParcel.points.findIndex((p) => p.id === selection.pointId) : -1;

  const selectable = spec.selectable && highlightParcel === undefined;
  const sceneLabel = label ?? spec.label;

  return (
    <div className={cn("flex flex-col", caption ? "gap-2" : "", className)}>
      <div className={cn("relative", heightClassName ?? spec.height)}>
        <Scene3D
          variant="farm"
          chrome={chrome}
          framing={spec.framing}
          className="h-full"
          zones={zones}
          zoneStress={stress}
          zoneLabels={zoneLabels}
          showLabels={showLabels}
          showPoints={points}
          showStress={showStress}
          selectedZone={selectedParcel ? selectedIndex : null}
          selectedPoint={selectedParcel && pointIndex >= 0 ? { zone: selectedIndex, point: pointIndex } : null}
          onSelectZone={selectable ? (i) => selectParcel(i === null ? null : (parcels[i]?.id ?? null)) : undefined}
          onSelectPoint={selectable ? (zi, pi) => parcels[zi] && parcels[zi].points[pi] && selectPoint(parcels[zi].id, parcels[zi].points[pi].id) : undefined}
          onResetView={selectable ? () => selectParcel(null) : undefined}
          layerMode={layerMode}
          cropLook={cropLook}
          allowZoom={allowZoom}
          minimalChrome={minimalChrome}
          viewShift={viewShift}
          fitPadding={fitPadding ?? spec.fitPadding}
          label={sceneLabel}
        />
        {legendVisible && legendKey && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-[16rem] rounded-xl bg-surface-base/85 px-3 py-2 backdrop-blur-sm">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink">{legendKey.label}</p>
            <div className="mt-1.5 h-1.5 rounded-full" style={{ background: legendKey.gradient }} />
            <div className="mt-1 flex justify-between text-[11px] text-ink-muted">
              <span>{legendKey.low}</span>
              <span>{legendKey.high}</span>
            </div>
            <p className="mt-1 text-[10.5px] text-ink-muted">Demo layer, not retrieved data.</p>
          </div>
        )}
        {children}
      </div>
      {caption && <p className="px-1 text-[12.5px] leading-snug text-ink-soft">{caption}</p>}
    </div>
  );
}
