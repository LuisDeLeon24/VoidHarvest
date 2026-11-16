import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

/**
 * Flat accordion row: a hairline, a title and a chevron. Lighter than `InformationPanel` (no inset well),
 * for long lists of benefits, risks and evidence. Native <details>: keyboard accessible, works without JS.
 */
export function Disclosure({
  title,
  summary,
  icon,
  defaultOpen = false,
  bare = false,
  children,
  className,
}: {
  title: string;
  summary?: string;
  icon?: IconName;
  defaultOpen?: boolean;
  /** No hairlines: for use inside a container that already has its own rules. */
  bare?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details open={defaultOpen} className={cn("group py-3", !bare && "border-t border-sand-300/70 last:border-b", className)}>
      <summary className="focus-ring flex cursor-pointer list-none items-center gap-2.5 rounded-md text-[14px] font-medium text-ink [&::-webkit-details-marker]:hidden">
        {icon && <Icon name={icon} className="h-4 w-4 shrink-0 text-ink-soft" />}
        <span>{title}</span>
        {summary && <span className="hidden min-w-0 truncate text-[12.5px] font-normal text-ink-muted sm:inline">{summary}</span>}
        <Icon name="chevron-down" className="ml-auto h-4 w-4 shrink-0 text-ink-soft transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">{children}</div>
    </details>
  );
}
