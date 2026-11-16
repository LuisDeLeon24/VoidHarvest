"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { StartDemoLink } from "@/components/session/DemoEntryLink";
import { Icon } from "@/components/ui/Icon";
import { publicNav } from "@/lib/navigation";
import { cn } from "@/lib/utils";

function linkIsCurrent(href: string, pathname: string) {
  if (href === "/" || href.startsWith("/#")) return href === "/" && pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Quiet, translucent bar: wordmark, text links, one action. No raised chrome,
 * so the page and the 3D scene below carry the visual weight.
 */
export function PublicHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="hairline-b sticky top-0 z-40 bg-surface-base/75 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="focus-ring rounded-sm" onClick={() => setOpen(false)}>
          <span className="block text-[17px] font-light leading-none tracking-[0.18em] text-ink">VOIDHARVEST</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-5 md:flex">
          {publicNav.map((item) => {
            const active = linkIsCurrent(item.href, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-ring rounded-sm py-1 text-[13px] tracking-wide transition-colors",
                  active ? "font-medium text-ink" : "text-ink-soft hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <StartDemoLink className="rounded-full! px-4 py-1.5 text-[13px]">Set up farm</StartDemoLink>
        </nav>

        <button
          type="button"
          className="focus-ring neu-interactive flex h-10 w-10 items-center justify-center text-ink md:hidden"
          aria-expanded={open}
          aria-controls="public-mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name={open ? "close" : "menu"} />
        </button>
      </div>

      {open && (
        <nav id="public-mobile-nav" aria-label="Main" className="hairline-t bg-surface-base px-5 py-3 md:hidden">
          <ul className="space-y-1">
            {publicNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="focus-ring block rounded-lg px-1 py-2.5 text-[16px] text-ink-soft hover:text-ink"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <StartDemoLink className="mt-2 w-full" onClick={() => setOpen(false)}>
                Set up farm
              </StartDemoLink>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
