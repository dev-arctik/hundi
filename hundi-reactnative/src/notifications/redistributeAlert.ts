// src/notifications/redistributeAlert.ts
// The month-end leftover prompt's per-cycle identity: its notification-log type and the dedup key naming the cycle by the date it ends.
// Shared by the in-app prompt (useExpenseData) and the scheduled 19:00 OS nudge (scheduler.ts), so "Keep in Expense" for a cycle silences both.

import { toLocalDayKey } from '@/core/date';

export const REDISTRIBUTE_ALERT_TYPE = 'redistribute_due';

// "redistribute_due:2026-12-23" for the cycle that ends (next salary lands) on Dec 23.
export function redistributeAlertKey(cycleEnd: Date): string {
  return `${REDISTRIBUTE_ALERT_TYPE}:${toLocalDayKey(cycleEnd)}`;
}
