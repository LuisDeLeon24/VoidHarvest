import Link from "next/link";
import type { ReactNode } from "react";

export function ModuleTile({
  href,
  label,
  meta,
  icon,
}: {
  href: string;
  label: string;
  meta?: string;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="focus-ring group flex w-[150px] flex-col items-center rounded-2xl text-center"
    >
      <span className="flex h-[118px] w-[126px] items-center justify-center rounded-[18px] bg-sand-200 text-harvest shadow-soft transition-shadow group-hover:shadow-soft-lg group-active:shadow-soft-inset">
        {icon}
      </span>
      <span className="mt-3 text-[14.5px] tracking-wide text-ink">{label}</span>
      {meta && <span className="mt-0.5 text-[12px] leading-snug text-ink-muted">{meta}</span>}
    </Link>
  );
}
