"use client";

import { useState } from "react";
import { Reveal } from "@/components/landing/Reveal";
import { Scene3D } from "@/components/three/Scene3D";

/**
 * Slim "under the surface" beat. The farm itself is owned by the hero and the scroll story, so this section
 * only adds what they cannot show: the soil profile, and why a reading at 30 cm matters.
 */
export function InteractiveExperience() {
  const [showProbes, setShowProbes] = useState(true);

  return (
    <section aria-labelledby="3d-title" className="scroll-section bg-surface-base py-24 md:py-36">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 md:grid-cols-[0.9fr_1.1fr] md:gap-16">
        <Reveal>
          <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Under the surface</p>
          <h2 id="3d-title" className="mt-3 text-[32px] font-light leading-[1.1] text-ink md:text-[46px]">
            What satellites cannot see
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-ink-soft">
            Satellites read the top of the soil. Roots live deeper. That is why VoidHarvest plans a second reading at 30 cm,
            at the same points, so the ground can confirm or contradict the sky.
          </p>
          <ul className="mt-6 space-y-2.5 text-[15px] leading-relaxed text-ink-soft">
            <li className="flex gap-2.5">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-river" />
              Blue pin: reading at the surface, where satellites can see.
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-harvest" />
              Orange pin: reading at 30 cm, below where they cannot.
            </li>
          </ul>
          <label className="mt-6 flex w-fit cursor-pointer items-center gap-2.5 text-[14px] text-ink">
            <input
              type="checkbox"
              checked={showProbes}
              onChange={(e) => setShowProbes(e.target.checked)}
              className="focus-ring h-4 w-4 accent-[#d9780f]"
            />
            Show depth probes
          </label>
        </Reveal>

        <Reveal delay={0.1}>
          <Scene3D
            variant="soil"
            chrome="bare"
            className="h-[360px] md:h-[460px]"
            label="3D schematic cutaway of soil with surface and 30 centimetre probes. Drag to rotate."
            showProbes={showProbes}
            caption="Conceptual schematic soil with demonstration values. Not real soil data."
          />
        </Reveal>
      </div>
    </section>
  );
}
