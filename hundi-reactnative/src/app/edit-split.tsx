// src/app/edit-split.tsx
// Income — Edit Split. Mirrors design/hundi_design.pen frame Grbzm. The
// post-onboarding editor for the income split: a contextual AppBar, an
// instruction line, the interactive SplitSetter (seeded from the live
// app_settings row), an "applies next income" info banner, and a Save CTA that
// upserts the split back to app_settings (id=1) — the same row onboarding seeds.
// A pushed/back screen (router.push('/edit-split')), NOT a tab — no BottomNav.
// Backing out with unsaved percentage changes raises the xHvKp discard warning
// (appbar back AND hardware back, via useDiscardGuard).

import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { DiscardDialog } from '@/components/DiscardDialog';
import { Split, SplitSetter } from '@/components/SplitSetter';
import { Button } from '@/components/Button';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { saveSplit } from '@/db';
import { placeholderIncomeForVisual } from '@/state/onboardingStore';
import { useProfile } from '@/state/useProfile';
import { useRecurringIncomeTotal } from '@/state/useRecurringIncomeTotal';
import { useSettings } from '@/state/useSettings';
import { spacing, typography, useTheme } from '@/theme';

export default function EditSplit() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const profile = useProfile();
  const recurringIncomePaise = useRecurringIncomeTotal();

  // Seed the editable split from the live app_settings row; 60/30/10 while the
  // live query is still loading (null). We only track invest/sav — expenses is
  // derived (100 − inv − sav), matching the .pen's disabled-Expenses thumb.
  const [split, setSplit] = useState<Split | null>(null);
  const seeded: Split = split ?? {
    expenses: settings?.expensesPct ?? 60,
    investments: settings?.investmentsPct ?? 30,
    savings: settings?.savingsPct ?? 10,
  };

  // Rupee basis for the SplitSetter "TOTAL SALARY" amounts, by precedence:
  //   1. sum of all ACTIVE recurring income templates (the real recurring salary
  //      total; manual/freelance one-off income is excluded — it has no template),
  //   2. else the single onboarding salary (profile.monthly_expected_income),
  //   3. else the ₹1,00,000 visual placeholder.
  // All amounts are paise; SplitSetter takes paise directly.
  const incomePaise =
    recurringIncomePaise > 0
      ? recurringIncomePaise
      : profile?.monthlyExpectedIncome && profile.monthlyExpectedIncome > 0
        ? profile.monthlyExpectedIncome
        : placeholderIncomeForVisual;

  // Dirty = the user touched a slider (split != null) AND the staged values
  // differ from the persisted app_settings row.
  const dirty =
    split != null &&
    (split.expenses !== (settings?.expensesPct ?? split.expenses) ||
      split.investments !== (settings?.investmentsPct ?? split.investments) ||
      split.savings !== (settings?.savingsPct ?? split.savings));

  const guard = useDiscardGuard(dirty);

  const onSave = () => {
    // expenses is derived; SplitSetter keeps the total at 100. saveSplit asserts
    // the sum before the store CHECK.
    saveSplit({
      expensesPct: seeded.expenses,
      investmentsPct: seeded.investments,
      savingsPct: seeded.savings,
    });
    guard.allowLeave(); // saved — leaving is intentional, skip the warning
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: title + back, no bar Save (it's the CTA). */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Edit split" onBack={() => router.back()} />
      </View>

      {/* body — instruction → split setter → banner → Save CTA, space-between. */}
      <View
        style={{
          flex: 1,
          gap: spacing.s4,
          paddingHorizontal: spacing.s5,
          paddingTop: spacing.s5,
          paddingBottom: spacing.s5 + insets.bottom,
          justifyContent: 'space-between',
        }}
      >
        <View style={{ gap: spacing.s4 }}>
          <Text style={[typography.bodyLg, { color: theme.textPrimary }]}>
            Drag the sliders to adjust how each income event splits across your buckets.
          </Text>

          <SplitSetter value={seeded} onChange={setSplit} incomePaise={incomePaise} />

          <Banner
            variant="info"
            title="Applies from your next income"
            body="Existing entries in your buckets won't be recalculated. The new split takes effect when you add your next income."
          />
        </View>

        <Button label="Save split" size="lg" onPress={onSave} />
      </View>

      {/* xHvKp — discard warning on back with unsaved split changes. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard split changes?"
        body="Your updated percentages won't be saved."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </View>
  );
}
