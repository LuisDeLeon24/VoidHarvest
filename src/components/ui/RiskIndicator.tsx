import type { Severity } from "@/types/decision";
import { cn } from "@/lib/utils";

const label: Record<Severity, string> = { low: "Low", medium: "Medium", high: "High" };

const fill: Record<Severity, string> = {
  low: "bg-leaf",
  medium: "bg-harvest",
  high: "bg-crimson",
};

const text: Record<Severity, string> = {
  low: "text-leaf",
  medium: "text-[#9a5207]",
  high: "text-crimson",
};

/**
 * Severity as a three-step meter plus a word. Quiet by default: colour only fills the steps.
 * The word is always present, so state never relies on colour alone.
 */
export function RiskIndicator({
  severity,
  prefix,
  className,
}: {
  severity: Severity;
  /** Visible prefix, e.g. "Risk" or "Data gap". */
  prefix?: string;
  className?: string;
}) {
  const level = { low: 1, medium: 2, high: 3 }[severity];
  return (
    <span className={cn("inline-flex items-center gap-2 text-[12px] font-medium", text[severity], className)}>
      <span aria-hidden="true" className="neu-inset flex h-2.5 items-center gap-[3px] rounded-full! px-1">
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn("h-1.5 w-3 rounded-full", i <= level ? fill[severity] : "bg-sand-300")} />
        ))}
      </span>
      {prefix ? `${prefix}: ` : ""}
      {label[severity]}
      <span className="sr-only"> severity</span>
    </span>
  );
}
