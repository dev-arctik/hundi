// src/state/useSalaryCycle.ts
// The current salary cycle, live: it starts the day the user last CONFIRMED their salary and runs until they confirm the next one, however late that is.
// Shared by Home's TOP CATEGORY tile and the Income tab's this-cycle figure, so both always cover the same days.
// Finds the salary template and its confirmed rows; the rule itself is the pure currentSalaryCycle (@/core/date).

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, eq, isNotNull } from 'drizzle-orm';

import { currentSalaryCycle } from '@/core/date';
import type { SalaryCycle } from '@/core/date';
import { db, schema } from '@/db';

export type LiveSalaryCycle = SalaryCycle & {
  /** False until both reads have resolved; until then the cycle is only the calendar-month fallback. */
  ready: boolean;
};

export function useSalaryCycle(): LiveSalaryCycle {
  // At most one template holds the salary marker (F-89).
  const salaryTemplate = useLiveQuery(
    db
      .select({ id: schema.recurringTemplates.id, scheduledDay: schema.recurringTemplates.scheduledDay })
      .from(schema.recurringTemplates)
      .where(
        and(
          eq(schema.recurringTemplates.bucketType, 'income'),
          eq(schema.recurringTemplates.isActive, true),
          eq(schema.recurringTemplates.isSalary, true),
        ),
      )
      .limit(1),
  );

  // Every confirmed recurring income row, narrowed to the salary template in JS so this query never has to re-subscribe when the marker moves to another template.
  const recurringIncome = useLiveQuery(
    db
      .select({ templateId: schema.bucketEntries.recurringTemplateId, date: schema.bucketEntries.date })
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, 'income'),
          eq(schema.bucketEntries.status, 'confirmed'),
          isNotNull(schema.bucketEntries.recurringTemplateId),
        ),
      ),
  );

  const salary = salaryTemplate.data?.[0] ?? null;
  const confirmedDates = (recurringIncome.data ?? []).filter((r) => r.templateId === salary?.id).map((r) => r.date);

  return {
    ...currentSalaryCycle(salary?.scheduledDay ?? null, confirmedDates, new Date()),
    ready: salaryTemplate.updatedAt !== undefined && recurringIncome.updatedAt !== undefined,
  };
}
