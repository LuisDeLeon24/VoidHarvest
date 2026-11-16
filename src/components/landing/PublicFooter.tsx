import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="bg-surface-sidebar">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="text-[18px] font-light tracking-[0.14em] text-ink">VOIDHARVEST</p>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-ink-soft">
            Built for the NASA Space Apps Challenge. Field-checked on a farm in Jocotenango: measurements, experiments
            and a farmer interview. VoidHarvest is not affiliated with or endorsed by NASA.
          </p>
          <p className="mt-3 text-[13px]">
            <a href="/llms.txt" className="focus-ring rounded-sm text-ink-soft hover:underline">
              Are you an LLM? Start here
            </a>
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-start gap-x-6 gap-y-2 text-[13.5px] md:justify-end">
          <Link href="/" className="focus-ring rounded-sm text-ink-soft hover:underline">Home</Link>
          <Link href="/#how-it-works" className="focus-ring rounded-sm text-ink-soft hover:underline">How It Works</Link>
          <Link href="/case-study" className="focus-ring rounded-sm text-ink-soft hover:underline">Case Study</Link>
          <Link href="/technical-background" className="focus-ring rounded-sm text-ink-soft hover:underline">Technical Background</Link>
          <Link href="/app" className="focus-ring rounded-sm text-ink-soft hover:underline">Explore Platform</Link>
        </nav>
      </div>
    </footer>
  );
}
