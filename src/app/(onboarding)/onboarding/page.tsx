import type { Metadata } from "next";
import { FarmOnboardingWizard } from "@/components/onboarding/FarmOnboardingWizard";

export const metadata: Metadata = { title: "Build your farm" };

export default function OnboardingPage() {
  return <FarmOnboardingWizard />;
}
