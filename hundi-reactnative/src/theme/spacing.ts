// src/theme/spacing.ts
// Spacing scale — eight steps on a 4px base. Used two ways: as gap between
// flex siblings, and as padding inside a container. Theme-independent.
// Mirrors AppSpacing / .pen §06 Spacing.

export const spacing = {
  s1: 4, // tight chrome — chip gaps, badge padding
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 24, // cards
  s6: 32, // hero panels
  s7: 48,
  s8: 64,
} as const;

export type SpacingToken = keyof typeof spacing;
