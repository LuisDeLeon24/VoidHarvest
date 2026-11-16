import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tone = "neutral" | "good" | "warn" | "bad" | "info" | "muted";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-inset text-ink-soft",
  good: "bg-leaf-soft text-leaf",
  warn: "bg-harvest-soft text-[#9a5207]",
  bad: "bg-crimson-soft text-crimson",
  info: "bg-river-soft text-[#3856a8]",
  muted: "bg-surface-inset text-ink-muted",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-medium tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const statusTone: Record<string, Tone> = {
  // compliance
  Compliant: "good",
  "In progress": "info",
  "Minor gap": "warn",
  "Major gap": "bad",
  "Not started": "muted",
  // samples
  Pass: "good",
  Warning: "warn",
  Fail: "bad",
  Pending: "muted",
  // lots
  Harvested: "neutral",
  "In transit": "info",
  Received: "info",
  Processed: "good",
  Dispatched: "good",
  "On hold": "bad",
  // irrigation
  "Within limit": "good",
  "Near limit": "warn",
  Exceeded: "bad",
  // plants / zones
  Active: "good",
  Pilot: "warn",
  Catalogued: "muted",
  Growing: "good",
  Fallow: "muted",
  Establishing: "info",
  // priority
  High: "bad",
  Medium: "warn",
  Low: "good",
  // risk
  Moderate: "warn",
  Severe: "bad",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone[status] ?? "neutral"}>{status}</Badge>;
}
