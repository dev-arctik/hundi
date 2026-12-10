// src/components/OnboardingShell.tsx
// Shared scaffold for the 3 onboarding intro screens — mirrors the common .pen
// frame (360×780, vertical space-between, padding s5, bg = page background).
// Renders an empty header spacer (32px, as in the .pen) so the body sits between
// it and the footer, and stretches its last child (the CTA) full-width.

import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useTheme } from '@/theme';

// The .pen header is an empty 32px spacer that balances the footer in the
// space-between column, nudging the body toward optical center.
const HEADER_SPACER = 32;

type OnboardingShellProps = {
  /** Body block(s) then the footer CTA — the shell space-betweens them. */
  children: React.ReactNode;
};

export function OnboardingShell({ children }: OnboardingShellProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.background,
        // Base s5 padding + safe-area insets so content (and the bottom CTA)
        // clears the status bar and the gesture/nav area.
        paddingTop: spacing.s5 + insets.top,
        paddingBottom: spacing.s5 + insets.bottom,
        paddingHorizontal: spacing.s5,
        justifyContent: 'space-between',
        alignItems: 'stretch',
      }}
    >
      {/* Empty header spacer (matches the .pen's fit_content(32) header). */}
      <View style={{ height: HEADER_SPACER }} />
      {children}
    </View>
  );
}
