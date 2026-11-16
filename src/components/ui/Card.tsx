import type { HTMLAttributes, ReactNode } from "react";
import { MetricCard } from "@/components/ui/MetricCard";
import { cn } from "@/lib/utils";

type CardVariant = "raised" | "inset" | "flat";

const variants: Record<CardVariant, string> = {
  raised: "neu-raised",
  inset: "neu-inset",
  /** Sits on the base surface with no depth: use for nested content inside a raised card. */
  flat: "",
};

/** Raised neumorphic card. No border: depth comes from the shared light direction. */
export function Card({
  className,
  children,
  variant = "raised",
  ...props
}: HTMLAttributes<HTMLDivElement> & { variant?: CardVariant }) {
  return (
    <section className={cn(variants[variant], "p-5 md:p-6", className)} {...props}>
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-4 flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <h2 className="text-[15.5px] font-medium tracking-wide text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[12.5px] text-ink-muted">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

/** Kept for the Mill operations pages. New code should use `MetricCard`. */
export function StatCard(props: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  tone?: "default" | "good" | "bad" | "warn";
}) {
  return <MetricCard {...props} />;
}
