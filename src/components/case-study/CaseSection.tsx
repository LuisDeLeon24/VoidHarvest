import type { ReactNode } from "react";
import { CaseStatusBadge } from "@/components/case-study/CaseStatusBadge";
import type { CaseStudyStatus } from "@/types/case-study";

/** Consistent section frame for the case study report. */
export function CaseSection({
  id,
  title,
  status,
  children,
}: {
  id: string;
  title: string;
  status: CaseStudyStatus;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-section py-10">
      <header className="mb-5 flex flex-wrap items-center gap-3">
        <h2 id={`${id}-title`} className="text-[26px] font-light tracking-wide text-ink">
          {title}
        </h2>
        <CaseStatusBadge status={status} />
      </header>
      {children}
    </section>
  );
}
