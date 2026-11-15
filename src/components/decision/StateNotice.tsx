import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

type Variant = "empty" | "insufficient" | "error" | "loading";

/** Neutral inset well; only the warning variants add a soft tint. No outlines. */
const styles: Record<Variant, string> = {
  empty: "neu-inset",
  insufficient: "neu-inset bg-harvest-soft/50",
  error: "neu-inset bg-crimson-soft/60",
  loading: "neu-inset",
};

/**
 * One consistent notice for non-happy paths.
 * - empty:        nothing recorded yet (e.g. no measurements)
 * - insufficient: not enough data to say anything responsibly
 * - error:        something failed; offer a retry
 * - loading:      skeleton / waiting
 */
export function StateNotice({
  variant,
  title,
  children,
  action,
  className,
}: {
  variant: Variant;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={cn("flex items-start gap-3 px-4 py-4", styles[variant], className)}
    >
      <span className="mt-0.5 text-ink-soft">
        {variant === "loading" ? (
          <span
            aria-hidden="true"
            className="block h-4 w-4 animate-spin rounded-full border-2 border-sand-400 border-t-ink motion-reduce:animate-none"
          />
        ) : (
          <Icon name={variant === "error" || variant === "insufficient" ? "alert" : "layers"} className="h-4 w-4" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-ink">{title}</p>
        {children && <div className="mt-1 text-[13px] leading-relaxed text-ink-soft">{children}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}
