// src/app/onboarding/work-profile.tsx
// Onboarding Step 1.2 — Work Profile. Mirrors design/hundi_design.pen frame
// iRhKu. Asks the user's profession via a single-select chip group, between the
// 4-step Stepper (Info active) and a primary "Next" + ghost "Back" footer.
// Pure composition of Stepper / Chip / Button + tokens.

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { OnboardingScreen } from '@/components/OnboardingScreen';
import { Stepper } from '@/components/Stepper';
import { ONBOARDING_STEPS, onboardingStepIndex } from '@/core/onboardingSteps';
import { useOnboardingStore } from '@/state/onboardingStore';
import { spacing, typography, useTheme } from '@/theme';

// Profession options — display label, the stored enum value, and the icon.
const PROFESSIONS: { label: string; value: string; icon: string }[] = [
  { label: 'Student', value: 'student', icon: 'school' },
  { label: 'Salaried', value: 'salaried', icon: 'badge' },
  { label: 'Freelancer', value: 'freelancer', icon: 'design_services' },
  { label: 'Business', value: 'business', icon: 'store' },
  { label: 'Other', value: 'other', icon: 'more_horiz' },
];

export default function WorkProfile() {
  const theme = useTheme();
  const setWorkProfile = useOnboardingStore((s) => s.setWorkProfile);
  // Single-select; prefilled from the store (default 'salaried' mirrors the .pen).
  const [picked, setPicked] = useState(() => useOnboardingStore.getState().workProfile ?? 'salaried');

  // Commit the displayed selection to the store on mount so ACCEPTING the default
  // (without tapping a chip) still persists it. Without this the store keeps its
  // null initial value and onboarding saves an empty work profile.
  useEffect(() => {
    setWorkProfile(picked);
    // mount-only: `picked` is the prefilled-or-default value resolved above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Commit the chosen enum to the store as the user picks.
  const pick = (value: string) => {
    setPicked(value);
    setWorkProfile(value);
  };

  return (
    <OnboardingScreen>
      <Stepper steps={ONBOARDING_STEPS} current={onboardingStepIndex('Info')} />

      {/* Body — heading block + the profession chip group (gap s5). */}
      <View style={{ gap: spacing.s5 }}>
        <View style={{ gap: spacing.s1 }}>
          <Text style={[typography.caption, { color: theme.accent, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily }]}>
            PROFESSION
          </Text>
          <Text style={[typography.h1, { color: theme.textPrimary }]}>Tell us about work</Text>
          <Text style={[typography.body, { color: theme.textSecondary, lineHeight: 23 }]}>
            I hope its not too personal for you :)
          </Text>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 }}>
          {PROFESSIONS.map((p) => (
            <Chip
              key={p.value}
              label={p.label}
              icon={p.icon}
              selected={picked === p.value}
              onPress={() => pick(p.value)}
            />
          ))}
        </View>
      </View>

      {/* Footer — primary CTA → How Heard, ghost Back → previous screen. */}
      <View style={{ gap: spacing.s3, alignItems: 'stretch' }}>
        <Button label="Next" size="lg" onPress={() => router.push('/onboarding/how-heard')} />
        <Button label="Back" variant="ghost" size="sm" onPress={() => router.back()} />
      </View>
    </OnboardingScreen>
  );
}
