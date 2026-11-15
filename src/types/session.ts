/**
 * Mock session phases for the frontend prototype only.
 * Not auth, not persisted — used to drive Sign Up → Onboarding → Dashboard navigation.
 */
export type SessionPhase =
  | "guest"
  | "newly_registered"
  | "onboarding"
  | "ready"
  | "demo";
