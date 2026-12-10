// src/components/IconPickerGrid.tsx
// Inset, two-row, horizontally-scrolling grid of selectable icon tiles — the
// shared core of every "pick an icon / category / reason" sheet (piggy icon,
// Investment buy-type, Savings reason, Expense category, payment method, Income
// category). Mirrors design/hundi_design.pen icon-grid (H0Zp1V): an inset well
// whose content is two horizontal rows of toggle IconButtons scrolling together.

import { ScrollView, Text, View } from 'react-native';

import { radius, spacing, typography, useTheme } from '@/theme';

import { IconButton } from './IconButton';
import { Surface } from './Surface';

type IconPickerGridProps = {
  /** Already-filtered icon list — split in half across the two rows. */
  icons: { name: string; tags: string[] }[];
  /** Currently selected glyph (drives the toggle `selected` state per tile). */
  value: string;
  /** Fired with the glyph when a tile is tapped. */
  onSelect: (glyph: string) => void;
};

export function IconPickerGrid({ icons, value, onSelect }: IconPickerGridProps) {
  const theme = useTheme();

  // Empty filter (no search match) — a muted line instead of a bare well.
  if (icons.length === 0) {
    return (
      <Surface
        elevation="insetMd"
        radius={radius.md}
        style={{ padding: spacing.s3, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={[typography.caption, { color: theme.textMuted }]}>No icons found</Text>
      </Surface>
    );
  }

  // Split the filtered list into two balanced rows (top = first half) so both
  // rows scroll left↔right together inside one horizontal ScrollView.
  const mid = Math.ceil(icons.length / 2);
  const rows = [icons.slice(0, mid), icons.slice(mid)];

  return (
    <Surface elevation="insetMd" radius={radius.md} style={{ overflow: 'hidden' }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ padding: spacing.s3, gap: spacing.s2 }}
      >
        {/* Vertical stack of the two rows; both share the horizontal scroll. */}
        <View style={{ gap: spacing.s2 }}>
          {rows.map((row, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
              {row.map((entry) => (
                <IconButton
                  key={entry.name}
                  name={entry.name}
                  variant="toggle"
                  size="md"
                  selected={entry.name === value}
                  onPress={() => onSelect(entry.name)}
                />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </Surface>
  );
}
