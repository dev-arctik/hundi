// src/components/PiggyContextCard.tsx
// Shared piggy-context summary card (design/hundi_design.pen NQkNm/YoJqE) — the
// identical header that sits atop the Top Up + Withdraw screens (and the future
// contribution-confirm popup U9BoS). Shows the goal's icon, name, sub-caption, a
// progress bar, and the "balance of goal · percent" stat row. Pure composition of
// Surface + ProgressBar + Icon + tokens; computes percent/progress internally so
// callers only pass the raw paise + identity.

import { Text, View } from 'react-native';

import { radius, spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';

import { Icon } from './Icon';
import { ProgressBar } from './ProgressBar';
import { Surface } from './Surface';

type PiggyContextCardProps = {
  /** Material Symbols Rounded glyph for the goal. */
  icon: string;
  /** Goal name (e.g. "Trip to Japan"). */
  name: string;
  /** Current derived balance in paise. */
  balancePaise: number;
  /** Goal target in paise (always > 0 — store CHECK). */
  goalPaise: number;
};

export function PiggyContextCard({ icon, name, balancePaise, goalPaise }: PiggyContextCardProps) {
  const theme = useTheme();

  // Percent + progress are derived here so the two screens stay in lockstep.
  // goalPaise is always > 0 (schema CHECK), so no div-by-zero guard needed.
  const percent = Math.round((balancePaise / goalPaise) * 100);
  const progress = balancePaise / goalPaise;

  return (
    // Raised elevated card — the .pen NQkNm shadow (blur 7/±3) is the raisedSm token.
    <Surface elevation="raisedSm" radius={radius.md} style={{ padding: spacing.s4, gap: spacing.s3 }}>
      {/* ctx-head — inset icon-tile + name/sub column. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
        <Surface
          elevation="insetSm"
          radius={radius.sm}
          style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name={icon} size={22} color={theme.accent} />
        </Surface>
        <View style={{ gap: 2, flex: 1 }}>
          <Text style={[typography.h3, { color: theme.textPrimary }]}>{name}</Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>
            Goal piggy · funded from Expense
          </Text>
        </View>
      </View>

      {/* progress — the standard accent fill at balance/goal. */}
      <ProgressBar value={progress} variant="normal" />

      {/* ctx-stats — full rupee balance-of-goal (left) + bold accent percent (right). */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[typography.caption, { color: theme.textSecondary }]}>
          {`${formatRupees(balancePaise)} of ${formatRupees(goalPaise)}`}
        </Text>
        <Text
          style={[typography.caption, { color: theme.accent, fontFamily: typography.label.fontFamily }]}
        >
          {`${percent}%`}
        </Text>
      </View>
    </Surface>
  );
}
