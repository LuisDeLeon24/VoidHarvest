"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useReducedMotionPreference } from "@/lib/useMediaQuery";

export type TechnicalFrameId = "place" | "pit" | "team" | "station" | "log" | "ph" | "flow" | "satellite";

interface Frame {
  id: TechnicalFrameId;
  src: string;
  alt: string;
  label: string;
  note: string;
  fit: "cover" | "contain";
}

function imageSrc(filename: string) {
  return `/images/CaseStudyImages/${filename}`;
}

const frames: Frame[] = [
  {
    id: "place",
    src: imageSrc("google maps image.jpeg"),
    alt: "Map route toward a pin near Antigua Guatemala and Sacatepéquez, about an hour and a half from the city.",
    label: "The field",
    note: "Jocotenango, Sacatepéquez. Queries default to 14.5861, −90.8031.",
    fit: "contain",
  },
  {
    id: "pit",
    src: imageSrc("hardware collecting data.jpeg"),
    alt: "Soil pit with moisture probes, a measuring tape, and a laptop on the leaf litter.",
    label: "Below the surface",
    note: "Probes in the pit. Satellites stop at the top of the soil.",
    fit: "cover",
  },
  {
    id: "team",
    src: imageSrc("Part of the team taking data.jpeg"),
    alt: "Pablo Polanco (Kiwi), Benjamín Cardona and Luis De León in an orchard beside an open soil pit, a laptop, and a field station.",
    label: "The visit",
    note: "Pablo, Benjamín and Luis, the morning of 15 November 2026.",
    fit: "cover",
  },
  {
    id: "station",
    src: imageSrc("hardware and computer collecting data close up.jpeg"),
    alt: "Laptop serial monitor showing soil moisture and temperature, wired to a microcontroller beside the pit.",
    label: "The station",
    note: "Moisture and temperature logged next to the hole they came from.",
    fit: "cover",
  },
  {
    id: "log",
    src: imageSrc("hardware and computer collecting data.jpeg"),
    alt: "A person typing on a laptop beside an open soil pit and the field station.",
    label: "Write it down",
    note: "A reading only counts if someone records where it was taken.",
    fit: "cover",
  },
  {
    id: "ph",
    src: imageSrc("PH.jpeg"),
    alt: "Three labeled cups of soil — milpa, avocado and lemon — in front of a laptop open on the VoidHarvest landing page.",
    label: "The pH screen",
    note: "One composite cup per quadrant. Bicarbonate and vinegar, not a meter.",
    fit: "cover",
  },
  {
    id: "flow",
    src: imageSrc("Diagrama de flujo v1.png"),
    alt: "Hand-drawn sketch: NASA, ESA and local data enter a backend, with a database, an AI model, a hardware station, Next.js, the frontend and AquaCrop.",
    label: "How it connects",
    note: "Feeds, database, soil-moisture model, station, Next.js, AquaCrop.",
    fit: "contain",
  },
  {
    id: "satellite",
    src: imageSrc("NASA GIBS Data.jpeg"),
    alt: "Monitor showing a NASA GIBS NDVI image request returning a green and yellow vegetation snapshot.",
    label: "The picture from orbit",
    note: "A GIBS snapshot is for the eye. The numbers come from the other services.",
    fit: "cover",
  },
];

interface StoryContextValue {
  active: TechnicalFrameId;
  setActive: (id: TechnicalFrameId) => void;
  reduced: boolean;
}

const StoryContext = createContext<StoryContextValue | null>(null);

function useStory() {
  const ctx = useContext(StoryContext);
  if (!ctx) throw new Error("TechChapter must be rendered inside TechnicalStory");
  return ctx;
}

function StageView() {
  const { active, setActive, reduced } = useStory();
  const frame = frames.find((item) => item.id === active) ?? frames[0];

  return (
    <div className="relative h-full w-full overflow-hidden bg-surface-inset">
      {frames.map((item) => (
        <div key={item.id} className="absolute inset-0" aria-hidden={item.id !== active}>
          <Image
            src={item.src}
            alt={item.alt}
            fill
            sizes="(min-width: 1024px) 66vw, 100vw"
            priority={item.id === "place"}
            className={cn(
              "transition-opacity duration-500 motion-reduce:transition-none",
              item.fit === "contain" ? "object-contain" : "object-cover",
              item.id === active ? "opacity-100" : "opacity-0",
            )}
          />
        </div>
      ))}
      <p className="sr-only" aria-live="polite">
        {`${frame.label}. ${frame.note}`}
      </p>
      <div className="pointer-events-none absolute left-3 top-3 z-20 max-w-[16rem] border border-white/35 bg-surface-base/70 px-3 py-2.5 backdrop-blur-md sm:left-6 sm:top-6">
        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink">{frame.label}</p>
        <p className="mt-1 text-[12.5px] leading-snug text-ink-soft">{frame.note}</p>
      </div>
      {!reduced && (
        <ol
          aria-label="Technical story steps"
          className="absolute bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 rounded-full bg-surface-base/70 px-3 py-2 backdrop-blur-sm sm:flex lg:bottom-6"
        >
          {frames.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  setActive(item.id);
                  document.getElementById(`tech-${item.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}
                aria-label={`Go to: ${item.label}`}
                aria-current={active === item.id ? "step" : undefined}
                className={cn(
                  "focus-ring block h-2.5 rounded-full transition-[width,background-color] duration-200",
                  active === item.id ? "w-6 bg-harvest" : "w-2.5 bg-sand-400 hover:bg-sand-500",
                )}
              />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function TechnicalStory({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<TechnicalFrameId>("place");
  const reduced = useReducedMotionPreference();
  const value = useMemo(() => ({ active, setActive, reduced }), [active, reduced]);

  return (
    <StoryContext.Provider value={value}>
      <div className="relative lg:grid lg:grid-cols-3 lg:items-start">
        <div
          className={cn(
            "scroll-mt-16 lg:col-span-2 lg:col-start-2 lg:row-start-1",
            reduced
              ? "relative h-[52svh] min-h-[320px] lg:sticky lg:top-14 lg:h-[calc(100svh-3.5rem)]"
              : "sticky top-14 z-20 h-[46svh] lg:z-0 lg:h-[calc(100svh-3.5rem)]",
          )}
        >
          <StageView />
        </div>
        <div className="relative z-10 lg:col-span-1 lg:col-start-1 lg:row-start-1 lg:pl-4 xl:pl-10">{children}</div>
      </div>
    </StoryContext.Provider>
  );
}

export function TechChapter({
  id,
  kicker,
  title,
  children,
}: {
  id: TechnicalFrameId;
  kicker: string;
  title: string;
  children: ReactNode;
}) {
  const { setActive, reduced, active } = useStory();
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
          if (self.isActive) setActive(id);
        },
      });
      gsap.fromTo(
        card,
        { opacity: 0, y: 26 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          ease: "power2.out",
          scrollTrigger: { trigger: root, start: "top 80%", once: true },
        },
      );
    }, root);
    return () => ctx.revert();
  }, [id, reduced, setActive]);

  return (
    <div
      ref={rootRef}
      id={`tech-${id}`}
      className={cn("flex min-h-[64svh] items-center px-5 py-8 lg:min-h-[88svh] lg:px-0", reduced && "min-h-0 py-6")}
    >
      <div ref={cardRef} className="w-full max-w-md py-2">
        <p className="text-[13px] font-medium tabular-nums tracking-[0.2em] text-harvest">{kicker}</p>
        <h2 className="mt-3 text-[28px] font-light leading-tight text-ink">{title}</h2>
        <div className="mt-3 space-y-3 text-[16px] leading-relaxed text-ink-soft">{children}</div>
        {reduced && (
          <button
            type="button"
            onClick={() => setActive(id)}
            aria-pressed={active === id}
            className={cn(
              "focus-ring mt-5 px-4 py-2 text-[13px]",
              active === id ? "neu-pressed font-medium text-ink" : "neu-interactive text-ink",
            )}
          >
            {active === id ? "Shown in the photo" : "Show this photo"}
          </button>
        )}
      </div>
    </div>
  );
}
