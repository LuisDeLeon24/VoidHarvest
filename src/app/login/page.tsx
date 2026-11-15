"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { useSession } from "@/lib/session/sessionStore";

export default function LoginPage() {
  const router = useRouter();
  const enterDemo = useSession((s) => s.enterDemo);

  function signIn(e: React.FormEvent) {
    e.preventDefault();
    // Existing user mock: demo seed farm, onboarding already done.
    enterDemo();
    router.push("/app");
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
            Compare rotations, read the field, and decide with clear uncertainty — one farm at a time.
          </p>
        </div>
        <p className="text-[12px] tracking-wide text-ink-muted">NASA Space Apps Challenge · demonstration preview</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-[380px]">
          <h1 className="text-[28px] font-light tracking-[0.06em] text-ink">Sign in</h1>
          <p className="mt-1 text-[14px] text-ink-soft">Opens the dashboard with the demonstration farm</p>

          <form className="mt-8 space-y-5" onSubmit={signIn} aria-label="Sign in form">
            <Field label="Email">
              <TextInput type="email" autoComplete="off" placeholder="name@company.com" />
            </Field>
            <Field label="Password">
              <TextInput type="password" autoComplete="off" placeholder="••••••••" />
            </Field>
            <Button type="submit" className="w-full">
              Sign in
            </Button>
          </form>

          <p className="mt-6 text-[13.5px] text-ink-soft">
            New here?{" "}
            <Link href="/signup" className="focus-ring font-medium text-ink underline-offset-2 hover:underline">
              Create account
            </Link>
            {" — "}
            then build your farm full screen.
          </p>

          <p className="mt-4 text-[12.5px] leading-relaxed text-ink-muted">
            Preview only. No real authentication. Sign-in skips onboarding; reshape parcels later in Field Zones.
          </p>
        </div>
      </main>
    </div>
  );
}
