/**
 * Full-viewport onboarding shell: no sidebar, no DemoBanner, no platform chrome.
 */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-surface-base text-ink">
      <a
        href="#onboarding-main"
        className="focus-ring sr-only z-50 px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to setup
      </a>
      <div id="onboarding-main" className="min-h-svh">
        {children}
      </div>
    </div>
  );
}
