// src/components/Badge.tsx
// Small raised status pill — mirrors design/hundi_design.pen badge-status (HFpVf).
// A neumorphic raisedSm pill holding a colored overline label, optionally led by a
// "●" dot (the "● Action required (N)" badge). Extracted from PiggyCard so the
// piggy list card and the Piggy Detail hero share one badge. Tone selects the
// label hue from the theme (amber for action-required); the dot inherits it.

import { Text } from 'react-native';

import { radius, spacing, typography, useTheme, type ThemeColors } from '@/theme';

import { Surface } from './Surface';

// Theme hues a badge can take. Maps 1:1 onto a ThemeColors hue key, so the label
// color theme-flips with the rest of the app.
export type BadgeTone = 'amber' | 'accent' | 'emerald' | 'red' | 'blue';

type BadgeProps = {
  /** Pill label, e.g. "Action required (3)". Rendered in `typography.overline`. */
  text: string;
  /** Label/dot hue. Defaults to amber (the action-required badge). */
  tone?: BadgeTone;
  /** Prefix the label with a "●" dot in the tone color. */
  dot?: boolean;
};

// Map the tone union to the theme hue key (kept narrow so a bad tone won't read
// an arbitrary ThemeColors field).
const TONE_KEY: Record<BadgeTone, keyof ThemeColors> = {
  amber: 'amber',
  accent: 'accent',
  emerald: 'emerald',
  red: 'red',
  blue: 'blue',
};

export function Badge({ text, tone = 'amber', dot = false }: BadgeProps) {
  const theme = useTheme();
  const color = theme[TONE_KEY[tone]] as string;

  return (
    <Surface
      elevation="raisedSm"
      radius={radius.pill}
      style={{ alignSelf: 'flex-start', paddingVertical: spacing.s2, paddingHorizontal: spacing.s3 }}
    >
      {/* letterSpacing 0 — the badge label reads as a word, not tracked overline. */}
      <Text style={[typography.overline, { color, letterSpacing: 0 }]}>
        {dot ? `● ${text}` : text}
      </Text>
    </Surface>
  );
}
