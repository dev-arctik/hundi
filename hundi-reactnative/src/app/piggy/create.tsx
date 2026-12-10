// src/app/piggy/create.tsx
// Piggy Bank — Create New (11-piggy-bank.md §3 Screen 4, design frame JxPQv).
// Thin route shell around the shared PiggyForm: it owns the contextual app bar +
// scroll skeleton and the commit handler. On submit it persists the goal config
// via insertPiggyBank (default trigger after_income_split, no target floor) and
// pops back to the list — the active-piggies stream re-renders with the new piggy.
// Trigger *firing* (auto-contributions) is handled by the recurring engine; this
// screen only stores the goal. The entire form body (icon picker, fields, trigger
// radios, validation) lives in PiggyForm, shared with the Edit screen (ZewoL).
// Backing out with a dirty form raises the shared discard warning (appbar back
// AND hardware back, via useDiscardGuard — F-14).

import { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '@/components/AppBar';
import { DiscardDialog } from '@/components/DiscardDialog';
import { PiggyForm, type PiggyFormValues } from '@/components/PiggyForm';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { insertPiggyBank } from '@/db/repository';
import { spacing, useTheme } from '@/theme';

export default function PiggyCreate() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // Dirty signal from the form (it owns its own state) → discard guard.
  const [dirty, setDirty] = useState(false);
  const guard = useDiscardGuard(dirty);

  // PiggyForm guarantees targetPaise non-null + (when non-manual) monthlyPaise
  // non-null before calling onSubmit, so the persisted values are valid.
  const onSubmit = (v: PiggyFormValues) => {
    insertPiggyBank({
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

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.s5 + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.s5}
    >
      {/* top-wrap — UCeal contextual app bar, title-only ("New Piggy Bank"). */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="New Piggy Bank" onBack={() => router.back()} />
      </View>

      {/* content — vertical, s5 padding + s5 gap (PiggyForm is form → banner → CTA). */}
      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        <PiggyForm submitLabel="Create piggy bank" onSubmit={onSubmit} onDirtyChange={setDirty} />
      </View>

      {/* Discard warning on back with an unsaved new piggy (F-14). */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard this piggy?"
        body="This piggy hasn't been created yet. Your details will be lost."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
