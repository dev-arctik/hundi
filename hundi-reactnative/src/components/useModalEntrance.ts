// src/components/useModalEntrance.ts
// The shared center scale+fade entrance for Hundi's center-anchored modal cards (Dialog, FullScreenDialog, ConfirmModal, CalendarModal, DayOfMonthPicker, TimePicker).
// Returns the animated card style; the scrim fade itself is owned by <Overlay>.
// Targets are set in an effect, never during render, so Reanimated's strict logger stays quiet (F-42).

import { useEffect } from 'react';
import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { duration, easingReanimated } from '@/theme';

// Scale the card starts at when fading in — a subtle lift, not a big zoom.
const ENTER_SCALE = 0.92;

export function useModalEntrance(visible: boolean) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0);
  const scale = useSharedValue(ENTER_SCALE);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: duration.standard });
      // Reduce-motion keeps the fade but snaps the scale instead of zooming.
      scale.value = reduceMotion ? 1 : withTiming(1, { duration: duration.standard, easing: easingReanimated.out });
    } else {
      opacity.value = withTiming(0, { duration: duration.fast });
      scale.value = reduceMotion ? ENTER_SCALE : withTiming(ENTER_SCALE, { duration: duration.fast });
    }
  }, [visible, reduceMotion, opacity, scale]);

  return useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));
}
