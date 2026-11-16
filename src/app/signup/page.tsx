"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/lib/session/sessionStore";

/** Account creation is retired. Old links open the demo farm wizard. */
export default function SignUpPage() {
  const router = useRouter();
  const startRegistration = useSession((s) => s.startRegistration);

  useEffect(() => {
    startRegistration();
    router.replace("/onboarding");
  }, [router, startRegistration]);

  return null;
}
