// src/state/useBucketBalance.ts
// Reactive signed balance for one bucket — SUM(amount_paise) of confirmed rows
// (02-data-model.md: balance is never stored, always computed). Used by the
// Transfer / Redistribute screens for the live before→after previews.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, eq } from 'drizzle-orm';

import { db, schema } from '@/db';

type BalanceBucket = 'expense' | 'savings' | 'investment';

export type BucketBalanceState = {
  /** Signed balance in paise (0 until the first query result lands). */
  balancePaise: number;
  /** True once the first query result has landed, so a screen can gate on the balance without flashing on the loading 0. */
  loaded: boolean;
};

export function useBucketBalanceState(bucketType: BalanceBucket): BucketBalanceState {
  const query = useLiveQuery(
    db
      .select({ amount: schema.bucketEntries.amountPaise })
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, bucketType),
          eq(schema.bucketEntries.status, 'confirmed'),
        ),
      ),
    [bucketType],
  );
  return {
    balancePaise: (query.data ?? []).reduce((sum, r) => sum + r.amount, 0),
    // useLiveQuery sets updatedAt on every result, and never before the first one.
    loaded: query.updatedAt != null,
  };
}

export function useBucketBalance(bucketType: BalanceBucket): number {
  return useBucketBalanceState(bucketType).balancePaise;
}
