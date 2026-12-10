// src/app/piggy/[id]/topup.tsx
// Piggy Bank — Top Up (11-piggy-bank.md, design frame A5i6Fg). Moves money from
// the Expense bucket into this piggy as a paired ±transfer (addPiggyCredit). Thin
// route shell: it resolves the piggy via usePiggyDetail (live balance), reads the
// current Expense balance, and delegates the entire body — context card, amount
// field, quick chips, impact banner, CTA — to the shared PiggyAmountForm in
// mode="topup". On commit it writes the transfer and pops back; the Detail ring +
// balance re-emit immediately (live query), so the goal-reached state is now
// reachable purely by topping up. Backing out after editing the amount raises
// the shared discard warning (appbar + hardware back, via useDiscardGuard).

import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '@/components/AppBar';
import { DiscardDialog } from '@/components/DiscardDialog';
import { PiggyAmountForm } from '@/components/PiggyAmountForm';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { addPiggyCredit } from '@/db';
import { useBucketBalance } from '@/state/useBucketBalance';
import { usePiggyDetail } from '@/state/usePiggyDetail';
import { spacing, useTheme } from '@/theme';

export default function PiggyTopUp() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // Route param is a string; coerce to the numeric piggy id.
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);

  const { piggy, balance } = usePiggyDetail(id);

  // Dirty signal from the form (it owns the amount text) → discard guard.
  const [dirty, setDirty] = useState(false);
  const guard = useDiscardGuard(dirty);
  // Live Expense balance — the same reactive source as the other F-55 guard callers, so the Top Up block never reads a stale figure.
  const expenseBalance = useBucketBalance('expense');

  // Piggy may be null briefly (loading) or after a delete race — render a blank
  // background rather than crash on null.
  if (!piggy) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  const onSubmit = (amountPaise: number) => {
    addPiggyCredit(id, amountPaise);
    guard.allowLeave(); // saved — leaving is intentional
    router.back();
  };

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.s5 + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.s5}
    >
      {/* Contextual app bar — title-only "Top up", back pops to Detail. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Top up" onBack={() => router.back()} />
      </View>

      <PiggyAmountForm
        mode="topup"
        icon={piggy.icon}
        name={piggy.name}
        balancePaise={balance}
        goalPaise={piggy.goalAmountPaise}
        monthlyAmountPaise={piggy.monthlyAmountPaise}
        expenseBalancePaise={expenseBalance}
        onSubmit={onSubmit}
        onDirtyChange={setDirty}
      />

      {/* Discard warning on back with an unsaved top up. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard this top up?"
        body="This top up hasn't been made yet. Your details will be lost."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
