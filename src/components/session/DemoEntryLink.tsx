"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { useSession } from "@/lib/session/sessionStore";
import { cn } from "@/lib/utils";

/** Loads the demo seed farm, then navigates (Explore Platform / demo entry). */
export function DemoEntryLink({
  href = "/app",
  className,
  children,
  ...props
}: ComponentProps<typeof Link>) {
  const enterDemo = useSession((s) => s.enterDemo);
  return (
    <Link
      href={href}
      className={cn(className)}
      onClick={() => enterDemo()}
      {...props}
    >
      {children}
    </Link>
  );
}

/** Starts an empty session farm and opens the build-your-farm wizard. */
export function StartDemoLink({
  className,
  children = "Set up farm",
  variant = "primary",
  onClick,
  ...props
}: Omit<ComponentProps<typeof ButtonLink>, "href">) {
  const startRegistration = useSession((s) => s.startRegistration);
  return (
    <ButtonLink
      href="/onboarding"
      variant={variant}
      className={className}
      onClick={(event) => {
        startRegistration();
        onClick?.(event);
      }}
      {...props}
    >
      {children}
    </ButtonLink>
  );
}
