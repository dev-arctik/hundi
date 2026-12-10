// src/app/income/add.tsx
// Income — Add Manual Income (07-income.md §8, design frame dADrZ). Thin route
// shell around the shared IncomeForm: contextual app bar, keyboard-aware scroll,
// the "Add income" CTA, and the commit handler. Submitting calls
// addManualIncome — the 4-row atomic auto-split (manual income splits too; there
// is no income-only path) plus, when Recurring is on, a monthly template on the
// chosen date's day. Backing out with a dirty form raises the z2UKv discard
// warning (appbar back AND hardware back, via useDiscardGuard).

import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/Button';
import { DiscardDialog } from '@/components/DiscardDialog';
import { IncomeForm, type IncomeFormValues } from '@/components/IncomeForm';
import { parseMoneyInput } from '@/util/moneyInput';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { addManualIncome } from '@/db';
import { spacing, useTheme } from '@/theme';

// Fresh-form baseline — also the dirty-tracking reference.
const INITIAL: IncomeFormValues = {
  title: '',
  amountText: '',
  sourceType: 'Salary', // pre-selected default (07-income.md §8)
  date: new Date(),
  recurring: false,
  note: '',
};

export default function AddIncome() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [values, setValues] = useState<IncomeFormValues>(INITIAL);
  const [showError, setShowError] = useState(false);
  const onChange = (patch: Partial<IncomeFormValues>) => setValues((v) => ({ ...v, ...patch }));

  // Dirty = any user-meaningful field differs from the fresh form (date always
  // "changes" by milliseconds, so it's compared at day granularity).
  const dirty =
    values.title !== INITIAL.title ||
    values.amountText !== INITIAL.amountText ||
    values.sourceType !== INITIAL.sourceType ||
    values.recurring !== INITIAL.recurring ||
    values.note !== INITIAL.note ||
    values.date.toDateString() !== INITIAL.date.toDateString();

  const guard = useDiscardGuard(dirty);

  const amountPaise = parseMoneyInput(values.amountText);
  const isValid = amountPaise != null && values.sourceType != null;

  const onSubmit = () => {
    if (!isValid) {
      setShowError(true);
      return;
    }
    addManualIncome({
      amountPaise,
      // Persist the picked day at local midnight ISO (consistent with the
      // repo's toISODate convention; backdating allowed).
      date: new Date(
        values.date.getFullYear(),
        values.date.getMonth(),
        values.date.getDate(),
      ).toISOString(),
      title: values.title.trim() || null,
      incomeSourceType: values.sourceType!,
      note: values.note.trim() || null,
      recurring: values.recurring,
    });
    guard.allowLeave(); // saved — don't trip the discard warning on the way out
    router.back();
  };

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.s5 + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.s5}
    >
      {/* top-wrap — contextual app bar, title-only (bar Save disabled in dADrZ;
          the bottom CTA commits). */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="New income" onBack={() => router.back()} />
      </View>

      {/* form-body + cta — vertical, s5 padding/gap (the .pen qdzfA/cLTgJ). */}
      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        <IncomeForm
          values={values}
          onChange={onChange}
          amountHelper="Take-home amount received"
          amountError={showError && amountPaise == null ? 'Enter an amount above ₹0' : undefined}
          showErrors={showError}
        />
        {/* Always tappable — an invalid tap explains itself via showErrors. */}
        <Button label="Add income" variant="primary" size="lg" onPress={onSubmit} />
      </View>

      {/* z2UKv — discard warning on back with unsaved new entry. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard this income?"
        body="This entry hasn't been added yet. Your details will be lost."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
