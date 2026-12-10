// src/app/index.tsx
// Entry page ("/") — the branded splash, shown while the profile live query loads.
// It never navigates itself: OnboardingGate replaces "/" as soon as the profile is known, with Home (or a cold-start reminder's route, F-30) for an onboarded user and the intro pager for a new one (F-16).
// A timer here used to send everyone to the intro, which raced the gate and could flash onboarding at a returning user.
// The /kit UI-kit showcase stays reachable for design QA by opening that route directly.

import { Splash } from '@/components/Splash';

export default function SplashScreenPage() {
  return <Splash />;
}
