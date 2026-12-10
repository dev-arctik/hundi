// src/app/invest/[id]/edit.tsx
// Investment — Edit Buy (10-investment.md §7, design frame XDDUa). Shared
// ExpenseForm in Investment dress (type chips, no payment, "Recurring (SIP)"),
// pre-filled from the entry; appbar Save + danger "Delete investment".
// Allocation rows render the restricted variant (amount locked, types hidden,
// no delete). SIP toggle OFF on a template-spawned buy shows the pause-info
// dialog first; ON for a one-off creates a SIP template carrying the type.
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
import {
  addRecurringTemplate,
  deleteEntryById,
  setRecurringActive,
  updateExpenseEntry,
} from '@/db';
import type { BucketEntry } from '@/db';
import { useExpenseEntry } from '@/state/useExpenseEntry';
import { spacing, useTheme } from '@/theme';
import { entryDetailPath } from '@/util/entryRow';
import { formatRupees } from '@/util/money';
import { paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';

// J0ltU sheet copy — shared with /invest/add.
const TYPE_SHEET_COPY = {
  title: 'Add investment category',
  subtitle: 'Create a custom investment category',
  namePlaceholder: 'Name the investment category',
  helperText: 'This category will be saved to your investment categories list, you can edit it from settings',
};

function fromEntry(entry: BucketEntry): ExpenseFormValues {
  return {
    title: entry.description ?? '',
    amountText: paiseToMoneyInput(entry.amountPaise),
    category: entry.investmentType, // the type rides in the form's category slot
    paymentMethod: null,
    date: new Date(entry.date),
    recurring: entry.isRecurring,
    note: entry.note ?? '',
  };
}

export default function EditInvestment() {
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
  const [pauseOpen, setPauseOpen] = useState(false);

  const dirty =
    values != null &&
    initial != null &&
    (values.title !== initial.title ||
      values.amountText !== initial.amountText ||
      values.category !== initial.category ||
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
  const isValid = isAllocation ? true : amountPaise != null && values.category != null;

  const pausesTemplate =
    entry.isRecurring && entry.recurringTemplateId != null && !values.recurring;

  const commit = () => {
    const title = values.title.trim() || null;
    updateExpenseEntry({
      entryId: entry.id,
      ...(isAllocation ? {} : { amountPaise: amountPaise!, investmentType: values.category! }),
      title,
      date: new Date(values.date.getFullYear(), values.date.getMonth(), values.date.getDate()).toISOString(),
      note: values.note.trim() || null,
      ...(isAllocation ? {} : { isRecurring: values.recurring }),
    });

    if (pausesTemplate) {
      setRecurringActive(entry.recurringTemplateId!, false);
    } else if (!isAllocation && !entry.isRecurring && values.recurring) {
      // SIP toggled ON for a one-off buy — start a monthly template on this day.
      // Pass this buy as the template's first occurrence so its own cycle never spawns a duplicate pending.
      addRecurringTemplate(
        {
          bucketType: 'investment',
          defaultAmountPaise: amountPaise!,
          description: title ?? `${values.category} buy`,
          scheduledDay: values.date.getDate(),
          investmentType: values.category,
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
    router.dismissTo('/invest');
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
          title="Edit investment"
          onBack={() => router.back()}
          primaryAction={{ label: 'Save', onPress: onSave }}
        />
      </View>

      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        {isAllocation ? (
          <Banner
            variant="info"
            title="Income allocation entry"
            body="Only date and description can be edited here. To change the amount, edit the income entry."
          />
        ) : null}
        {!isAllocation && entry.isRecurring ? (
          <Banner
            variant="info"
            icon="event_repeat"
            title="SIP entry"
            body="Editing affects only this occurrence — your SIP schedule is unchanged."
          />
        ) : null}

        <ExpenseForm
          values={values}
          onChange={onChange}
          variant={isAllocation ? 'allocation' : 'spend'}
          categoryTaxonomy="investment_type"
          categoryLabel="INVESTMENT CATEGORY"
          categorySheetCopy={TYPE_SHEET_COPY}
          titlePlaceholder="What did you invest in?"
          notePlaceholder="Add an optional note"
          dateLabel="DATE OF BUY"
          recurringLabel="Recurring (SIP)"
          showPaymentMethod={false}
          amountError={
            !isAllocation && showError && amountPaise == null ? 'Enter an amount above ₹0' : undefined
          }
          showErrors={showError}
          categoryRequiredText="Pick an investment category"
        />

        {!isAllocation ? (
          <Button label="Delete investment" variant="danger" size="md" onPress={() => setDeleteOpen(true)} />
        ) : null}
      </View>

      {/* SIP-OFF pause info — confirm before saving the deactivation. */}
      <Dialog
        visible={pauseOpen}
        onClose={() => setPauseOpen(false)}
        icon="pause_circle"
        title="Pause this SIP?"
        body="Saving will pause this SIP template — future occurrences won't be queued for confirmation. You can re-enable it anytime from Settings → Manage Recurrings."
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setPauseOpen(false) },
          { label: 'Pause & save', variant: 'primary', onPress: () => { setPauseOpen(false); commit(); } },
        ]}
      />

      {/* Y1OYx — delete confirm (single buy row). */}
      <Dialog
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this investment?"
        body={`${entry.description ?? 'This investment'} (${formatRupees(entry.amountPaise)}) will be permanently removed. Your Investment bucket will be recalibrated — ${formatRupees(entry.amountPaise)} returns to your balance. This can't be undone.`}
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
          { label: 'Delete', variant: 'danger', onPress: onConfirmDelete },
        ]}
      />

      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard changes?"
        body="Your edits to this investment won't be saved."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
