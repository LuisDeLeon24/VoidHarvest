"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { useSession } from "@/lib/session/sessionStore";

/**
 * Simulated sign-up. No accounts are created — starts an empty twin and opens full-screen onboarding.
 */
export default function SignUpPage() {
  const router = useRouter();
  const startRegistration = useSession((s) => s.startRegistration);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    startRegistration();
    router.push("/onboarding");
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col justify-between bg-sand-200 px-8 py-8 md:w-[42%] md:px-14 md:py-12">
        <div>
          <p className="text-[28px] font-light leading-none tracking-[0.14em] text-ink">VOIDHARVEST</p>
          <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-ink-muted">Field Intelligence</p>
        </div>
        <div className="my-10 hidden md:block">
          <p className="max-w-sm text-[22px] font-light leading-snug tracking-wide text-ink">
            Create an account, then build your farm — parcels, crops and priorities — before you enter the platform.
          </p>
        </div>
        <p className="text-[12px] tracking-wide text-ink-muted">Preview · no real accounts are created</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-[380px]">
          <h1 className="text-[28px] font-light tracking-[0.06em] text-ink">Create account</h1>
          <p className="mt-1 text-[14px] text-ink-soft">Next: configure your farm full screen</p>

          <form className="mt-8 space-y-5" onSubmit={onSubmit} aria-label="Sign up form">
            <Field label="Your name">
              <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Maria Lopez" autoComplete="off" required />
            </Field>
            <Field label="Email">
              <TextInput
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="off"
                required
              />
            </Field>
            <Field label="Password">
              <TextInput type="password" placeholder="••••••••" autoComplete="off" required />
            </Field>
            <Button type="submit" className="w-full" disabled={name.trim().length < 2 || !email.includes("@")}>
              Continue to farm setup
            </Button>
          </form>

          <p className="mt-6 text-[13.5px] text-ink-soft">
            Already set up?{" "}
            <Link href="/login" className="focus-ring font-medium text-ink underline-offset-2 hover:underline">
              Sign in
            </Link>
          </p>
          <p className="mt-3 text-[12.5px] text-ink-muted">
            Authentication is mocked. This only starts the onboarding wizard in your browser tab.
          </p>
        </div>
      </main>
    </div>
  );
}
