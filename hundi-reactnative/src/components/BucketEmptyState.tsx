// src/components/BucketEmptyState.tsx
// Shared empty-state scaffold for the Expense / Investment / Savings bucket tabs
// (design/hundi_design.pen Cx0fW / KLsJd / kPLXk — same shape, different copy).
// A heading (eyebrow + H1), a PLAIN centered caption block (40px colored icon +
// explainer — not a raised card), and a "Confirm your income first" CTA → /income.
// Rendered as the empty state of a (tabs) tab screen, so the persistent AppBar AND
// bottom nav both come from the (tabs) scaffold — this view renders neither.
// Empty-only for now; the populated bucket view (Allocated/Spent/Remaining) later.

import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/theme';

import { NavTab } from './BottomNav';
import { Button } from './Button';
import { Icon } from './Icon';

type BucketEmptyStateProps = {
  /** Which bottom-nav tab is active (also the route identity). */
  tab: Extract<NavTab, 'spend' | 'invest' | 'save'>;
  /** Uppercase bucket eyebrow, e.g. "EXPENSES". */
  eyebrow: string;
  /** H1 headline. */
  title: string;
  /** Material Symbols Rounded leading icon for the caption block. */
  icon: string;
  /** Accent color for the eyebrow + icon. */
  accentColor: string;
  /** Centered explainer caption text. */
  caption: string;
};

// `tab` stays in the props (bucket identity + call-site stability) but is no
// longer read here — the active bottom-nav tab is now derived by the (tabs)
// navigator from the focused route, not passed down to the empty state.
export function BucketEmptyState({ eyebrow, title, icon, accentColor, caption }: BucketEmptyStateProps) {
  const theme = useTheme();

  // TODO(populated): branch to the populated bucket view (Allocated / Spent /
  // Remaining) once this bucket's confirmed balance > 0. Until income is
  // confirmed these buckets are empty, so render the empty state unconditionally.

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      {/* body — heading, centered caption block, CTA; space-between. The extra
          bottom padding keeps the CTA clear of the navigator's tabBar below. */}
      <View
        style={{
          flex: 1,
          gap: spacing.s5,
          paddingTop: spacing.s4,
          paddingBottom: spacing.s6,
          paddingHorizontal: spacing.s5,
          justifyContent: 'space-between',
        }}
      >
        <View style={{ gap: spacing.s1 }}>
          {/* NOTE: the .pen uses $accent for Expense/Savings eyebrows+icons and
              $indigo-top for Investment. These may switch to the bucket hue
              (red for Expense, amber for Savings) pending design review. */}
          <Text style={[typography.caption, { color: accentColor, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily }]}>
            {eyebrow}
          </Text>
          <Text style={[typography.h1, { color: theme.textPrimary }]}>{title}</Text>
        </View>

        {/* Caption block — plain centered frame (no card/shadow), icon + explainer. */}
        <View style={{ alignItems: 'center', gap: spacing.s3, padding: spacing.s4 }}>
          <Icon name={icon} size={40} color={accentColor} />
          <Text style={[typography.body, { color: theme.textSecondary, textAlign: 'center', lineHeight: 23 }]}>
            {caption}
          </Text>
        </View>

        {/* CTA — the empty state's whole point: go confirm income. */}
        <Button label="Confirm your income first" size="lg" onPress={() => router.push('/income')} />
      </View>
    </View>
  );
}
