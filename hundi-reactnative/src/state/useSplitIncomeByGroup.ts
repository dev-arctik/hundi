// src/state/useSplitIncomeByGroup.ts
// Live map of transactionGroupId → the INCOME allocation row's amountPaise for
// every confirmed auto-split group. The bucket tabs (Spend/Save/Invest) use it
// to show a split-share row's REAL historical percent ("Auto-split · 60%") —
// derived from the group's own income row, never from the CURRENT app_settings
// split (historical entries keep the percent they were actually split at).
// Pure lookup state — the percent math itself lives in util/entryRow.ts.

import { useMemo } from 'react';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, eq, isNotNull } from 'drizzle-orm';

import { db, schema } from '@/db';

export function useSplitIncomeByGroup(): Map<string, number> {
  // Confirmed income allocation rows only — one per auto-split group (the row
  // the 3 bucket shares were split FROM). Slim projection: (groupId, amount).
  const { data } = useLiveQuery(
    db
      .select({
        groupId: schema.bucketEntries.transactionGroupId,
        amountPaise: schema.bucketEntries.amountPaise,
      })
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, 'income'),
          eq(schema.bucketEntries.kind, 'allocation'),
          eq(schema.bucketEntries.status, 'confirmed'),
          isNotNull(schema.bucketEntries.transactionGroupId),
        ),
      ),
  );

  return useMemo(() => {
    const byGroup = new Map<string, number>();
    for (const row of data ?? []) {
      if (row.groupId != null) byGroup.set(row.groupId, Math.abs(row.amountPaise));
    }
    return byGroup;
  }, [data]);
}
