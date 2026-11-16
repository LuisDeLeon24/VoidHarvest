import Link from "next/link";

const LINKS = [
  { href: "/datos", label: "Datos" },
  { href: "/simulacion", label: "Simulación" },
  { href: "/informes", label: "Informe" },
  { href: "/campo", label: "Mediciones de campo" },
  { href: "/validacion-global", label: "Validación global" },
] as const;

/** Links between the data tools. Rendered only by the tools layout. */
export function ToolNav() {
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
