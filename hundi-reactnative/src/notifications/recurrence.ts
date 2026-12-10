// src/notifications/recurrence.ts
// Pure recurrence math — no expo/RN/DB imports, so it's unit-testable. Computes
// the future fire timestamps for a monthly reminder. Days 1–28 exist in every
// month and use a single perpetual MONTHLY OS trigger; days 29–31 do NOT exist
// in every month, so a fixed-day MONTHLY trigger would drift to the wrong day —
// instead we pre-schedule explicit dated occurrences (this module), each clamped
// to its own month's last valid day, refreshed on every reschedule.

import { clampDayToMonth } from '@/core/date';

// A day-of-month exists in EVERY month only when it's ≤ 28; 29/30/31 need the
// per-month clamp + explicit dated scheduling.
export function needsExplicitDates(day: number): boolean {
  return day > 28;
}

// The day-of-month that is "the day before" a monthly salary day. For day ≥ 2
// it's the previous day in the same month. For day 1 the day-before is the
// PREVIOUS month's last day — represented as 31, which scheduleMonthly clamps to
// each month's last valid day (so a 1st-of-month salary gets its heads-up on the
// preceding month's last day, not a wrong same-day "payday tomorrow").
export function dayBeforeSalary(salaryDay: number): number {
  return salaryDay > 1 ? salaryDay - 1 : 31;
}

// The next `count` fire timestamps (epoch ms) for a reminder on `day` of the
// month at hour:minute, starting from `from`. Each occurrence is clamped to its
// own month's last valid day (so 31 → Feb 28/29, Apr 30, …). Occurrences at or
// before `from` are skipped, so the current month is included only if its (already
// clamped) time is still in the future. `from` is injected → deterministic/testable.
export function monthlyOccurrences(
  day: number,
  hour: number,
  minute: number,
  from: Date,
  count: number,
): number[] {
  const out: number[] = [];
  // One occurrence per month; walk forward. Allow a couple of extra iterations
  // beyond `count` in case the current month's occurrence is already past.
  for (let i = 0; out.length < count && i <= count + 1; i++) {
    // Normalise via the Date constructor so month overflow rolls into the year.
    const base = new Date(from.getFullYear(), from.getMonth() + i, 1);
    const year = base.getFullYear();
    const month = base.getMonth();
    const clampedDay = clampDayToMonth(day, year, month);
    const fire = new Date(year, month, clampedDay, hour, minute, 0, 0);
    if (fire.getTime() > from.getTime()) out.push(fire.getTime());
  }
  return out;
}

// One calendar day in milliseconds.
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// True when two epoch-ms timestamps fall on the SAME local calendar day. Used to
// guarantee a "day before" heads-up never shares the salary's own day.
export function isSameCalendarDay(a: number, b: number): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

// "Day before salary" fire timestamps for a salary on `day`: each real (per-month clamped) salary occurrence MINUS 24h, so the reminder lands the actual calendar day before the salary date — never the salary day itself.
// Drives both day-before reminders: the 09:00 "Payday tomorrow" heads-up (F-37) and the 19:00 month-end leftover nudge (F-38).
// This is the clamp-safe path for days 29–31, where scheduling a fixed `dayBeforeSalary(day)` would clamp INDEPENDENTLY and could collapse onto the salary day (e.g. day 31 → June 30 on-day AND day 30 heads-up both resolve to June 30; February collapses 29/30/31).
// Defensive: a reminder still sharing its occurrence's calendar day is DROPPED, and one already at/before `from` is skipped (already past).
// `isSettled` drops the reminder for a salary occurrence that no longer needs it (already confirmed or skipped early, F-39); it receives that SALARY occurrence, not the day-before.
export function dayBeforeSalaryOccurrences(
  day: number,
  hour: number,
  minute: number,
  from: Date,
  count: number,
  isSettled: (salaryOccurrence: Date) => boolean = () => false,
): number[] {
  const out: number[] = [];
  for (const occurrence of monthlyOccurrences(day, hour, minute, from, count)) {
    if (isSettled(new Date(occurrence))) continue;
    const headsUp = occurrence - ONE_DAY_MS;
    if (isSameCalendarDay(headsUp, occurrence)) continue; // never same-day as salary
    if (headsUp <= from.getTime()) continue; // already past → don't fire late
    out.push(headsUp);
  }
  return out;
}
