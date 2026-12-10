// src/components/Banner.tsx
// Inline status message — mirrors design/hundi_design.pen §33 (node cegqj).
// The four severity variants (info/warn/success/danger) render as neumorphic
// raised cards with a REAL inset circular icon well (Surface elevation="insetSm",
// carved into the card's surrounding bg); the icon color carries the semantic
// weight: info → accent · warn → amber · success → emerald · danger → red.
// Geometry: radius md (20), padding s4 (16), gap s3 (12), raised-sm shadow.
// The fifth `note` variant is a different, lighter presentation: a flat
// accent-tinted single-line helper row (no shadow, no title) mirroring the
// .pen helper-banner pattern (thF8c) that recurs across the picker sheets.

import { Text, View } from 'react-native';

import { radius, spacing, tintAccent, typography, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Surface } from './Surface';

export type BannerVariant = 'info' | 'warn' | 'success' | 'danger' | 'note';

// Default icon + theme color key per card variant (mirrors the .pen icon choices).
// `note` is excluded — it's the flat single-line presentation handled separately.
const VARIANTS: Record<Exclude<BannerVariant, 'note'>, { icon: string; color: 'accent' | 'amber' | 'emerald' | 'red' }> = {
  info: { icon: 'info', color: 'accent' },
  warn: { icon: 'warning', color: 'amber' },
  success: { icon: 'check_circle', color: 'emerald' },
  danger: { icon: 'error', color: 'red' },
};

// Leading glyph size for the flat `note` variant is intrinsic to it per the
// .pen (18px), so it lives here rather than the spacing scale.
const NOTE_ICON_SIZE = 18;

type BannerProps = {
  variant?: BannerVariant;
  /** Card variants (info/warn/success/danger): the bold heading line. */
  title?: string;
  body?: string;
  /** `note` variant: the single-line helper copy (wraps naturally, never truncates). */
  text?: string;
  /** Override the variant's default Material Symbols Rounded icon. */
  icon?: string;
};

export function Banner({ variant = 'info', title, body, text, icon }: BannerProps) {
  const theme = useTheme();
  const shadows = useShadows();

  // `note` — flat accent-tinted single-line helper row (no shadow, no title).
  if (variant === 'note') {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.s2,
          // $tint-accent: accent hue @ 8%, constant across modes (not theme-flipping).
          backgroundColor: tintAccent,
          borderRadius: radius.md,
          paddingVertical: spacing.s3,
          paddingHorizontal: spacing.s4,
          alignSelf: 'stretch',
        }}
      >
        <Icon name={icon ?? 'info'} size={NOTE_ICON_SIZE} color={theme.accent} />
        <Text style={[typography.caption, { flex: 1, color: theme.textSecondary }]}>{text}</Text>
      </View>
    );
  }

  const { icon: defaultIcon, color: colorKey } = VARIANTS[variant];
  const semanticColor = theme[colorKey];

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.s3,
        padding: spacing.s4,
        borderRadius: radius.md,
        backgroundColor: theme.background,
        boxShadow: shadows.raisedSm,
        alignSelf: 'stretch',
      }}
    >
      {/* Icon sits in a REAL neumorphic INSET well (carved into the banner card's
          surrounding bg via Surface's useSurfaceColor) — at 32px it's large enough
          for the inner shadow + tonal recess to read, so we use elevation="insetSm"
          rather than the flat insetFill fallback (that's only for ≤20px tiles). */}
      <Surface
        elevation="insetSm"
        radius={radius.pill}
        style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name={icon ?? defaultIcon} size={18} color={semanticColor} />
      </Surface>

      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.body, { fontFamily: typography.label.fontFamily, color: theme.textPrimary }]}>
          {title}
        </Text>
        {body ? <Text style={[typography.caption, { color: theme.textSecondary }]}>{body}</Text> : null}
      </View>
    </View>
  );
}
