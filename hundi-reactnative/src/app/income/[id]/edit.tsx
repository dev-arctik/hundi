// src/app/income/[id]/edit.tsx
// Income — Edit (07-income.md §8 / design frame XWCYC). Same shared IncomeForm
// as Add, pre-filled from the entry; the appbar carries the Save action and a
// full-width danger "Delete income" sits at the bottom. Saving runs the LOCKED
// re-split: updateAutoSplitGroup atomically rewrites all 4 linked rows with the
// CURRENT split percentages. Turning the Recurring toggle OFF on a
// template-spawned entry first shows an informative pause dialog (Save also
// deactivates the template; re-enable later in Settings → Manage Recurrings).
// Backing out dirty raises the GVfNq discard warning (appbar + hardware back).

import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { DiscardDialog } from '@/components/DiscardDialog';
import { IncomeForm, type IncomeFormValues } from '@/components/IncomeForm';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import {
  addRecurringTemplate,
  deleteAutoSplitGroup,
  deleteEntryById,
  setRecurringActive,
  updateAutoSplitGroup,
} from '@/db';
import type { BucketEntry } from '@/db';
import { useIncomeEntry } from '@/state/useIncomeEntry';
import { spacing, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';
import { paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';

// Seed the controlled form from the stored entry (rupee text from paise).
function fromEntry(entry: BucketEntry): IncomeFormValues {
  return {
    title: entry.description ?? '',
    amountText: paiseToMoneyInput(entry.amountPaise),
    sourceType: entry.incomeSourceType,
    date: new Date(entry.date),
    recurring: entry.isRecurring,
    note: entry.note ?? '',
  };
}

export default function EditIncome() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const entryId = Number(params.id);

  const { entry, siblings } = useIncomeEntry(entryId);

  // Controlled form values, seeded ONCE when the live entry first arrives —
  // later live emits (e.g. from this screen's own save) must not clobber edits.
  const [values, setValues] = useState<IncomeFormValues | null>(null);
  const [initial, setInitial] = useState<IncomeFormValues | null>(null);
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
      values.sourceType !== initial.sourceType ||
      values.recurring !== initial.recurring ||
      values.note !== initial.note ||
      values.date.toDateString() !== initial.date.toDateString());

  const guard = useDiscardGuard(dirty);

  if (!entry || !values) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  const onChange = (patch: Partial<IncomeFormValues>) => setValues((v) => (v ? { ...v, ...patch } : v));

  const amountPaise = parseMoneyInput(values.amountText);
  const isValid = amountPaise != null && values.sourceType != null;

  // Turning Recurring OFF on a template-spawned entry pauses the template —
  // that needs the informative dialog before committing (product decision).
  const pausesTemplate =
    entry.isRecurring && entry.recurringTemplateId != null && !values.recurring;

  // The actual write — group re-split + template side-effects — then leave.
  const commit = () => {
    const dateISO = new Date(
      values.date.getFullYear(),
      values.date.getMonth(),
      values.date.getDate(),
    ).toISOString();
    const title = values.title.trim() || null;

    if (entry.transactionGroupId) {
      updateAutoSplitGroup({
        transactionGroupId: entry.transactionGroupId,
        newIncomeAmountPaise: amountPaise!,
        title,
        incomeSourceType: values.sourceType!,
        date: dateISO,
        note: values.note.trim() || null,
        isRecurring: values.recurring,
      });
    }
    // Legacy groupless rows fall back silently to no-op here; unreachable on the
    // standard path (every income write goes through addAutoSplit).

    if (pausesTemplate) {
      setRecurringActive(entry.recurringTemplateId!, false);
    } else if (!entry.isRecurring && values.recurring) {
      // Toggled ON for a one-off entry — start a monthly template on this
      // date's day (mirrors the Add form's recurring semantics).
      // Pass this income as the template's first occurrence so its own cycle never spawns a duplicate pending.
      addRecurringTemplate(
        {
          bucketType: 'income',
          defaultAmountPaise: amountPaise!,
          description: title ?? `${values.sourceType} income`,
          scheduledDay: values.date.getDate(),
          defaultCategory: values.sourceType, // future pendings inherit the source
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
    if (pausesTemplate) setPauseOpen(true); // informative dialog first
    else commit();
  };

  // eePLx from Edit — same cascade as Detail's delete; pop past Detail too.
  const onConfirmDelete = () => {
    setDeleteOpen(false);
    guard.allowLeave();
    if (entry.transactionGroupId) deleteAutoSplitGroup(entry.transactionGroupId);
    else deleteEntryById(entry.id);
    router.dismissTo('/income');
  };

  const deleteBody =
    `${entry.description ?? 'This income'} (${formatRupees(entry.amountPaise)}) will be permanently removed. ` +
    `Expense (${formatRupees(siblings.find((e) => e.bucketType === 'expense')?.amountPaise ?? 0)}), ` +
    `Savings (${formatRupees(siblings.find((e) => e.bucketType === 'savings')?.amountPaise ?? 0)}), and ` +
    `Investments (${formatRupees(siblings.find((e) => e.bucketType === 'investment')?.amountPaise ?? 0)}) ` +
    `will be recalibrated — the split amounts return to your bucket balances. This can't be undone.`;

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.s5 + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.s5}
    >
      {/* top-wrap — "Edit income" + back + enabled Save (the .pen l64AK bar). */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar
          title="Edit income"
          onBack={() => router.back()}
          primaryAction={{ label: 'Save', onPress: onSave }}
        />
      </View>

      <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
        <IncomeForm
          values={values}
          onChange={onChange}
          // The one place in the app where editing a single field cascades to 3
          // other entries — the helper must warn about the re-split (07 §8).
          amountHelper="Editing the amount will re-split this income across Expense, Savings, and Investments."
          amountError={showError && amountPaise == null ? 'Enter an amount above ₹0' : undefined}
          showErrors={showError}
        />
        {/* cta-wrap — danger "Delete income" (the .pen CrpOr mmDPy ref). */}
        <Button label="Delete income" variant="danger" size="md" onPress={() => setDeleteOpen(true)} />
      </View>

      {/* Recurring-OFF pause info — confirm before saving the deactivation. */}
      <Dialog
        visible={pauseOpen}
        onClose={() => setPauseOpen(false)}
        icon="pause_circle"
        title="Pause this recurring income?"
        body="Saving will pause this recurring template — future salaries won't be queued for confirmation. You can re-enable it anytime from Settings → Manage Recurrings."
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setPauseOpen(false) },
          { label: 'Pause & save', variant: 'primary', onPress: () => { setPauseOpen(false); commit(); } },
        ]}
      />

      {/* eePLx — delete confirm (cascade across all 4 linked rows). */}
      <Dialog
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this income?"
        body={deleteBody}
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
          { label: 'Delete', variant: 'danger', onPress: onConfirmDelete },
        ]}
      />

      {/* GVfNq — discard warning on back with unsaved edits. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard changes?"
        body="Your edits to this income won't be saved."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
