"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { FarmSceneLoadError, FarmSceneLoader } from "@/components/three/FarmSceneLoader";
import { SceneFallback } from "@/components/three/SceneFallback";
import type { LayerMode, SceneCanvasProps, SceneFraming, SceneVariant, SceneZone } from "@/components/three/SceneCanvas";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import type { CropLook } from "@/types/farm-twin";

/* Heavy WebGL code is split out and never rendered on the server. */
const SceneCanvas = dynamic(() => import("@/components/three/SceneCanvas"), {
  ssr: false,
  loading: () => null,
});

/* ---- environment detection (no setState-in-effect, hydration safe) ---- */

const reducedQuery = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const mq = window.matchMedia(reducedQuery);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(reducedQuery).matches,
    () => false,
  );
}

let webglCache: boolean | null = null;
function detectWebGL() {
  if (webglCache === null) {
    try {
      const canvas = document.createElement("canvas");
      webglCache = Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
    } catch {
      webglCache = false;
    }
  }
  return webglCache;
}

const noopSubscribe = () => () => {};

/** null on the server and during hydration, then true/false. */
function useWebGLSupport() {
  return useSyncExternalStore<boolean | null>(noopSubscribe, detectWebGL, () => null);
}

/* ---- error boundary: any WebGL failure falls back to 2D ---- */

class SceneErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Icon-only control: the visible tooltip (title) and the accessible name (aria-label) are the same text. */
function IconControl({ label, icon, onClick }: { label: string; icon: IconName; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="focus-ring neu-interactive flex h-9 w-9 items-center justify-center text-ink"
    >
      <Icon name={icon} className="h-[18px] w-[18px]" />
    </button>
  );
}

/* ---- public component ---- */

export interface Scene3DProps {
  variant?: SceneVariant;
  /** Accessible description of what the scene shows. */
  label: string;
  /** Visible caption under the scene. Label soil/farm scenes as a conceptual schematic. */
  caption?: string;
  className?: string;
  zoneStress?: number[];
  /** Zone polygons on the 0-100 schematic canvas (defaults to the five demo zones). */
  zones?: SceneZone[];
  zoneLabels?: string[];
  showPoints?: boolean;
  showProbes?: boolean;
  showStress?: boolean;
  showLabels?: boolean;
  allowZoom?: boolean;
  selectedZone?: number | null;
  selectedPoint?: { zone: number; point: number } | null;
  onSelectZone?: SceneCanvasProps["onSelectZone"];
  onSelectPoint?: SceneCanvasProps["onSelectPoint"];
  /**
   * "framed" (default): the scene sits in a rounded inset well, for use inside platform panels.
   * "bare": edge to edge with no frame, for cinematic landing sections. Only buttons and the hint keep neu chrome.
   */
  chrome?: "framed" | "bare";
  /** "panorama": low wide frame with gentle sway. "orbit" (default): free three-quarter orbit. */
  framing?: SceneFraming;
  /** Fraction of the width reserved on the left for overlaid text (the farm is pushed right). */
  viewShift?: number;
  /** Conceptual NASA layer drawn over the farm. */
  layerMode?: LayerMode | null;
  /** Extra world units kept in frame around the parcels (so a layer overlay is never cut off). */
  fitPadding?: number;
  /** Hide the built-in pause/reset/hint chrome (e.g. when the parent supplies its own). */
  minimalChrome?: boolean;
  /** Called when the user presses Reset view (the parent can clear its own selection). */
  onResetView?: () => void;
  /** Per-zone crop look from the demo rotation playback (farm only). */
  cropLook?: CropLook[];
}

type ViewPhase = "loading" | "ready" | "error";

/**
 * Lazy, client-only 3D scene with a shared FarmSceneLoader until textures + camera fit + first frame.
 * Month / strategy / layer changes do not re-show the loader once this mount is ready (geometry identity unchanged).
 */
export function Scene3D({
  variant = "farm",
  label,
  caption,
  className,
  allowZoom = true,
  chrome = "framed",
  framing = "orbit",
  viewShift = 0,
  layerMode = null,
  fitPadding = 0,
  minimalChrome = false,
  onResetView,
  ...sceneProps
}: Scene3DProps) {
  const reduced = usePrefersReducedMotion();
  const webgl = useWebGLSupport();
  const [paused, setPaused] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [seen, setSeen] = useState(false);
  const [inView, setInView] = useState(false);
  const [phase, setPhase] = useState<ViewPhase>("loading");
  const [mountKey, setMountKey] = useState(0);
  const hostRef = useRef<HTMLDivElement>(null);
  const readyForGeom = useRef<string | null>(null);

  const geomKey = useMemo(
    () => `${variant}|${fitPadding}|${framing}|${JSON.stringify(sceneProps.zones?.map((z) => z.schematic) ?? null)}`,
    [variant, fitPadding, framing, sceneProps.zones],
  );

  // Only re-enter loading when parcel geometry (or framing) identity changes — not for month/layer/crop tweaks.
  useEffect(() => {
    if (readyForGeom.current === geomKey) return;
    setPhase("loading");
  }, [geomKey]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setSeen(true);
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handleReady = useCallback(() => {
    readyForGeom.current = geomKey;
    setPhase("ready");
  }, [geomKey]);

  const handleLoadError = useCallback(() => {
    setPhase("error");
  }, []);

  const retry = useCallback(() => {
    readyForGeom.current = null;
    setPhase("loading");
    setMountKey((k) => k + 1);
  }, []);

  const animate = inView && !paused && !reduced;
  const fallback = <SceneFallback caption={false} zones={sceneProps.zones} zoneStress={sceneProps.zoneStress} />;
  const showCanvas = webgl === true && seen;
  const showLoader = showCanvas && phase === "loading";
  const showError = showCanvas && phase === "error";

  return (
    <figure className={cn("flex flex-col", className)}>
      <div
        className={cn(
          "relative min-h-[260px] flex-1 overflow-hidden",
          chrome === "framed" ? "neu-inset rounded-2xl!" : "bg-surface-base",
        )}
      >
        <div ref={hostRef} role="img" aria-label={label} className="absolute inset-0">
          {webgl === false ? (
            fallback
          ) : webgl === null || !seen ? (
            <FarmSceneLoader />
          ) : (
            <SceneErrorBoundary
              fallback={
                <>
                  {fallback}
                  <FarmSceneLoadError
                    onRetry={retry}
                    message="The 3D view failed. You can try again or use the 2D schematic behind this message."
                  />
                </>
              }
              onError={handleLoadError}
            >
              <div
                className={cn(
                  "absolute inset-0 transition-opacity duration-300 ease-out",
                  phase === "ready" ? "opacity-100" : "opacity-0 pointer-events-none",
                )}
                aria-hidden={phase !== "ready"}
              >
                <SceneCanvas
                  key={`${mountKey}-${geomKey}`}
                  variant={variant}
                  animate={animate}
                  allowZoom={allowZoom}
                  framing={framing}
                  resetKey={resetKey}
                  viewShift={viewShift}
                  layerMode={layerMode}
                  fitPadding={fitPadding}
                  keepRendering={phase === "loading"}
                  onReady={handleReady}
                  onLoadError={handleLoadError}
                  {...sceneProps}
                />
              </div>
            </SceneErrorBoundary>
          )}
        </div>

        {showLoader && <FarmSceneLoader />}
        {showError && (
          <FarmSceneLoadError onRetry={retry} message="The 3D farm could not finish loading." />
        )}

        {!minimalChrome && webgl && seen && phase === "ready" && (
          <div role="group" aria-label="3D view controls" className="absolute right-3 top-3 z-20 flex gap-2">
            <IconControl
              label="Reset view"
              icon="reset"
              onClick={() => {
                setResetKey((k) => k + 1);
                onResetView?.();
              }}
            />
            {!reduced && (
              <IconControl
                label={paused ? "Resume motion" : "Pause motion"}
                icon={paused ? "play" : "pause"}
                onClick={() => setPaused((p) => !p)}
              />
            )}
          </div>
        )}

      </div>
      {!minimalChrome && webgl && seen && phase === "ready" && (
        <p className="mt-2 px-1 text-[11.5px] leading-snug text-ink-muted">
          Drag to orbit{allowZoom ? " · click the view, then scroll to zoom" : ""}
        </p>
      )}
      {caption && <figcaption className="mt-1.5 px-1 text-[12.5px] leading-snug text-ink-soft">{caption}</figcaption>}
    </figure>
  );
}
