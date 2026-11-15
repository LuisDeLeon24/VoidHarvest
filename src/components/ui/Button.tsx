import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost";

const base =
  "focus-ring inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13.5px] font-medium tracking-wide transition-[box-shadow,background-color,transform] duration-150 disabled:cursor-not-allowed disabled:opacity-50";

const variants: Record<Variant, string> = {
  /** Ink slab: the one confident action per view. Light from top-left, so shadow falls bottom-right. */
  primary:
    "bg-ink text-white shadow-[4px_4px_10px_rgba(31,29,24,0.28),-3px_-3px_8px_rgba(255,255,255,0.8)] hover:bg-[#33302a] active:translate-y-[0.5px] active:shadow-[inset_2px_2px_5px_rgba(0,0,0,0.45)]",
  secondary: "neu-interactive rounded-xl! text-ink",
  ghost: "text-ink-soft hover:bg-surface-inset hover:text-ink",
};

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={cn(base, variants[variant], className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cn(base, variants[variant], className)} {...props} />;
}
