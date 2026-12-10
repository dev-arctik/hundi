// src/app/piggy/[id]/edit.tsx
// Piggy Bank — Edit (11-piggy-bank.md, design frame ZewoL). Edit IS the Create
// form pre-filled, plus a target FLOOR (= current balance — you can't set a goal
// below money already saved) and a "Save changes" CTA. Thin route shell: it
// resolves the piggy + live balance via usePiggyDetail, pre-fills the shared
// PiggyForm with the piggy's current config, and on submit re-syncs everything via
// updatePiggyBank (row + recurring_template + pending cleanup) then pops back — the
// Detail screen's live queries re-emit, reflecting the new values immediately.
// Only active / goal-reached piggies are editable; completed piggies are read-only,
// but Edit is only reachable from the active/goal-reached Detail, so no guard here.
// Backing out with unsaved edits raises the shared discard warning (appbar back
// AND hardware back, via useDiscardGuard — F-14).
// Switching the trigger to Manual / After salary skips the piggy's pending contributions, so Save first asks in a Dialog when there are any (F-58).

import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '@/components/AppBar';
import { Dialog } from '@/components/Dialog';
import { DiscardDialog } from '@/components/DiscardDialog';
import { PiggyForm, type PiggyFormValues } from '@/components/PiggyForm';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { getPiggyTriggerSwitchSkipCount, updatePiggyBank } from '@/db';
import { usePiggyDetail } from '@/state/usePiggyDetail';
import { spacing, useTheme } from '@/theme';
import { formatCompactRupees } from '@/util/money';

export default function PiggyEdit() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // Route param is a string; coerce to the numeric piggy id.
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);

  const { piggy, balance } = usePiggyDetail(id);

  // Dirty signal from the form (it owns its own state) → discard guard.
  const [dirty, setDirty] = useState(false);
  const guard = useDiscardGuard(dirty);

  // A save held back by the skip dialog: the form values plus how many pending contributions Continue would skip.
  const [heldSave, setHeldSave] = useState<{ values: PiggyFormValues; skipCount: number } | null>(null);

  // Piggy may be null briefly (loading) or after a delete race — render a blank
  // background rather than crash on null. (PiggyForm reads `initial` once on mount,
  // so we must not mount it before the piggy is loaded.)
  if (!piggy) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  // PiggyForm guarantees a valid (floor-respecting) target + monthly before
  // calling onSubmit, so the persisted values are valid.
  const save = (v: PiggyFormValues) => {
    updatePiggyBank(id, {
      name: v.name,
      icon: v.icon,
      goalAmountPaise: v.targetPaise!,
      monthlyAmountPaise: v.monthlyPaise,
      triggerType: v.triggerType,
      triggerDay: v.triggerDay,
    });
    guard.allowLeave(); // saved — leaving is intentional
    router.back();
  };

  // Nothing skips silently: when the new trigger would skip pending contributions, hold the save until the user picks Continue.
  const onSubmit = (v: PiggyFormValues) => {
    const skipCount = getPiggyTriggerSwitchSkipCount(id, v.triggerType);
    if (skipCount > 0) setHeldSave({ values: v, skipCount });
    else save(v);
  };

  const continueHeldSave = () => {
    if (!heldSave) return;
    setHeldSave(null);
    save(heldSave.values);
  };

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.s5 + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.s5}
    >
      {/* top-wrap — UCeal contextual app bar, title-only ("Edit Piggy Bank"). */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Edit Piggy Bank" onBack={() => router.back()} />
      </View>

      {/* content — vertical, s5 padding + s5 gap (PiggyForm is form → banner → CTA). */}
      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        <PiggyForm
          initial={{
            icon: piggy.icon,
            name: piggy.name,
            targetPaise: piggy.goalAmountPaise,
            monthlyPaise: piggy.monthlyAmountPaise,
            triggerType: piggy.triggerType as PiggyFormValues['triggerType'],
            triggerDay: piggy.triggerDay,
          }}
          submitLabel="Save changes"
          onSubmit={onSubmit}
          // Floor the target at the current balance — the goal can't drop below
          // money already saved (the .pen's "target can't be lower than this").
          minTargetPaise={balance}
          targetHelper={`Current balance: ${formatCompactRupees(balance)} — target can't be lower than this`}
          onDirtyChange={setDirty}
        />
      </View>

      {/* Trigger-switch skip confirm (F-58) — only shown when the switch would skip pending contributions. */}
      <Dialog
        visible={heldSave != null}
        onClose={() => setHeldSave(null)}
        title="Skip pending contributions?"
        body={skipDialogBody(heldSave?.skipCount ?? 0)}
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setHeldSave(null) },
          { label: 'Continue', variant: 'danger', onPress: continueHeldSave },
        ]}
      />

      {/* Discard warning on back with unsaved edits (F-14). */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard changes?"
        body="Your edits to this piggy won't be saved."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}

// "2 pending contributions will be skipped." plus a reassurance that no money moves (pendings never touched Expense).
function skipDialogBody(count: number): string {
  const lead = count === 1 ? '1 pending contribution will be skipped.' : `${count} pending contributions will be skipped.`;
  return `${lead} Nothing moves from your Expense bucket.`;
}
