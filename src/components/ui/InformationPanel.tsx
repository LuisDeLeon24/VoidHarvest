import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

/**
 * Progressive-disclosure panel for explanations, evidence and caveats.
 * Closed by default: the headline stays quiet, the detail is one click away.
 * Native <details>, so it works without JavaScript and is keyboard accessible.
 */
export function InformationPanel({
  title,
  summary,
  icon = "info",
  defaultOpen = false,
  children,
  className,
}: {
  title: string;
  /** One line shown next to the title while closed. */
  summary?: string;
  icon?: IconName;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details open={defaultOpen} className={cn("neu-inset group px-4 py-3", className)}>
      <summary className="focus-ring flex cursor-pointer list-none items-center gap-2.5 rounded-md text-[13.5px] font-medium text-ink [&::-webkit-details-marker]:hidden">
        <Icon name={icon} className="h-4 w-4 shrink-0 text-ink-soft" />
        <span>{title}</span>
        {summary && <span className="hidden truncate text-[12.5px] font-normal text-ink-muted sm:inline">{summary}</span>}
        <Icon name="chevron-down" className="ml-auto h-4 w-4 shrink-0 text-ink-soft transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">{children}</div>
    </details>
  );
}
