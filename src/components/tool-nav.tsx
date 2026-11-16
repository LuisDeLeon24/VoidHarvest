"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/datos", label: "Datos" },
  { href: "/simulacion", label: "Simulación" },
  { href: "/informes", label: "Informe" },
  { href: "/campo", label: "Mediciones de campo" },
  { href: "/validacion-global", label: "Validación global" },
] as const;

function isToolRoute(pathname: string) {
  return LINKS.some((link) => pathname === link.href || pathname.startsWith(`${link.href}/`));
}

/** Links between the data tools. Hidden on the public site and the decision app, which have their own navigation. */
export function ToolNav() {
  const pathname = usePathname();
  if (!isToolRoute(pathname)) return null;

  return (
    <nav className="flex items-center gap-6 border-b border-black/10 px-6 py-3 text-sm dark:border-white/10">
      <Link href="/" className="font-semibold">
        VoidHarvest
      </Link>
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="text-zinc-600 transition-colors hover:text-foreground dark:text-zinc-400"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
