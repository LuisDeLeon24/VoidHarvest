"use client";

import { cn } from "@/lib/utils";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** Tooltip with a longer description. */
  hint?: string;
}

/**
 * One-of-N choice shown as connected buttons. Native buttons with `aria-pressed`, so it is keyboard and
 * screen-reader friendly without extra roving-focus code. The selected option is an inset well.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  /** Accessible name of the group (also used as its visible meaning). */
  label: string;
  value: T;
  options: Array<SegmentOption<T>>;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("neu-inset inline-flex max-w-full flex-wrap gap-1 p-1.5", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            title={o.hint}
            onClick={() => onChange(o.value)}
            className={cn(
              "focus-ring min-h-9 rounded-xl px-3.5 py-1.5 text-[13.5px] transition-[background-color,box-shadow,color]",
              on ? "bg-surface-raised font-medium text-ink shadow-soft-sm" : "text-ink-soft hover:bg-surface-raised/60 hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
