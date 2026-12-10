// src/util/entryRow.ts
// Single source of truth for how a POSTED ledger entry ROW reads on every list
// surface (Home recent activity + the Income/Spend/Save/Invest tabs): leading
// icon, headline, gray meta parts, and the detail-route target. Sibling of
// entryVisual.ts (which owns the color/sign rules and is composed here) —
// extracted so the 5 screens stop re-deriving icon/headline/meta and drifting.
//
// The icon rule (locked with the product):
//   • transfer                → swap_horiz (every surface, both directions)
//   • allocation (income)     → the `income` taxonomy icon by incomeSourceType
//   • allocation (split share)→ the bucket glyph (where the share landed)
//   • spend on expense        → the `expense` taxonomy icon by expenseCategory
//   • spend on savings        → the `spend_reason` icon (reasons are stored in
//                               expenseCategory per 09-savings.md §1.1)
//   • spend on investment     → the `investment_type` icon by investmentType
// Lookup misses fall back to the BUCKET glyph — savings falls back to money_bag
// (the piggy `savings` glyph is reserved for the Piggy Bank).
//
// NOTE: posted entries only — pending/action-needed and UPCOMING rows keep
// their own accent/amber styling and must NOT use this helper.
//
// Share variant: Home + the three BUCKET tabs (Spend/Save/Invest) pass opts so
// a split-share row reads "Income split (For Expense)" with the share's REAL
// historical percent in the meta ("Auto-split · 60% · Jul 1"), derived from its
// group's income row via splitSharePercent + useSplitIncomeByGroup. The Income
// tab calls entryRow WITHOUT opts (its rows are the income side, not shares).

import type { Href } from 'expo-router';

import { formatShortDate } from '@/core/date';
import type { BucketEntry, Taxonomy } from '@/db';
import type { ThemeColors } from '@/theme';

import { entryVisual } from './entryVisual';
import type { EntryVisual } from './entryVisual';

// name→icon resolver for a taxonomy — provided by the caller (a component
// scope owns the reactive useCategories lists; see useEntryRowLookup).
// Returns null on a miss so entryRow can apply the bucket-glyph fallback.
export type EntryRowLookup = (taxonomy: Taxonomy, name: string | null | undefined) => string | null;

export type EntryRow = EntryVisual & {
  /** Material Symbols Rounded ligature for the leading inset tile. */
  icon: string;
  /** Primary line — description with per-kind fallbacks. */
  headline: string;
  /** Gray meta pieces ("Food", "GPay", "Jul 1") — joined by · and wrapped as whole units. */
  metaParts: string[];
};

// Bucket glyphs — the per-bucket fallback icons. Piggy's `savings` glyph is
// reserved for actual piggy rows; the savings BUCKET uses money_bag.
const BUCKET_GLYPHS: Record<string, string> = {
  income: 'payments',
  expense: 'shopping_bag',
  savings: 'money_bag',
  investment: 'trending_up',
  piggy: 'savings',
};

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// "(For X)" headline suffix per share bucket — bucket-tab share rows only.
const SHARE_SUFFIXES: Record<string, string> = {
  expense: 'Expense',
  savings: 'Savings',
  investment: 'Investment',
};

/**
 * Optional bucket-tab share-row treatment. Only affects allocation SHARE rows
 * (kind='allocation', bucketType != 'income') — every other kind ignores it, so
 * callers can pass it unconditionally per entry. Home/Income omit it entirely.
 */
export type EntryRowOpts = {
  /** The share's real historical percent (whole number) — see splitSharePercent. */
  splitPercent?: number;
  /** Append "(For Expense/Savings/Investment)" to the share headline. */
  forBucketSuffix?: boolean;
};

/**
 * A split share's REAL percent of its own auto-split group — |share| / the
 * group's income-row amount (from useSplitIncomeByGroup), rounded to a whole
 * number. Undefined (→ percent piece omitted, never NaN) for non-share rows,
 * shares without a group id, or a missing/zero income row (income deleted).
 */
export function splitSharePercent(
  entry: BucketEntry,
  incomeByGroup: ReadonlyMap<string, number>,
): number | undefined {
  if (entry.kind !== 'allocation' || entry.bucketType === 'income') return undefined;
  if (!entry.transactionGroupId) return undefined;
  const incomePaise = incomeByGroup.get(entry.transactionGroupId);
  if (!incomePaise) return undefined; // missing group OR zero income → no percent
  return Math.round((Math.abs(entry.amountPaise) / incomePaise) * 100);
}

// Drop missing/empty pieces so the meta row omits what an entry doesn't have
// (investments/income have no paid-with, uncategorized spends skip the lead).
const compact = (parts: (string | null | undefined)[]): string[] =>
  parts.filter((p): p is string => Boolean(p));

export function entryRow(
  entry: BucketEntry,
  lookup: EntryRowLookup,
  theme: ThemeColors,
  opts?: EntryRowOpts,
): EntryRow {
  const visual = entryVisual(entry, theme);
  // Short meta date ("Jul 1"); Home uses this too (product call: no more relative time-ago there).
  const date = formatShortDate(entry.date);

  // Transfers read identically everywhere — the swap glyph, "Transfer · date".
  if (entry.kind === 'transfer') {
    return {
      ...visual,
      icon: 'swap_horiz',
      headline: entry.description ?? 'Transfer',
      metaParts: compact(['Transfer', date]),
    };
  }

  if (entry.kind === 'allocation') {
    // The income entry itself — source-type icon + "Salary · Jul 1" meta.
    if (entry.bucketType === 'income') {
      return {
        ...visual,
        icon: lookup('income', entry.incomeSourceType) ?? BUCKET_GLYPHS.income,
        headline: entry.description ?? 'Income',
        metaParts: compact([entry.incomeSourceType ? capitalize(entry.incomeSourceType) : null, date]),
      };
    }
    // A split share landing in a bucket — bucket glyph + "Auto-split · date".
    // Bucket tabs opt into the "(For X)" suffix + the real historical percent
    // piece ("Auto-split · 60% · Jul 1"); Home/Income pass no opts → unchanged.
    const suffix = opts?.forBucketSuffix ? SHARE_SUFFIXES[entry.bucketType] : undefined;
    const percent = opts?.splitPercent;
    return {
      ...visual,
      icon: BUCKET_GLYPHS[entry.bucketType] ?? BUCKET_GLYPHS.expense,
      headline: (entry.description ?? 'Income split') + (suffix ? ` (For ${suffix})` : ''),
      metaParts: compact([
        'Auto-split',
        Number.isFinite(percent) ? `${percent}%` : null,
        date,
      ]),
    };
  }

  // kind === 'spend' — outflows carry their taxonomy category icon.
  switch (entry.bucketType) {
    case 'savings':
      // Savings withdrawals store their Spend Reason in expenseCategory.
      return {
        ...visual,
        icon: lookup('spend_reason', entry.expenseCategory) ?? BUCKET_GLYPHS.savings,
        headline: entry.description ?? entry.expenseCategory ?? 'Spend',
        metaParts: compact([entry.expenseCategory, entry.paymentMethod, date]),
      };
    case 'investment':
      // Buys/SIP deploys — instrument-type icon; meta lead keeps the .pen's
      // "MF SIP · May 5" shape with a SIP/Investment fallback when untyped.
      return {
        ...visual,
        icon: lookup('investment_type', entry.investmentType) ?? BUCKET_GLYPHS.investment,
        headline: entry.description ?? 'Investment',
        metaParts: compact([entry.investmentType ?? (entry.isRecurring ? 'SIP' : 'Investment'), date]),
      };
    default:
      // Expense spends (and any future bucket) — category icon + paid-with.
      return {
        ...visual,
        icon: lookup('expense', entry.expenseCategory) ?? BUCKET_GLYPHS.expense,
        headline: entry.description ?? 'Expense',
        metaParts: compact([entry.expenseCategory, entry.paymentMethod, date]),
      };
  }
}

// The detail route a posted row opens — by bucketType; piggy rows open their
// PIGGY detail (the entry carries piggyBankId), not an entry detail. Null when
// unroutable (piggy row missing its id) → the row renders non-tappable.
export function entryDetailPath(
  entry: Pick<BucketEntry, 'id' | 'bucketType' | 'piggyBankId'>,
): Href | null {
  switch (entry.bucketType) {
    case 'income':
      return `/income/${entry.id}`;
    case 'expense':
      return `/spend/${entry.id}`;
    case 'savings':
      return `/save/${entry.id}`;
    case 'investment':
      return `/invest/${entry.id}`;
    case 'piggy':
      return entry.piggyBankId != null ? `/piggy/${entry.piggyBankId}` : null;
    default:
      return null;
  }
}
