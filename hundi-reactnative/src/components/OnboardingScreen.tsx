// src/components/OnboardingScreen.tsx
// Shared scaffold for the 6 onboarding DATA screens (personal-info / work-profile
// / how-heard / salary / split / done). They share one shell: a space-between
// scroll view on the page background with s5 padding and an s6 gap. This wrapper
// owns that shell, the safe-area insets (Stepper clears the status bar, footer
// clears the gesture bar), AND keyboard avoidance — it uses
// KeyboardAwareScrollView (react-native-keyboard-controller, the modern standard
// for RN new-arch / edge-to-edge) so a focused TextInput scrolls clear of the
// soft keyboard instead of being covered. KeyboardProvider is mounted at the root
// (_layout.tsx).

import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useTheme } from '@/theme';

export function OnboardingScreen({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{
        flexGrow: 1,
        // Base s5 padding + safe-area insets on top/bottom so the Stepper clears
        // the status bar and the footer clears the home/gesture bar.
        paddingTop: spacing.s5 + insets.top,
        paddingBottom: spacing.s5 + insets.bottom,
        paddingHorizontal: spacing.s5,
        justifyContent: 'space-between',
        gap: spacing.s6,
      }}
      keyboardShouldPersistTaps="handled"
      // Comfortable margin between the focused field's caret and the keyboard top.
      bottomOffset={spacing.s5}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}
