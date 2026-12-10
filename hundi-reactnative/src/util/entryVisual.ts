// src/util/entryVisual.ts
// Single source of truth for how a POSTED ledger entry reads in a list row — its
// COLOR (driven by the entry's kind, not its sign) and its SIGNED amount LABEL.
// Centralized so every bucket screen (Home / Income / Spend / Save / Invest +
// detail views) renders the same entry identically instead of each re-deriving
// color/sign and drifting (which is how the tabs ended up inconsistent).
//
// The rule (locked with the product):
//   • transfer                         → amber,  signed both ways (+ / −)
//   • spend (outflow)                  → red,    minus (−)
//   • allocation, bucketType 'income'  → green,  no sign  (the income itself)
//   • allocation, other buckets        → green,  plus (+) (the split share landing)
// i.e. amber = transfers, green = money from the split, red = money spent.
// NOTE: this is for posted entries only — pending/upcoming confirmation rows keep
// their own accent styling and must NOT use this helper.

import type { BucketEntry } from '@/db';
import type { ThemeColors } from '@/theme';

import { formatRupees } from './money';

export type EntryVisual = { color: string; label: string };

export function entryVisual(
  entry: Pick<BucketEntry, 'kind' | 'bucketType' | 'amountPaise'>,
  theme: ThemeColors,
): EntryVisual {
  const amount = formatRupees(entry.amountPaise); // absolute value, currency-prefixed

  if (entry.kind === 'transfer') {
    // Transfers move money between buckets — signed in both directions.
    return { color: theme.amber, label: `${entry.amountPaise < 0 ? '− ' : '+ '}${amount}` };
  }
  if (entry.kind === 'spend') {
    // Outflow leaving a bucket (expense / withdrawal / buy).
    return { color: theme.red, label: `− ${amount}` };
  }
  // allocation: the income entry itself is shown plain; the split shares that land
  // in Expense / Investment / Savings are credits (+). Both are green.
  return entry.bucketType === 'income'
    ? { color: theme.emerald, label: amount }
    : { color: theme.emerald, label: `+ ${amount}` };
}
