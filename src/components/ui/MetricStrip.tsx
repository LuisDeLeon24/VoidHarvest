import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { MetricTone } from "@/components/ui/MetricCard";

const toneClass: Record<MetricTone, string> = {
  default: "text-ink",
  good: "text-leaf",
  bad: "text-crimson",
  warn: "text-[#a65a08]",
};

export interface MetricStripItem {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  tone?: MetricTone;
  footer?: ReactNode;
}

/**
 * Several figures in one flat row, separated by hairlines. Replaces a grid of raised metric cards when the
 * numbers belong together: one surface instead of four.
 */
export function MetricStrip({ items, label, className }: { items: MetricStripItem[]; label: string; className?: string }) {
  return (
    <dl
      aria-label={label}
      className={cn(
        "grid grid-cols-2 gap-y-5 border-y border-sand-300/70 py-5 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]",
        className,
      )}
      style={{ ["--cols" as string]: items.length }}
    >
      {items.map((m, i) => (
        <div key={m.label} className={cn("px-4 first:pl-0", i > 0 && "lg:border-l lg:border-sand-300/70", i % 2 === 1 && "border-l border-sand-300/70 lg:border-l")}>
          <dt className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-ink-muted">{m.label}</dt>
          <dd className={cn("mt-1.5 text-[24px] font-light leading-none tracking-wide", toneClass[m.tone ?? "default"])}>
            {m.value}
            {m.unit && <span className="ml-1 text-[13px] text-ink-muted">{m.unit}</span>}
          </dd>
          {(m.hint || m.footer) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {m.hint && <p className="text-[12px] leading-snug text-ink-muted">{m.hint}</p>}
              {m.footer}
            </div>
          )}
        </div>
      ))}
    </dl>
  );
}
