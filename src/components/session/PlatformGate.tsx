"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/lib/session/sessionStore";

/** If onboarding is still in progress, keep the user on the full-screen wizard. */
export function PlatformGate({ children }: { children: React.ReactNode }) {
  const phase = useSession((s) => s.phase);
  const router = useRouter();

  useEffect(() => {
    if (phase === "newly_registered" || phase === "onboarding") {
      router.replace("/onboarding");
    }
  }, [phase, router]);

  return <>{children}</>;
}
