// src/app/onboarding/split.tsx
// Onboarding Step 3 — Split. Mirrors design/hundi_design.pen frame MFDds. The user
// sets their income split (Expenses / Investments / Savings) — picking a preset
// chip seeds the three percentages, and the SplitSetter sliders fine-tune them
// (always totalling 100%). Deviating from a preset flips the selection to Custom.
// When salary was skipped, a note clarifies the shown amounts are a ₹1,00,000
// example. Pure composition of Stepper / Chip / SplitSetter / Banner / Button + tokens.

import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { OnboardingScreen } from '@/components/OnboardingScreen';
import { Split, SplitSetter } from '@/components/SplitSetter';
import { Stepper } from '@/components/Stepper';
import { ONBOARDING_STEPS, onboardingStepIndex } from '@/core/onboardingSteps';
import {
  placeholderIncomeForVisual,
  selectExpensesPct,
  useOnboardingStore,
} from '@/state/onboardingStore';
import { spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';

// Preset starting points (Expenses / Investments / Savings, always = 100).
const PRESETS: { label: string; split: Split | null }[] = [
  { label: 'Investor · 50/40/10', split: { expenses: 50, investments: 40, savings: 10 } },
  { label: 'Balanced · 50/30/20', split: { expenses: 50, investments: 30, savings: 20 } },
  { label: 'Saver · 70/10/20', split: { expenses: 70, investments: 10, savings: 20 } },
  { label: 'Custom', split: null }, // no fixed values — selected when user deviates
];

// Find the preset whose values exactly match a split, else 'Custom'.
function matchPreset(s: Split): string {
  const hit = PRESETS.find(
    (p) =>
      p.split &&
      p.split.expenses === s.expenses &&
      p.split.investments === s.investments &&
      p.split.savings === s.savings,
  );
  return hit ? hit.label : 'Custom';
}

export default function SplitScreen() {
  const theme = useTheme();
  const setStoreSplit = useOnboardingStore((s) => s.setSplit);

  // Salary basis (paise) for the SplitSetter amounts: the entered income (when not skipped), else the ₹1,00,000 placeholder.
  const incomePaise = useOnboardingStore((s) => s.monthlyIncomeInPaise);
  const salarySkipped = useOnboardingStore((s) => s.salarySkipped);
  const basisPaise = !salarySkipped && incomePaise > 0 ? incomePaise : placeholderIncomeForVisual;

  // Seed the split from the store (expenses derived) so a return visit reflects
  // whatever the user last set.
  const [split, setSplit] = useState<Split>(() => {
    const s = useOnboardingStore.getState();
    return { expenses: selectExpensesPct(s), investments: s.investmentsPct, savings: s.savingsPct };
  });
  const [preset, setPreset] = useState(() => matchPreset(split));

  // Whether the NEXT bar render should glide. Presets jump (glide); slider drags
  // track 1:1 (instant) — gliding on drag feels laggy. Set per change source.
  const [animateBar, setAnimateBar] = useState(false);

  // Commit invest/sav to the store whenever the split changes.
  const commit = (next: Split) => {
    setSplit(next);
    setPreset(matchPreset(next));
    setStoreSplit(next.investments, next.savings);
  };

  // Picking a preset seeds the split (the bar glides to it); Custom leaves the
  // current values as-is.
  const pickPreset = (p: { label: string; split: Split | null }) => {
    if (p.split) {
      setAnimateBar(true); // preset jump → glide the bar
      commit(p.split);
    } else {
      setPreset(p.label);
    }
  };

  // Dragging a slider updates the split and re-derives the preset — instant, no
  // glide (the bar must track the thumb 1:1).
  const onSplitChange = (next: Split) => {
    setAnimateBar(false);
    commit(next);
  };

  return (
    <OnboardingScreen>
      {/* Header — Split active (index 2); Info + Salary render completed. */}
      <Stepper steps={ONBOARDING_STEPS} current={onboardingStepIndex('Split')} />

      {/* Body — heading, preset chips, and the live split setter (gap s4). */}
      <View style={{ gap: spacing.s4 }}>
        <View style={{ gap: spacing.s1 }}>
          <Text style={[typography.caption, { color: theme.accent, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily }]}>
            RICH DAD MINDSET
          </Text>
          <Text style={[typography.h1, { color: theme.textPrimary }]}>Set your split</Text>
          <Text style={[typography.body, { color: theme.textSecondary, lineHeight: 23 }]}>
            Pick what you invest and save first. Expenses get what&apos;s left — that&apos;s the whole idea.
          </Text>
        </View>

        {/* Preset picker — single-select, icon-less chips. */}
        <View style={{ gap: spacing.s2 }}>
          <Text style={[typography.caption, { color: theme.textSecondary, letterSpacing: 1.2, fontFamily: typography.label.fontFamily }]}>
            CHOOSE A STARTING POINT
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 }}>
            {PRESETS.map((p) => (
              <Chip key={p.label} label={p.label} selected={preset === p.label} onPress={() => pickPreset(p)} />
            ))}
          </View>
        </View>

        <SplitSetter value={split} onChange={onSplitChange} incomePaise={basisPaise} animateBar={animateBar} />

        {/* Skipped salary → the amounts above are computed off a ₹example, not real
            income. Clarify so the user reads the percentages as what matters. */}
        {salarySkipped ? (
          <Banner
            variant="note"
            text={`Example numbers — based on ${formatRupees(basisPaise)} income since you skipped salary. The percentages are what matter; tap Back to add your real salary anytime.`}
          />
        ) : null}
      </View>

      {/* Footer — primary CTA → Done; ghost Back → Salary (lets the user return
          and change income/day). Mirrors the work-profile/how-heard footer.
          Skip state lives on the store, so no route param is threaded. */}
      <View style={{ gap: spacing.s3, alignItems: 'stretch' }}>
        <Button label="Set My Split" size="lg" onPress={() => router.push('/onboarding/done')} />
        <Button label="Back" variant="ghost" size="sm" onPress={() => router.back()} />
      </View>
    </OnboardingScreen>
  );
}
