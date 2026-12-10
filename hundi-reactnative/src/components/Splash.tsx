// src/components/Splash.tsx
// Branded splash screen — centered logo + "hundi" wordmark + tagline on the
// themed background. Mirrors "Splash — full" in design/hundi_design.pen (JXXHo).
// Shown on launch (after fonts load) before the app's first route. On mount the
// logo pops in (fade + scale, treated as one block), then the wordmark group
// fades + slides up just after. Entrance only; all timing/easing from @/theme.

import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { duration, easingReanimated, typography, useTheme } from '@/theme';

import { Logo } from './Logo';

// Logo pops from 85% → 100%; the spring easing's overshoot carries it slightly
// past full size before settling.
const LOGO_ENTER_SCALE = 0.85;
// The wordmark starts this many px low and rises into place as it fades in.
const WORDMARK_RISE = 12;
// Wordmark follows once the logo has mostly settled.
const WORDMARK_DELAY = 250;

export function Splash() {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();

  // 0 → hidden, 1 → settled. Drives both the logo pop and the wordmark rise.
  const logoProgress = useSharedValue(0);
  const wordmarkProgress = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      // Accessibility — skip the motion, render the settled state immediately.
      logoProgress.value = 1;
      wordmarkProgress.value = 1;
      return;
    }
    // Logo: fade + scale pop with the tactile spring overshoot.
    logoProgress.value = withTiming(1, { duration: duration.slow, easing: easingReanimated.spring });
    // Wordmark: fade + slide-up, softer ease-out, delayed to trail the logo.
    wordmarkProgress.value = withDelay(
      WORDMARK_DELAY,
      withTiming(1, { duration: duration.standard, easing: easingReanimated.out }),
    );
  }, [reduceMotion, logoProgress, wordmarkProgress]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoProgress.value,
    transform: [{ scale: LOGO_ENTER_SCALE + (1 - LOGO_ENTER_SCALE) * logoProgress.value }],
  }));

  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: wordmarkProgress.value,
    transform: [{ translateY: WORDMARK_RISE * (1 - wordmarkProgress.value) }],
  }));

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Animated.View style={logoStyle}>
        <Logo />
      </Animated.View>
      <Animated.View style={[styles.wordmark, wordmarkStyle]}>
        <Text style={[typography.h1, { color: theme.accent }]}>hundi</Text>
        <Text style={[typography.body, { color: theme.textPrimary }]}>
          Personal Finance Manager
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32, // $s6 — between logo and the wordmark group
  },
  wordmark: {
    alignItems: 'center',
    gap: 4, // $s1 — between wordmark and tagline
  },
});
