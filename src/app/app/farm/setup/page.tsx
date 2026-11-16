import { redirect } from "next/navigation";

/** Old in-dashboard setup — onboarding is full-screen at /onboarding. */
export default function FarmSetupRedirectPage() {
  redirect("/onboarding");
}
