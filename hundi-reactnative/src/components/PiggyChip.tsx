// src/components/PiggyChip.tsx
// Compact piggy summary row on Home — mirrors the piggy-chip frame in
// design/hundi_design.pen W9558. A full-width inset-fill pill: savings icon +
// "₹X parked across N piggies" on the left, a trailing chevron on the right.
// Tappable → navigates to the Piggy Bank list; gives inset press feedback per
// the Hundi pressed-state convention. Hidden by the caller when no piggies exist.

import { Pressable, Text, View } from 'react-native';

import { radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';

type PiggyChipProps = {
  /** Already-formatted summary copy (e.g. "₹10,200 parked across 2 piggies"). */
  label: string;
  onPress?: () => void;
};

export function PiggyChip({ label, onPress }: PiggyChipProps) {
  const theme = useTheme();
  const shadows = useShadows();

  const body = (pressed: boolean) => (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.s3,
        paddingVertical: spacing.s3,
        paddingHorizontal: spacing.s4,
        borderRadius: radius.pill,
        // Inset wells fill with the surface they carve into (depth from the
        // inner shadow alone) — insetFill is the ≤20px tiny-well fallback only.
        backgroundColor: theme.background,
        boxShadow: pressed ? shadows.insetMd : shadows.insetSm,
        alignSelf: 'stretch',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2, flex: 1 }}>
        <Icon name="savings" size={18} color={theme.accent} />
        <Text
          numberOfLines={1}
          style={[typography.body, { fontFamily: typography.label.fontFamily, color: theme.textPrimary, flex: 1 }]}
        >
          {label}
        </Text>
      </View>
      <Icon name="chevron_right" size={18} color={theme.textSecondary} />
    </View>
  );

  if (!onPress) return body(false);
  return (
    <Pressable onPress={onPress} style={{ alignSelf: 'stretch' }}>
      {({ pressed }) => body(pressed)}
    </Pressable>
  );
}
