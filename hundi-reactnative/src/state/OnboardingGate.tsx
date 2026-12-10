// src/state/OnboardingGate.tsx
// The onboarding route guard + refresh bridge — 01-phase1-architecture.md §4.
// Reads the reactive profile (useProfile, backed by useLiveQuery); an effect
// re-runs on every profile change (the refresh bridge) and redirects:
//   profile null (loading) → no redirect
//   onboarding incomplete  → /onboarding (unless already there)
//   onboarding complete on an onboarding/splash route → /home
//   (or, off the splash, the route of the notification tap that cold-started the app, F-30)
// Renders its children (the Stack) unchanged — it only issues redirects.

import { useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';

import { isTabRoute, type ReminderRoute } from '@/notifications/deepLink';

import { useProfile } from './useProfile';

// Where a returning user lands instead of Home: the route of the notification tap that cold-started the app (F-30), consumed by the splash bounce below.
let launchRoute: ReminderRoute | null = null;

// Hand the gate a cold-start notification route while the app is still on the splash.
export function setLaunchRoute(route: ReminderRoute): void {
  launchRoute = route;
}

// Take (and clear) a launch route the splash bounce didn't use, e.g. a tap reported just after the bounce.
export function takeLaunchRoute(): ReminderRoute | null {
  const route = launchRoute;
  launchRoute = null;
  return route;
}

export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const profile = useProfile();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    // Still loading — splash handles the wait; don't redirect mid-bootstrap.
    if (profile == null) return;

    const first = segments[0] as string | undefined;
    const onOnboarding = first === 'onboarding';
    // The branded React splash lives at "/" (index) — treat it like splash.
    // At "/", segments is empty so first is undefined.
    const onSplash = first === undefined || first === 'index';

    if (!profile.onboardingCompleted) {
      // Incomplete → force the onboarding flow (entry = the intro pager, the info
      // screens come first, then Personal Info → Salary → Split → Done).
      if (!onOnboarding) router.replace('/onboarding/intro');
      return;
    }

    // Complete → bounce away from onboarding and the transient splash.
    // A cold-start notification tap lands on its own route: a tab is the landing route itself (pushed after /home, the mounting tab pager would snap it back), any other screen is pushed over Home so Back returns there.
    if (onOnboarding || onSplash) {
      const launch = onSplash ? takeLaunchRoute() : null;
      router.replace(launch != null && isTabRoute(launch) ? launch : '/home');
      if (launch != null && !isTabRoute(launch)) router.push(launch);
    }
  }, [profile, segments, router]);

  return <>{children}</>;
}
