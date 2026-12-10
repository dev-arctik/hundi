// src/app/spend/[id]/edit.tsx
// Expense — Edit (08-expense.md §7, design frame VgDbp). Shared ExpenseForm
// pre-filled from the entry; Save lives in the appbar, a danger "Delete
// expense" closes the form. Allocation rows render the RESTRICTED variant:
// amount locked (owned by the income split), category/payment hidden, no
// delete — only title / date / note save. Turning Recurring OFF on a
// template-spawned spend shows the pause-info dialog first (same convention as
// Income); ON for a one-off creates a monthly template (carrying the category +
// payment). A failed Save reveals a red reason under each missing field; raising
// the amount past the Expense balance WARNS (never blocks). Dirty back-outs
// raise the shared discard warning (appbar + hardware back).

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
import {
  addRecurringTemplate,
  deleteEntryById,
  setRecurringActive,
  updateExpenseEntry,
} from '@/db';
import type { BucketEntry } from '@/db';
import { useBucketBalance } from '@/state/useBucketBalance';
import { useExpenseEntry } from '@/state/useExpenseEntry';
import { spacing, useTheme } from '@/theme';
import { entryDetailPath } from '@/util/entryRow';
import { formatRupees } from '@/util/money';
import { paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';
import { overBalanceHelper } from '@/util/overBalance';

function fromEntry(entry: BucketEntry): ExpenseFormValues {
  return {
    title: entry.description ?? '',
    amountText: paiseToMoneyInput(entry.amountPaise),
    category: entry.expenseCategory,
    paymentMethod: entry.paymentMethod,
    date: new Date(entry.date),
    recurring: entry.isRecurring,
    note: entry.note ?? '',
  };
}

export default function EditExpense() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const entryId = Number(params.id);

  const { entry } = useExpenseEntry(entryId);
  // Live Expense balance — already includes this entry's ORIGINAL amount.
  const expenseBalance = useBucketBalance('expense');

  // Seed ONCE when the live entry first arrives — our own save's re-emit must
  // not clobber in-progress edits.
  const [values, setValues] = useState<ExpenseFormValues | null>(null);
  const [initial, setInitial] = useState<ExpenseFormValues | null>(null);
  if (entry && values === null) {
    const seeded = fromEntry(entry);
    setValues(seeded);
    setInitial(seeded);
  }

  const [showError, setShowError] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);

  const dirty =
    values != null &&
    initial != null &&
    (values.title !== initial.title ||
      values.amountText !== initial.amountText ||
      values.category !== initial.category ||
      values.paymentMethod !== initial.paymentMethod ||
      values.recurring !== initial.recurring ||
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
  // Allocation mode never validates amount/category/payment (locked or hidden).
  const isValid = isAllocation
    ? true
    : amountPaise != null && values.category != null && values.paymentMethod != null;

  const pausesTemplate =
    entry.isRecurring && entry.recurringTemplateId != null && !values.recurring;

  // Only the INCREASE over the original spend is new money leaving the bucket
  // (the balance already reflects the original), so warn on that delta.
  const extraSpendPaise =
    entry.kind === 'spend' && amountPaise != null ? amountPaise - Math.abs(entry.amountPaise) : 0;

  const commit = () => {
    const dateISO = new Date(
      values.date.getFullYear(),
      values.date.getMonth(),
      values.date.getDate(),
    ).toISOString();
    const title = values.title.trim() || null;

    updateExpenseEntry({
      entryId: entry.id,
      // Allocation amounts are owned by the income split — never written here.
      ...(isAllocation ? {} : { amountPaise: amountPaise! }),
      title,
      ...(isAllocation ? {} : { expenseCategory: values.category!, paymentMethod: values.paymentMethod! }),
      date: dateISO,
      note: values.note.trim() || null,
      ...(isAllocation ? {} : { isRecurring: values.recurring }),
    });

    if (pausesTemplate) {
      setRecurringActive(entry.recurringTemplateId!, false);
    } else if (!isAllocation && !entry.isRecurring && values.recurring) {
      // Toggled ON for a one-off spend — start a monthly template on this day.
      // Pass this spend as the template's first occurrence so its own cycle never spawns a duplicate pending.
      addRecurringTemplate(
        {
          bucketType: 'expense',
          defaultAmountPaise: amountPaise!,
          description: title ?? `${values.category} spend`,
          scheduledDay: values.date.getDate(),
          // Future pendings inherit the category + payment (never uncategorised).
          defaultCategory: values.category,
          defaultPaymentMethod: values.paymentMethod,
        },
        entry.id,
      );
    }

    guard.allowLeave();
    router.back();
  };

  const onSave = () => {
    if (!isValid) {
      setShowError(true);
      return;
    }
    if (pausesTemplate) setPauseOpen(true);
    else commit();
  };

  const onConfirmDelete = () => {
    setDeleteOpen(false);
    guard.allowLeave();
    deleteEntryById(entry.id);
    router.dismissTo('/spend');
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
          title="Edit expense"
          onBack={() => router.back()}
          primaryAction={{ label: 'Save', onPress: onSave }}
        />
      </View>

      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        {/* Allocation rows: explain the locked amount up front. */}
        {isAllocation ? (
          <Banner
            variant="info"
            title="Set by your income split"
            body="This amount is set by your income split. To change it, edit the income entry."
          />
        ) : null}
        {/* Recurring-spawned spends: edits touch this occurrence only. */}
        {!isAllocation && entry.isRecurring ? (
          <Banner
            variant="info"
            icon="event_repeat"
            title="Recurring entry"
            body="Editing affects only this occurrence — your recurring schedule is unchanged."
          />
        ) : null}

        <ExpenseForm
          values={values}
          onChange={onChange}
          variant={isAllocation ? 'allocation' : 'spend'}
          amountHelper={overBalanceHelper('Expense', extraSpendPaise, expenseBalance)}
          amountError={
            !isAllocation && showError && amountPaise == null ? 'Enter an amount above ₹0' : undefined
          }
          showErrors={showError}
        />

        {!isAllocation ? (
          <Button label="Delete expense" variant="danger" size="md" onPress={() => setDeleteOpen(true)} />
        ) : null}
      </View>

      {/* Recurring-OFF pause info — confirm before saving the deactivation. */}
      <Dialog
        visible={pauseOpen}
        onClose={() => setPauseOpen(false)}
        icon="pause_circle"
        title="Pause this recurring expense?"
        body="Saving will pause this recurring template — future occurrences won't be queued for confirmation. You can re-enable it anytime from Settings → Manage Recurrings."
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setPauseOpen(false) },
          { label: 'Pause & save', variant: 'primary', onPress: () => { setPauseOpen(false); commit(); } },
        ]}
      />

      {/* K0SI6 — delete confirm (single spend row). */}
      <Dialog
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this expense?"
        body={`${entry.description ?? 'This expense'} (${formatRupees(entry.amountPaise)}) will be permanently removed. Your expense bucket will be recalibrated — ${formatRupees(entry.amountPaise)} returns to available. This can't be undone.`}
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
          { label: 'Delete', variant: 'danger', onPress: onConfirmDelete },
        ]}
      />

      {/* Discard warning on back with unsaved edits. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard changes?"
        body="Your edits to this expense won't be saved."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
