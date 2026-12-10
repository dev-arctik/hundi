// src/theme/useTheme.ts
// Hooks that return the active design tokens for the current mode, following the
// OS light/dark setting via React Native's useColorScheme(). Both default to
// dark (Hundi is dark-first) when the system scheme is unknown.
//   useTheme()   → color palette
//   useShadows() → neumorphic elevation set

import { useColorScheme } from 'react-native';

import { darkColors, lightColors, ThemeColors } from './colors';
import { darkShadows, lightShadows, ShadowSet } from './shadows';

export function useTheme(): ThemeColors {
  const scheme = useColorScheme();
  return scheme === 'light' ? lightColors : darkColors;
}

export function useShadows(): ShadowSet {
  const scheme = useColorScheme();
  return scheme === 'light' ? lightShadows : darkShadows;
}
