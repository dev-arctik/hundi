// src/components/ExpensePiggySection.tsx
// The PIGGY BANKS section on the Expense tab — the primary Piggy entry point
// (F-01). One component, three count-driven layouts (08-expense.md §11 + the
// .pen frames, design file wins over the doc's chip row):
//   0 piggies  → "Save for goals" prompt card with a Start one CTA (MvqRu)
//   1 piggy    → full single-piggy card with an amber progress bar (w82WP)
//   2 piggies  → two half-width mini cards (compact w82WP variant — rings at
//                space-between looked stranded on device with only two)
//   3+ piggies → row of 72px progress rings + names, with "See all →" (VeH8N)

import { Pressable, Text, View } from 'react-native';

import type { PiggyWithBalance } from '@/db';
import { radius, spacing, typography, useShadows, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';

import { Card } from './Card';
import { Button } from './Button';
import { Icon } from './Icon';
import { ProgressBar, ProgressRing } from './ProgressBar';

// Ring diameter from the .pen piggy-rings-row (nd9hT refs at 72px).
const RING_SIZE = 72;

type ExpensePiggySectionProps = {
  piggies: PiggyWithBalance[];
  onStartOne: () => void;
  onSeeAll: () => void;
  onOpenPiggy: (piggyId: number) => void;
};

export function ExpensePiggySection({ piggies, onStartOne, onSeeAll, onOpenPiggy }: ExpensePiggySectionProps) {
  const theme = useTheme();
  const shadows = useShadows();

  const header = (withSeeAll: boolean) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={[typography.overline, { color: theme.textSecondary }]}>PIGGY BANKS</Text>
      {withSeeAll ? (
        <Pressable onPress={onSeeAll} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}>
          <Text style={[typography.caption, { color: theme.accent, fontFamily: typography.label.fontFamily }]}>
            See all →
          </Text>
        </Pressable>
      ) : null}
    </View>
  );

  // 0 piggies — prompt card with the Start one CTA (the .pen IIubO).
  if (piggies.length === 0) {
    return (
      <View style={{ gap: spacing.s3 }}>
        {header(false)}
        <Card variant="elevated" elevation="raisedSm" padding={spacing.s4} radius={radius.md}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
            {/* inset icon tile (40px, sm radius). */}
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: radius.sm,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.background,
                boxShadow: shadows.insetSm,
              }}
            >
              <Icon name="savings" size={20} color={theme.amber} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.body, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
                Save for goals
              </Text>
              <Text style={[typography.caption, { color: theme.textSecondary }]}>
                Trip, gadget, emergency fund
              </Text>
            </View>
            <Button label="Start one" variant="secondary" size="sm" onPress={onStartOne} />
          </View>
        </Card>
      </View>
    );
  }

  // 1 piggy — full card with the amber proportional progress bar (w82WP).
  if (piggies.length === 1) {
    const { piggy, balance } = piggies[0];
    const progress = piggy.goalAmountPaise > 0 ? balance / piggy.goalAmountPaise : 0;
    return (
      <View style={{ gap: spacing.s3 }}>
        {header(true)}
        <Pressable onPress={() => onOpenPiggy(piggy.id)}>
          {({ pressed }) => (
            <Card
              variant="elevated"
              elevation={pressed ? 'insetSm' : 'raisedSm'}
              padding={spacing.s4}
              radius={radius.md}
            >
              <View style={{ gap: spacing.s2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: radius.sm,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: theme.background,
                        boxShadow: shadows.insetSm,
                      }}
                    >
                      <Icon name={piggy.icon} size={18} color={theme.amber} />
                    </View>
                    <Text style={[typography.label, { color: theme.textPrimary }]}>
                      {piggy.name.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={[typography.label, { color: theme.amber }]}>
                    {Math.round(progress * 100)}%
                  </Text>
                </View>
                <Text style={[typography.caption, { color: theme.textSecondary }]}>
                  {formatRupees(balance)} of {formatRupees(piggy.goalAmountPaise)}
                </Text>
                {/* amber bar — the .pen single-piggy-card gradient. */}
                <ProgressBar value={progress} variant="warn" />
              </View>
            </Card>
          )}
        </Pressable>
      </View>
    );
  }

  // 2 piggies — two half-width mini cards. The rings row's space-between pins
  // two rings to opposite screen edges; side-by-side compact cards fill the
  // row instead. Same press feedback + tap-through as the single card.
  if (piggies.length === 2) {
    return (
      <View style={{ gap: spacing.s3 }}>
        {header(true)}
        <View style={{ flexDirection: 'row', gap: spacing.s3 }}>
          {piggies.map(({ piggy, balance }) => {
            const progress = piggy.goalAmountPaise > 0 ? balance / piggy.goalAmountPaise : 0;
            return (
              <Pressable key={piggy.id} onPress={() => onOpenPiggy(piggy.id)} style={{ flex: 1 }}>
                {({ pressed }) => (
                  <Card
                    variant="elevated"
                    elevation={pressed ? 'insetSm' : 'raisedSm'}
                    padding={spacing.s4}
                    radius={radius.md}
                  >
                    <View style={{ gap: spacing.s2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
                        <View
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: radius.sm,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: theme.background,
                            boxShadow: shadows.insetSm,
                          }}
                        >
                          <Icon name={piggy.icon} size={18} color={theme.amber} />
                        </View>
                        <Text numberOfLines={1} style={[typography.label, { color: theme.textPrimary, flex: 1 }]}>
                          {piggy.name.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={[typography.label, { color: theme.amber }]}>
                        {Math.round(progress * 100)}%
                      </Text>
                      <ProgressBar value={progress} variant="warn" />
                    </View>
                  </Card>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  // 3+ piggies — 72px progress rings + names (the .pen lenWp rings row).
  return (
    <View style={{ gap: spacing.s3 }}>
      {header(true)}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.s2 }}>
        {piggies.slice(0, 3).map(({ piggy, balance }) => {
          const progress = piggy.goalAmountPaise > 0 ? balance / piggy.goalAmountPaise : 0;
          return (
            <Pressable
              key={piggy.id}
              onPress={() => onOpenPiggy(piggy.id)}
              style={({ pressed }) => ({ alignItems: 'center', gap: spacing.s2, opacity: pressed ? 0.7 : 1 })}
            >
              <ProgressRing value={progress} size={RING_SIZE} />
              <Text style={[typography.caption, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
                {piggy.name.toUpperCase()}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
