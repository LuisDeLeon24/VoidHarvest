import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Heading for a page section: optional eyebrow, quiet title, optional trailing action. */
export function SectionHeader({
  id,
  title,
  eyebrow,
  description,
  action,
  as: Heading = "h2",
  className,
}: {
  id?: string;
  title: string;
  eyebrow?: string;
  description?: string;
  action?: ReactNode;
  as?: ElementType;
  className?: string;
}) {
  return (
    <header className={cn("mb-4 flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">{eyebrow}</p>
        )}
        <Heading id={id} className="text-[17px] font-medium tracking-wide text-ink">
          {title}
        </Heading>
        {description && <p className="mt-0.5 max-w-2xl text-[13px] leading-snug text-ink-soft">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
