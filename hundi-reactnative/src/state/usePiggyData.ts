// src/state/usePiggyData.ts
// Reactive Piggy-Banks list selector — the RN realization of the active list
// (design/hundi_design.pen frame FlEkX / ESVnK), modelled on useInvestmentData.ts.
// Backed by drizzle's useLiveQuery so the list re-emits when piggy_banks change
// (a new goal created in /piggy/create appears on return) or when piggy-bucket
// entries change (balances update once the Top Up flow lands).
//
// A piggy's balance is NOT stored: it's the signed sum of confirmed bucket_entries
// with bucket_type='piggy' scoped to that piggy. Until Top Up exists no piggy
// entry is written, so every balance is 0 — cards correctly show 0%.
//
// screenState: empty | active.
// The action-required look (ESVnK) is NOT a separate screen state — it's a per-card pending count (live, from real pending rows — never the vestigial piggy_banks.action_required column, F-06) the list passes straight to PiggyCard, so one data-driven list covers both .pen frames.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, asc, count, eq } from 'drizzle-orm';

import { db, schema } from '@/db';
import type { PiggyBank } from '@/db';

// One active piggy paired with its derived (summed) balance in paise and its live pending-contribution count.
export type PiggyWithBalance = { piggy: PiggyBank; balance: number; pendingCount: number };

export type PiggyScreenState = 'empty' | 'active';

export type PiggyData = {
  /** Active goals + their derived balances, oldest-created first (the .pen order). */
  active: PiggyWithBalance[];
  /** Completed/redeemed goals, most-recently completed first (archived section). */
  completed: PiggyBank[];
  /** empty when no active goals exist (the Empty state), else active (the list). */
  screenState: PiggyScreenState;
};

export function usePiggyData(): PiggyData {
  // All piggies, live. One query feeds both the active list and the archived
  // section (split by status below) so a single subscription drives the screen.
  const piggies = useLiveQuery(db.select().from(schema.piggyBanks).orderBy(asc(schema.piggyBanks.createdAt)));

  // All confirmed piggy-bucket entries, live — summed per piggy for balances.
  // Empty today (no Top Up flow), so every balance resolves to 0.
  const entries = useLiveQuery(
    db
      .select({ piggyBankId: schema.bucketEntries.piggyBankId, amount: schema.bucketEntries.amountPaise })
      .from(schema.bucketEntries)
      .where(and(eq(schema.bucketEntries.bucketType, 'piggy'), eq(schema.bucketEntries.status, 'confirmed'))),
  );

  // Pending piggy contributions per piggy, live — ONE grouped query (not one per card) drives every card's action-required badge.
  const pendingCounts = useLiveQuery(
    db
      .select({ piggyBankId: schema.bucketEntries.piggyBankId, pending: count() })
      .from(schema.bucketEntries)
      .where(and(eq(schema.bucketEntries.bucketType, 'piggy'), eq(schema.bucketEntries.status, 'pending')))
      .groupBy(schema.bucketEntries.piggyBankId),
  );

  const rows = piggies.data ?? [];

  // Sum contributions per piggy id in one pass.
  const balanceById = new Map<number, number>();
  for (const e of entries.data ?? []) {
    if (e.piggyBankId == null) continue;
    balanceById.set(e.piggyBankId, (balanceById.get(e.piggyBankId) ?? 0) + e.amount);
  }

  const pendingById = new Map<number, number>();
  for (const r of pendingCounts.data ?? []) {
    if (r.piggyBankId != null) pendingById.set(r.piggyBankId, r.pending);
  }

  const active: PiggyWithBalance[] = rows
    .filter((p) => p.status === 'active')
    .map((piggy) => ({
      piggy,
      balance: balanceById.get(piggy.id) ?? 0,
      pendingCount: pendingById.get(piggy.id) ?? 0,
    }));

  // Completed goals, most-recently completed first (completed_at is nullable).
  const completed = rows
    .filter((p) => p.status === 'completed')
    .sort((a, b) => (a.completedAt ?? '') < (b.completedAt ?? '') ? 1 : -1);

  const screenState: PiggyScreenState = active.length === 0 ? 'empty' : 'active';

  return { active, completed, screenState };
}
