// src/app/onboarding/personal-info.tsx
// Onboarding Step 2.1 — Personal Info (Name + Age). Mirrors design/hundi_design.pen
// frame EeZ1b ("Onboarding / Step 1.1 — Name + Age"). The first data-collection
// screen: a 4-step Stepper header (Info active), a heading block, two controlled
// TextFields (full name + age), and a full-width primary "Next" CTA. Layout is a
// space-between column (header → body → footer) on the page background.

import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { OnboardingScreen } from '@/components/OnboardingScreen';
import { Stepper } from '@/components/Stepper';
import { TextField } from '@/components/TextField';
import { ONBOARDING_STEPS, onboardingStepIndex } from '@/core/onboardingSteps';
import { useOnboardingStore } from '@/state/onboardingStore';
import { spacing, typography, useTheme } from '@/theme';

export default function PersonalInfo() {
  const theme = useTheme();
  const setName = useOnboardingStore((s) => s.setName);
  const setAge = useOnboardingStore((s) => s.setAge);

  // Local input state for typing; prefilled from the store so back/forward
  // preserves what was entered. Age is a string here ('' when unset).
  const [name, setNameInput] = useState(() => useOnboardingStore.getState().name);
  const [age, setAgeInput] = useState(() => {
    const a = useOnboardingStore.getState().age;
    return a == null ? '' : String(a);
  });
  // Errors only show after the user taps Next once (not on keystroke).
  const [showErrors, setShowErrors] = useState(false);

  const trimmedName = name.trim();
  const ageNum = Number(age);
  // Validation per 03-onboarding-flow.md §Validation Rules Catalog.
  const nameError = trimmedName.length < 1 || trimmedName.length > 64;
  const ageError = !age || !Number.isInteger(ageNum) || ageNum < 12 || ageNum > 99;
  const valid = !nameError && !ageError;

  const onNext = () => {
    if (!valid) {
      setShowErrors(true); // reveal inline errors, block navigation
      return;
    }
    // Commit to the store only with valid values (setAge asserts 12–99).
    setName(trimmedName);
    setAge(ageNum);
    router.push('/onboarding/work-profile');
  };

  return (
    <OnboardingScreen>
      {/* Header — step progress, Info active (index 0). */}
      <Stepper steps={ONBOARDING_STEPS} current={onboardingStepIndex('Info')} />

      {/* Body — heading block + the two fields (gap s5). */}
      <View style={{ gap: spacing.s5 }}>
        <View style={{ gap: spacing.s1 }}>
          <Text style={[typography.caption, { color: theme.accent, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily }]}>
            FIRST THINGS FIRST
          </Text>
          <Text style={[typography.h1, { color: theme.textPrimary }]}>Let&apos;s get to know you</Text>
          <Text style={[typography.body, { color: theme.textSecondary, lineHeight: 23 }]}>
            Just a few questions to get to know you better.
          </Text>
        </View>

        <TextField
          label="FULL NAME"
          placeholder="Enter your full name"
          value={name}
          onChangeText={setNameInput}
          maxLength={64}
          error={showErrors && nameError ? 'Name is required' : undefined}
        />
        <TextField
          label="AGE"
          placeholder="Enter your age"
          value={age}
          onChangeText={setAgeInput}
          keyboardType="number-pad"
          maxLength={2}
          error={showErrors && ageError ? 'Please enter a valid age (12–99)' : undefined}
        />
      </View>

      {/* Footer — commits to the store + advances when valid. */}
      <Button label="Next" size="lg" onPress={onNext} />
    </OnboardingScreen>
  );
}
