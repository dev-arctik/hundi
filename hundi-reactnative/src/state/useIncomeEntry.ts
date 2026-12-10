// src/state/useIncomeEntry.ts
// Reactive single-income-entry selector for the Detail / Edit screens
// (07-income.md §12 singleIncomeEntry + autoSplitGroup). Watches the entry by
// id AND its auto-split siblings (same transaction_group_id) via useLiveQuery,
// so an edit/delete elsewhere re-renders the open Detail screen automatically.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { eq } from 'drizzle-orm';

import { db, schema } from '@/db';
import type { BucketEntry } from '@/db';

export type IncomeEntryData = {
  /** The income entry itself, or null while loading / after deletion. */
  entry: BucketEntry | null;
  /** The 3 sibling split rows (expense / investment / savings), group order. */
  siblings: BucketEntry[];
};

export function useIncomeEntry(entryId: number): IncomeEntryData {
  const entryQuery = useLiveQuery(
    db.select().from(schema.bucketEntries).where(eq(schema.bucketEntries.id, entryId)),
    [entryId],
  );
  const entry = entryQuery.data?.[0] ?? null;

  // Group query keys off the entry's tgId — '' matches nothing while loading
  // (and for legacy rows with a null group, the defensive single-row fallback).
  const tgId = entry?.transactionGroupId ?? '';
  const groupQuery = useLiveQuery(
    db
      .select()
      .from(schema.bucketEntries)
      .where(eq(schema.bucketEntries.transactionGroupId, tgId)),
    [tgId],
  );

  const siblings = (groupQuery.data ?? []).filter((e) => e.bucketType !== 'income');
  return { entry, siblings };
}
