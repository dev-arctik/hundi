// src/core/date.ts
// Date utilities for Hundi's cycle math. Salary day / recurring scheduled day are
// 1–31 (02-data-model.md), but days 29–31 don't exist in every month (February,
// 30-day months). clampDayToMonth resolves a stored day to the actual firing day
// for a given month — the notification scheduler + leftover-redistribute cycle
// math MUST use this so a "31st" payday fires on Feb 28/29 instead of overflowing.

/**
 * Clamp a salary/recurring day (1–31) to the last valid day of the given month,
 * so e.g. day 31 → 28 in a non-leap February, 30 in April. Returns the input day
 * when it's within the month.
 *
 * @param day   The stored day, 1–31.
 * @param year  Full year (e.g. 2026).
 * @param month Month index 0–11 (JS Date convention: 0 = January).
 */
export function clampDayToMonth(day: number, year: number, month: number): number {
  // Day 0 of the next month is the last day of `month`.
  const lastDay = new Date(year, month + 1, 0).getDate();
  return Math.min(Math.max(day, 1), lastDay);
}

/**
 * The NEXT occurrence (today inclusive) of a recurring scheduled day, clamped to
 * the month like the pending materializer (day 31 in June → June 30, never a
 * July-1 rollover). Shared by the UPCOMING selectors (useIncomeData /
 * useExpenseData) and skipUpcomingRecurringEarly so all three agree on which
 * date "the upcoming occurrence" is.
 * Also the Income tab's today-inclusive next-salary date ("Salary due today"), and the base daysToNextSalary builds on.
 *
 * @returns the occurrence Date (local midnight) + whole days until it (>= 0).
 */
export function nextScheduledOccurrence(
  scheduledDay: number,
  today: Date,
): { date: Date; daysUntil: number } {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisMonth = new Date(
    t.getFullYear(),
    t.getMonth(),
    clampDayToMonth(scheduledDay, t.getFullYear(), t.getMonth()),
  );
  const date =
    thisMonth.getTime() >= t.getTime()
      ? thisMonth
      : new Date(
          t.getFullYear(),
          t.getMonth() + 1,
          clampDayToMonth(scheduledDay, t.getFullYear(), t.getMonth() + 1),
        );
  return { date, daysUntil: Math.round((date.getTime() - t.getTime()) / 86_400_000) };
}

/**
 * Whole calendar days until the next salary day STRICTLY after today, clamped to each month (day 31 → Feb 28/29, Apr 30).
 * Strict on purpose: on salary day itself the cycle has just restarted, so the answer is the full cycle (30/31), never 0.
 * Shared by Home's daysToSalary / daily budget and the Expense tab's cycle-end redistribute trigger, so both agree on when a cycle ends.
 *
 * @returns days >= 1.
 */
export function daysToNextSalary(salaryDay: number, today: Date): number {
  // Built on nextScheduledOccurrence so the clamped forward-date maths lives in one place.
  const { daysUntil } = nextScheduledOccurrence(salaryDay, today);
  if (daysUntil > 0) return daysUntil;
  // Today IS salary day: count to the following occurrence, measured from tomorrow plus the one day to get there.
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  return nextScheduledOccurrence(salaryDay, tomorrow).daysUntil + 1;
}

/**
 * The day the current cycle hands over to the next: the next salary day strictly after today (same strict rule as daysToNextSalary), or the month's last day when no salary day is set (manual-only users cycle by calendar month).
 * The cycle-end redistribute prompt keys its window AND its per-cycle dismissal on this date, so "this cycle" means the same thing on every surface.
 *
 * @returns the cycle-end Date (local midnight) + whole days until it.
 */
export function upcomingCycleEnd(salaryDay: number | null, today: Date): { date: Date; daysUntil: number } {
  if (salaryDay == null) {
    const date = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return { date, daysUntil: date.getDate() - today.getDate() };
  }
  const daysUntil = daysToNextSalary(salaryDay, today);
  return { date: new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysUntil), daysUntil };
}

/**
 * Local calendar day as "YYYY-MM-DD" (no UTC shift, unlike toISOString on a local midnight).
 * For stable per-day keys such as notification dedup keys.
 */
export function toLocalDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * The recurring cycle that ENDS at occurrence `occ`: (previous occurrence, occ].
 * The previous occurrence is the same scheduled day one month earlier, clamped
 * (day 31 → Feb 28/29), so 29–31 templates never skip or double a cycle. The ONE
 * source of this window: the repository's pending dedup + early-path deletes
 * (inCycleWindow) and the UPCOMING selectors (isInOccurrenceCycle) all derive
 * from it, so they can never drift apart.
 */
export function occurrenceCycleBounds(
  scheduledDay: number,
  occ: Date,
): { fromExclusive: Date; toInclusive: Date } {
  const prevOcc = new Date(
    occ.getFullYear(),
    occ.getMonth() - 1,
    clampDayToMonth(scheduledDay, occ.getFullYear(), occ.getMonth() - 1),
  );
  return { fromExclusive: prevOcc, toInclusive: occ };
}

/**
 * The occurrence a bucket_entries row settles: its stamped occurrence_date, else its ledger date (legacy rows were dated at the occurrence).
 * The JS twin of the repository's SQL `coalesce(occurrence_date, date)` dedup key, so lists and the materializer agree on what "the same occurrence" means.
 */
export function entryOccurrenceKey(entry: { occurrenceDate: string | null; date: string }): string {
  return entry.occurrenceDate ?? entry.date;
}

/**
 * True when an entry date falls inside the recurring cycle that ENDS at
 * occurrence `occ`: (previous occurrence, occ]. This is the SAME window
 * materializePendingRecurring's dedup query uses, so a hit here also means the
 * due-day pending spawn is blocked — the UPCOMING selectors use it to hide
 * occurrences already handled (early-confirmed, skipped, or due-day resolved).
 */
export function isInOccurrenceCycle(entryDateISO: string, scheduledDay: number, occ: Date): boolean {
  const { fromExclusive, toInclusive } = occurrenceCycleBounds(scheduledDay, occ);
  const time = new Date(entryDateISO).getTime();
  return time > fromExclusive.getTime() && time <= toInclusive.getTime();
}

/**
 * Start of the cycle anchored on a monthly day alone: the most recent
 * occurrence (today inclusive) of `anchorDay`, clamped per month (31 → Feb 28 —
 * a raw Date(y, m, 31) overflows and shifts the boundary, F-15). Null anchor →
 * the 1st of the current calendar month.
 * This is the fallback inside currentSalaryCycle, for when no confirmed salary says when the cycle really began.
 */
export function cycleStartDate(anchorDay: number | null, today: Date): Date {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (anchorDay == null) return new Date(t.getFullYear(), t.getMonth(), 1);
  const thisMonth = new Date(
    t.getFullYear(),
    t.getMonth(),
    clampDayToMonth(anchorDay, t.getFullYear(), t.getMonth()),
  );
  // If this month's anchor day hasn't arrived yet, the active cycle started last month.
  return thisMonth <= t
    ? thisMonth
    : new Date(
        t.getFullYear(),
        t.getMonth() - 1,
        clampDayToMonth(anchorDay, t.getFullYear(), t.getMonth() - 1),
      );
}

/**
 * The current salary cycle and what its start is based on:
 *   salary    → the day the salary was last confirmed
 *   scheduled → the salary's due day, because it has never been confirmed yet
 *   month     → the 1st, because there is no salary to follow
 */
export type SalaryCycle = { start: Date; basis: 'salary' | 'scheduled' | 'month' };

/**
 * A cycle runs from one confirmed salary to the next, so a late salary keeps the previous cycle going instead of resetting on the due date.
 * Pending and skipped salaries, bonuses and other income never start one: the caller passes only the salary template's confirmed rows.
 * The start is local midnight of that row's day, so anything else dated the same day belongs to the new cycle.
 * A salary the user dated in the future is ignored until that day comes, or the current cycle would be empty.
 *
 * @param salaryDay       The active salary template's scheduled day, or null when there is none.
 * @param confirmedDates  Ledger dates (ISO) of that template's confirmed income rows, in any order.
 */
export function currentSalaryCycle(salaryDay: number | null, confirmedDates: string[], today: Date): SalaryCycle {
  if (salaryDay == null) return { start: cycleStartDate(null, today), basis: 'month' };
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getTime();
  const received = confirmedDates.map((iso) => new Date(iso).getTime()).filter((time) => time < tomorrow);
  if (received.length === 0) return { start: cycleStartDate(salaryDay, today), basis: 'scheduled' };
  const latest = new Date(Math.max(...received));
  return { start: new Date(latest.getFullYear(), latest.getMonth(), latest.getDate()), basis: 'salary' };
}

/**
 * Ordinal suffix for a day-of-month: 1 → "1st", 2 → "2nd", 22 → "22nd",
 * 11/12/13 → "11th"/"12th"/"13th". Used for "Monthly · 25th" recurring copy and
 * any day-of-month label. (Previously a private helper duplicated in screens.)
 */
export function ordinal(day: number): string {
  const v = day % 100;
  if (v >= 11 && v <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * The app's one short date: "Sep 3" (short month, then day), matching the .pen row tails.
 * Entry rows, pending "Due …" lines and the confirm popups' overdue line all use it, so the same date never reads "3 Sept" on one screen and "Sep 3" on another (F-60).
 * Returns '' for an unparseable input.
 */
export function formatShortDate(date: number | string | Date): string {
  const d = new Date(date);
  return isNaN(d.getTime()) ? '' : `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}
