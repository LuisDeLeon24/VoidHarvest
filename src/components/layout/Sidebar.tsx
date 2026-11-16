"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AvatarSilhouette, Icon } from "@/components/ui/Icon";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { isActive, primaryNav, supportingNav, type NavItem } from "@/lib/navigation";
import { useSession } from "@/lib/session/sessionStore";
import { cn } from "@/lib/utils";

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/app" aria-label="VoidHarvest overview" className="focus-ring block rounded-md">
      {compact ? (
        <span className="neu-raised-sm flex h-10 w-10 items-center justify-center text-ink">
          <Icon name="leaf" className="h-5 w-5" />
        </span>
      ) : (
        <>
          <span className="block text-[21px] font-light leading-none tracking-[0.12em] text-ink">VOIDHARVEST</span>
          <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-muted">
            Field Intelligence
          </span>
        </>
      )}
    </Link>
  );
}

function NavLink({
  item,
  pathname,
  onNavigate,
  collapsed,
  small = false,
}: {
  item: NavItem;
  pathname: string;
  onNavigate: () => void;
  collapsed: boolean;
  small?: boolean;
}) {
  const active = isActive(item, pathname);
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        "focus-ring flex min-h-10 items-center gap-3 rounded-xl px-3 tracking-wide transition-[box-shadow,background-color,color] duration-150",
        small ? "text-[13px]" : "text-[14px]",
        collapsed && "justify-center px-0",
        active
          ? "neu-pressed font-medium text-ink"
          : "text-ink-soft hover:bg-surface-inset/70 hover:text-ink",
      )}
    >
      <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
        <Icon name={item.icon} className={cn("h-[18px] w-[18px]", active ? "text-harvest" : "text-ink-soft")} />
      </span>
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

function SectionLabel({ children, collapsed }: { children: string; collapsed: boolean }) {
  if (collapsed) return <div aria-hidden="true" className="mx-auto mb-2 mt-1 h-1 w-6 rounded-full bg-surface-inset" />;
  return (
    <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-ink-muted">{children}</p>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const farmName = useFarmTwin((s) => s.farm.name);
  const resetToGuest = useSession((s) => s.resetToGuest);
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // On mobile the drawer is always expanded; "collapsed" only applies from md up.
  const rail = collapsed;

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between bg-surface-sidebar px-4 py-3 shadow-[0_6px_14px_var(--neu-dark-soft)] md:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="platform-sidebar"
          aria-label={open ? "Close navigation" : "Open navigation"}
          className="focus-ring neu-interactive flex h-11 w-11 items-center justify-center text-ink"
        >
          <Icon name={open ? "close" : "menu"} />
        </button>
      </div>

      <aside
        id="platform-sidebar"
        className={cn(
          "z-20 flex shrink-0 flex-col bg-surface-sidebar transition-[width,transform] duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 md:shadow-[8px_0_18px_var(--neu-dark-soft)]",
          rail ? "md:w-[84px]" : "md:w-[264px]",
          "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:top-[68px] max-md:w-[min(300px,85vw)] max-md:shadow-soft-lg",
          open ? "max-md:translate-x-0" : "max-md:-translate-x-full",
        )}
      >
        <div
          className={cn(
            "hidden items-center pb-5 pt-7 md:flex",
            rail ? "justify-center px-3" : "gap-2 px-5",
          )}
        >
          {!rail && <Brand />}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-pressed={collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="focus-ring neu-interactive flex h-10 w-10 shrink-0 items-center justify-center text-ink-soft"
          >
            <Icon name={rail ? "sidebar-expand" : "sidebar-collapse"} className="h-[18px] w-[18px]" />
          </button>
        </div>

        <nav aria-label="Primary" className="flex-1 space-y-6 overflow-y-auto px-3 pb-4 max-md:pt-5">
          <div>
            <SectionLabel collapsed={rail}>Decision platform</SectionLabel>
            <ul className="space-y-1">
              {primaryNav.map((item) => (
                <li key={item.href}>
                  <NavLink item={item} pathname={pathname} onNavigate={close} collapsed={rail} />
                </li>
              ))}
            </ul>
          </div>

          <div>
            <SectionLabel collapsed={rail}>Supporting</SectionLabel>
            <ul className="space-y-1">
              {supportingNav.map((item) => (
                <li key={item.href}>
                  <NavLink item={item} pathname={pathname} onNavigate={close} collapsed={rail} />
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className={cn("px-3 pb-4 pt-2", rail && "md:px-2")}>
          <div className={cn("neu-inset flex items-center gap-3 px-3 py-3", rail && "md:justify-center md:px-0")}>
            <AvatarSilhouette className="h-8 w-8 shrink-0 text-ink" />
            <div className={cn("min-w-0 leading-tight", rail && "md:hidden")}>
              <p className="truncate text-[13px] tracking-wide text-ink">{farmName.trim() || "My farm"}</p>
              <div className="mt-0.5 flex items-center gap-3 text-[12.5px]">
                <Link href="/" className="focus-ring rounded-sm text-ink-soft hover:underline">
                  Public site
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    resetToGuest();
                    router.push("/");
                  }}
                  className="focus-ring rounded-sm text-crimson hover:underline"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={close}
          className="fixed inset-0 top-[68px] z-10 bg-ink/25 md:hidden"
        />
      )}
    </>
  );
}
