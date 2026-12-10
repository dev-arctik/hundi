// src/state/useRecurringSettlementStamp.ts
// A cheap reactive "something was settled" signal for the notification reconcile (F-39).
// Changes whenever a recurring row is confirmed, skipped, edited or deleted, so NotificationSync re-plans reminders and drops the one for a just-settled occurrence.
// It's a count + latest-update stamp, not the rows themselves: the scheduler reads the rows it needs on its own.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, count, inArray, isNotNull, max } from 'drizzle-orm';

import { db, schema } from '@/db';

export function useRecurringSettlementStamp(): string {
  const { data } = useLiveQuery(
    db
      .select({ rows: count(), lastUpdate: max(schema.bucketEntries.updatedAt) })
      .from(schema.bucketEntries)
      .where(
        and(
          isNotNull(schema.bucketEntries.recurringTemplateId),
          inArray(schema.bucketEntries.status, ['confirmed', 'skipped']),
        ),
      ),
  );
  const row = data?.[0];
  return row ? `${row.rows}@${row.lastUpdate ?? ''}` : '';
}
