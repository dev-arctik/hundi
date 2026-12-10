// src/components/ExpenseForm.tsx
// Shared field set for the spend-style entry screens — Expense Add/Edit (design
// frames wcHGn / VgDbp) AND Savings Add Withdrawal / Edit Spend (CsIBb / YV71V),
// which are the same skeleton with a different category taxonomy and no
// recurring row. Mirrors IncomeForm's controlled pattern with TWO taxonomy chip
// groups (category/reason + PAID WITH), each opening the generic
// AddCategorySheet. The per-feature differences are PROPS (taxonomy, labels,
// sheet copy, showRecurring) — one component, not two files.
// variant='allocation' renders the restricted edit for auto-split allocation
// rows (08-expense.md §7): amount locked + category/payment hidden — only
// title / date / note are editable; the route shows the explainer banner.
// `showErrors` reveals a red caption under each required group left empty.

import { useState } from 'react';
import { Text, View } from 'react-native';

import type { Taxonomy } from '@/db';
import { spacing, typography, useTheme } from '@/theme';
import { getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput } from '@/util/moneyInput';
import { useCategories } from '@/state/useCategories';

import { AddCategorySheet } from './AddCategorySheet';
import { ChipGroup } from './ChipGroup';
import { DateField } from './DateField';
import { Switch } from './Switch';
import { TextField } from './TextField';

export type ExpenseFormValues = {
  title: string;
  amountText: string; // grouped rupee text with up to 2 decimals; routes parse it to paise
  category: string | null; // categories.name (taxonomy='expense')
  paymentMethod: string | null; // categories.name (taxonomy='payment_method')
  date: Date;
  recurring: boolean;
  note: string;
};

// Copy bundle for the category quick-add sheet (taxonomy-specific).
type CategorySheetCopy = {
  title: string;
  subtitle: string;
  namePlaceholder: string;
  nameLabel?: string;
  helperText: string;
};

type ExpenseFormProps = {
  values: ExpenseFormValues;
  onChange: (patch: Partial<ExpenseFormValues>) => void;
  /** 'spend' = full form; 'allocation' = locked amount, no category/payment. */
  variant?: 'spend' | 'allocation';
  amountHelper?: string;
  amountError?: string;
  /** Which taxonomy backs the category chips. Default 'expense'. */
  categoryTaxonomy?: Taxonomy;
  /** Overline above the category chips. Default "EXPENSE CATEGORY". */
  categoryLabel?: string;
  /** "+ Add" chip label for the category group. Default "Add category". */
  categoryAddLabel?: string;
  /** Quick-add sheet copy for the category taxonomy (defaults to expense). */
  categorySheetCopy?: CategorySheetCopy;
  /** Field placeholders (instructional copy — differs per feature). */
  titlePlaceholder?: string;
  notePlaceholder?: string;
  /** Date field label. Default "DATE OF EXPENSE". */
  dateLabel?: string;
  /** Savings spends are always one-time — hide the recurring row. Default true. */
  showRecurring?: boolean;
  /** Recurring row title. Default "Recurring" (Investment uses "Recurring (SIP)"). */
  recurringLabel?: string;
  /** Investment buys have no payment method — hide the PAID WITH group. Default true. */
  showPaymentMethod?: boolean;
  /**
   * Reveal the red "Pick …" caption under each REQUIRED chip group still empty
   * (set by the route on a failed submit — the CTA stays tappable so the user
   * always learns why nothing happened).
   */
  showErrors?: boolean;
  /** Caption under an empty category group. Default "Pick a category". */
  categoryRequiredText?: string;
};

const EXPENSE_SHEET_COPY: CategorySheetCopy = {
  title: 'Add expense category',
  subtitle: 'Create a custom bucket for tracking spend',
  namePlaceholder: 'Name your expense category',
  helperText: 'This category will be saved to your expense list, you can edit it from settings',
};

export function ExpenseForm({
  values,
  onChange,
  variant = 'spend',
  amountHelper,
  amountError,
  categoryTaxonomy = 'expense',
  categoryLabel = 'EXPENSE CATEGORY',
  categoryAddLabel = 'Add category',
  categorySheetCopy = EXPENSE_SHEET_COPY,
  titlePlaceholder = 'What did you spend on?',
  notePlaceholder = 'Add an optional note',
  dateLabel = 'DATE OF EXPENSE',
  showRecurring = true,
  recurringLabel = 'Recurring',
  showPaymentMethod = true,
  showErrors = false,
  categoryRequiredText = 'Pick a category',
}: ExpenseFormProps) {
  const theme = useTheme();
  const expenseCategories = useCategories(categoryTaxonomy);
  const paymentMethods = useCategories('payment_method');
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);

  const isAllocation = variant === 'allocation';

  return (
    <View style={{ gap: spacing.s5 }}>
      <TextField
        label="TITLE"
        placeholder={titlePlaceholder}
        value={values.title}
        onChangeText={(title) => onChange({ title })}
        maxLength={64}
      />

      <TextField
        label="AMOUNT"
        prefix={getMoneyPrefix()}
        placeholder="Enter amount"
        value={values.amountText}
        // Live Indian-comma grouping + up to 2 decimals — the user sees "80,000.50" as they type.
        onChangeText={(amountText) => onChange({ amountText: formatMoneyInput(amountText, values.amountText) })}
        keyboardType={MONEY_KEYBOARD}
        helper={amountHelper}
        error={amountError}
        // Allocation rows: the amount is owned by the income split — locked.
        state={isAllocation ? 'disabled' : undefined}
      />

      {/* Category + payment groups exist only on real spends — allocation rows
          carry neither. */}
      {!isAllocation ? (
        <>
          <ChipGroup
            label={categoryLabel}
            options={expenseCategories}
            value={values.category}
            onPick={(category) => onChange({ category })}
            onAdd={() => setCategorySheetOpen(true)}
            addLabel={categoryAddLabel}
            error={showErrors && values.category == null ? categoryRequiredText : undefined}
          />
          {showPaymentMethod ? (
            <ChipGroup
              label="PAID WITH"
              options={paymentMethods}
              value={values.paymentMethod}
              onPick={(paymentMethod) => onChange({ paymentMethod })}
              onAdd={() => setPaymentSheetOpen(true)}
              addLabel="Add method"
              error={showErrors && values.paymentMethod == null ? 'Pick a payment method' : undefined}
            />
          ) : null}
        </>
      ) : null}

      <DateField label={dateLabel} value={values.date} onChange={(date) => onChange({ date })} />

      {/* recurring-row — only meaningful on spends (hidden entirely for
          Savings: withdrawals are always one-time, 09-savings.md §10.5). */}
      {!isAllocation && showRecurring ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3, paddingVertical: spacing.s2 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typography.body, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
              {recurringLabel}
            </Text>
            <Text style={[typography.caption, { color: theme.textSecondary }]}>
              Repeats every month on this date
            </Text>
          </View>
          <Switch value={values.recurring} onValueChange={(recurring) => onChange({ recurring })} />
        </View>
      ) : null}

      <TextField
        label="NOTE (OPTIONAL)"
        placeholder={notePlaceholder}
        value={values.note}
        onChangeText={(note) => onChange({ note })}
        multiline
      />

      {/* S6RjE / kvMyn — category (or reason) quick-add for the active taxonomy. */}
      <AddCategorySheet
        visible={categorySheetOpen}
        onClose={() => setCategorySheetOpen(false)}
        taxonomy={categoryTaxonomy}
        title={categorySheetCopy.title}
        subtitle={categorySheetCopy.subtitle}
        namePlaceholder={categorySheetCopy.namePlaceholder}
        nameLabel={categorySheetCopy.nameLabel}
        helperText={categorySheetCopy.helperText}
        existing={expenseCategories}
        onSaved={(name) => onChange({ category: name })}
      />
      {/* u1KM0 — payment method quick-add. */}
      <AddCategorySheet
        visible={paymentSheetOpen}
        onClose={() => setPaymentSheetOpen(false)}
        taxonomy="payment_method"
        title="Add payment method"
        subtitle="Track which account or card you paid from"
        namePlaceholder="Name the payment method"
        helperText="This method will be saved to your payment list, you can edit it from settings"
        existing={paymentMethods}
        onSaved={(name) => onChange({ paymentMethod: name })}
      />
    </View>
  );
}
