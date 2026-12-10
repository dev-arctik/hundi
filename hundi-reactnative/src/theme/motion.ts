// src/theme/motion.ts
// Motion tokens — three easing curves + three durations drive every animation
// in Hundi. Mirrors design/hundi_design.pen §07 Motion. `easing.*` are ready to
// pass to Animated.timing({ easing }); `easingPoints` keeps the raw control
// points for display / Reanimated / docs.

import { Easing } from 'react-native';
import { Easing as ReanimatedEasing } from 'react-native-reanimated';

export const duration = {
  fast: 150, // taps, press feedback
  standard: 220, // layout, state changes
  slow: 360, // hero entrances, page transitions
} as const;

export const easing = {
  out: Easing.bezier(0.16, 1, 0.3, 1), // natural entrances — modals, sheets
  inOut: Easing.bezier(0.65, 0, 0.35, 1), // state changes — theme flip, filters
  spring: Easing.bezier(0.34, 1.56, 0.64, 1), // tactile — FAB tap, toggle flip (overshoots)
} as const;

// Reanimated-compatible curves — same control points as `easing` above, but
// built with Reanimated's own Easing (RN's `Easing` curve isn't valid inside a
// worklet / withTiming). Use these in Reanimated animations (e.g. BottomSheet,
// Dialog) so the bezier lives in the token, not inlined per component.
export const easingReanimated = {
  out: ReanimatedEasing.bezier(0.16, 1, 0.3, 1), // natural entrances — modals, sheets
  inOut: ReanimatedEasing.bezier(0.65, 0, 0.35, 1), // state changes
  spring: ReanimatedEasing.bezier(0.34, 1.56, 0.64, 1), // tactile (overshoots)
} as const;

export const easingPoints = {
  out: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;
