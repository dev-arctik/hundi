// src/app/onboarding/salary.tsx
// Onboarding Step 2 — Salary. Mirrors design/hundi_design.pen frame ldton. Collects
// monthly in-hand income (prefix field) + salary day (icon-less day chips or a
// free-form day field). The Stepper now shows Salary active (Info completed).
// Skippable — "Skip for now" jumps ahead. Pure composition of shared components.

import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { DayOfMonthField } from '@/components/DayOfMonthField';
import { OnboardingScreen } from '@/components/OnboardingScreen';
import { Stepper } from '@/components/Stepper';
import { TextField } from '@/components/TextField';
import { ONBOARDING_STEPS, onboardingStepIndex } from '@/core/onboardingSteps';
import { useOnboardingStore } from '@/state/onboardingStore';
import { spacing, typography, useTheme } from '@/theme';
import { getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput, paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';

// Default salary day when none is stored yet. The DayOfMonthField offers 1–31;
// days 29–31 are clamped to the month's last day at resolution time via
// clampDayToMonth (@/core/date) — the picker still offers the literal day (F-15).
const DEFAULT_SALARY_DAY = 1;

export default function Salary() {
  const theme = useTheme();
  const setMonthlyIncome = useOnboardingStore((s) => s.setMonthlyIncome);
  const setSalaryDay = useOnboardingStore((s) => s.setSalaryDay);
  const skipSalary = useOnboardingStore((s) => s.skipSalary);

  // Prefill from the store. Income is paise → show rupees; salary day → the
  // stored 1–31 value (default 1st).
  // Displayed value carries Indian-grouped commas + paise (80,000 / 1,20,000.50); parseMoneyInput recovers exact paise on commit.
  const [amount, setAmount] = useState(() => {
    const paise = useOnboardingStore.getState().monthlyIncomeInPaise;
    return paise > 0 ? paiseToMoneyInput(paise) : '';
  });
  const [day, setDay] = useState(() => useOnboardingStore.getState().salaryDay ?? DEFAULT_SALARY_DAY);
  const [showError, setShowError] = useState(false);

  const incomePaise = parseMoneyInput(amount);

  // Lock In — income must be > 0; commit income (paise) + salary day, then
  // advance. The day is always a valid 1–31 (the picker can't produce otherwise).
  const onLockIn = () => {
    if (incomePaise == null) {
      setShowError(true);
      return;
    }
    setMonthlyIncome(incomePaise);
    setSalaryDay(day);
    router.push('/onboarding/split');
  };

  // Skip — record the skip on the store (single source of truth) and advance.
  const onSkip = () => {
    skipSalary();
    router.push('/onboarding/split');
  };

  return (
    <OnboardingScreen>
      {/* Header — Salary active (index 1); Info renders completed. */}
      <Stepper steps={ONBOARDING_STEPS} current={onboardingStepIndex('Salary')} />

      {/* Body — heading block, amount field, and the salary-day group (gap s5). */}
      <View style={{ gap: spacing.s5 }}>
        <View style={{ gap: spacing.s1 }}>
          <Text style={[typography.caption, { color: theme.accent, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily }]}>
            LET&apos;S TALK MONEY - &apos;Cling Cling&apos;
          </Text>
          <Text style={[typography.h1, { color: theme.textPrimary }]}>When does payday hit?</Text>
          <Text style={[typography.body, { color: theme.textSecondary, lineHeight: 23 }]}>
            If its not consistent you can skip this step and add it directly.
          </Text>
        </View>

        <TextField
          label="MONTHLY IN-HAND"
          prefix={getMoneyPrefix()}
          placeholder="Enter your monthly take-home"
          helper="Take-home, not CTC."
          value={amount}
          onChangeText={(text) => setAmount((prev) => formatMoneyInput(text, prev))}
          keyboardType={MONEY_KEYBOARD}
          error={showError && incomePaise == null ? 'Please enter your monthly income' : undefined}
        />

        {/* Salary-day — the shared day-of-month picker (1–31, single tap). */}
        <DayOfMonthField label="SALARY DAY" value={day} onChange={setDay} />
      </View>

      {/* Footer — Lock In commits income+day; Skip for now records the skip. */}
      <View style={{ gap: spacing.s3, alignItems: 'stretch' }}>
        <Button label="Lock In" size="lg" onPress={onLockIn} />
        <Button label="Skip for now" variant="ghost" size="sm" onPress={onSkip} />
      </View>
    </OnboardingScreen>
  );
}
