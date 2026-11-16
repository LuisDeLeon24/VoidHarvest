"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/lib/session/sessionStore";

/** Login is retired. Old links open the demo farm wizard. */
export default function LoginPage() {
  const router = useRouter();
  const startRegistration = useSession((s) => s.startRegistration);

  useEffect(() => {
    startRegistration();
    router.replace("/onboarding");
  }, [router, startRegistration]);

  return null;
}
