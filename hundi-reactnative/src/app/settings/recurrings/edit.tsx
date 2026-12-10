// src/app/settings/recurrings/edit.tsx
// Settings — Edit / Add Recurring. ONE parametrized screen mirroring the .pen
// se1D6 (income) / rN4Zb (expense) / gbwC9 (investment) — they're the same form,
// differing only by bucket, so this is a single screen keyed off the `bucket`
// param (same philosophy as the taxonomy template + nav-bar parametrization).
// `id` present → edit mode (seeded from the template, with a Delete button);
// absent → create mode.
//
// CRITICAL: this screen is PURE TEMPLATE CRUD. Saving writes ONLY the
// recurring_templates row (addRecurringTemplate / updateRecurringTemplate). It
// does NOT create a bucket_entry — the pending entry is spawned later by
// materializePendingRecurring on the scheduled day, and the user confirms it then
// via the existing pending-confirmation flow.
//
// FIELDS (mirror the .pen): TITLE, AMOUNT, CATEGORY chips (income→income source / expense→expense category / investment→investment type), PAID-WITH chips (expense only), REPEATS-ON day picker, "This is my salary" toggle (income only, F-89), Active toggle, NOTE.
// The CATEGORY is REQUIRED for every bucket (a category-less template spawns uncategorised rows that skew Home's TOP CATEGORY, F-13); payment + note are optional DEFAULTS.
// All are persisted on the template (columns added in migration 0007) and
// pre-filled onto the spawned pending entry. Same shared ChipGroup + Add sheets
// the entry forms use, via categoryConfig() in recurringBuckets.ts.

import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { AddCategorySheet } from '@/components/AddCategorySheet';
import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { DayOfMonthField } from '@/components/DayOfMonthField';
import { Dialog } from '@/components/Dialog';
import { DiscardDialog } from '@/components/DiscardDialog';
import { Switch } from '@/components/Switch';
import { TextField } from '@/components/TextField';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import {
  PAYMENT_SHEET,
  bucketMeta,
  categoryConfig,
  type EditableRecurringBucket,
} from '@/core/recurringBuckets';
import {
  addRecurringTemplate,
  deleteRecurringTemplate,
  getPendingCountForTemplate,
  updateRecurringTemplate,
} from '@/db';
import { useCategories } from '@/state/useCategories';
import { useRecurringTemplates } from '@/state/useRecurringIncomeTotal';
import { spacing, typography, useTheme } from '@/theme';
import { getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput, paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';

const DEFAULT_DAY = 1; // sensible default scheduled day for a new template

export default function EditRecurring() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const params = useLocalSearchParams<{ bucket?: string; id?: string }>();
  const bucket = (params.bucket ?? 'income') as EditableRecurringBucket;
  const editId = params.id != null ? Number(params.id) : null;
  const isEdit = editId != null;
  const meta = bucketMeta(bucket, theme);
  const catCfg = categoryConfig(bucket);
  const isExpense = bucket === 'expense';

  // Live category + payment lists for the chip selectors (active-only, like the
  // entry forms).
  const categories = useCategories(catCfg.taxonomy);
  const paymentMethods = useCategories('payment_method');
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);

  // Seed editable state ONCE from the template (edit mode). We read the bucket's
  // templates reactively but only consume them to seed local state on first load.
  const templates = useRecurringTemplates(bucket);
  const existing = isEdit ? templates.find((t) => t.id === editId) ?? null : null;

  const [seeded, setSeeded] = useState(false);
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string | null>(null);
  const [scheduledDay, setScheduledDay] = useState(DEFAULT_DAY);
  const [isActive, setIsActive] = useState(true);
  const [isSalary, setIsSalary] = useState(false);
  const [note, setNote] = useState('');

  // One-shot seed when the template arrives (edit mode). The single
  // default_category column maps to investment_type for the investment bucket.
  if (isEdit && existing && !seeded) {
    setSeeded(true);
    setTitle(existing.description);
    setAmountText(paiseToMoneyInput(existing.defaultAmountPaise));
    setCategory((bucket === 'investment' ? existing.investmentType : existing.defaultCategory) ?? null);
    setPaymentMethod(existing.defaultPaymentMethod ?? null);
    setScheduledDay(existing.scheduledDay);
    setIsActive(existing.isActive);
    setIsSalary(existing.isSalary);
    setNote(existing.note ?? '');
  }

  // Only one template can be the salary, so switching it on here moves the marker off this one (named in the toggle's caption).
  const salaryHolder = bucket === 'income' ? templates.find((t) => t.isSalary && t.id !== editId) ?? null : null;

  const [showError, setShowError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  // Pendings this template still has, read when Delete is tapped: they survive the delete (F-57), so the dialog says so.
  const [deletePendingCount, setDeletePendingCount] = useState(0);

  const amountPaise = parseMoneyInput(amountText);
  const titleTrim = title.trim();
  const noteTrim = note.trim();
  // Title + amount + category, for EVERY bucket — a category-less template would
  // spawn uncategorised rows forever (breaks Home's TOP CATEGORY tile, F-13, and
  // income-source / investment-type breakdowns). addRecurringTemplate enforces
  // the same rule in the repository.
  const canSave = titleTrim.length > 0 && amountPaise != null && category != null;

  // The investment bucket persists its category through investment_type; the
  // others through default_category. Compute both for the write + dirty check.
  const investmentTypeOut = bucket === 'investment' ? category : null;
  const defaultCategoryOut = bucket === 'investment' ? null : category;
  const paymentOut = isExpense ? paymentMethod : null;
  const noteOut = noteTrim.length > 0 ? noteTrim : null;

  const existingCategory =
    existing != null ? (bucket === 'investment' ? existing.investmentType : existing.defaultCategory) ?? null : null;

  // Dirty tracking: create mode is dirty once anything is entered; edit mode is
  // dirty when a field diverges from the persisted template.
  const dirty = isEdit
    ? existing != null &&
      (titleTrim !== existing.description ||
        (amountPaise ?? 0) !== existing.defaultAmountPaise ||
        scheduledDay !== existing.scheduledDay ||
        isActive !== existing.isActive ||
        isSalary !== existing.isSalary ||
        (category ?? null) !== existingCategory ||
        (paymentOut ?? null) !== (existing.defaultPaymentMethod ?? null) ||
        (noteOut ?? null) !== (existing.note ?? null))
    : titleTrim.length > 0 || amountText.length > 0 || category != null || noteTrim.length > 0 || isSalary;

  const guard = useDiscardGuard(dirty);

  // Persist the template (create or update), then leave. No bucket_entry is
  // written — the materializer spawns the pending row on the scheduled day,
  // pre-filled with these defaults.
  const persist = () => {
    if (amountPaise == null) return; // canSave gates this; narrows the type
    if (isEdit && existing) {
      updateRecurringTemplate(existing.id, {
        description: titleTrim,
        defaultAmountPaise: amountPaise,
        scheduledDay,
        investmentType: investmentTypeOut,
        defaultCategory: defaultCategoryOut,
        defaultPaymentMethod: paymentOut,
        note: noteOut,
        isActive,
        isSalary,
      });
    } else {
      addRecurringTemplate({
        bucketType: bucket,
        description: titleTrim,
        defaultAmountPaise: amountPaise,
        scheduledDay,
        investmentType: investmentTypeOut,
        defaultCategory: defaultCategoryOut,
        defaultPaymentMethod: paymentOut,
        note: noteOut,
        isActive,
        isSalary,
      });
    }
    guard.allowLeave();
    router.back();
  };

  // Save: validate; edit mode opens the Q9IXaB confirm, create saves directly.
  const onSave = () => {
    if (!canSave) {
      setShowError(true);
      return;
    }
    if (isEdit) {
      setConfirmOpen(true);
    } else {
      persist();
    }
  };

  const onConfirmUpdate = () => {
    setConfirmOpen(false);
    persist();
  };

  const openDelete = () => {
    if (existing) setDeletePendingCount(getPendingCountForTemplate(existing.id));
    setDeleteOpen(true);
  };

  const onDelete = () => {
    if (!existing) return;
    setDeleteOpen(false);
    deleteRecurringTemplate(existing.id);
    guard.allowLeave();
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + title + Save primary. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar
          title={isEdit ? 'Edit recurring' : `New ${meta.pickerTitle.toLowerCase()}`}
          onBack={() => router.back()}
          primaryAction={{ label: 'Save', onPress: onSave }}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: spacing.s5 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <TextField
          label="TITLE"
          placeholder={
            bucket === 'investment'
              ? 'Name this investment or SIP'
              : isExpense
                ? 'Name this recurring expense'
                : 'Name this income source'
          }
          value={title}
          onChangeText={setTitle}
          maxLength={64}
          error={showError && titleTrim.length === 0 ? 'Give it a name' : undefined}
        />

        <TextField
          label="AMOUNT"
          prefix={getMoneyPrefix()}
          placeholder="Enter amount"
          value={amountText}
          // Live Indian-comma grouping + up to 2 decimals — the user sees "80,000.50" as they type.
          onChangeText={(text) => setAmountText((prev) => formatMoneyInput(text, prev))}
          keyboardType={MONEY_KEYBOARD}
          helper="Default amount added each month"
          error={showError && amountPaise == null ? 'Enter an amount above 0' : undefined}
        />

        {/* CATEGORY chips — required for every bucket (see canSave), so a tap
            only selects (no toggle-off back to "none"). */}
        <ChipGroup
          label={catCfg.label}
          options={categories}
          value={category}
          onPick={setCategory}
          addLabel={catCfg.addLabel}
          onAdd={() => setCategorySheetOpen(true)}
          error={showError && category == null ? 'Pick a category' : undefined}
        />

        {/* PAID WITH chips — expense only, optional default: tap a selected chip
            again to clear it (back to "pick at confirm"). */}
        {isExpense ? (
          <ChipGroup
            label="PAID WITH"
            options={paymentMethods}
            value={paymentMethod}
            onPick={(name) =>
              setPaymentMethod(paymentMethod?.toLowerCase() === name.toLowerCase() ? null : name)
            }
            addLabel="Add method"
            onAdd={() => setPaymentSheetOpen(true)}
          />
        ) : null}

        {/* REPEATS ON — day-of-month picker (new shared component). */}
        <DayOfMonthField value={scheduledDay} onChange={setScheduledDay} />

        {/* Salary marker (income only, F-89): the payday reminders follow the one template that has it. */}
        {bucket === 'income' ? (
          <ToggleRow
            title="This is my salary"
            caption={
              isSalary && salaryHolder
                ? `Moves the salary marker from ${salaryHolder.description}`
                : 'Your payday reminders follow this income'
            }
            value={isSalary}
            onValueChange={setIsSalary}
          />
        ) : null}

        {/* Active toggle — pause future occurrences without deleting. */}
        <ToggleRow
          title="Active"
          caption={`Turn off to pause future ${meta.activeNoun}`}
          value={isActive}
          onValueChange={setIsActive}
        />

        {/* NOTE — optional default note carried onto the spawned entry. */}
        <TextField
          label="NOTE (OPTIONAL)"
          placeholder="Add an optional note"
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={280}
        />

        {/* Delete (edit mode only) — danger button below the form. */}
        {isEdit ? (
          <Button label="Delete recurring" variant="danger" size="lg" onPress={openDelete} />
        ) : null}
      </ScrollView>

      {/* Add-category sheet — taxonomy per bucket. */}
      <AddCategorySheet
        visible={categorySheetOpen}
        onClose={() => setCategorySheetOpen(false)}
        taxonomy={catCfg.taxonomy}
        title={catCfg.sheetTitle}
        subtitle={catCfg.sheetSubtitle}
        namePlaceholder={catCfg.sheetPlaceholder}
        helperText={catCfg.sheetHelper}
        existing={categories}
        onSaved={(name) => setCategory(name)}
      />

      {/* Add-payment-method sheet — expense only. */}
      {isExpense ? (
        <AddCategorySheet
          visible={paymentSheetOpen}
          onClose={() => setPaymentSheetOpen(false)}
          taxonomy="payment_method"
          title={PAYMENT_SHEET.title}
          subtitle={PAYMENT_SHEET.subtitle}
          namePlaceholder={PAYMENT_SHEET.placeholder}
          helperText={PAYMENT_SHEET.helper}
          existing={paymentMethods}
          onSaved={(name) => setPaymentMethod(name)}
        />
      ) : null}

      {/* Q9IXaB — confirm update (edit mode). Applies from the next occurrence. */}
      <Dialog
        visible={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Update this recurring?"
        body="Your changes apply from the next occurrence. Already-confirmed entries stay unchanged."
        divider
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setConfirmOpen(false) },
          { label: 'Update', variant: 'primary', onPress: onConfirmUpdate },
        ]}
      />

      {/* Delete confirm. */}
      <Dialog
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this recurring?"
        body={deleteDialogBody(deletePendingCount)}
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
          { label: 'Delete', variant: 'danger', onPress: onDelete },
        ]}
      />

      {/* Discard warning on back with unsaved edits. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard changes?"
        body="Your recurring edits won't be saved."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </View>
  );
}

// A form row with a title, a caption under it and a trailing Switch.
function ToggleRow({ title, caption, value, onValueChange }: { title: string; caption: string; value: boolean; onValueChange: (value: boolean) => void }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3, paddingVertical: spacing.s2 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.body, { fontFamily: typography.label.fontFamily, color: theme.textPrimary }]}>{title}</Text>
        <Text style={[typography.caption, { color: theme.textSecondary }]}>{caption}</Text>
      </View>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  );
}

// Delete-dialog copy. Waiting confirmations are kept (F-57): they're real unconfirmed obligations, so the user resolves each one from Action Needed.
function deleteDialogBody(pendingCount: number): string {
  const base = "It won't be scheduled again. Already-confirmed entries stay in your ledger.";
  if (pendingCount === 0) return base;
  const waiting = pendingCount === 1 ? '1 confirmation that is still waiting stays' : `${pendingCount} confirmations that are still waiting stay`;
  return `${base} ${waiting} in Action Needed until you confirm or skip ${pendingCount === 1 ? 'it' : 'them'}.`;
}
