// src/app/onboarding/done.tsx
// Onboarding Step 6 — Done / Celebration. Mirrors design/hundi_design.pen frames
// YTkXf (salary entered) and kCx6M (salary skipped) — ONE screen whose hero framing
// swaps on the store's `salarySkipped`: a celebration ("Let's get RICH") vs an
// explainer ("Log income, buckets fill"). Hero amount + split tiles show REAL data
// from the store. "Open Hundi" runs the DB transaction (submit()); on success the
// profile write makes OnboardingGate redirect to /home.

import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { OnboardingScreen } from '@/components/OnboardingScreen';
import { Stepper } from '@/components/Stepper';
import { Surface } from '@/components/Surface';
import {
  placeholderIncomeForVisual,
  selectExpensesPct,
  useOnboardingStore,
} from '@/state/onboardingStore';
import { ONBOARDING_STEPS, onboardingStepIndex } from '@/core/onboardingSteps';
import { splitIncomePaise } from '@/core/split';
import { radius, spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';

type Tile = { icon: string; color: 'red' | 'indigo' | 'amber'; pct: number; amount: number }; // amount in paise

// Bespoke one-time row of 3 inset split tiles inside a raised card — mirrors the
// .pen's inset tiles in a raised card. Each tile is a REAL neumorphic well (Surface
// inset, carved into the card's surrounding color with depth from the inner shadow)
// rather than a flat insetFill tint, so it reads as pressed-in. Local to this screen.
function SplitTiles({ tiles }: { tiles: Tile[] }) {
  const theme = useTheme();
  return (
    <Card variant="elevated" elevation="raisedSm" padding={spacing.s2} radius={radius.md}>
      <View style={{ flexDirection: 'row', gap: spacing.s2 }}>
        {tiles.map((t) => (
          <Surface
            key={t.icon}
            elevation="insetSm"
            radius={radius.sm}
            style={{
              flex: 1,
              alignItems: 'center',
              gap: spacing.s1,
              padding: spacing.s3,
            }}
          >
            <Icon name={t.icon} size={18} color={theme[t.color]} />
            <Text style={[typography.micro, { color: theme[t.color], letterSpacing: 1, fontFamily: typography.overline.fontFamily }]}>
              {t.pct}%
            </Text>
            <Text style={[typography.body, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
              {formatRupees(t.amount)}
            </Text>
          </Surface>
        ))}
      </View>
    </Card>
  );
}

export default function Done() {
  const theme = useTheme();
  const isSkipped = useOnboardingStore((s) => s.salarySkipped);
  const incomePaise = useOnboardingStore((s) => s.monthlyIncomeInPaise);
  const investmentsPct = useOnboardingStore((s) => s.investmentsPct);
  const savingsPct = useOnboardingStore((s) => s.savingsPct);
  const isSubmitting = useOnboardingStore((s) => s.isSubmitting);
  const submitError = useOnboardingStore((s) => s.submitError);
  const submit = useOnboardingStore((s) => s.submit);

  const expensesPct = selectExpensesPct({ investmentsPct, savingsPct });
  // Salary basis (paise): the entered income when salary was NOT skipped, else the ₹1,00,000 example.
  // (Skipped always shows the example, even if a stale income lingers in state from an earlier visit.)
  const basisPaise = !isSkipped && incomePaise > 0 ? incomePaise : placeholderIncomeForVisual;
  // Same rounding the salary split writes, so each tile matches the real allocation to the paisa.
  const shares = splitIncomePaise(basisPaise, expensesPct, investmentsPct);

  // Split tiles — real percentages and their paise shares.
  const tiles: Tile[] = [
    { icon: 'shopping_bag', color: 'red', pct: expensesPct, amount: shares.expense },
    { icon: 'trending_up', color: 'indigo', pct: investmentsPct, amount: shares.investment },
    { icon: 'money_bag', color: 'amber', pct: savingsPct, amount: shares.savings },
  ];

  // Hero framing swaps on whether salary was entered; the entered hero shows the
  // real income amount.
  const hero = isSkipped
    ? {
        eyebrow: "ALL SET | HERE'S HOW IT WORKS",
        title: 'Log income, buckets fill',
        icon: 'payments',
        label: `EXAMPLE · ${formatRupees(basisPaise)} INCOME`,
        value: 'splits like this',
        sub: 'same flow, any amount, any time',
      }
    : {
        eyebrow: 'ALL SET | HOORAYYYYY !!!',
        title: "Let's get RICH",
        icon: 'local_fire_department',
        label: 'EVERY MONTH · ON PAYDAY',
        value: formatRupees(basisPaise),
        sub: 'lands & auto-splits ↓',
      };

  return (
    <OnboardingScreen>
      {/* Header — Done active (index 3); Info/Salary/Split render completed. */}
      <Stepper steps={ONBOARDING_STEPS} current={onboardingStepIndex('Done')} />

      {/* Body — heading, accent hero card, split tiles, safety banner (gap s5). */}
      <View style={{ gap: spacing.s5 }}>
        <View style={{ gap: spacing.s1 }}>
          <Text style={[typography.caption, { color: theme.accent, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily }]}>
            {hero.eyebrow}
          </Text>
          <Text style={[typography.h1, { color: theme.textPrimary }]}>{hero.title}</Text>
        </View>

        {/* Accent hero — white-on-gradient content is caller-owned. */}
        <Card variant="accent">
          <View style={{ alignItems: 'center', gap: spacing.s3 }}>
            <View style={{ width: 80, height: 80, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={hero.icon} size={64} color="#FFFFFF" />
            </View>
            <View style={{ alignItems: 'center', gap: spacing.s1 }}>
              <Text style={[typography.caption, { color: '#FFFFFFE6', letterSpacing: 1, textAlign: 'center', fontFamily: typography.label.fontFamily }]}>
                {hero.label}
              </Text>
              <Text style={[typography.h2, { color: '#FFFFFF', textAlign: 'center' }]}>{hero.value}</Text>
              <Text style={[typography.micro, { color: '#FFFFFFE6', textAlign: 'center' }]}>{hero.sub}</Text>
            </View>
          </View>
        </Card>

        <SplitTiles tiles={tiles} />

        {/* On a failed save, show a retry banner; tapping Open Hundi re-runs submit. */}
        {submitError ? (
          <Banner variant="danger" icon="error" title="Couldn't save" body={submitError} />
        ) : (
          <Banner
            variant="info"
            icon="shield_lock"
            title="Hundi never touches your bank"
            body="Every expense that you will see in the bucket will be controlled and managed by you. We don't track your bank or your transactions."
          />
        )}
      </View>

      {/* Footer — Open Hundi runs the DB transaction; on success the profile write
          makes OnboardingGate redirect to /home (no manual navigation). Edit split
          goes back to the Split screen. */}
      <View style={{ gap: spacing.s3, alignItems: 'stretch' }}>
        <Button
          label={isSubmitting ? 'Saving…' : submitError ? 'Try again' : 'Open Hundi  →'}
          size="lg"
          disabled={isSubmitting}
          onPress={submit}
        />
        <Button label="Edit split" variant="ghost" size="sm" disabled={isSubmitting} onPress={() => router.back()} />
      </View>
    </OnboardingScreen>
  );
}
