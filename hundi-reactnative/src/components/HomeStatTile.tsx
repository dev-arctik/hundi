// src/components/HomeStatTile.tsx
// One of the two inset stat tiles on the Home stat row — mirrors the
// stat-daily-budget / stat-top-category frames in design/hundi_design.pen W9558.
// A real neumorphic INSET well (Surface elevation="insetSm", r-sm, s3 padding)
// stacking a small icon + micro label header, a value (H3), and a caption
// sub-label. ONE component, both tiles via props (Pencil duplicated it only
// because it can't parametrize). Tokens only.
//
// Uses Surface (fill = theme.background, depth from the inner shadow ONLY) — the
// same carved look as the ListItem leading-icon well — rather than the flat
// `insetFill` tint, which reads as a dark panel and muddies the depth at this size
// (insetFill is the ≤20px fallback where an inner shadow is too small to read).

import { Text, View } from 'react-native';

import { radius, spacing, typography, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Surface } from './Surface';

type HomeStatTileProps = {
  /** Leading Material Symbols Rounded ligature (e.g. "speed", "restaurant"). */
  icon: string;
  /** Color for the header icon (e.g. theme.accent, theme.red). */
  iconColor: string;
  /** Micro uppercase header label (e.g. "DAILY BUDGET"). */
  label: string;
  /** Primary value (e.g. "₹1,208", "Food"). */
  value: string;
  /** Override the value color — defaults to theme.textPrimary. */
  valueColor?: string;
  /** Caption sub-label (e.g. "per day · 12d to salary"); up to two lines, and a "\n" forces the break. */
  sub: string;
};

export function HomeStatTile({ icon, iconColor, label, value, valueColor, sub }: HomeStatTileProps) {
  const theme = useTheme();

  return (
    <Surface
      elevation="insetSm"
      radius={radius.sm}
      style={{
        flex: 1,
        alignItems: 'center',
        gap: spacing.s1,
        padding: spacing.s3,
      }}
    >
      {/* Header — small category icon + micro uppercase label. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s1 }}>
        <Icon name={icon} size={14} color={iconColor} />
        <Text style={[typography.meta, { color: theme.textSecondary }]}>{label}</Text>
      </View>

      {/* Value (H3) — primary figure or label. */}
      <Text numberOfLines={1} style={[typography.h3, { color: valueColor ?? theme.textPrimary }]}>
        {value}
      </Text>

      {/* Sub-label (caption), centered; two lines so paise amounts ("₹550.50") wrap instead of truncating in a half-width tile. */}
      <Text numberOfLines={2} style={[typography.caption, { color: theme.textSecondary, textAlign: 'center' }]}>
        {sub}
      </Text>
    </Surface>
  );
}
