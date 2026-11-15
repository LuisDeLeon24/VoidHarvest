import { CaseStatusBadge } from "@/components/case-study/CaseStatusBadge";
import { Reveal } from "@/components/landing/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { formatDate } from "@/lib/utils";
import type { CaseStudy } from "@/types/case-study";

/** Flat editorial teaser: statement on the left, known facts as a plain ruled list on the right. */
export function CaseStudyTeaser({ study }: { study: CaseStudy }) {
  return (
    <section aria-labelledby="case-title" className="scroll-section bg-surface-sidebar py-24 md:py-36">
      <div className="mx-auto grid max-w-6xl gap-14 px-5 md:grid-cols-[1.1fr_1fr] md:gap-20">
        <Reveal>
          <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Case study</p>
          <h2 id="case-title" className="mt-3 text-[32px] font-light leading-[1.1] text-ink md:text-[46px]">
            Testing the idea on real ground
          </h2>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-soft">
            The first test is planned for Bad Voids in Jocotenango, Sacatepéquez. We will share what we measure,
            including anything that disagrees with the satellites.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <CaseStatusBadge status={study.status} />
            <span className="text-[13px] text-ink-soft">Visit planned {formatDate(study.visit.plannedDate)}</span>
          </div>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft">
            Five zones, five points per zone, soil moisture at the surface and at 30 cm. Ground readings will be
            compared with satellite context for the same dates.
          </p>
          <div className="mt-8">
            <ButtonLink href="/case-study" className="px-6 py-2.5 text-[14.5px]">
              Read the case study
            </ButtonLink>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-muted">{study.title}</h3>
          <dl className="mt-4">
            {study.knownFacts.slice(0, 6).map((f, i) => (
              <div
                key={f.label}
                className={`hairline-b flex items-baseline justify-between gap-6 py-3.5 text-[14.5px] ${i === 0 ? "hairline-t" : ""}`}
              >
                <dt className="text-ink-muted">{f.label}</dt>
                <dd className="text-right font-medium text-ink">{f.value}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}
