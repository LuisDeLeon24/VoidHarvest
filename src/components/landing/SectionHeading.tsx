import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  intro,
  id,
  className,
  tone = "light",
  align = "center",
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  id?: string;
  className?: string;
  tone?: "light" | "dark";
  align?: "center" | "left";
}) {
  return (
    <header className={cn(align === "center" ? "mx-auto mb-12 max-w-3xl text-center" : "max-w-xl text-left", className)}>
      <p
        className={cn(
          "text-[12px] font-semibold uppercase tracking-[0.22em]",
          tone === "dark" ? "text-harvest-soft" : "text-harvest",
        )}
      >
        {eyebrow}
      </p>
      <h2
        id={id}
        className={cn(
          "mt-3 text-[32px] font-light leading-[1.1] tracking-[-0.005em] md:text-[46px]",
          tone === "dark" ? "text-white" : "text-ink",
        )}
      >
        {title}
      </h2>
      {intro && (
        <p className={cn("mt-4 text-[16px] leading-relaxed md:text-[17px]", tone === "dark" ? "text-sand-200" : "text-ink-soft")}>
          {intro}
        </p>
      )}
    </header>
  );
}
