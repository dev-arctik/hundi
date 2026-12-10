// src/app/invest/add.tsx
// Investment — Add Manual Buy (10-investment.md §5, design frame l84MUT). Thin
// route shell around the shared ExpenseForm in Investment dress: INVESTMENT
// CATEGORY chips (taxonomy 'investment_type' + J0ltU quick-add sheet), NO
// payment method, "Recurring (SIP)" toggle. Submits a single confirmed −spend
// deploying ready cash; over-ready buys are ALLOWED with a warning helper (the
// doc never blocks deploys — negative Ready is valid, 10-investment.md §11).
// Dirty back-outs raise the shared discard warning.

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
import { addManualInvestment } from '@/db';
import { useBucketBalance } from '@/state/useBucketBalance';
import { spacing, useTheme } from '@/theme';
import { formatSignedRupees } from '@/util/money';
import { parseMoneyInput } from '@/util/moneyInput';

// J0ltU sheet copy.
const TYPE_SHEET_COPY = {
  title: 'Add investment category',
  subtitle: 'Create a custom investment category',
  namePlaceholder: 'Name the investment category',
  helperText: 'This category will be saved to your investment categories list, you can edit it from settings',
};

const INITIAL: ExpenseFormValues = {
  title: '',
  amountText: '',
  category: null, // the investment type
  paymentMethod: null, // unused — PAID WITH hidden
  date: new Date(),
  recurring: false,
  note: '',
};

export default function AddInvestment() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // Signed sum of confirmed investment rows = allocated − deployed = READY.
  const readyPaise = useBucketBalance('investment');

  const [values, setValues] = useState<ExpenseFormValues>(INITIAL);
  const [showError, setShowError] = useState(false);
  const onChange = (patch: Partial<ExpenseFormValues>) => setValues((v) => ({ ...v, ...patch }));

  const dirty =
    values.title !== INITIAL.title ||
    values.amountText !== INITIAL.amountText ||
    values.category !== INITIAL.category ||
    values.recurring !== INITIAL.recurring ||
    values.note !== INITIAL.note ||
    values.date.toDateString() !== INITIAL.date.toDateString();

  const guard = useDiscardGuard(dirty);

  const enteredPaise = parseMoneyInput(values.amountText);
  const amountPaise = enteredPaise ?? 0;
  const isValid = enteredPaise != null && values.category != null;
  // Warn (not block) past the ready cash — deploys record reality.
  const overReady = amountPaise > readyPaise;

  const onSubmit = () => {
    if (!isValid) {
      setShowError(true);
      return;
    }
    addManualInvestment({
      amountPaise,
      date: new Date(values.date.getFullYear(), values.date.getMonth(), values.date.getDate()).toISOString(),
      title: values.title.trim() || null,
      investmentType: values.category!,
      note: values.note.trim() || null,
      recurring: values.recurring,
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
        <AppBar title="New investment" onBack={() => router.back()} />
      </View>

      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        <ExpenseForm
          values={values}
          onChange={onChange}
          categoryTaxonomy="investment_type"
          categoryLabel="INVESTMENT CATEGORY"
          categorySheetCopy={TYPE_SHEET_COPY}
          titlePlaceholder="What did you invest in?"
          notePlaceholder="Add an optional note"
          dateLabel="DATE OF BUY"
          recurringLabel="Recurring (SIP)"
          showPaymentMethod={false}
          amountHelper={
            // Signed so an already-negative Ready never reads as spare cash.
            !overReady
              ? undefined
              : readyPaise < 0
                ? `Ready is already ${formatSignedRupees(readyPaise)} — this buy takes it further negative.`
                : `This exceeds your ready cash of ${formatSignedRupees(readyPaise)} — Ready will go negative.`
          }
          amountError={showError && enteredPaise == null ? 'Enter an amount above ₹0' : undefined}
          showErrors={showError}
          categoryRequiredText="Pick an investment category"
        />
        {/* Always tappable — an invalid tap explains itself via showErrors. */}
        <Button label="Add investment" variant="primary" size="lg" onPress={onSubmit} />
      </View>

      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard this investment?"
        body="This entry hasn't been added yet. Your details will be lost."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
