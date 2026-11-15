import { Reveal } from "@/components/landing/Reveal";
import { FarmViewport } from "@/components/farm/FarmViewport";
import { DemoEntryLink } from "@/components/session/DemoEntryLink";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/**
 * Cinematic opening: large type and two actions, then the farm itself, edge to edge, close to a full viewport.
 * No card around the 3D. The scene's sky and fog match the page so it melts into the hero.
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="hero-glow">
      <div className="mx-auto max-w-5xl px-5 pb-12 pt-14 text-center sm:pt-20 md:pb-16 md:pt-28">
        <Reveal>
          <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-harvest">NASA Space Apps Challenge</p>
          <h1
            id="hero-title"
            className="mx-auto mt-5 max-w-4xl text-[42px] font-light leading-[1.04] tracking-[-0.01em] text-ink sm:text-[62px] lg:text-[80px]"
          >
            Know your soil.
            <br />
            <span className="text-ink-soft">Choose your next crop with confidence.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-ink-soft md:text-[20px]">
            VoidHarvest is designed to turn NASA Earth observations into plain answers for farmers: which rotation to
            try, when to plant, and where to check the ground first.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <DemoEntryLink
              href="/app"
              className={cn(
                "focus-ring inline-flex items-center justify-center gap-2 rounded-xl px-7 py-3 text-[15px] font-medium tracking-wide",
                "bg-ink text-white shadow-[4px_4px_10px_rgba(31,29,24,0.28),-3px_-3px_8px_rgba(255,255,255,0.8)] hover:bg-[#33302a]",
              )}
            >
              Explore Demo
            </DemoEntryLink>
            <ButtonLink href="/signup" variant="secondary" className="px-7 py-3 text-[15px]">
              Create account
            </ButtonLink>
            <ButtonLink href="/case-study" variant="ghost" className="px-7 py-3 text-[15px]">
              View Case Study
            </ButtonLink>
          </div>
          <p className="mt-6 text-[12px] leading-relaxed text-ink-muted">
            Prototype with demonstration data. Nothing has been retrieved from NASA or measured on a farm yet.
          </p>
        </Reveal>
      </div>

      <div className="relative w-full">
        <FarmViewport
          mode="landing"
          chrome="bare"
          heightClassName="h-[62svh] min-h-[380px] md:h-[84svh] md:max-h-[940px]"
          caption="Conceptual schematic: the demo farm's parcels, crop rows and sampling points. Illustrative, not a real map."
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-surface-base to-transparent"
          />
        </FarmViewport>
      </div>
    </section>
  );
}
