// src/app/save/[id]/edit.tsx
// Savings — Edit Spend (09-savings.md §6, design frame YV71V). Shared
// ExpenseForm in Savings dress (REASON taxonomy, no recurring row), pre-filled
// from the entry; appbar Save + danger "Delete spend". Allocation rows render
// the restricted variant (amount locked, reason/payment hidden, no delete).
// updateExpenseEntry is bucket-agnostic (patches by id), so Savings reuses it.
// Dirty back-outs raise the shared discard warning.

import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { DiscardDialog } from '@/components/DiscardDialog';
import { ExpenseForm, type ExpenseFormValues } from '@/components/ExpenseForm';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { deleteEntryById, updateExpenseEntry } from '@/db';
import type { BucketEntry } from '@/db';
import { useExpenseEntry } from '@/state/useExpenseEntry';
import { spacing, useTheme } from '@/theme';
import { entryDetailPath } from '@/util/entryRow';
import { formatRupees } from '@/util/money';
import { paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';

// kvMyn sheet copy — shared with /save/add.
const REASON_SHEET_COPY = {
  title: 'Add spend reason',
  subtitle: 'Create a custom reason for tracking emergency spends',
  namePlaceholder: 'Name the spend reason',
  nameLabel: 'REASON NAME',
  helperText: 'This reason will be saved to your spend reasons list, you can edit it from settings',
};

function fromEntry(entry: BucketEntry): ExpenseFormValues {
  return {
    title: entry.description ?? '',
    amountText: paiseToMoneyInput(entry.amountPaise),
    category: entry.expenseCategory,
    paymentMethod: entry.paymentMethod,
    date: new Date(entry.date),
    recurring: false, // savings spends are never recurring
    note: entry.note ?? '',
  };
}

export default function EditWithdrawal() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const entryId = Number(params.id);

  const { entry } = useExpenseEntry(entryId);

  // Seed ONCE when the live entry first arrives (our own save must not clobber).
  const [values, setValues] = useState<ExpenseFormValues | null>(null);
  const [initial, setInitial] = useState<ExpenseFormValues | null>(null);
  if (entry && values === null) {
    const seeded = fromEntry(entry);
    setValues(seeded);
    setInitial(seeded);
  }

  const [showError, setShowError] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const dirty =
    values != null &&
    initial != null &&
    (values.title !== initial.title ||
      values.amountText !== initial.amountText ||
      values.category !== initial.category ||
      values.paymentMethod !== initial.paymentMethod ||
      values.note !== initial.note ||
      values.date.toDateString() !== initial.date.toDateString());

  const guard = useDiscardGuard(dirty);

  if (!entry || !values) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  // Transfer rows are never editable (the detail screen offers no Edit), so a deep link here bounces to the read-only detail.
  // That covers orphan transfers (locked by the repo, which throws on save) and intact pairs (a one-sided edit would break the pair).
  if (entry.kind === 'transfer') {
    return <Redirect href={entryDetailPath(entry) ?? '/home'} />;
  }

  const isAllocation = entry.kind === 'allocation';
  const onChange = (patch: Partial<ExpenseFormValues>) => setValues((v) => (v ? { ...v, ...patch } : v));

  const amountPaise = parseMoneyInput(values.amountText);
  const isValid = isAllocation
    ? true
    : amountPaise != null && values.category != null && values.paymentMethod != null;

  const onSave = () => {
    if (!isValid) {
      setShowError(true);
      return;
    }
    updateExpenseEntry({
      entryId: entry.id,
      ...(isAllocation ? {} : { amountPaise: amountPaise! }),
      title: values.title.trim() || null,
      ...(isAllocation ? {} : { expenseCategory: values.category!, paymentMethod: values.paymentMethod! }),
      date: new Date(values.date.getFullYear(), values.date.getMonth(), values.date.getDate()).toISOString(),
      note: values.note.trim() || null,
    });
    guard.allowLeave();
    router.back();
  };

  const onConfirmDelete = () => {
    setDeleteOpen(false);
    guard.allowLeave();
    deleteEntryById(entry.id);
    router.dismissTo('/save');
  };

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.s5 + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.s5}
    >
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar
          title="Edit spend"
          onBack={() => router.back()}
          primaryAction={{ label: 'Save', onPress: onSave }}
        />
      </View>

      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        {isAllocation ? (
          <Banner
            variant="info"
            title="Salary allocation entry"
            body="The amount cannot be edited here — only the date and description. To change it, edit the income entry."
          />
        ) : null}

        <ExpenseForm
          values={values}
          onChange={onChange}
          variant={isAllocation ? 'allocation' : 'spend'}
          categoryTaxonomy="spend_reason"
          categoryLabel="REASON"
          categoryAddLabel="Add reason"
          categorySheetCopy={REASON_SHEET_COPY}
          titlePlaceholder="What was this spend for?"
          notePlaceholder="Add an optional note"
          dateLabel="DATE OF SPEND"
          showRecurring={false}
          amountError={
            !isAllocation && showError && amountPaise == null ? 'Enter an amount above ₹0' : undefined
          }
          showErrors={showError}
          categoryRequiredText="Pick a reason"
        />

        {!isAllocation ? (
          <Button label="Delete spend" variant="danger" size="md" onPress={() => setDeleteOpen(true)} />
        ) : null}
      </View>

      {/* bkBfz — delete confirm (single withdrawal row). */}
      <Dialog
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this withdrawal?"
        body={`${entry.description ?? 'This withdrawal'} (${formatRupees(entry.amountPaise)}) will be permanently removed. Your Savings bucket will be recalibrated — ${formatRupees(entry.amountPaise)} returns to your balance. This can't be undone.`}
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
          { label: 'Delete', variant: 'danger', onPress: onConfirmDelete },
        ]}
      />

      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard changes?"
        body="Your edits to this spend won't be saved."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
