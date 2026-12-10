// src/components/SplitSetter.tsx
// Interactive income-split setter — mirrors design/hundi_design.pen §37 VIaFc
// (split-setter-card). A raised card holding the combined SplitBar, 3 per-bucket
// rows (hue dot + LABEL (amount) + NN% + a thin hue Slider), and a TOTAL · 100%
// sum row. Expenses is the DERIVED/locked bucket (expensesPct = 100 − inv − sav)
// — only Investments + Savings have draggable sliders; the Expenses row shows its
// bar/label/%/amount but no thumb. This matches the .pen (Expenses thumb
// enabled:false on VIaFc) and the data model (investmentsPct/savingsPct are the
// writable fields, expensesPct is always derived). Reuses <Slider> + <SplitBar>.

import { Pressable, Text, View } from 'react-native';

import { splitIncomePaise } from '@/core/split';
import { radius, spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';

import { Icon } from './Icon';
import { Slider } from './Slider';
import { SplitBar } from './SplitBar';
import { Surface } from './Surface';

// The split, in fixed E → I → S order. Always sums to 100.
export type Split = { expenses: number; investments: number; savings: number };
type Bucket = keyof Split;

type SplitSetterProps = {
  /** Controlled split (must total 100). */
  value: Split;
  onChange: (next: Split) => void;
  /** Monthly salary in PAISE the amounts are computed against. Default ₹1,00,000. */
  incomePaise?: number;
  /**
   * When true, the bar GLIDES to `value` (preset jumps). When false (default,
   * e.g. slider drag), it snaps 1:1. The owner sets this per change source —
   * dragging must stay instant, presets glide.
   */
  animateBar?: boolean;
};

// Read-only display variant — mirrors design/hundi_design.pen §37 epDV5
// (split-bar-legend): an "INCOME SPLIT" eyebrow with an Edit affordance, the
// combined bar, and a legend row of hue-dot chips. Used where the split is shown
// (not edited); tapping Edit opens the setter.
export function SplitLegend({ value, onEdit }: { value: Split; onEdit?: () => void }) {
  const theme = useTheme();

  const legend: { key: Bucket; label: string; color: string }[] = [
    { key: 'expenses', label: 'Expenses', color: theme.red },
    { key: 'investments', label: 'Investments', color: theme.indigo },
    { key: 'savings', label: 'Savings', color: theme.amber },
  ];

  return (
    <View style={{ gap: spacing.s3, alignSelf: 'stretch' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[typography.caption, { color: theme.textSecondary, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily }]}>
          INCOME SPLIT
        </Text>
        {onEdit ? (
          <Pressable onPress={onEdit} hitSlop={8}>
            {({ pressed }) => (
              <View
                // collapsable={false}: the press-state opacity dim must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
                collapsable={false}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s1, opacity: pressed ? 0.55 : 1 }}
              >
                <Icon name="edit" size={16} color={theme.accent} />
                <Text style={[typography.caption, { color: theme.accent, fontFamily: typography.label.fontFamily }]}>Edit</Text>
              </View>
            )}
          </Pressable>
        ) : null}
      </View>

      <SplitBar expenses={value.expenses} investments={value.investments} savings={value.savings} />

      {/* Legend spreads edge-to-edge under the bar; wrap + gap keep it sane on
          narrow widths where three items can't fit one line. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.s2 }}>
        {legend.map((l) => (
          <View key={l.key} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s1 }}>
            <View style={{ width: 8, height: 8, borderRadius: radius.pill, backgroundColor: l.color }} />
            <Text style={[typography.micro, { color: theme.textSecondary }]}>
              {value[l.key]}% {l.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// Default preview salary when the caller has none: ₹1,00,000.
const DEFAULT_INCOME_PAISE = 10_000_000;

export function SplitSetter({ value, onChange, incomePaise = DEFAULT_INCOME_PAISE, animateBar = false }: SplitSetterProps) {
  const theme = useTheme();
  // Per-bucket preview amounts use the SAME rounding the salary split writes, so the preview matches the real allocation to the paisa.
  const shares = splitIncomePaise(incomePaise, value.expenses, value.investments);
  const sharePaise: Record<Bucket, number> = {
    expenses: shares.expense,
    investments: shares.investment,
    savings: shares.savings,
  };

  // Expenses (red) is derived/locked — no slider; Investments + Savings drive it.
  const buckets: { key: Bucket; label: string; color: string; locked: boolean }[] = [
    { key: 'expenses', label: 'EXPENSES', color: theme.red, locked: true },
    { key: 'investments', label: 'INVESTMENTS', color: theme.indigo, locked: false },
    { key: 'savings', label: 'SAVINGS', color: theme.amber, locked: false },
  ];

  // Set one of the two writable buckets (investments | savings) to `next`.
  // Redistribution: Expenses is the buffer. INCREASING a bucket drains Expenses
  // first, then borrows from the other writable bucket once Expenses hits 0 — so a
  // bucket can reach 100%. DECREASING a bucket returns the freed amount to Expenses.
  const setWritable = (key: 'investments' | 'savings', next: number) => {
    const otherKey = key === 'investments' ? 'savings' : 'investments';
    const current = value[key];
    const otherVal = value[otherKey];
    const expenses = value.expenses; // = 100 − current − otherVal
    const target = Math.round(Math.min(Math.max(next, 0), 100));
    const delta = target - current;

    let newOther = otherVal;
    if (delta > 0) {
      // Increasing: take from Expenses first, then from the other bucket.
      const fromExpenses = Math.min(delta, expenses);
      newOther = otherVal - (delta - fromExpenses); // ≥ 0 since target ≤ 100
    }
    // delta ≤ 0: decreasing — Expenses absorbs the freed amount (newOther unchanged).

    const investments = key === 'investments' ? target : newOther;
    const savings = key === 'savings' ? target : newOther;
    onChange({ expenses: 100 - investments - savings, investments, savings });
  };

  return (
    <Surface elevation="raised" radius={radius.md} style={{ padding: spacing.s4, gap: spacing.s4 }}>
      <SplitBar
        expenses={value.expenses}
        investments={value.investments}
        savings={value.savings}
        animate={animateBar}
      />

      {buckets.map((b) => (
        <View key={b.key} style={{ gap: spacing.s2 }}>
          {/* Label row — hue dot + LABEL (amount) ... NN % */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
              <View style={{ width: 10, height: 10, borderRadius: radius.pill, backgroundColor: b.color }} />
              <Text style={[typography.meta, { color: theme.textSecondary }]}>
                {b.label} ({formatRupees(sharePaise[b.key])})
              </Text>
            </View>
            <Text style={[typography.caption, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
              {value[b.key]} %
            </Text>
          </View>

          {/* Thin hue slider. Writable buckets (Investments / Savings) are fully
              interactive. The derived/locked Expenses row still shows its track +
              fill at the expenses % (hideThumb) — only the draggable notch is gone,
              mirroring the .pen's disabled Expenses thumb. */}
          <Slider
            value={value[b.key]}
            min={0}
            max={100}
            onChange={(v) => (b.locked ? undefined : setWritable(b.key as 'investments' | 'savings', v))}
            trackHeight={4}
            thumbSize={16}
            color={b.color}
            hideThumb={b.locked}
          />
        </View>
      ))}

      {/* Sum row — total salary · 100% */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[typography.meta, { color: theme.textSecondary }]}>TOTAL SALARY ({formatRupees(incomePaise)})</Text>
        <Text style={[typography.caption, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
          {value.expenses + value.investments + value.savings} %
        </Text>
      </View>
    </Surface>
  );
}
