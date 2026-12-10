// src/core/onboardingSteps.ts
// The onboarding Stepper's step labels, shared by every onboarding screen (F-86).
// Lives outside src/app/ because every file there is an expo-router route.
// Screens name their step by label instead of a bare index, so the labels and the active dot can't drift apart.

export const ONBOARDING_STEPS = ['Info', 'Salary', 'Split', 'Done'] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

// The Stepper's `current` index for a step.
export function onboardingStepIndex(step: OnboardingStep): number {
  return ONBOARDING_STEPS.indexOf(step);
}
