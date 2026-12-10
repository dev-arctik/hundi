// src/components/BucketSummaryCard.tsx
// The universal Allocated / Spent / Remaining bucket-summary card — the single hero shown at the top of ALL THREE bucket tabs (Expense, Savings, Investment; mirrors design/hundi_design.pen wrLwj / uxTad).
// ONE component built from shared primitives + named tokens only: a raised Card whose hero is the Remaining figure over an inset Surface pill holding two centered stats split by a hairline.
// Every bucket can go below zero (spends / withdrawals / buys warn-but-allow), so the card takes RAW paise for the hero AND both stats and owns the sign + color itself — signed "− ₹450" in red when negative — so no tab can render a negative figure as a positive one.

import { Text, View } from 'react-native';

import { radius, spacing, typography, useTheme, type ThemeColors } from '@/theme';
import { formatSignedRupees } from '@/util/money';

import { Card } from './Card';
import { Surface } from './Surface';

type BucketSummaryCardProps = {
  /** Hero figure — the bucket's running balance in paise (may be negative). Formatted signed here. */
  remainingPaise: number;
  /** Overline above the hero (e.g. "REMAINING IN SAVINGS" / "AVAILABLE TO SPEND"). */
  remainingLabel: string;
  /** Left inset stat — paise (may be negative, e.g. Allocated after transfers out). Formatted signed here. */
  allocatedPaise: number;
  /** Right inset stat — paise. Formatted signed here. */
  spentPaise: number;
  /** Override the left stat label. */
  allocatedLabel?: string;
  /** Override the right stat label. */
  spentLabel?: string;
};

// Shared sign + colour rule for every figure on the card: red when negative, the slot's own colour otherwise.
function figureColor(paise: number, theme: ThemeColors, normalColor: string): string {
  return paise < 0 ? theme.red : normalColor;
}

export function BucketSummaryCard({
  remainingPaise,
  remainingLabel,
  allocatedPaise,
  spentPaise,
  allocatedLabel = 'ALLOCATED',
  spentLabel = 'SPENT',
}: BucketSummaryCardProps) {
  const theme = useTheme();
  const heroColor = figureColor(remainingPaise, theme, theme.accent);

  // One inset stat — uppercase meta label stacked over the value, centered; equal
  // width so the divider sits dead-center.
  const stat = (label: string, paise: number) => (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text style={[typography.meta, { color: theme.textSecondary }]}>{label}</Text>
      <Text style={[typography.label, { color: figureColor(paise, theme, theme.textPrimary) }]}>
        {formatSignedRupees(paise)}
      </Text>
    </View>
  );

  return (
    <Card variant="elevated" padding={spacing.s3} radius={radius.md}>
      <View style={{ alignItems: 'center', gap: spacing.s2 }}>
        {/* Hero — big accent (or red, when negative) figure + overline sub-label.
            Uses display (56px) to match the Income tab's all-time-earned figure. */}
        {/* One line, shrink-to-fit: paise make the figure up to 3 chars wider, and a 7-figure balance must never wrap. */}
        <Text numberOfLines={1} adjustsFontSizeToFit style={[typography.display, { color: heroColor, textAlign: 'center' }]}>
          {formatSignedRupees(remainingPaise)}
        </Text>
        <Text style={[typography.overline, { color: theme.textSecondary, textAlign: 'center' }]}>
          {remainingLabel}
        </Text>

        {/* stats-row — inset Surface well: Allocated | hairline | Spent, centered. */}
        <Surface
          elevation="insetSm"
          radius={radius.pill}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            alignSelf: 'stretch',
            gap: spacing.s3,
            paddingVertical: spacing.s2,
            paddingHorizontal: spacing.s4,
          }}
        >
          {stat(allocatedLabel, allocatedPaise)}
          <View style={{ width: 1, height: 32, backgroundColor: theme.border }} />
          {stat(spentLabel, spentPaise)}
        </Surface>
      </View>
    </Card>
  );
}
