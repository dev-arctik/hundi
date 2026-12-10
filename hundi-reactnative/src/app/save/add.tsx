// src/app/save/add.tsx
// Savings — Add Withdrawal (09-savings.md §5, design frame CsIBb). Thin route
// shell around the shared ExpenseForm parametrized for Savings: REASON chips
// (taxonomy 'spend_reason' + kvMyn quick-add sheet), PAID WITH, no recurring
// row (withdrawals are always one-time). Submits a single confirmed −spend on
// the savings bucket. Over-balance withdrawals are ALLOWED (the doc's
// warn-not-block: a withdrawal records money already spent) with an inline
// warning. The CTA stays tappable: an incomplete submit shows a red reason under
// each missing field. Dirty back-outs raise the shared discard warning.

import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/Button';
import { DiscardDialog } from '@/components/DiscardDialog';
import { ExpenseForm, type ExpenseFormValues } from '@/components/ExpenseForm';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { addSavingsWithdrawal } from '@/db';
import { useBucketBalance } from '@/state/useBucketBalance';
import { spacing, useTheme } from '@/theme';
import { parseMoneyInput } from '@/util/moneyInput';
import { overBalanceHelper } from '@/util/overBalance';

// kvMyn sheet copy — app-UI wording per 09-savings.md §7.3.
const REASON_SHEET_COPY = {
  title: 'Add spend reason',
  subtitle: 'Create a custom reason for tracking emergency spends',
  namePlaceholder: 'Name the spend reason',
  nameLabel: 'REASON NAME',
  helperText: 'This reason will be saved to your spend reasons list, you can edit it from settings',
};

const INITIAL: ExpenseFormValues = {
  title: '',
  amountText: '',
  category: null, // the Spend Reason (stored in expense_category)
  paymentMethod: null,
  date: new Date(),
  recurring: false, // unused — recurring row hidden for savings
  note: '',
};

export default function AddWithdrawal() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const savingsBalance = useBucketBalance('savings');

  const [values, setValues] = useState<ExpenseFormValues>(INITIAL);
  const [showError, setShowError] = useState(false);
  const onChange = (patch: Partial<ExpenseFormValues>) => setValues((v) => ({ ...v, ...patch }));

  const dirty =
    values.title !== INITIAL.title ||
    values.amountText !== INITIAL.amountText ||
    values.category !== INITIAL.category ||
    values.paymentMethod !== INITIAL.paymentMethod ||
    values.note !== INITIAL.note ||
    values.date.toDateString() !== INITIAL.date.toDateString();

  const guard = useDiscardGuard(dirty);

  const enteredPaise = parseMoneyInput(values.amountText);
  const amountPaise = enteredPaise ?? 0;
  const isValid = enteredPaise != null && values.category != null && values.paymentMethod != null;

  const onSubmit = () => {
    if (!isValid) {
      setShowError(true);
      return;
    }
    addSavingsWithdrawal({
      amountPaise,
      date: new Date(values.date.getFullYear(), values.date.getMonth(), values.date.getDate()).toISOString(),
      title: values.title.trim() || null,
      spendReason: values.category!,
      paymentMethod: values.paymentMethod!,
      note: values.note.trim() || null,
    });
    guard.allowLeave();
    router.back();
  };

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.s5 + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.s5}
    >
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="New savings spend" onBack={() => router.back()} />
      </View>

      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        <ExpenseForm
          values={values}
          onChange={onChange}
          categoryTaxonomy="spend_reason"
          categoryLabel="REASON"
          categoryAddLabel="Add reason"
          categorySheetCopy={REASON_SHEET_COPY}
          titlePlaceholder="What was this spend for?"
          notePlaceholder="Add an optional note"
          dateLabel="DATE OF SPEND"
          showRecurring={false}
          // Warn (not block) past the balance — negative savings is a valid
          // accounting artifact (09-savings.md §10 edge case 1).
          amountHelper={overBalanceHelper('Savings', amountPaise, savingsBalance)}
          amountError={showError && enteredPaise == null ? 'Enter an amount above ₹0' : undefined}
          showErrors={showError}
          categoryRequiredText="Pick a reason"
        />
        {/* Always tappable — an invalid tap explains itself via showErrors. */}
        <Button label="Add savings spend" variant="primary" size="lg" onPress={onSubmit} />
      </View>

      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard this spend?"
        body="This entry hasn't been added yet. Your details will be lost."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
