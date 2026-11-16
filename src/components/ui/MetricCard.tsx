import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

export type MetricTone = "default" | "good" | "bad" | "warn";

const toneClass: Record<MetricTone, string> = {
  default: "text-ink",
  good: "text-leaf",
  bad: "text-crimson",
  warn: "text-[#a65a08]",
};

/**
 * One figure, one label, one hint. Value sits in an inset well so the number is the
 * quietest-yet-clearest thing on the card. Tone colours the number only: never saturate the card.
 */
export function MetricCard({
  label,
  value,
  unit,
  hint,
  tone = "default",
  icon,
  footer,
  className,
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  tone?: MetricTone;
  icon?: IconName;
  /** Small trailing element, e.g. a DataSourceIndicator. */
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("neu-raised px-4 py-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-ink-muted">{label}</p>
        {icon && (
          <span className="neu-inset flex h-7 w-7 shrink-0 items-center justify-center text-ink-soft">
            <Icon name={icon} className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <p className={cn("mt-2 text-[26px] font-light leading-none tracking-wide", toneClass[tone])}>
        {value}
        {unit && <span className="ml-1 text-[13px] text-ink-muted">{unit}</span>}
      </p>
      {(hint || footer) && (
        <div className="mt-2 flex items-center justify-between gap-2">
          {hint && <p className="text-[12px] leading-snug text-ink-muted">{hint}</p>}
          {footer}
        </div>
      )}
    </div>
  );
}
