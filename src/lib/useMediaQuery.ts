"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Hydration-safe media query: `serverValue` on the server and during hydration, the real match after. */
export function useMediaQuery(query: string, serverValue = false) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

export function useReducedMotionPreference() {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
