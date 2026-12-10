// src/state/useSavingsData.ts
// Reactive Savings-tab selector — the RN realization of docs/planning/09-savings.md
// §4 (Savings State Machine) + §9 (reactive-state map), scoped to what the data
// layer can answer today. Backed by drizzle's useLiveQuery so every value re-emits
// when bucket_entries changes. Returns one SavingsData bundle the Savings screen
// renders from.
//
// WIRED (real DB) — all over confirmed savings entries:
//   • screenState        — empty | fundedNoSpend | active (the single switch save.tsx renders from)
//   • allocatedPaise     — Σ confirmed savings ALLOCATION inflows + signed transfers
//   • spentPaise         — abs SUM of confirmed savings spend entries (kind='spend')
//   • balancePaise       — signed SUM of all confirmed savings entries (the hero; can go negative)
//   • entries            — confirmed savings entries, newest first (the entry list)
//
// Savings has NO recurring-confirmation popups (09-savings.md §1) — allocations
// arrive silently via income auto-split, so there is no pending/action-needed
// surface here. A withdrawal is a single −entry (kind='spend', with a Spend
// Reason) → counts as SPENT. Transfers (kind='transfer', signed) instead RE-PLAN
// Allocated: a transfer-in raises Allocated, a transfer-out lowers it — they are
// never treated as spend (unified transfer rule across all buckets, 2026-06-13).

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, desc, eq } from 'drizzle-orm';

import { db, schema } from '@/db';
import type { BucketEntry } from '@/db';

// The three Savings visual states (09-savings.md §4). Distinct from Home/Income —
// Savings branches purely on its allocated / spent / balance triple. There is no
// NEGATIVE sub-state: the active screen renders a negative balance inline (red hero).
//   empty         — no allocation entries (allocated == 0)
//   fundedNoSpend — allocated > 0, nothing spent and balance == allocated
//   active         — allocated > 0 and (spent > 0 or any non-allocation entry)
export type SavingsScreenState = 'empty' | 'fundedNoSpend' | 'active';

export type SavingsData = {
  /** Derived layout state — the single switch the Savings screen renders from. */
  screenState: SavingsScreenState;
  /**
   * True once the savings live query (which the empty decision keys on) has
   * resolved its first read (updatedAt !== undefined). While false the screen
   * must NOT render the EMPTY state: a fresh remount returns [] synchronously, so
   * allocated reads 0 momentarily and the BucketEmptyState would flash a frame.
   */
  ready: boolean;
  /** Σ confirmed savings allocation inflows + signed transfers, paise (the ALLOCATED stat). */
  allocatedPaise: number;
  /** Abs SUM of confirmed savings spend entries (kind='spend'), paise (SPENT). */
  spentPaise: number;
  /** Signed running balance, paise — the REMAINING hero (negative allowed). */
  balancePaise: number;
  /** Confirmed savings entries, newest first — the entry list. */
  entries: BucketEntry[];
};

export function useSavingsData(): SavingsData {
  // All confirmed Savings entries, newest first. Savings logic is small enough to
  // derive allocated/spent/balance in JS from this one list (no extra queries).
  const savings = useLiveQuery(
    db
      .select()
      .from(schema.bucketEntries)
      .where(and(eq(schema.bucketEntries.bucketType, 'savings'), eq(schema.bucketEntries.status, 'confirmed')))
      .orderBy(desc(schema.bucketEntries.date)),
  );

  const entries = savings.data ?? [];

  // Allocated = positive allocation inflows + signed transfers (transfers re-plan
  // Allocated, not spend); spent = abs of kind='spend' withdrawals only.
  // Balance = signed sum of everything (09-savings.md §4).
  let allocatedPaise = 0;
  let spentPaise = 0;
  let balancePaise = 0;
  for (const e of entries) {
    balancePaise += e.amountPaise;
    if (e.kind === 'allocation' && e.amountPaise > 0) allocatedPaise += e.amountPaise;
    else if (e.kind === 'spend') spentPaise += Math.abs(e.amountPaise);
    else if (e.kind === 'transfer') allocatedPaise += e.amountPaise; // signed — in raises, out lowers
  }

  // State machine (09-savings.md §4 computation): empty → fundedNoSpend → active.
  const screenState: SavingsScreenState =
    allocatedPaise === 0
      ? 'empty'
      : spentPaise === 0 && balancePaise === allocatedPaise
        ? 'fundedNoSpend'
        : 'active';

  return {
    screenState,
    // Gates the EMPTY state only — keyed on the savings query that drives it.
    ready: savings.updatedAt !== undefined,
    allocatedPaise,
    spentPaise,
    balancePaise,
    entries,
  };
}
