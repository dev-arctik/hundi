// src/theme/shadows.ts
// Neumorphic elevation tokens for Hundi — the RN counterpart of Flutter's
// NeuShadows. Each level is a PAIR of shadows: a light highlight (top-left) and
// a dark shadow (bottom-right). RAISED uses outset shadows; INSET reverses the
// direction and sets `inset: true` (RN's boxShadow supports true inset natively,
// so unlike Flutter we need no canvas painter). Values mirror
// design/hundi_design.pen §04 Elevation (node f2DQXq) and app_shadows.dart.

import type { BoxShadowValue } from 'react-native';

import { brandGlow } from './colors';

export type ShadowSet = {
  raisedXs: BoxShadowValue[];
  raisedSm: BoxShadowValue[];
  raised: BoxShadowValue[];
  raisedLg: BoxShadowValue[];
  raisedXl: BoxShadowValue[];
  insetXs: BoxShadowValue[];
  insetSm: BoxShadowValue[];
  insetMd: BoxShadowValue[];
  // Flat darker-than-bg fill — fallback for tiles too small (~≤20px) to render
  // a readable inner shadow (icon tiles in list rows, etc.).
  insetFill: string;
  // Tonal recess tint composited over an inset well's SURROUND to give the well
  // a fill a touch darker than the surface it carves into. In dark mode the inner
  // shadow alone (50% black) is invisible against the near-black page background;
  // this darker pool is what makes a page-level inset well read as recessed at
  // rest. Translucent (alpha drives the blend); transparent in light mode (where
  // the white-highlight + cool-grey inner shadow already read on the light bg).
  insetSurfaceTint: string;
};

// The two shadow colors + fills for each mode (RN hex = #RRGGBBAA).
type ShadowColors = {
  light: string;
  dark: string;
  insetFill: string;
  insetSurfaceTint: string;
};

const LIGHT: ShadowColors = {
  light: '#FFFFFFF2', // 95% white highlight
  dark: '#A3B1C68C', // 55% cool-grey shadow
  insetFill: '#A3B1C626', // 15% cool grey
  // Light mode reads fine from the inner shadow alone — no tonal recess needed.
  insetSurfaceTint: '#00000000', // transparent (no-op)
};

const DARK: ShadowColors = {
  light: '#FFFFFF0A', // 4% white — intentionally near-invisible (no glow)
  dark: '#00000080', // 50% black
  insetFill: '#0000004D', // 30% black
  // Transparent (no-op) — an inset well fills with the SAME color as the surface
  // it carves into, so it reads as that surface PRESSED IN, not a darker panel.
  // Depth comes from the inner shadow alone (the true neumorphic rule). The fill
  // was briefly sunk darker as a dark-mode crutch while an Android Fabric bug
  // dropped the inner inset boxShadow on re-render; that bug is fixed (shadow now
  // renders reliably), so the fill returns to matching the surround.
  insetSurfaceTint: '#00000000',
};

// Raised: light highlight offset top-left, dark shadow bottom-right.
const raised = (offset: number, blurRadius: number, c: ShadowColors): BoxShadowValue[] => [
  { offsetX: -offset, offsetY: -offset, blurRadius, color: c.light },
  { offsetX: offset, offsetY: offset, blurRadius, color: c.dark },
];

// Inset: reversed — dark shadow bites in from top-left, light highlight bottom-right.
const inset = (offset: number, blurRadius: number, c: ShadowColors): BoxShadowValue[] => [
  { offsetX: offset, offsetY: offset, blurRadius, color: c.dark, inset: true },
  { offsetX: -offset, offsetY: -offset, blurRadius, color: c.light, inset: true },
];

function buildSet(c: ShadowColors): ShadowSet {
  return {
    // offset / blur pairs from the design spec
    raisedXs: raised(2, 4, c),
    raisedSm: raised(3, 7, c),
    raised: raised(6, 14, c),
    raisedLg: raised(8, 20, c),
    raisedXl: raised(12, 28, c),
    insetXs: inset(2, 4, c),
    insetSm: inset(3, 6, c),
    insetMd: inset(4, 8, c),
    insetFill: c.insetFill,
    insetSurfaceTint: c.insetSurfaceTint,
  };
}

export const lightShadows = buildSet(LIGHT);
export const darkShadows = buildSet(DARK);

// Accent glow — the soft indigo lift under brand/hero surfaces (accent card,
// primary CTA, FAB). A single boxShadow, theme-independent like brandGradients.
// Mirrors the .pen `$shadow-accent` (#8B8FFF66, blur 18, offset y+4).
export const accentGlow: BoxShadowValue[] = [
  { offsetX: 0, offsetY: 4, blurRadius: 18, color: brandGlow },
];

// Valid elevation names a surface can take — every boxShadow level (excludes the
// flat `insetFill` fallback and the `insetSurfaceTint` recess tint, which are
// fill colors, not shadows).
export type ElevationToken = Exclude<keyof ShadowSet, 'insetFill' | 'insetSurfaceTint'>;
