// src/components/PiggyCard.tsx
// A single piggy-bank goal card — mirrors design/hundi_design.pen piggy-bank-card
// (hfrf5) and its action-required state (M8GFU2 in frame ESVnK). One raised
// neumorphic card: a header row (goal icon tile + name/goal + percent), a gradient
// progress bar, a timeline line, and a Top up / Withdraw action row.
// When `actionRequired` > 0 the card grows an amber status badge ABOVE it and an inner 2px amber border, all driven by the piggy's live pending-contribution count — the .pen's FlEkX (resting) and ESVnK (action-required) are ONE data-driven card here.

import { Pressable, Text, View } from 'react-native';

import { Badge } from './Badge';
import { Button } from './Button';
import { Icon } from './Icon';
import { ProgressBar } from './ProgressBar';
import { Surface } from './Surface';
import { radius, spacing, typography, useShadows, useTheme } from '@/theme';

type PiggyCardProps = {
  /** Goal icon — Material Symbols Rounded glyph (the piggy's stored icon). */
  icon: string;
  /** Goal name, e.g. "Trip to Japan". */
  name: string;
  /** Formatted goal line, e.g. "₹45k of ₹120k · ₹5k/mo". */
  goalText: string;
  /** Whole-number percent for the label, e.g. 68 → "68%". */
  percent: number;
  /** Completion 0..1 for the bar fill. */
  progress: number;
  /** Timeline line, e.g. "9 months in · ~15 months to go". */
  timeline: string;
  /** Pending count. When > 0 → amber badge above + amber inner border. */
  actionRequired?: number;
  /** Card tap → goal detail. */
  onPress?: () => void;
  onTopUp?: () => void;
  onWithdraw?: () => void;
};

export function PiggyCard({
  icon,
  name,
  goalText,
  percent,
  progress,
  timeline,
  actionRequired,
  onPress,
  onTopUp,
  onWithdraw,
}: PiggyCardProps) {
  const theme = useTheme();
  const shadows = useShadows();

  // Action-required look (the .pen ESVnK overrides): an amber badge stacked above
  // the card + a 2px inner amber border on the card itself. Both use theme.amber.
  const isAction = (actionRequired ?? 0) > 0;

  const card = (pressed: boolean) => (
    <Surface
      elevation="raised"
      radius={radius.lg}
      // Recess into an inset well on press (Hundi's tappable-surface convention).
      style={{
        padding: spacing.s5,
        gap: spacing.s4,
        alignSelf: 'stretch',
        boxShadow: pressed ? shadows.insetMd : shadows.raised,
        ...(isAction ? { borderWidth: 2, borderColor: theme.amber } : null),
      }}
    >
      {/* header-row — goal icon tile, name + goal line, percent. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
        {/* icon-wrap — 40×40 pill on the elevated surface, holding the goal icon. */}
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.pill,
            backgroundColor: theme.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={icon} size={20} color={theme.accent} />
        </View>

        {/* text-col — name (H3) over goal line (caption), fills the row. */}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[typography.h3, { color: theme.textPrimary }]}>{name}</Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>{goalText}</Text>
        </View>

        {/* percent — H2 accent, bold. */}
        <Text style={[typography.h2, { color: theme.accent }]}>{percent}%</Text>
      </View>

      {/* progress — shared inset gradient bar (accent → accent-soft via 'normal'). */}
      <ProgressBar value={progress} variant="normal" />

      {/* timeline — months-in / ETA line. */}
      <Text style={[typography.caption, { color: theme.textSecondary }]}>{timeline}</Text>

      {/* action-row — Top up (secondary) + Withdraw (ghost). */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
        <Button label="Top up" variant="secondary" size="md" onPress={onTopUp} />
        <Button label="Withdraw" variant="ghost" size="md" onPress={onWithdraw} />
      </View>
    </Surface>
  );

  // The card wrapped with its optional action-required badge above it.
  const content = (pressed: boolean) =>
    isAction ? (
      <View style={{ alignSelf: 'stretch', gap: spacing.s2 }}>
        {/* action-badge (.pen HFpVf) — shared Badge, amber "● Action required (N)". */}
        <Badge text={`Action required (${actionRequired})`} tone="amber" dot />
        {card(pressed)}
      </View>
    ) : (
      card(pressed)
    );

  if (!onPress) {
    return content(false);
  }
  return (
    <Pressable onPress={onPress} style={{ alignSelf: 'stretch' }}>
      {({ pressed }) => content(pressed)}
    </Pressable>
  );
}
