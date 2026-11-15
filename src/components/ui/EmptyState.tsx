import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

/**
 * Honest "nothing here yet" state. Say what is missing and what will fill it:
 * never invent values to avoid an empty screen.
 */
export function EmptyState({
  title,
  children,
  icon = "layers",
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  icon?: IconName;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div role="status" className={cn("neu-inset flex flex-col items-center px-6 py-8 text-center", className)}>
      <span className="neu-raised-sm flex h-11 w-11 items-center justify-center text-ink-soft">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <p className="mt-3 text-[15px] font-medium text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-[13px] leading-relaxed text-ink-soft">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
