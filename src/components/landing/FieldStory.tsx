"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FarmViewport } from "@/components/farm/FarmViewport";
import { layerKeys, type LayerMode } from "@/components/three/layerModes";
import { cn } from "@/lib/utils";
import { useReducedMotionPreference } from "@/lib/useMediaQuery";

/**
 * Scroll storytelling around ONE shared sticky 3D farm.
 * - The scene is pinned with CSS `position: sticky`: nothing intercepts the wheel, the page scrolls normally.
 * - Each chapter is a plain block of text. GSAP ScrollTrigger only watches which chapter is in view and
 *   switches the scene's mode; it never scrubs, snaps or locks scroll.
 * - Reduced motion: no ScrollTrigger, no sticky, no auto-rotate. Chapters stack and each has a button
 *   that shows its mode on the (static) scene.
 * - Every overlay is a conceptual demo drawn from demo zones, never retrieved NASA data.
 */

export type StageId = "describe" | "context" | "ground" | "compare" | "decide" | Exclude<LayerMode, "context" | "erosion">;

interface Stage {
  label: string;
  layerMode: LayerMode | null;
  showPoints: boolean;
  showStress: boolean;
  showLabels: boolean;
  selectedZone: number | null;
  note: string;
}

const stages: Record<StageId, Stage> = {
  describe: { label: "Your farm", layerMode: null, showPoints: false, showStress: false, showLabels: false, selectedZone: null, note: "Five zones drawn from the farm description. Schematic, not a map." },
  context: { label: "Satellite context", layerMode: "context", showPoints: false, showStress: false, showLabels: false, selectedZone: null, note: "Satellite pixels are wide: a few cells cover the whole farm." },
  ground: { label: "Ground check", layerMode: null, showPoints: true, showStress: false, showLabels: false, selectedZone: null, note: "Five sampling points per zone, read at the surface and at 30 cm." },
  compare: { label: "Compare rotations", layerMode: null, showPoints: false, showStress: true, showLabels: true, selectedZone: null, note: "Zones tinted by demonstration water stress. Drier looking means more stress." },
  decide: { label: "Decide and learn", layerMode: null, showPoints: true, showStress: true, showLabels: true, selectedZone: 4, note: "One zone picked first; later its ground readings are compared with the satellite." },
  smap: { label: "SMAP", layerMode: "smap", showPoints: false, showStress: true, showLabels: false, selectedZone: null, note: "~9 km pixels: the farm fits inside a few cells." },
  gpm: { label: "GPM IMERG", layerMode: "gpm", showPoints: false, showStress: true, showLabels: false, selectedZone: null, note: "~10 km rainfall cells: a storm is a blob, not a per-field value." },
  power: { label: "POWER", layerMode: "power", showPoints: false, showStress: true, showLabels: false, selectedZone: null, note: "~50 km grid: the whole farm shares one or two values." },
  hls: { label: "HLS / MODIS", layerMode: "hls", showPoints: false, showStress: true, showLabels: false, selectedZone: null, note: "30 m pixels: greenness can differ from zone to zone." },
  ecostress: { label: "ECOSTRESS", layerMode: "ecostress", showPoints: false, showStress: true, showLabels: false, selectedZone: null, note: "~70 m pixels: hotter patches hint at plants short of water." },
  srtm: { label: "SRTM", layerMode: "srtm", showPoints: false, showStress: true, showLabels: false, selectedZone: null, note: "Contours show where water runs off and where it collects." },
};

const order = Object.keys(stages) as StageId[];

interface StoryContextValue {
  active: StageId;
  setActive: (id: StageId) => void;
  reduced: boolean;
  showOnScene: (id: StageId) => void;
}

const StoryContext = createContext<StoryContextValue | null>(null);

function useStory() {
  const ctx = useContext(StoryContext);
  if (!ctx) throw new Error("StoryChapter must be rendered inside FieldStory");
  return ctx;
}

/* ---------------------------------- stage ---------------------------------- */

const sceneLabel =
  "Interactive 3D conceptual schematic of a farm. It changes with the story text: first the farm and its zones, then demonstration versions of six NASA layers. Drag to orbit.";

function StageView() {
  const { active, setActive, reduced } = useStory();
  const cfg = stages[active];
  const key = cfg.layerMode ? layerKeys[cfg.layerMode] : null;
  const isLayer = cfg.layerMode !== null && cfg.layerMode !== "context";

  const goTo = useCallback(
    (id: StageId) => {
      setActive(id);
      document.getElementById(`chapter-${id}`)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    },
    [reduced, setActive],
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-surface-base">
      <FarmViewport
        mode="landing"
        chrome="bare"
        heightClassName="h-full"
        className="h-full"
        layerMode={cfg.layerMode}
        fitPadding={1.2}
        showPoints={cfg.showPoints}
        showStress={cfg.showStress}
        showLabels={cfg.showLabels}
        highlightParcel={cfg.selectedZone}
        allowZoom={false}
        showLegend={false}
        label={sceneLabel}
      />

      <p className="sr-only" aria-live="polite">
        {`Showing: ${cfg.label}. ${cfg.note} Conceptual demonstration, not retrieved data.`}
      </p>

      <div className="pointer-events-none absolute left-3 top-3 z-20 max-w-[15rem] border border-white/35 bg-surface-base/55 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-md sm:left-6 sm:top-6 sm:max-w-xs sm:px-3.5 sm:py-3">
        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink">{cfg.label}</p>
        <p className="mt-1 text-[12.5px] leading-snug text-ink-soft">{cfg.note}</p>
        {isLayer && key && (
          <div className="mt-2.5">
            <div className="h-1.5" style={{ background: key.gradient }} />
            <div className="mt-1 flex justify-between text-[11px] text-ink-muted">
              <span>{key.low}</span>
              <span>{key.label}</span>
              <span>{key.high}</span>
            </div>
          </div>
        )}
        <p className="mt-2 text-[11px] text-ink-muted">Conceptual demo. Not retrieved data.</p>
      </div>

      {!reduced && (
        <ol
          aria-label="Story steps"
          className="absolute bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 rounded-full bg-surface-base/70 px-3 py-2 backdrop-blur-sm sm:flex lg:bottom-6"
        >
          {order.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => goTo(id)}
                aria-label={`Go to: ${stages[id].label}`}
                title={stages[id].label}
                aria-current={active === id ? "step" : undefined}
                className={cn(
                  "focus-ring block h-2.5 rounded-full transition-[width,background-color] duration-200",
                  active === id ? "w-6 bg-harvest" : "w-2.5 bg-sand-400 hover:bg-sand-500",
                )}
              />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ------------------------------- provider/layout ---------------------------- */

export function FieldStory({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<StageId>("describe");
  const reduced = useReducedMotionPreference();
  const stageRef = useRef<HTMLDivElement>(null);

  const showOnScene = useCallback((id: StageId) => {
    setActive(id);
    stageRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
  }, []);

  const value = useMemo(() => ({ active, setActive, reduced, showOnScene }), [active, reduced, showOnScene]);

  return (
    <StoryContext.Provider value={value}>
      {/*
        Desktop: about one third text on the left, about two thirds 3D on the right (sticky, full height).
        Phones: the scene sticks to the top and the text scrolls under it. No card sits on the scene.
      */}
      <div className="relative lg:grid lg:grid-cols-3 lg:items-start">
        <div
          ref={stageRef}
          className={cn(
            "scroll-mt-16 lg:col-span-2 lg:col-start-2 lg:row-start-1",
            reduced
              ? "relative h-[52svh] min-h-[320px] lg:h-[calc(100svh-3.5rem)]"
              : "sticky top-14 z-20 h-[46svh] lg:z-0 lg:h-[calc(100svh-3.5rem)]",
            reduced && "lg:sticky lg:top-14",
          )}
        >
          <StageView />
        </div>
        <div className="relative z-10 lg:col-span-1 lg:col-start-1 lg:row-start-1 lg:pl-4 xl:pl-10">{children}</div>
      </div>
    </StoryContext.Provider>
  );
}

/* --------------------------------- chapters --------------------------------- */

/**
 * One block of story text. Reports to the stage when it is in view (GSAP ScrollTrigger, no pinning).
 * Pass server-rendered content as children.
 */
export function StoryChapter({ stage, children, className }: { stage: StageId; children: ReactNode; className?: string }) {
  const { setActive, reduced, showOnScene, active } = useStory();
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;
    const root = rootRef.current;
    const card = cardRef.current;
    if (!root || !card) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: root,
        start: "top 62%",
        end: "bottom 62%",
        onToggle: (self) => {
          if (self.isActive) setActive(stage);
        },
      });
      // Opacity and translate only, once, and always ends fully visible.
      gsap.fromTo(
        card,
        { opacity: 0, y: 26 },
        { opacity: 1, y: 0, duration: 0.7, ease: "power2.out", scrollTrigger: { trigger: root, start: "top 80%", once: true } },
      );
    }, root);
    return () => ctx.revert();
  }, [reduced, setActive, stage]);

  return (
    <div
      ref={rootRef}
      id={`chapter-${stage}`}
      className={cn("flex min-h-[64svh] items-center py-8 lg:min-h-[88svh]", reduced && "min-h-0 py-6", className)}
    >
      <div ref={cardRef} className="w-full max-w-md py-2">
        {children}
        {reduced && (
          <button
            type="button"
            onClick={() => showOnScene(stage)}
            aria-pressed={active === stage}
            className={cn(
              "focus-ring mt-5 px-4 py-2 text-[13px]",
              active === stage ? "neu-pressed font-medium text-ink" : "neu-interactive text-ink",
            )}
          >
            {active === stage ? "Shown on the 3D view" : "Show on the 3D view"}
          </button>
        )}
      </div>
    </div>
  );
}

/** Heading block for a story section; plain text like a chapter, but never triggers the stage. */
export function StoryIntro({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-[40svh] items-center py-8 lg:min-h-[56svh]", className)}>
      <div className="w-full max-w-md py-2">{children}</div>
    </div>
  );
}
