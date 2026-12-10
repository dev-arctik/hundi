// src/core/taxonomies.ts
// Shared metadata for the 5 editable taxonomies (Categories & Tags feature —
// .pen ylxaR hub + wld9g/mxwxE/o1fD9E generic template). ONE source of truth for
// the Settings hub rows, the Manage List header, and the Add/Edit forms — so all
// 5 taxonomies render from a single parametrized screen set (taxonomy param),
// never 5 copies. Reconciled with recurringBuckets.categoryConfig (which covers
// only the 3 recurring buckets, recurring-specific copy) — kept separate because
// this drives the dedicated management screens, not the inline chip add-sheet.

import type { Taxonomy } from '@/db';

export const TAXONOMIES: Taxonomy[] = [
  'income',
  'expense',
  'payment_method',
  'spend_reason',
  'investment_type',
];

// RENAME-CASCADE MAP (PROVISIONAL — see build-tracker F-22/F-23). Entries store
// their category as a display-name STRING (not an FK), so renaming a category
// must update every entry that stored the old name. Each taxonomy maps to the
// bucket_entries column that holds it + the bucket_type(s) that scope it — the
// scope is REQUIRED because two columns are shared across taxonomies:
//   • expense_category holds BOTH expense categories (bucket_type='expense')
//     AND savings spend_reasons (bucket_type='savings').
//   • payment_method appears on BOTH expense AND savings entries.
// Verified against schema.ts + addSavingsWithdrawal/addManualExpense.
export type EntryColumnMap = {
  /** bucket_entries text column that stores this taxonomy's name. */
  column: 'income_source_type' | 'expense_category' | 'payment_method' | 'investment_type';
  /** bucket_type(s) the rename cascade must scope to (avoids cross-taxonomy collisions). */
  bucketTypes: ('income' | 'expense' | 'savings' | 'investment')[];
};

type TaxonomyMeta = {
  /** Settings hub row title + Manage List app-bar title (.pen ylxaR / wld9g). */
  title: string;
  /** Manage List group label (.pen wld9g group-* overline). */
  groupLabel: string;
  /** Hub-row leading icon (.pen ylxaR). */
  hubIcon: string;
  /** Hub-row supporting copy (.pen ylxaR). */
  hubSupporting: string;
  /** Singular noun for the Add/Edit titles + name field ("category" / "source" / …). */
  noun: string;
  /** Add Entry app-bar title (.pen mxwxE). */
  addTitle: string;
  /** Edit Entry app-bar title (.pen o1fD9E). */
  editTitle: string;
  /** Name-field label (.pen CATEGORY NAME / …). */
  nameLabel: string;
  /** Name-field placeholder (.pen mxwxE) — instructional copy telling the user what to enter. */
  namePlaceholder: string;
  /** Add CTA label (.pen "Add category"). */
  addCta: string;
  /** Save CTA label (.pen "Save category"). */
  saveCta: string;
  /** Archive-rule note banner copy (archive used, delete unused). */
  deleteNote: string;
  /** Where this taxonomy's name lives on bucket_entries — for the rename cascade. */
  entryColumn: EntryColumnMap;
};

const META: Record<Taxonomy, TaxonomyMeta> = {
  income: {
    title: 'Income Categories',
    groupLabel: 'INCOME SOURCES',
    hubIcon: 'category',
    hubSupporting: 'Sources your money comes from',
    noun: 'source',
    addTitle: 'Add Source',
    editTitle: 'Edit Source',
    nameLabel: 'SOURCE NAME',
    namePlaceholder: 'Name your income source',
    addCta: 'Add source',
    saveCta: 'Save source',
    deleteNote: 'A source used by past entries is archived (kept for history, hidden from new entries) — only unused ones are deleted.',
    entryColumn: { column: 'income_source_type', bucketTypes: ['income'] },
  },
  expense: {
    title: 'Expense Categories',
    groupLabel: 'EXPENSE CATEGORIES',
    hubIcon: 'shopping_cart',
    hubSupporting: 'Buckets you spend into',
    noun: 'category',
    addTitle: 'Add Category',
    editTitle: 'Edit Category',
    nameLabel: 'CATEGORY NAME',
    namePlaceholder: 'Name your expense category',
    addCta: 'Add category',
    saveCta: 'Save category',
    deleteNote: 'A category used by past entries is archived (kept for history, hidden from new entries) — only unused ones are deleted.',
    entryColumn: { column: 'expense_category', bucketTypes: ['expense'] },
  },
  payment_method: {
    title: 'Payment Methods',
    groupLabel: 'PAYMENT METHODS',
    hubIcon: 'credit_card',
    hubSupporting: 'Accounts & cards you pay from',
    noun: 'method',
    addTitle: 'Add Method',
    editTitle: 'Edit Method',
    nameLabel: 'METHOD NAME',
    namePlaceholder: 'Name the payment method',
    addCta: 'Add method',
    saveCta: 'Save method',
    deleteNote: 'A method used by past entries is archived (kept for history, hidden from new entries) — only unused ones are deleted.',
    // payment_method appears on both expense + savings entries.
    entryColumn: { column: 'payment_method', bucketTypes: ['expense', 'savings'] },
  },
  spend_reason: {
    title: 'Saving Spend Reasons',
    groupLabel: 'SPEND REASONS',
    hubIcon: 'medical_services',
    hubSupporting: 'Why you dipped into savings',
    noun: 'reason',
    addTitle: 'Add Reason',
    editTitle: 'Edit Reason',
    nameLabel: 'REASON NAME',
    namePlaceholder: 'Name the spend reason',
    addCta: 'Add reason',
    saveCta: 'Save reason',
    deleteNote: 'A reason used by past entries is archived (kept for history, hidden from new entries) — only unused ones are deleted.',
    // Savings withdrawals store the spend_reason in expense_category (scoped to savings).
    entryColumn: { column: 'expense_category', bucketTypes: ['savings'] },
  },
  investment_type: {
    title: 'Investment Types',
    groupLabel: 'INVESTMENT TYPES',
    hubIcon: 'trending_up',
    hubSupporting: 'Asset classes you track',
    noun: 'type',
    addTitle: 'Add Type',
    editTitle: 'Edit Type',
    nameLabel: 'TYPE NAME',
    namePlaceholder: 'Name the investment type',
    addCta: 'Add type',
    saveCta: 'Save type',
    deleteNote: 'A type used by past entries is archived (kept for history, hidden from new entries) — only unused ones are deleted.',
    entryColumn: { column: 'investment_type', bucketTypes: ['investment'] },
  },
};

// Resolve a taxonomy's display + cascade metadata.
export function taxonomyMeta(taxonomy: Taxonomy): TaxonomyMeta {
  return META[taxonomy];
}

// Type-guard: is a raw route param a valid taxonomy? (Guards the [taxonomy] route.)
export function isTaxonomy(value: string | undefined): value is Taxonomy {
  return value != null && (TAXONOMIES as string[]).includes(value);
}
