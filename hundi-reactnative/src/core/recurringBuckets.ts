// src/core/recurringBuckets.ts
// Shared metadata for the four recurring bucket types — mirrors the .pen MdpFU
// group labels + n0Ag4e picker rows. ONE source of truth for the list groups,
// the New Recurring picker, and the parametrized edit screen (label / icon /
// brand color / picker copy / active-toggle helper), so they never drift.
//
// Colors are CONSTANT brand hues (the .pen uses $accent / $red-top / $indigo-top
// / $amber-top — not the theme-flipping tokens) so the bucket identity reads the
// same in both modes. We pull them off ThemeColors.accent + brandGradients for
// the constant stops.

import type { Taxonomy } from '@/db';
import { brandGradients, type ThemeColors } from '@/theme';

export const RECURRING_BUCKETS = ['income', 'expense', 'investment', 'piggy'] as const;
export type RecurringBucketKey = (typeof RECURRING_BUCKETS)[number];

// Income / expense / investment are editable template CRUD on the Manage
// Recurrings screen; piggy is read-only there (owned by the Piggy feature).
export type EditableRecurringBucket = 'income' | 'expense' | 'investment';
export const EDITABLE_RECURRING_BUCKETS: EditableRecurringBucket[] = ['income', 'expense', 'investment'];

type BucketMeta = {
  /** Uppercase group label (.pen MdpFU): "INCOME", "EXPENSES", … */
  label: string;
  /** Material Symbols Rounded leading glyph. */
  icon: string;
  /** Constant brand hue for the row icon + amount. */
  color: string;
  /** New Recurring picker row title (n0Ag4e). */
  pickerTitle: string;
  /** New Recurring picker row hint (n0Ag4e). */
  pickerHint: string;
  /** Singular noun for the edit screen's active-toggle helper ("recurring income"). */
  activeNoun: string;
};

// Resolve the bucket's display metadata. `theme.accent` is the income/brand hue;
// the rest are constant brand stops from brandGradients.
export function bucketMeta(bucket: RecurringBucketKey, theme: ThemeColors): BucketMeta {
  switch (bucket) {
    case 'income':
      return {
        label: 'INCOME',
        icon: 'payments',
        color: theme.accent,
        pickerTitle: 'Income',
        pickerHint: 'Salary, freelance, rental…',
        activeNoun: 'recurring income',
      };
    case 'expense':
      return {
        label: 'EXPENSES',
        icon: 'receipt_long',
        color: brandGradients.red[0], // $red-top #EF4444
        pickerTitle: 'Expense',
        pickerHint: 'Rent, bills, subscriptions…',
        activeNoun: 'recurring expenses',
      };
    case 'investment':
      return {
        label: 'INVESTMENTS',
        icon: 'trending_up',
        color: brandGradients.indigo[0], // $indigo-top #6366F1
        pickerTitle: 'Investment',
        pickerHint: 'SIPs, recurring buys…',
        activeNoun: 'recurring SIPs',
      };
    case 'piggy':
      return {
        label: 'PIGGY BANKS',
        icon: 'savings',
        color: brandGradients.amber[0], // $amber-top #F59E0B
        pickerTitle: 'Piggy',
        pickerHint: 'Auto-contributions to a goal…',
        activeNoun: 'piggy contributions',
      };
  }
}

// Per-bucket category config for the Edit Recurring screen AND the confirm
// popup's legacy category prompt (ConfirmModal askCategory). The single
// `default_category` column maps to a different taxonomy per bucket (income →
// income source, expense → expense category, investment → investment type); the
// chip label + Add-sheet copy follow the same taxonomy. `payment` is set only for
// expense (the .pen rN4Zb PAID WITH group). Mirrors the entry forms' selectors.
export type RecurringCategoryConfig = {
  /** Which categories taxonomy the chip list reads (and the Add sheet writes). */
  taxonomy: Taxonomy;
  /** Uppercase chip-group label (.pen). */
  label: string;
  /** Add-chip + Add-sheet copy. */
  addLabel: string;
  sheetTitle: string;
  sheetSubtitle: string;
  sheetPlaceholder: string;
  sheetHelper: string;
  /** Whether this bucket also shows a PAID WITH (payment_method) group. */
  payment: boolean;
};

export function categoryConfig(bucket: EditableRecurringBucket): RecurringCategoryConfig {
  switch (bucket) {
    case 'income':
      return {
        taxonomy: 'income',
        label: 'CATEGORY',
        addLabel: 'Add category',
        sheetTitle: 'Add income source',
        sheetSubtitle: 'Create a custom source for tracking income',
        sheetPlaceholder: 'Name your income source',
        sheetHelper: 'This source will be saved to your income list, you can edit it from settings',
        payment: false,
      };
    case 'expense':
      return {
        taxonomy: 'expense',
        label: 'EXPENSE CATEGORY',
        addLabel: 'Add category',
        sheetTitle: 'Add expense category',
        sheetSubtitle: 'Create a custom bucket for tracking spend',
        sheetPlaceholder: 'Name your expense category',
        sheetHelper: 'This category will be saved to your expense list, you can edit it from settings',
        payment: true,
      };
    case 'investment':
      return {
        taxonomy: 'investment_type',
        label: 'INVESTMENT CATEGORY',
        addLabel: 'Add category',
        sheetTitle: 'Add investment type',
        sheetSubtitle: 'Create a new asset class to track',
        sheetPlaceholder: 'Name the investment type',
        sheetHelper: 'This type will be saved to your investment list, you can edit it from settings',
        payment: false,
      };
  }
}

// The bucket a confirm popup must ASK a category for — set only when a
// categorised recurring row (income / expense / investment) has none yet (legacy
// templates saved before categories were required); undefined otherwise, incl.
// piggy rows, which never carry a category. Pass the ROW's category (entryCategory
// from '@/db'), or the template's (templateCategory) for early confirms.
export function uncategorisedBucket(
  bucketType: string,
  category: string | null,
): EditableRecurringBucket | undefined {
  if (category != null) return undefined;
  return (EDITABLE_RECURRING_BUCKETS as string[]).includes(bucketType)
    ? (bucketType as EditableRecurringBucket)
    : undefined;
}

// Add Payment-Method sheet copy (shared — expense only).
export const PAYMENT_SHEET = {
  title: 'Add payment method',
  subtitle: 'Track which account or card you paid from',
  placeholder: 'Name the payment method',
  helper: 'This method will be saved to your payment list, you can edit it from settings',
};
