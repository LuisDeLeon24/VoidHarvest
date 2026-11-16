import { Reveal } from "@/components/landing/Reveal";
import { Icon } from "@/components/ui/Icon";

const points = [
  {
    title: "Compare rotations side by side",
    body: "See three strategies with timelines, benefits, risks and how sure we are about each.",
  },
  {
    title: "Rank by what you care about",
    body: "Put water, income or soil first and watch the order change, with a plain explanation of why.",
  },
  {
    title: "Say what we do not know",
    body: "Every number carries its source and confidence. Missing data is listed, never hidden.",
  },
];

/** Flat editorial split: statement and checklist on one side, a plain ranked list on the other. */
export function Solution({ ranked }: { ranked: Array<{ rank: number; name: string; score: number }> }) {
  return (
    <section aria-labelledby="solution-title" className="scroll-section bg-surface-sidebar py-24 md:py-36">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 md:grid-cols-[1.1fr_1fr] md:gap-20">
        <Reveal>
          <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">The solution</p>
          <h2 id="solution-title" className="mt-3 text-[32px] font-light leading-[1.1] text-ink md:text-[46px]">
            One view that turns satellite context and field checks into a decision
          </h2>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-soft">
            VoidHarvest pairs wide-area NASA context with a few measurements on your own ground, then shows
            the trade-offs between crop rotations in language you can act on.
          </p>
          <ul className="mt-8 space-y-5">
            {points.map((p) => (
              <li key={p.title} className="flex gap-3.5">
                <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-leaf" />
                <div>
                  <p className="text-[16px] font-medium text-ink">{p.title}</p>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-ink-soft">{p.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={0.1}>
          <div aria-label="Example of ranked strategies">
            <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-muted">
              Example: Water first · Demo visualization
            </p>
            <ol className="mt-4">
              {ranked.map((r) => (
                <li key={r.rank} className="hairline-b flex items-baseline gap-5 py-5 first:hairline-t">
                  <span className="w-8 text-[34px] font-light leading-none tabular-nums text-harvest">{r.rank}</span>
                  <span className="flex-1 text-[19px] font-light text-ink">{r.name}</span>
                  <span className="text-[14px] tabular-nums text-ink-soft">{r.score} / 100</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-[12.5px] leading-relaxed text-ink-muted">
              Scores come from invented demonstration values and a simple weighting. They are not model results.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
