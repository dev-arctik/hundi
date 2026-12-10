// src/app/piggy/[id]/withdraw.tsx
// Piggy Bank — Withdraw (11-piggy-bank.md, design frame Gs9Pq). Pulls money back
// from this piggy into the Expense bucket as a paired ±transfer
// (addPiggyPartialWithdrawal). Thin route shell mirroring topup.tsx: resolves the
// piggy via usePiggyDetail (live balance) and delegates the body to the shared
// PiggyAmountForm in mode="withdraw" (two-row quick chips, always-warn impact
// banner, bounded 0 < amt <= balance validation, secondary CTA). On commit it
// writes the transfer and pops back; Detail re-emits live. Expense balance isn't
// needed here (withdrawal always credits Expense, never overdraws), so it's
// passed as 0. Backing out after editing the amount raises the shared discard
// warning (appbar + hardware back, via useDiscardGuard).

import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '@/components/AppBar';
import { DiscardDialog } from '@/components/DiscardDialog';
import { PiggyAmountForm } from '@/components/PiggyAmountForm';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { addPiggyPartialWithdrawal } from '@/db';
import { usePiggyDetail } from '@/state/usePiggyDetail';
import { spacing, useTheme } from '@/theme';

export default function PiggyWithdraw() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // Route param is a string; coerce to the numeric piggy id.
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);

  const { piggy, balance } = usePiggyDetail(id);

  // Dirty signal from the form (it owns the amount text) → discard guard.
  const [dirty, setDirty] = useState(false);
  const guard = useDiscardGuard(dirty);

  // Piggy may be null briefly (loading) or after a delete race.
  if (!piggy) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  const onSubmit = (amountPaise: number) => {
    addPiggyPartialWithdrawal(id, amountPaise);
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
      {/* Contextual app bar — title-only "Withdraw", back pops to Detail. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Withdraw" onBack={() => router.back()} />
      </View>

      <PiggyAmountForm
        mode="withdraw"
        icon={piggy.icon}
        name={piggy.name}
        balancePaise={balance}
        goalPaise={piggy.goalAmountPaise}
        monthlyAmountPaise={piggy.monthlyAmountPaise}
        // Withdraw always credits Expense (no overdraw possible) — unused by the form.
        expenseBalancePaise={0}
        onSubmit={onSubmit}
        onDirtyChange={setDirty}
      />

      {/* Discard warning on back with an unsaved withdrawal. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard this withdrawal?"
        body="This withdrawal hasn't been made yet. Your details will be lost."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
