// src/theme/typography.ts
// The 15 named text styles for Hundi — the complete type scale, mirroring
// design/hundi_design.pen §03 Typography (node a2CpOs). Style only: font,
// size, weight (via family), letter-spacing, line-height. Color is NOT baked
// here — apply it from useTheme() at the usage site so text theme-flips.
//
// For body/labels, lineHeight is absolute px (RN requirement) = round(fontSize ×
// .pen multiplier 1.4). Headings DELIBERATELY omit lineHeight so they inherit
// Plus Jakarta Sans's natural line height (~1.27) — the .pen's tight 1.15 clips
// lowercase descenders (g/y/p/j) on Android, which doesn't draw outside the line
// box the way design tools do. Natural metrics leave room for the descender.

import { TextStyle } from 'react-native';

import { fonts } from './fonts';

export const typography = {
  // Headings — Plus Jakarta Sans, tight tracking, NATURAL line height (no
  // lineHeight set → font's intrinsic metrics, so descenders never clip).
  display: { fontFamily: fonts.jakartaExtraBold, fontSize: 56, letterSpacing: -1 },
  h1: { fontFamily: fonts.jakartaBold, fontSize: 40, letterSpacing: -0.8 },
  h2: { fontFamily: fonts.jakartaBold, fontSize: 28, letterSpacing: -0.5 },
  h3: { fontFamily: fonts.jakartaSemiBold, fontSize: 20, letterSpacing: -0.2 },
  h4: { fontFamily: fonts.jakartaBold, fontSize: 16, letterSpacing: -0.2 },

  // Body & labels — Inter, 1.4 line-height
  bodyLg: { fontFamily: fonts.interRegular, fontSize: 18, letterSpacing: 0, lineHeight: 25 },
  body: { fontFamily: fonts.interRegular, fontSize: 15, lineHeight: 21 },
  // Loose body — same as body but 1.5 line-height (round(15 × 1.5) = 23) for
  // breathing dialog body copy. Mirrors the .pen $lh-loose applied to body.
  bodyLoose: { fontFamily: fonts.interRegular, fontSize: 15, lineHeight: 23 },
  label: { fontFamily: fonts.interSemiBold, fontSize: 14, letterSpacing: 0, lineHeight: 20 },
  caption: { fontFamily: fonts.interMedium, fontSize: 13, lineHeight: 18 },
  labelSm: { fontFamily: fonts.interSemiBold, fontSize: 12, letterSpacing: 0, lineHeight: 17 },
  overline: { fontFamily: fonts.interBold, fontSize: 11, letterSpacing: 1.2, lineHeight: 15 },
  meta: { fontFamily: fonts.interBold, fontSize: 10, letterSpacing: 1, lineHeight: 14 },
  micro: { fontFamily: fonts.interMedium, fontSize: 10, lineHeight: 14 },

  // Monospace — Roboto Mono, for ids/codes
  mono: { fontFamily: fonts.monoMedium, fontSize: 13, lineHeight: 18 },

  // Numerals — Plus Jakarta Sans extra-bold, for amounts/percentages
  number: { fontFamily: fonts.jakartaExtraBold, fontSize: 40, letterSpacing: -0.5 },
} satisfies Record<string, TextStyle>;

// Union of valid style names — e.g. for a future <AppText variant="h1"> component.
export type TypographyName = keyof typeof typography;
