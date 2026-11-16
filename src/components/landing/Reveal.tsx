"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useReducedMotionPreference } from "@/lib/useMediaQuery";

/** Light scroll-in animation. Renders plain content when reduced motion is requested. */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  // Hydration-safe: matches the server markup first, then drops the animation for reduced-motion users.
  const reduce = useReducedMotionPreference();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -60px 0px" }}
      transition={{ duration: 0.5, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  );
}
