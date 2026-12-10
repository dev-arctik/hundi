// src/theme/radius.ts
// Corner-radius scale — the six steps that drive every shape in Hundi.
// Theme-independent constants. Mirrors AppRadius / .pen §05 Shape.

export const radius = {
  xs: 8, // chips, badges
  sm: 12, // inputs
  md: 20, // cards, entry rows
  lg: 28, // hero panels, avatars
  xl: 40, // splash card
  pill: 999, // buttons, slider thumbs
} as const;

export type RadiusToken = keyof typeof radius;
