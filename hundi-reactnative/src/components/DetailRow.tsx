// src/components/DetailRow.tsx
// A read-only label/value row for detail screens: a muted overline label over the value (e.g. "GOAL" / "₹50,000", "RECURRING" / "Repeats monthly on the 5th").
// Shared by the entry detail screens (income / spend / save / invest) and the piggy Active + Archived details so every detail list reads the same (F-18).

import { Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/theme';

type DetailRowProps = {
  /** Uppercase overline label, e.g. "GOAL". */
  label: string;
  value: string;
  /** Free text the user wrote (a note) reads in regular body weight; short facts stay semibold. */
  prose?: boolean;
};

export function DetailRow({ label, value, prose = false }: DetailRowProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: spacing.s1 }}>
      <Text style={[typography.overline, { color: theme.textSecondary }]}>{label}</Text>
      <Text
        style={[
          typography.body,
          { color: theme.textPrimary },
          // Facts take the semibold label family so the value outranks its label; prose keeps body's regular weight.
          prose ? null : { fontFamily: typography.label.fontFamily },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}
