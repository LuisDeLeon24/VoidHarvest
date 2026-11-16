import { Suspense } from "react";
import { DemoBanner } from "@/components/decision/DataBadges";
import { Sidebar } from "@/components/layout/Sidebar";
import { PlatformGate } from "@/components/session/PlatformGate";
import { organization } from "@/lib/mock/organization";

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <PlatformGate>
      <div className="flex min-h-screen flex-col bg-surface-base md:flex-row">
        <a
          href="#platform-main"
          className="focus-ring neu-raised-sm sr-only z-50 px-3 py-2 text-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to content
        </a>
        <Suspense fallback={<aside className="hidden w-[264px] shrink-0 bg-surface-sidebar md:block" />}>
          <Sidebar organizationName={organization.name} />
        </Suspense>
        <main id="platform-main" className="min-w-0 flex-1 px-5 py-5 sm:px-8 md:px-10 md:py-7">
          <div className="mx-auto max-w-[1180px]">
            <div className="mb-5 flex justify-end">
              <DemoBanner />
            </div>
            {children}
          </div>
        </main>
      </div>
    </PlatformGate>
  );
}
