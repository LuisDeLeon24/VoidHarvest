"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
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
