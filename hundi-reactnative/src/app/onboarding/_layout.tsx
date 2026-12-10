// src/app/onboarding/_layout.tsx
// Route group for the first-launch onboarding flow: the intro pager (intro.tsx,
// 3 swipeable info slides) → the data-collection screens (personal-info → … →
// done). A plain headerless Stack so each screen owns its full-bleed neumorphic
// canvas. contentStyle pins the scene-container background to the page color so
// route transitions (entering the pager, push between the data screens) never
// flash React Navigation's default white card. Owns the forward transition too:
// an explicit slide_from_right replaces the native-stack default (which reads as
// a fade/blink between the near-identical stepper screens on Android).

import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

export default function OnboardingLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // Horizontal slide-in for each pushed step — reads as forward progression
        // through the stepper, replacing the default fade/blink on Android.
        animation: 'slide_from_right',
        // Kill the white edge-flash during the slide by giving the scene container
        // the page background instead of the default white.
        contentStyle: { backgroundColor: theme.background },
      }}
    />
  );
}
