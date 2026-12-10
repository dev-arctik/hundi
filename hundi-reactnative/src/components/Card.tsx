// src/components/Card.tsx
// Card surface — a generic outer container, mirrors design/hundi_design.pen §21
// (node G09OOt) for fill/border/shadow styling. Four visual variants:
//   elevated → raised neumorphic shell (fill = page bg, as in card-elevated)
//   outlined → flat bg + 2px hairline border (card-outlined)
//   filled   → recessed inset fill (card-filled)
//   accent   → accent→accentSoft gradient + indigo glow (card-accent, the hero
//              surface for income CTAs / celebrations). Content is white-on-accent
//              and is owned by the caller (as in the .pen tile), not baked here.
// Card imposes NO inner layout — the caller passes children (a row or column)
// and owns their structure. Each variant sets a sensible default elevation; the
// `elevation` prop overrides it (e.g. a pressed/raisedSm card).

import { LinearGradient } from 'expo-linear-gradient';
import { View, ViewProps } from 'react-native';

import { accentGlow, ElevationToken, radius as radiusTokens, spacing, useShadows, useTheme } from '@/theme';

import { Surface } from './Surface';

export type CardVariant = 'elevated' | 'outlined' | 'filled' | 'accent';

// Default Surface elevation per variant. outlined/filled are flat (no shadow),
// so they render as plain Views unless the caller opts into an elevation.
const DEFAULT_ELEVATION: Record<CardVariant, ElevationToken | undefined> = {
  elevated: 'raised',
  outlined: undefined,
  filled: undefined,
  accent: undefined, // accent renders its own gradient + glow (not a Surface)
};

type CardProps = ViewProps & {
  variant?: CardVariant;
  /** Override the variant's default Surface elevation (raised* / inset*). */
  elevation?: ElevationToken;
  /** Inner padding in px. Defaults to s5 (24), matching the .pen cards. */
  padding?: number;
  /** Corner radius in px. Defaults to md (20). */
  radius?: number;
};

export function Card({
  variant = 'elevated',
  elevation,
  padding = spacing.s5,
  radius = radiusTokens.md,
  style,
  children,
  ...rest
}: CardProps) {
  const theme = useTheme();
  const shadows = useShadows();

  // alignSelf stretch fills the cross-axis (full width in a column) without
  // fighting a `flex: 1` override when the card sits in a row.
  const shell = { padding, alignSelf: 'stretch' as const };

  const resolvedElevation = elevation ?? DEFAULT_ELEVATION[variant];

  // Accent — gradient shell + indigo glow. Content is white-on-accent and owned
  // by the caller (mirrors the .pen card-accent tile, where children carry their
  // own white fills). theme.accentGradient theme-flips its [start,end] pair.
  if (variant === 'accent') {
    return (
      <LinearGradient
        colors={theme.accentGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[shell, { borderRadius: radius, boxShadow: accentGlow }, style]}
        {...rest}
      >
        {children}
      </LinearGradient>
    );
  }

  // Per-variant base fill: elevated/outlined use page bg, filled uses inset fill.
  const backgroundColor = variant === 'filled' ? shadows.insetFill : theme.background;

  // Any elevation (default or override) → render through Surface for the shadow.
  if (resolvedElevation) {
    return (
      <Surface elevation={resolvedElevation} radius={radius} color={backgroundColor} style={[shell, style]} {...rest}>
        {children}
      </Surface>
    );
  }

  // Flat card — outlined adds a 2px hairline border; filled is a recessed fill.
  return (
    <View
      style={[
        shell,
        { borderRadius: radius, backgroundColor },
        variant === 'outlined' && { borderWidth: 2, borderColor: theme.borderSoft },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}
