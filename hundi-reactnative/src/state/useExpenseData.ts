// src/state/useExpenseData.ts
// Reactive Expense-tab selector — the RN realization of 08-expense.md §4
// (4-state machine: NEGATIVE checked first, then EMPTY / FUNDED_NO_SPEND /
// ACTIVE) plus the derived ledger triple:
//   Allocated = allocation rows + ALL transfer rows (every transfer re-plans
//               Allocated, piggy funding included — unified 2026-06-13; every
//               bucket treats kind='transfer' the same way)
//   Spent     = Σ |kind='spend'| (transfers and allocations excluded)
//   Balance   = signed Σ of ALL confirmed expense rows (can go negative —
//               Expense is the only bucket allowed below zero)
// Also surfaces the confirmed entry list, pending expense confirmations,
// the 5-day UPCOMING window, and the cycle-end redistribute trigger (leftover
// tile: balance > 0 within the day-before-salary window, 08-expense.md §10).
// redistributeDue is the ONE "show the redistribute prompt" signal: it already excludes a cycle the user chose to keep in Expense, so Home, Expense and the Center agree.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, desc, eq, isNotNull } from 'drizzle-orm';

import {
  entryOccurrenceKey,
  isInOccurrenceCycle,
  nextScheduledOccurrence,
  upcomingCycleEnd,
} from '@/core/date';
import { db, schema } from '@/db';
import type { BucketEntry, LogNotificationArgs, RecurringTemplate } from '@/db';
import { REDISTRIBUTE_ALERT_TYPE, redistributeAlertKey } from '@/notifications/redistributeAlert';
import { formatRupees } from '@/util/money';

import { useProfile } from './useProfile';
import { usePendingConfirmations } from './usePendingConfirmations';
import type { PendingConfirmation } from './usePendingConfirmations';

export type ExpenseScreenState = 'empty' | 'negative' | 'fundedNoSpend' | 'active';

// An upcoming recurring-expense occurrence inside the 5-day window.
export type UpcomingExpense = {
  template: RecurringTemplate;
  date: Date;
  daysUntil: number;
};

export type ExpenseData = {
  screenState: ExpenseScreenState;
  /**
   * True once the expense live query (which the empty decision keys on) has
   * resolved its first read (updatedAt !== undefined). While false, the screen
   * must NOT render the EMPTY state — on a fresh tab remount the query returns []
   * synchronously, so entries/allocated/balance momentarily read empty and the
   * BucketEmptyState would flash for one frame before data lands.
   */
  ready: boolean;
  /** Allocated (income split + ALL transfers, signed — piggy funding included). */
  allocatedPaise: number;
  /** Total real consumption, positive magnitude. */
  spentPaise: number;
  /** Signed running balance — the AVAILABLE TO SPEND hero (negative allowed). */
  balancePaise: number;
  /** All confirmed expense rows, newest first (spend / allocation / transfer). */
  entries: BucketEntry[];
  /** Pending recurring confirmations scoped to EXPENSE templates. */
  pendingExpense: PendingConfirmation[];
  /** The soonest expense template occurrence within 5 days, or null. */
  upcomingExpense: UpcomingExpense | null;
  /**
   * The cycle-end redistribute alert while its cause holds (surplus + day-before-salary window), dismissed or not; null otherwise.
   * Its dedup_key names the cycle, so "Keep in Expense" passes it to dismissAlert and the Center logs it from here.
   */
  redistributeAlert: LogNotificationArgs | null;
  /** True when the Leftover Redistribute prompt should surface: redistributeAlert is live AND not kept in Expense for this cycle. */
  redistributeDue: boolean;
};

// Expense UPCOMING looks 5 days ahead (08-expense.md §13 edge case 10).
const UPCOMING_WINDOW_DAYS = 5;
// The redistribute tile surfaces on the day BEFORE the next salary day only (08-expense.md §10's notification timing).
// Salary day itself counts as a fresh cycle (daysToNextSalary is strict), so the tile never fires right after payday.
const REDISTRIBUTE_LEAD_DAYS = 1;

// The cycle-end redistribute alert, keyed on the date the cycle ends so a dismissal covers exactly that cycle and the next cycle's eve prompts afresh.
function redistributeAlertFor(balancePaise: number, cycleEnd: Date): LogNotificationArgs {
  return {
    type: REDISTRIBUTE_ALERT_TYPE,
    title: `You saved ${formatRupees(balancePaise)} this cycle`,
    body: 'Redistribute the surplus to Savings or Investment before your next salary lands?',
    dedupKey: redistributeAlertKey(cycleEnd),
    route: '/spend/redistribute',
  };
}

export function useExpenseData(): ExpenseData {
  const profile = useProfile();
  const today = new Date();

  // All confirmed expense rows — feeds the list AND every derived number.
  const expense = useLiveQuery(
    db
      .select()
      .from(schema.bucketEntries)
      .where(and(eq(schema.bucketEntries.bucketType, 'expense'), eq(schema.bucketEntries.status, 'confirmed')))
      .orderBy(desc(schema.bucketEntries.date)),
  );

  // Active expense recurring templates — drives the UPCOMING window.
  const expenseTemplates = useLiveQuery(
    db
      .select()
      .from(schema.recurringTemplates)
      .where(
        and(eq(schema.recurringTemplates.bucketType, 'expense'), eq(schema.recurringTemplates.isActive, true)),
      ),
  );

  // Every expense row tied to a recurring template, ANY status — the UPCOMING
  // hide check. A row inside an occurrence's cycle window (pending / skipped via
  // early Skip / early-confirmed / due-day confirmed) means the cycle is already
  // handled AND the materializer's dedup blocks its spawn, so the UPCOMING row
  // must vanish too. Minimal columns; template ids never cross buckets (only the
  // income row of a split carries the salary template id). The cycle check keys
  // on occurrence_date ?? date — confirms are dated today; the occurrence stamp
  // pins them to their cycle (same key as the materializer's dedup).
  const templateRows = useLiveQuery(
    db
      .select({
        recurringTemplateId: schema.bucketEntries.recurringTemplateId,
        date: schema.bucketEntries.date,
        occurrenceDate: schema.bucketEntries.occurrenceDate,
      })
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, 'expense'),
          isNotNull(schema.bucketEntries.recurringTemplateId),
        ),
      ),
  );

  // Redistribute alerts the user dismissed ("Keep in Expense"), by dedup_key: a dismissed key hides that cycle's prompt on every surface, and survives relaunch.
  const dismissedRedistribute = useLiveQuery(
    db
      .select({ dedupKey: schema.notifications.dedupKey })
      .from(schema.notifications)
      .where(
        and(
          eq(schema.notifications.type, REDISTRIBUTE_ALERT_TYPE),
          isNotNull(schema.notifications.dismissedAt),
        ),
      ),
  );

  const allPending = usePendingConfirmations();
  // Filter on the ENTRY bucket (every pending has it); template may be null for
  // template-less piggy pendings, which are correctly excluded here.
  const pendingExpense = allPending.filter((p) => p.entry.bucketType === 'expense');

  const entries = expense.data ?? [];

  let allocatedPaise = 0;
  let spentPaise = 0;
  let balancePaise = 0;
  for (const e of entries) {
    balancePaise += e.amountPaise;
    if (e.kind === 'allocation') allocatedPaise += e.amountPaise;
    else if (e.kind === 'spend') spentPaise += Math.abs(e.amountPaise);
    // Every transfer re-plans Allocated (signed) — including piggy funding pairs
    // (unified 2026-06-13, every bucket treats kind='transfer' identically).
    else if (e.kind === 'transfer') allocatedPaise += e.amountPaise;
  }

  // State machine — NEGATIVE always wins (08-expense.md §4 evaluation order).
  const screenState: ExpenseScreenState =
    balancePaise < 0
      ? 'negative'
      : allocatedPaise === 0 && balancePaise === 0 && entries.length === 0
        ? 'empty'
        : spentPaise === 0
          ? 'fundedNoSpend'
          : 'active';

  // UPCOMING — soonest template occurrence within 5 days that isn't already
  // surfaced as a pending confirmation (mirrors useIncomeData).
  // Expense pendings always carry a template; guard for the nullable type.
  // (The pending filter also covers an OVERDUE pending from LAST cycle — dated
  // at the previous occurrence, outside this occurrence's window.)
  const pendingTemplateIds = new Set(
    pendingExpense.map((p) => p.entry.recurringTemplateId).filter((id): id is number => id != null),
  );
  const upcomingExpense =
    (expenseTemplates.data ?? [])
      .filter((t) => !pendingTemplateIds.has(t.id))
      .map((t) => ({ template: t, ...nextScheduledOccurrence(t.scheduledDay, today) }))
      .filter((u) => u.daysUntil >= 0 && u.daysUntil <= UPCOMING_WINDOW_DAYS)
      // Hide occurrences whose cycle already has ANY templated row (skipped /
      // early-confirmed / resolved) — skipping or confirming makes it vanish.
      .filter(
        (u) =>
          !(templateRows.data ?? []).some(
            (r) =>
              r.recurringTemplateId === u.template.id &&
              isInOccurrenceCycle(entryOccurrenceKey(r), u.template.scheduledDay, u.date),
          ),
      )
      .sort((a, b) => a.daysUntil - b.daysUntil)[0] ?? null;

  // Cycle-end leftover: surplus exists and the cycle ends within the lead window.
  // No salary day set → the cycle is the calendar month, so it ends at month-end.
  const cycleEnd = upcomingCycleEnd(profile?.salaryDay ?? null, today);
  const redistributeAlert =
    balancePaise > 0 && cycleEnd.daysUntil <= REDISTRIBUTE_LEAD_DAYS
      ? redistributeAlertFor(balancePaise, cycleEnd.date)
      : null;
  // Still hidden until the dismissal query's first read, so a kept cycle never flashes the prompt on a fresh mount.
  const redistributeDue =
    redistributeAlert != null &&
    dismissedRedistribute.updatedAt !== undefined &&
    !(dismissedRedistribute.data ?? []).some((r) => r.dedupKey === redistributeAlert.dedupKey);

  return {
    screenState,
    // Gates the EMPTY state only — keyed on the expense query that drives it.
    ready: expense.updatedAt !== undefined,
    allocatedPaise,
    spentPaise,
    balancePaise,
    entries,
    pendingExpense,
    upcomingExpense,
    redistributeAlert,
    redistributeDue,
  };
}
