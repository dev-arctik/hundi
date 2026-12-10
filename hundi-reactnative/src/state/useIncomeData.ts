// src/state/useIncomeData.ts
// Reactive Income-tab selector — the RN realization of docs/planning/07-income.md
// §4 Income Bucket State Machine + §5 salary-cycle logic, scoped to what the data
// layer can answer today. Backed by drizzle's useLiveQuery so every value re-emits
// when bucket_entries / recurring_templates change. Returns one IncomeData bundle
// the Income screen renders from.
//
// WIRED (real DB):
//   • screenState         — empty | salaryPending | actionNeededDay1 | actionNeeded
//                           | active (the single switch income.tsx renders from)
//   • allTimeEarnedPaise  — SUM of confirmed income allocations (the hero figure)
//   • thisCycleEarnedPaise— SUM of confirmed income since the current cycle start
//   • confirmedIncome     — confirmed income entries, newest first (RECENT list)
//   • pendingIncome       — pending confirmations scoped to INCOME templates only
//                           (the amber ACTION NEEDED row; drives the bell badge)
//   • hasSalaryTemplate   — any active income recurring template exists
//   • upcomingSalary      — next income occurrence within the 5-day UPCOMING window
//
// Income is a one-way totalizer (07-income.md §1) — there is NO Allocated / Spent /
// Remaining triple here. The hero shows total earned + this-cycle earned only.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, desc, eq, isNotNull } from 'drizzle-orm';

import { cycleStartDate, entryOccurrenceKey, isInOccurrenceCycle, nextScheduledOccurrence } from '@/core/date';
import { db, schema } from '@/db';
import type { BucketEntry, RecurringTemplate } from '@/db';

import { useProfile } from './useProfile';
import { usePendingConfirmations } from './usePendingConfirmations';
import type { PendingConfirmation } from './usePendingConfirmations';

// The five Income visual states (07-income.md §4). Distinct from Home's machine —
// Income branches on income balance, pending income, and whether a salary
// template exists (salaryPending vs empty).
export type IncomeScreenState =
  | 'empty' // no income ever; no salary template
  | 'salaryPending' // no income yet; salary template exists; still N days ahead
  | 'actionNeededDay1' // no prior income; salary pending today (day-1 frame yoglO)
  | 'actionNeeded' // income exists AND a pending income confirmation (frame WaUoq)
  | 'active'; // income exists; no pending income (frame kkjwX)

// An upcoming salary occurrence inside the UPCOMING window (07-income.md §3 Screen 3).
export type UpcomingSalary = {
  template: RecurringTemplate;
  /** The clamped due Date for the next occurrence. */
  date: Date;
  /** Whole calendar days until that date (>= 0). */
  daysUntil: number;
};

export type IncomeData = {
  /** Derived layout state — the single switch the Income screen renders from. */
  screenState: IncomeScreenState;
  /**
   * True once BOTH live queries the empty/zero-state decision keys on (income +
   * income templates) have resolved their first read (updatedAt !== undefined).
   * The income empty-vs-active and the salaryPending-vs-empty branches both
   * depend on these, so the screen must NOT render its zero-state layouts until
   * `ready` — a fresh tab remount returns [] synchronously and would otherwise
   * flash the empty/salary-pending UI for one frame before data lands.
   */
  ready: boolean;
  /** All-time confirmed income, paise — the total-earned hero figure. */
  allTimeEarnedPaise: number;
  /** Confirmed income since the current cycle start, paise — the "this month" chip. */
  thisCycleEarnedPaise: number;
  /** Confirmed income entries, newest first — the RECENT list. */
  confirmedIncome: BucketEntry[];
  /** Pending recurring confirmations scoped to INCOME templates (ACTION NEEDED). */
  pendingIncome: PendingConfirmation[];
  /** True when any active income recurring template exists (salaryPending vs empty). */
  hasSalaryTemplate: boolean;
  /** The next income occurrence within the 5-day UPCOMING window, or null. */
  upcomingSalary: UpcomingSalary | null;
};

// Days the UPCOMING section looks ahead (07-income.md §3 Screen 3: "within 5 days").
const UPCOMING_WINDOW_DAYS = 5;

// Current cycle start = the most recent salary_day that has already passed (or the
// start of the month when no salary day is set). Confirmed income on/after this is
// "this cycle". Mirrors 07-income.md §3 Screen 3 (income-current-cycle value).
// The clamped-day math lives in the shared cycleStartDate (@/core/date), which
// Home's TOP CATEGORY tile also uses so both cycle figures agree.

export function useIncomeData(): IncomeData {
  const profile = useProfile();
  const today = new Date();

  // All confirmed income allocations → signed sum is all-time earned. Income rows
  // are always positive (schema CHECK), so a plain SUM works.
  const income = useLiveQuery(
    db
      .select()
      .from(schema.bucketEntries)
      .where(and(eq(schema.bucketEntries.bucketType, 'income'), eq(schema.bucketEntries.status, 'confirmed')))
      .orderBy(desc(schema.bucketEntries.date)),
  );

  // Active income recurring templates — drives salaryPending vs empty + UPCOMING.
  const incomeTemplates = useLiveQuery(
    db
      .select()
      .from(schema.recurringTemplates)
      .where(
        and(eq(schema.recurringTemplates.bucketType, 'income'), eq(schema.recurringTemplates.isActive, true)),
      ),
  );

  // Every income row tied to a recurring template, ANY status — the UPCOMING
  // hide check. A row inside an occurrence's cycle window (skipped via early
  // Skip, early-confirmed split, or due-day confirmed) means the cycle is
  // already handled AND the materializer's dedup blocks its spawn, so the
  // UPCOMING row must vanish too. Only the income row of a split carries the
  // template id (addAutoSplit), so this never matches receiver rows. The cycle
  // check keys on occurrence_date ?? date (confirms are dated today; the
  // occurrence stamp pins them to their cycle — same key as the materializer).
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
          eq(schema.bucketEntries.bucketType, 'income'),
          isNotNull(schema.bucketEntries.recurringTemplateId),
        ),
      ),
  );

  // All pending confirmations (also materializes due templates). Scope to income
  // here — the Income tab's ACTION NEEDED surface only shows income confirmations.
  const allPending = usePendingConfirmations();
  // Filter on the ENTRY bucket (every pending has it); template may be null for
  // template-less piggy pendings (F-03), correctly excluded from the Income surface.
  const pendingIncome = allPending.filter((p) => p.entry.bucketType === 'income');

  const confirmedIncome = income.data ?? [];
  const allTimeEarnedPaise = confirmedIncome.reduce((sum, r) => sum + r.amountPaise, 0);

  // This-cycle earned: confirmed income dated on/after the current cycle start.
  const since = cycleStartDate(profile?.salaryDay ?? null, today);
  const thisCycleEarnedPaise = confirmedIncome
    .filter((r) => new Date(r.date) >= since)
    .reduce((sum, r) => sum + r.amountPaise, 0);

  const hasIncome = confirmedIncome.length > 0;
  const templates = incomeTemplates.data ?? [];
  const hasSalaryTemplate = templates.length > 0;

  // UPCOMING: the soonest active income template occurrence within the window that
  // ISN'T already surfaced as a pending confirmation (07-income.md §3 Screen 3:
  // "Shown only when a recurring salary template exists and the next occurrence is
  // within 5 days"). Excludes templates already in pendingIncome to avoid showing
  // the same salary both as UPCOMING and ACTION NEEDED.
  const pendingTemplateIds = new Set(
    pendingIncome.map((p) => p.entry.recurringTemplateId).filter((id): id is number => id != null),
  );
  const upcomingSalary = templates
    .filter((t) => !pendingTemplateIds.has(t.id))
    .map((t) => ({ template: t, ...nextScheduledOccurrence(t.scheduledDay, today) }))
    .filter((u) => u.daysUntil >= 0 && u.daysUntil <= UPCOMING_WINDOW_DAYS)
    // Hide occurrences whose cycle already has ANY templated income row
    // (skipped / early-confirmed) — skipping or confirming makes it vanish.
    .filter(
      (u) =>
        !(templateRows.data ?? []).some(
          (r) =>
            r.recurringTemplateId === u.template.id &&
            isInOccurrenceCycle(entryOccurrenceKey(r), u.template.scheduledDay, u.date),
        ),
    )
    .sort((a, b) => a.daysUntil - b.daysUntil)[0] ?? null;

  // State machine (07-income.md §4 derivation logic): actionNeeded > active >
  // actionNeededDay1 > salaryPending > empty.
  const screenState: IncomeScreenState =
    hasIncome && pendingIncome.length > 0
      ? 'actionNeeded'
      : hasIncome
        ? 'active'
        : pendingIncome.length > 0
          ? 'actionNeededDay1'
          : hasSalaryTemplate
            ? 'salaryPending'
            : 'empty';

  return {
    screenState,
    // Gates the empty / salaryPending zero-states — both branch on income +
    // templates, so wait for both queries' first read before rendering them.
    ready: income.updatedAt !== undefined && incomeTemplates.updatedAt !== undefined,
    allTimeEarnedPaise,
    thisCycleEarnedPaise,
    confirmedIncome,
    pendingIncome,
    hasSalaryTemplate,
    upcomingSalary,
  };
}
