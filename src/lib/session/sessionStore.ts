"use client";

import { create } from "zustand";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import type { SessionPhase } from "@/types/session";

/**
 * Mock navigation session. Coordinates with the farm twin:
 * - demo / existing sign-in → restoreDemoFarm()
 * - new registration → beginWizardFarm() then onboarding
 * Nothing is saved outside the tab.
 */

interface SessionState {
  phase: SessionPhase;
  /** Explore Platform / Sign in as existing: demo seed farm, skip wizard. */
  enterDemo: () => void;
  /** After simulated sign-up form: empty twin, go to onboarding. */
  startRegistration: () => void;
  /** User opened the onboarding screen. */
  markOnboarding: () => void;
  /** Wizard finished: twin already committed; mark ready for dashboard. */
  completeOnboarding: () => void;
  /** Sign out to the public site. Does not wipe the twin until next enterDemo/startRegistration. */
  resetToGuest: () => void;
}

export const useSession = create<SessionState>()((set) => ({
  phase: "guest",

  enterDemo() {
    useFarmTwin.getState().restoreDemoFarm();
    set({ phase: "demo" });
  },

  startRegistration() {
    useFarmTwin.getState().beginWizardFarm();
    set({ phase: "newly_registered" });
  },

  markOnboarding() {
    set({ phase: "onboarding" });
  },

  completeOnboarding() {
    useFarmTwin.getState().completeWizardSetup();
    set({ phase: "ready" });
  },

  resetToGuest() {
    set({ phase: "guest" });
  },
}));
