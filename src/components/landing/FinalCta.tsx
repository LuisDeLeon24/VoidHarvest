import { Reveal } from "@/components/landing/Reveal";
import { DemoEntryLink } from "@/components/session/DemoEntryLink";
import { ButtonLink } from "@/components/ui/Button";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="bg-night py-24 md:py-36">
      <Reveal>
        <div className="mx-auto max-w-3xl px-5 text-center">
          <h2 id="cta-title" className="text-[34px] font-light leading-[1.08] text-white md:text-[56px]">
            See what a field decision could look like
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-sand-200 md:text-[19px]">
            Explore the demo farm, or create an account and build your own before you enter Farm Intelligence.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <DemoEntryLink
              href="/app"
              className="focus-ring inline-flex items-center justify-center rounded-xl bg-harvest px-7 py-3 text-[15px] font-medium text-ink hover:bg-[#e8892a]"
            >
              Explore Demo
            </DemoEntryLink>
            <ButtonLink href="/signup" variant="ghost" className="px-7 py-3 text-[15px] text-white hover:bg-night-soft">
              Create account
            </ButtonLink>
          </div>
          <p className="mt-7 text-[12.5px] text-sand-300">Prototype with demonstration data. No real accounts.</p>
        </div>
      </Reveal>
    </section>
  );
}
