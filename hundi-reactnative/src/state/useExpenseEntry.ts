// src/state/useExpenseEntry.ts
// Reactive single-expense-entry selector for the Detail / Edit screens
// (08-expense.md §7). Watches the entry by id plus — when it's one side of a
// ±transfer — the paired row (same transfer_id), so the delete dialogs can name
// the destination bucket / piggy and the pair-delete cascade stays informed.
// Also flags an orphan transfer (pair gone with a deleted piggy) as locked.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { eq } from 'drizzle-orm';

import { db, isOrphanTransfer as isOrphanTransferRows, schema } from '@/db';
import type { BucketEntry, PiggyBank } from '@/db';

export type ExpenseEntryData = {
  /** The expense entry, or null while loading / after deletion. */
  entry: BucketEntry | null;
  /** The other side of the transfer pair (null for spend/allocation rows). */
  pairedEntry: BucketEntry | null;
  /** The piggy the pair funds, when the paired row is a piggy-side credit. */
  pairedPiggy: PiggyBank | null;
  /** True for a transfer row whose pair no longer exists — read-only history. */
  isOrphanTransfer: boolean;
  /** True once the pair state is known (no transfer_id, or the pair query has caught up) — gates transfer actions. */
  pairLoaded: boolean;
};

export function useExpenseEntry(entryId: number): ExpenseEntryData {
  const entryQuery = useLiveQuery(
    db.select().from(schema.bucketEntries).where(eq(schema.bucketEntries.id, entryId)),
    [entryId],
  );
  const entry = entryQuery.data?.[0] ?? null;

  // '' matches nothing while loading / for non-transfer rows.
  const transferId = entry?.transferId ?? '';
  const pairQuery = useLiveQuery(
    db.select().from(schema.bucketEntries).where(eq(schema.bucketEntries.transferId, transferId)),
    [transferId],
  );
  const pairRows = pairQuery.data ?? [];
  const pairedEntry = pairRows.find((e) => e.id !== entryId) ?? null;
  // Race-free: the pair query returns the entry itself, so only call it an orphan once the rows include our own id (not the '' placeholder's empty set).
  const pairLoaded = !!entry && (!entry.transferId || pairRows.some((e) => e.id === entryId));
  const isOrphanTransfer = !!entry?.transferId && pairLoaded && isOrphanTransferRows(pairRows);

  // Resolve the piggy when the pair funds one (drives the K0SI6 piggy warning).
  const piggyId = pairedEntry?.piggyBankId ?? -1;
  const piggyQuery = useLiveQuery(
    db.select().from(schema.piggyBanks).where(eq(schema.piggyBanks.id, piggyId)),
    [piggyId],
  );
  const pairedPiggy = piggyQuery.data?.[0] ?? null;

  return { entry, pairedEntry, pairedPiggy, isOrphanTransfer, pairLoaded };
}
