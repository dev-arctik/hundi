// src/theme/index.ts
// Barrel for the theme system — import everything from '@/theme'.

export {
  brandGlow,
  brandGradients,
  darkColors,
  focusRing,
  lightColors,
  overlayHexOnColor,
  surfaceOverlay,
  themes,
  tintAccent,
  white,
  whiteSoft,
} from './colors';
export type { ThemeColors } from './colors';
export { useShadows, useTheme } from './useTheme';
export { accentGlow, darkShadows, lightShadows } from './shadows';
export type { ElevationToken, ShadowSet } from './shadows';
export { fontAssets, fonts } from './fonts';
export { typography } from './typography';
export type { TypographyName } from './typography';
export { radius } from './radius';
export type { RadiusToken } from './radius';
export { spacing } from './spacing';
export type { SpacingToken } from './spacing';
export { duration, easing, easingPoints, easingReanimated } from './motion';
