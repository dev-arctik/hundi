// src/app/spend/add.tsx
// Expense — Add Manual Expense (08-expense.md §6, design frame wcHGn). Thin
// route shell around the shared ExpenseForm: contextual app bar, keyboard-aware
// scroll, the "Add expense" CTA, and the commit handler. Submitting calls
// addManualExpense (confirmed negative spend row; + a monthly template when
// Recurring is on). The CTA stays TAPPABLE: an incomplete submit reveals a red
// reason under each missing field (amount / category / payment). Over-balance
// spends WARN via the amount helper but are never blocked (Expense may go
// negative). Backing out dirty raises the shared discard warning (appbar back
// AND hardware back, via useDiscardGuard).

import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/Button';
import { DiscardDialog } from '@/components/DiscardDialog';
import { ExpenseForm, type ExpenseFormValues } from '@/components/ExpenseForm';
import { parseMoneyInput } from '@/util/moneyInput';
import { overBalanceHelper } from '@/util/overBalance';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { addManualExpense } from '@/db';
import { useBucketBalance } from '@/state/useBucketBalance';
import { spacing, useTheme } from '@/theme';

// Fresh-form baseline — also the dirty-tracking reference. Category/payment
// start unselected (both are REQUIRED; the CTA enforces it).
const INITIAL: ExpenseFormValues = {
  title: '',
  amountText: '',
  category: null,
  paymentMethod: null,
  date: new Date(),
  recurring: false,
  note: '',
};

export default function AddExpense() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const expenseBalance = useBucketBalance('expense');

  const [values, setValues] = useState<ExpenseFormValues>(INITIAL);
  const [showError, setShowError] = useState(false);
  const onChange = (patch: Partial<ExpenseFormValues>) => setValues((v) => ({ ...v, ...patch }));

  const dirty =
    values.title !== INITIAL.title ||
    values.amountText !== INITIAL.amountText ||
    values.category !== INITIAL.category ||
    values.paymentMethod !== INITIAL.paymentMethod ||
    values.recurring !== INITIAL.recurring ||
    values.note !== INITIAL.note ||
    values.date.toDateString() !== INITIAL.date.toDateString();

  const guard = useDiscardGuard(dirty);

  const amountPaise = parseMoneyInput(values.amountText);
  const isValid = amountPaise != null && values.category != null && values.paymentMethod != null;

  const onSubmit = () => {
    if (!isValid) {
      setShowError(true);
      return;
    }
    addManualExpense({
      amountPaise,
      date: new Date(values.date.getFullYear(), values.date.getMonth(), values.date.getDate()).toISOString(),
      title: values.title.trim() || null,
      expenseCategory: values.category!,
      paymentMethod: values.paymentMethod!,
      note: values.note.trim() || null,
      recurring: values.recurring,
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
      {/* top-wrap — "New expense", bar Save hidden (the bottom CTA commits). */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="New expense" onBack={() => router.back()} />
      </View>

      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        <ExpenseForm
          values={values}
          onChange={onChange}
          amountHelper={overBalanceHelper('Expense', amountPaise ?? 0, expenseBalance)}
          amountError={showError && amountPaise == null ? 'Enter an amount above ₹0' : undefined}
          showErrors={showError}
        />
        {/* Always tappable — an invalid tap explains itself via showErrors. */}
        <Button label="Add expense" variant="primary" size="lg" onPress={onSubmit} />
      </View>

      {/* Discard warning on back with an unsaved new entry. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard this expense?"
        body="This entry hasn't been added yet. Your details will be lost."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
