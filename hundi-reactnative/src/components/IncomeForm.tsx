// src/components/IncomeForm.tsx
// Shared field set for the two income-entry screens — Add Manual Income (design
// frame dADrZ) and Edit Income (XWCYC). Both are the identical skeleton: TITLE →
// AMOUNT (₹ prefix) → CATEGORY chip selector (live `categories` rows + the
// "+ Add category" chip opening the shared AddCategorySheet) → DATE RECEIVED →
// Recurring switch row → NOTE (multiline). Fully CONTROLLED: the route owns the
// values (so the appbar Save / dirty-tracking / discard guards live there) and
// this component only renders + patches. The only per-screen differences are
// the amount helper/error copy, passed as props; `showErrors` reveals the
// required-category caption (the shared ChipGroup keeps archived values visible).

import { Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/theme';
import { getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput } from '@/util/moneyInput';
import { useCategories } from '@/state/useCategories';

import { AddCategorySheet } from './AddCategorySheet';
import { ChipGroup } from './ChipGroup';
import { DateField } from './DateField';
import { Switch } from './Switch';
import { TextField } from './TextField';
import { useState } from 'react';

// What the routes hold in state and persist on submit.
// Amount stays a grouped rupee STRING with up to 2 decimals (the field's raw text); routes parse it to paise.
export type IncomeFormValues = {
  title: string;
  amountText: string;
  /** Selected category name (categories.name), or null before first pick. */
  sourceType: string | null;
  date: Date;
  recurring: boolean;
  note: string;
};

type IncomeFormProps = {
  values: IncomeFormValues;
  /** Patch-style change handler — routes spread into their state. */
  onChange: (patch: Partial<IncomeFormValues>) => void;
  /** Helper under the amount field (Add: receipt note; Edit: re-split warning). */
  amountHelper?: string;
  /** Error line under the amount field (set by the route on failed submit). */
  amountError?: string;
  /** Reveal "Pick a category" under an empty category group (set on failed submit). */
  showErrors?: boolean;
};

export function IncomeForm({ values, onChange, amountHelper, amountError, showErrors = false }: IncomeFormProps) {
  const theme = useTheme();
  const incomeCategories = useCategories('income');
  // "+ Add category" sheet visibility (overlay, not a route).
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <View style={{ gap: spacing.s5 }}>
      <TextField
        label="TITLE"
        placeholder="What is this income?"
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
      />

      {/* category-group — overline + selection chips + the add chip (y7bOUS). */}
      <ChipGroup
        label="CATEGORY"
        options={incomeCategories}
        value={values.sourceType}
        onPick={(sourceType) => onChange({ sourceType })}
        onAdd={() => setSheetOpen(true)}
        error={showErrors && values.sourceType == null ? 'Pick a category' : undefined}
      />

      <DateField label="DATE RECEIVED" value={values.date} onChange={(date) => onChange({ date })} />

      {/* recurring-row — label column + switch (the .pen buzHl). */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.s3,
          paddingVertical: spacing.s2,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[typography.body, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
            Recurring
          </Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>
            Repeats every month on this date
          </Text>
        </View>
        <Switch value={values.recurring} onValueChange={(recurring) => onChange({ recurring })} />
      </View>

      <TextField
        label="NOTE (OPTIONAL)"
        placeholder="Add an optional note"
        value={values.note}
        onChangeText={(note) => onChange({ note })}
        multiline
      />

      {/* "+ Add category" sheet (ApSaa) — saving auto-selects the new chip. */}
      <AddCategorySheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        taxonomy="income"
        title="Add income category"
        subtitle="Create a custom source for tracking income"
        namePlaceholder="Name your income category"
        helperText="This category will be saved to your income list, you can edit the list from settings"
        existing={incomeCategories}
        onSaved={(name) => onChange({ sourceType: name })}
      />
    </View>
  );
}
