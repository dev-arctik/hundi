// src/app/onboarding/how-heard.tsx
// Onboarding Step 1.3 — How Heard. Mirrors design/hundi_design.pen frame dbkvK.
// Asks where the user found Hundi via a single-select source chip group, then a
// "Submit" primary + ghost "Back" footer. Closes the Personal Info sub-steps.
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

// Acquisition-source options — label + Material Symbols Rounded leading icon.
// The label is stored as-is (how_heard is free text, no enum constraint).
const SOURCES: { label: string; icon: string }[] = [
  { label: 'YouTube', icon: 'smart_display' },
  { label: 'Instagram', icon: 'photo_camera' },
  { label: 'Reddit', icon: 'forum' },
  { label: 'Friend', icon: 'group' },
  { label: 'Other', icon: 'more_horiz' },
];

export default function HowHeard() {
  const theme = useTheme();
  const setHowHeard = useOnboardingStore((s) => s.setHowHeard);
  // Single-select; prefilled from the store (default 'Friend' mirrors the .pen).
  const [picked, setPicked] = useState(() => useOnboardingStore.getState().howHeard ?? 'Friend');

  // Commit the displayed selection to the store on mount so ACCEPTING the default
  // (without tapping a chip) still persists it. Without this the store keeps its
  // null initial value and onboarding saves an empty "how heard".
  useEffect(() => {
    setHowHeard(picked);
    // mount-only: `picked` is the prefilled-or-default value resolved above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Commit the chosen source to the store as the user picks.
  const pick = (label: string) => {
    setPicked(label);
    setHowHeard(label);
  };

  return (
    <OnboardingScreen>
      <Stepper steps={ONBOARDING_STEPS} current={onboardingStepIndex('Info')} />

      {/* Body — heading block + the source chip group (gap s5). */}
      <View style={{ gap: spacing.s5 }}>
        <View style={{ gap: spacing.s1 }}>
          <Text style={[typography.caption, { color: theme.accent, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily }]}>
            THANKS FOR GIVING US A TRY &lt;3
          </Text>
          <Text style={[typography.h1, { color: theme.textPrimary }]}>Where&apos;d you find us?</Text>
          <Text style={[typography.body, { color: theme.textSecondary, lineHeight: 23 }]}>
            We are so happy that you heard about us. UwU
          </Text>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 }}>
          {SOURCES.map((s) => (
            <Chip
              key={s.label}
              label={s.label}
              icon={s.icon}
              selected={picked === s.label}
              onPress={() => pick(s.label)}
            />
          ))}
        </View>
      </View>

      {/* Footer — Submit ends Personal Info → Salary; ghost Back → previous. */}
      <View style={{ gap: spacing.s3, alignItems: 'stretch' }}>
        <Button label="Submit" size="lg" onPress={() => router.push('/onboarding/salary')} />
        <Button label="Back" variant="ghost" size="sm" onPress={() => router.back()} />
      </View>
    </OnboardingScreen>
  );
}
