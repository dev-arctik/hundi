// src/state/useRecurringIncomeTotal.ts
// Reactive recurring-income total — sums default_amount_paise across all ACTIVE
// recurring_templates with bucket_type='income'. Returns PAISE (number; 0 when
// none). Backed by useLiveQuery so it re-emits whenever a template is added /
// edited / paused / deleted. Powers the Edit Split "TOTAL SALARY" basis (the sum
// of recurring salaries; manual/freelance one-off income is excluded by
// construction — it has no template). Parallel to useSettings / useProfile.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, eq } from 'drizzle-orm';

import { db, schema } from '@/db';
import type { RecurringTemplate } from '@/db';

// A recurring bucket type — the four template flavors (piggy templates are owned
// by the Piggy feature via syncPiggyTemplate, but they ARE recurring_templates
// rows, so they appear in the Manage Recurrings list).
export type RecurringBucket = 'income' | 'expense' | 'investment' | 'piggy';

// Live list of recurring templates, optionally filtered by bucket type. Phase B
// (Manage Recurrings) renders this; the sum below reuses the same table.
export function useRecurringTemplates(bucketType?: RecurringBucket): RecurringTemplate[] {
  const { data } = useLiveQuery(
    bucketType
      ? db.select().from(schema.recurringTemplates).where(eq(schema.recurringTemplates.bucketType, bucketType))
      : db.select().from(schema.recurringTemplates),
    [bucketType],
  );
  return data ?? [];
}

// Templates grouped by bucket, in the .pen MdpFU order (income → expense →
// investment → piggy). Each group keeps active + paused together; the list
// screen renders the groups as cards and styles paused rows itself. Empty groups
// are still returned (the screen decides whether to render an empty card).
export type GroupedRecurringTemplates = {
  income: RecurringTemplate[];
  expense: RecurringTemplate[];
  investment: RecurringTemplate[];
  piggy: RecurringTemplate[];
};

export function useGroupedRecurringTemplates(): GroupedRecurringTemplates {
  const all = useRecurringTemplates();
  const groups: GroupedRecurringTemplates = { income: [], expense: [], investment: [], piggy: [] };
  for (const t of all) {
    const b = t.bucketType as RecurringBucket;
    if (b in groups) groups[b].push(t);
  }
  return groups;
}

// Sum of active income templates' amounts, in paise. 0 when there are none.
export function useRecurringIncomeTotal(): number {
  const { data } = useLiveQuery(
    db
      .select({ amount: schema.recurringTemplates.defaultAmountPaise })
      .from(schema.recurringTemplates)
      .where(
        and(
          eq(schema.recurringTemplates.bucketType, 'income'),
          eq(schema.recurringTemplates.isActive, true),
        ),
      ),
  );
  return (data ?? []).reduce((sum, r) => sum + r.amount, 0);
}
