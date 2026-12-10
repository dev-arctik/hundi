// src/notifications/scheduler.ts
// Local notification scheduling engine (Settings → Notifications, frame Fybxj +
// docs/overview.md §Notifications). Hundi has no server for reminders, so every
// recurring reminder is a LOCAL scheduled notification (no internet). This module
// owns: the foreground handler, the Android channel, permission requests, and the
// reschedule reconcile (cancel-all → re-schedule from the current settings + DB).
//
// RECONCILE IS IDEMPOTENT: it cancels ALL previously-scheduled notifications and
// re-schedules from scratch, so toggling/editing never stacks duplicates.
// It runs on app boot, whenever the settings or active-template set changes, and on the first foreground of each new day (all via the NotificationSync bridge in _layout).
//
// DESIGN DEFAULTS (flagged for review — see build-tracker §6 Notifications):
//   • All reminders fire at 09:00 local; the month-end leftover nudge at 19:00.
//   • Salary gets TWO monthly notifications: a heads-up the day before + a
//     confirm prompt on the day (per overview "day before" + "on the due date").
//     They follow the template marked as the salary (F-89); see salaryPlan for the unmarked fallback.
//   • Recurring expense/SIP/piggy → one monthly reminder on each active template's
//     scheduled_day.
//   • An occurrence already SETTLED (confirmed or skipped, early or on the day) gets no reminder (F-39).
//     The reconcile re-runs on every confirm/skip, so the next cycle's reminder is always rescheduled.
//   • The month-end leftover nudge is skipped for a cycle the user already kept in Expense (its redistribute_due key is dismissed), and for the coming cycle when Expense has no leftover right now.
//   • "Daily until confirmed" (overview) is NOT modeled as N daily notifications —
//     a single monthly reminder per item is scheduled; escalation is deferred.
//   • Budget-low alert is EVENT-driven (balance < threshold), which local
//     scheduled triggers can't watch — fired immediately on reconcile when the
//     live balance is already below the threshold; per-spend firing needs a
//     write-path hook (deferred).
//   • Quiet hours: every SCHEDULED reminder whose fire time lands inside the
//     user's window is shifted to the window's END (shiftOutOfQuietHours), so a
//     window overlapping 09:00 / 19:00 genuinely moves those reminders.
//     The immediate budget-low alert gets the same treatment: inside the window it is deferred to the window's end (quietWindowEndAfter), never dropped (F-32).
//
// PERSISTED LOG (F-29): a fired notification should leave an in-app trace in the
// `notifications` table so the Notification Center's EARLIER history is real.
//   • Each scheduled reminder carries `data: { type, route }`; a FOREGROUND
//     received-listener (configureNotificationLogging) logs it when delivered.
//   • The budget-low alert logs DIRECTLY (it always fires from the foreground
//     BudgetAlertSync bridge), so it's reliably recorded.
//   • LIMITATION (deferred): a reminder DELIVERED while the app is backgrounded /
//     killed runs NO JS, so it is NOT logged at delivery time — the OS still shows
//     it, but it won't appear in EARLIER. A true background-fire log would need a
//     background task (expo-task-manager); out of scope here. The Center's live
//     actionable cards (pending confirmations) are unaffected — nothing actionable
//     is lost, only the informational history of background-delivered reminders.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { isInOccurrenceCycle, toLocalDayKey, upcomingCycleEnd } from '@/core/date';
import type { AppSettings, RecurringTemplate, SettledRecurringOccurrence } from '@/db';
import {
  getActiveRecurringTemplates,
  getExpenseBalance,
  getNotificationLog,
  getProfile,
  getSettledRecurringOccurrences,
  logNotification,
  piggyTemplateAcceptsContributions,
} from '@/db';
import { quietWindowEndAfter, shiftOutOfQuietHours } from '@/notifications/quietHours';
import { REDISTRIBUTE_ALERT_TYPE, redistributeAlertKey } from '@/notifications/redistributeAlert';
import {
  dayBeforeSalary,
  dayBeforeSalaryOccurrences,
  monthlyOccurrences,
  needsExplicitDates,
} from '@/notifications/recurrence';
import { formatRupees, formatSignedRupees } from '@/util/money';

const CHANNEL_ID = 'hundi-reminders';
const REMINDER_HOUR = 9; // 09:00 local for all due reminders
const NUDGE_HOUR = 19; // 19:00 for the month-end leftover nudge
// Fixed id for the budget-low alert, so a quiet-hours-deferred one can be found, kept across a reconcile, or cancelled.
const BUDGET_ALERT_ID = 'hundi-budget-low';

// Per-month dedup key (e.g. "2026-06") so each month's fire logs a distinct EARLIER
// row while a same-month re-delivery dedups. Matches useNotificationFeed's cycle key.
function logCycleKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// The `data` payload a scheduled reminder carries so the received-listener can log
// it (type → EARLIER presentation; route → deep-link). Kept minimal — title/body
// come from the delivered notification content.
type ReminderData = { type: string; route?: string };

// Foreground presentation — show the banner + list entry, no sound/badge (finance
// reminders shouldn't be noisy). Call once at module init.
let handlerSet = false;
export function configureNotificationHandler(): void {
  if (handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

// Register the FOREGROUND notification-received listener once. When a reminder is
// delivered while the app is foregrounded, it writes an EARLIER log row (F-29) from
// the notification's `data: { type, route }` + its title/body. Background/killed
// deliveries don't run this — see the header LIMITATION note. Idempotent.
let receivedSub: ReturnType<typeof Notifications.addNotificationReceivedListener> | null = null;
export function configureNotificationLogging(): void {
  if (receivedSub) return;
  receivedSub = Notifications.addNotificationReceivedListener((notification) => {
    const content = notification.request.content;
    const data = content.data as ReminderData | undefined;
    if (!data?.type) return; // only reminders we tagged are logged
    logNotification({
      type: data.type,
      title: content.title ?? '',
      body: content.body ?? '',
      dedupKey: `${data.type}:${logCycleKey()}`,
      route: data.route ?? null,
    });
  });
}

// Create the Android channel (no-op on iOS). Safe to call repeatedly.
export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: '#8B8FFF', // brand accent ($accent)
  });
}

// Ask for permission (prompts the OS dialog the first time). Returns granted.
export async function requestNotificationPermission(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

// True if the app currently HAS notification permission (no prompt).
export async function hasNotificationPermission(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

// True when permission is missing and Android would still show its dialog (no prompt).
// Android 13+ reports a never-asked permission as 'denied' too, so this can't tell first launch from one refusal; app_settings.notification_prompt_asked does that.
export async function canPromptForNotifications(): Promise<boolean> {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  return status !== 'granted' && canAskAgain;
}

// How many future occurrences to pre-schedule on the dated path (days 29–31, or a month dropped as settled).
// Each reconcile re-plans a full year from today, and one runs on every cold start, on every settings or ledger change, and on the first foreground of each new day (useForegroundDay), so the window keeps rolling forward while the app is used at all.
// Accepted limit: someone who doesn't open Hundi for 12 months stops getting these dated reminders until they next open it; days 1–28 on a MONTHLY trigger are unaffected.
// A year away from a manual-first app means its reminders have nothing current to say, so a longer horizon isn't worth more pending alarms.
// Android allows about 500 pending alarms per app and each dated reminder holds one: a day-31 salary uses 36 (on-day, heads-up, nudge), and each template on the dated path adds up to 12.
const ROLLING_MONTHS = 12;

// Tells the scheduler an occurrence needs no reminder; receives the occurrence's fire time.
type OccurrenceFilter = (occurrence: Date) => boolean;
const NONE_SETTLED: OccurrenceFilter = () => false;

// How far back a settled row can matter: the cycle of the NEXT occurrence opens at most one month (31 days) back, so two months is a safe margin.
const SETTLED_LOOKBACK_DAYS = 62;

// True for an occurrence every one of `templates` has already settled (a confirmed or skipped row inside that occurrence's cycle), using the materializer's own cycle window so "settled" means the same thing everywhere.
// Several templates share one reminder only for an unmarked salary (two jobs paid the same day, see salaryPlan): it stays until each of them is settled. No templates → nothing is ever settled.
function settledFilter(templates: RecurringTemplate[], settled: SettledRecurringOccurrence[]): OccurrenceFilter {
  if (templates.length === 0) return NONE_SETTLED;
  return (occurrence) =>
    templates.every((t) =>
      settled.some((r) => r.recurringTemplateId === t.id && isInOccurrenceCycle(r.occurrenceKey, t.scheduledDay, occurrence)),
    );
}

// Schedule a reminder that recurs monthly on `day` at `hour`:`minute`.
//   • Days 1–28 exist in every month → one perpetual MONTHLY trigger (set & forget).
//   • Days 29–31 don't exist in every month → a fixed-day MONTHLY trigger would
//     drift to the wrong day, so we pre-schedule ROLLING_MONTHS explicit dated
//     occurrences, each clamped to its own month's last valid day. The cancel-all
//     reconcile on every reschedule keeps this window topped up.
//   • A MONTHLY trigger can't skip one month, so when `isSettled` drops an occurrence in the window, days 1–28 take the dated path too (F-39).
async function scheduleMonthly(
  day: number,
  hour: number,
  minute: number,
  title: string,
  body: string,
  data: ReminderData,
  isSettled: OccurrenceFilter = NONE_SETTLED,
): Promise<void> {
  const upcoming = monthlyOccurrences(day, hour, minute, new Date(), ROLLING_MONTHS);
  const live = upcoming.filter((timestamp) => !isSettled(new Date(timestamp)));
  if (!needsExplicitDates(day) && live.length === upcoming.length) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
        day,
        hour,
        minute,
        channelId: CHANNEL_ID,
      },
    });
    return;
  }

  // Days 29–31, or a skipped month: one explicit dated notification per remaining occurrence.
  for (const timestamp of live) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: timestamp,
        channelId: CHANNEL_ID,
      },
    });
  }
}

// Schedule a single notification at an explicit epoch-ms timestamp (a DATE trigger).
// Used for the day-before-salary reminders on days 29–31, whose fire time is derived from each real salary occurrence minus 24h (see dayBeforeSalaryOccurrences) rather than a fixed day-of-month that would clamp independently.
async function scheduleAt(
  timestamp: number,
  title: string,
  body: string,
  data: ReminderData,
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: timestamp,
      channelId: CHANNEL_ID,
    },
  });
}

// Schedule a reminder on the calendar day BEFORE each salary occurrence, at hour:minute: the salary heads-up and the month-end leftover nudge both use it.
// Days 1–28 never clamp, so a fixed dayBeforeSalary(day) MONTHLY trigger is correct and simplest.
// Days 29–31 clamp per month, so a fixed day-before would clamp INDEPENDENTLY and could collapse onto the salary day (day 31 → June 30 for both), so each reminder is derived from the real salary occurrence minus 24h instead (DATE triggers).
// `isSettled` is asked about the SALARY occurrence; dropping one also forces the dated path, since a MONTHLY trigger can't skip a month.
async function scheduleDayBeforeSalary(
  salaryDay: number,
  hour: number,
  minute: number,
  title: string,
  body: string,
  data: ReminderData,
  isSettled: OccurrenceFilter = NONE_SETTLED,
): Promise<void> {
  const from = new Date();
  const live = dayBeforeSalaryOccurrences(salaryDay, hour, minute, from, ROLLING_MONTHS, isSettled);
  const nothingDropped = live.length === dayBeforeSalaryOccurrences(salaryDay, hour, minute, from, ROLLING_MONTHS).length;
  if (!needsExplicitDates(salaryDay) && nothingDropped) {
    await scheduleMonthly(dayBeforeSalary(salaryDay), hour, minute, title, body, data);
    return;
  }
  for (const timestamp of live) {
    await scheduleAt(timestamp, title, body, data);
  }
}

// True for a nudge whose cycle needs no "redistribute your leftover?" push, given the SALARY occurrence that ends the cycle (the in-app prompt's own per-cycle key).
//   • The user already chose "Keep in Expense" (or redistributed) for that cycle: its redistribute_due key is dismissed.
//   • It's the coming cycle and Expense has no leftover now. Only Hundi writes move the balance, and NotificationSync re-runs this reconcile whenever a leftover appears or disappears, so today's answer holds for that nudge; later cycles can't be judged yet and stay scheduled.
function nudgeSettledFilter(salaryDay: number): OccurrenceFilter {
  const keptCycles = new Set(
    getNotificationLog()
      .filter((r) => r.type === REDISTRIBUTE_ALERT_TYPE && r.dismissedAt != null)
      .map((r) => r.dedupKey),
  );
  const comingCycleKey = toLocalDayKey(upcomingCycleEnd(salaryDay, new Date()).date);
  const hasLeftover = getExpenseBalance() > 0;
  return (salaryOccurrence) =>
    keptCycles.has(redistributeAlertKey(salaryOccurrence)) ||
    (!hasLeftover && toLocalDayKey(salaryOccurrence) === comingCycleKey);
}

// Deliver the budget-low alert on the reminders channel: immediately, or at `deferUntil` (the quiet window's end) when it's inside quiet hours.
// A bare `trigger: null` would land on Android's default channel with the wrong importance and no brand light, so even the immediate case names the channel.
async function deliverBudgetAlert(title: string, body: string, data: ReminderData, deferUntil: Date | null): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: BUDGET_ALERT_ID,
    content: { title, body, data },
    trigger: deferUntil
      ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: deferUntil.getTime(), channelId: CHANNEL_ID }
      : { channelId: CHANNEL_ID }, // channel-only trigger = deliver now
  });
}

// Which day the salary reminders use, and which income templates they stand in for (skipped by the per-template loop, and settling the salary prompt).
// Marked salary (F-89): its own day, standing in for that one template only, so another income on the same day gets its own reminder.
// The marker counts only on an ACTIVE template; a paused or missing one falls back like an unmarked install.
// No marker: profile.salary_day, standing in for every active income template on that day (the pre-F-89 behaviour, kept exactly).
function salaryPlan(templates: RecurringTemplate[], profileSalaryDay: number | null): { day: number | null; covered: RecurringTemplate[] } {
  const marked = templates.find((t) => t.bucketType === 'income' && t.isSalary);
  if (marked) return { day: marked.scheduledDay, covered: [marked] };
  if (profileSalaryDay == null) return { day: null, covered: [] };
  return { day: profileSalaryDay, covered: templates.filter((t) => t.bucketType === 'income' && t.scheduledDay === profileSalaryDay) };
}

// The tail of the reconcile queue: each reconcile starts only after the previous one has finished.
let reconcileQueue: Promise<void> = Promise.resolve();

// THE RECONCILE, queued. NotificationSync starts one per signature change, and changes can land faster than a run finishes (a switch flipped off and on quickly, or one write that moves several inputs).
// Overlapping runs each cancel before the others schedule, so every reminder ended up scheduled once per run: three quick taps left each one pending three times.
// Running them one at a time keeps the result idempotent, and the last queued run carries the latest settings, so it decides the final schedule.
export function rescheduleNotifications(settings: AppSettings): Promise<void> {
  const run = reconcileQueue.then(() => reconcileNotifications(settings));
  // A failed run must not block the ones queued behind it.
  reconcileQueue = run.catch(() => {});
  return run;
}

// Cancel everything, then re-schedule from the current settings + DB, so it never stacks duplicates as long as runs don't overlap (rescheduleNotifications queues them).
// Skips entirely (after cancelling) if permission isn't granted. Reads the DB synchronously via repo fns.
async function reconcileNotifications(settings: AppSettings): Promise<void> {
  await ensureAndroidChannel();
  // Always start clean so a toggle-off truly removes its notifications.
  // Exception: a budget-low alert deferred past quiet hours is event-driven and can't be re-derived here, so it survives unless budget alerts were turned off.
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    if (n.identifier === BUDGET_ALERT_ID && settings.notifyBudgetAlerts) continue;
    await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }

  if (!(await hasNotificationPermission())) return;

  const profile = getProfile();
  const templates = getActiveRecurringTemplates();
  const settled = getSettledRecurringOccurrences(new Date(Date.now() - SETTLED_LOOKBACK_DAYS * 24 * 60 * 60 * 1000));

  // Reminder fire times, shifted out of the user's quiet-hours window if they
  // would otherwise land inside it (e.g. a 9 AM reminder during an 8–10 AM
  // window fires at 10 AM instead).
  const reminderAt = shiftOutOfQuietHours(REMINDER_HOUR, 0, settings.quietHoursStart, settings.quietHoursEnd);
  const nudgeAt = shiftOutOfQuietHours(NUDGE_HOUR, 0, settings.quietHoursStart, settings.quietHoursEnd);

  const salary = salaryPlan(templates, profile?.salaryDay ?? null);

  // 1. Salary — heads-up the day before + confirm on the day. Both tagged
  //    salary_due → a single EARLIER history row per month.
  if (settings.notifySalaryReminders && salary.day != null) {
    const day = salary.day;
    const salaryData: ReminderData = { type: 'salary_due', route: '/income' };
    // A salary already confirmed or skipped early from UPCOMING needs neither its heads-up nor its on-day prompt (F-39).
    const salarySettled = settledFilter(salary.covered, settled);
    // On-day confirm (clamps per month for days 29–31 via monthlyOccurrences).
    await scheduleMonthly(day, reminderAt.hour, reminderAt.minute, 'Did your salary arrive?', 'Confirm your salary to fill your buckets.', salaryData, salarySettled);
    // Heads-up the day before (clamp-safe for days 29–31, F-37).
    await scheduleDayBeforeSalary(day, reminderAt.hour, reminderAt.minute, 'Payday tomorrow', 'Your salary is expected tomorrow.', salaryData, salarySettled);
  }

  // 2/3/4. Recurring templates → one monthly reminder each, by bucket toggle.
  for (const t of templates) {
    // The salary block above already reminds the templates it stands in for, so skipping them keeps payday from being double-scheduled.
    // Every other income template, including one on the salary day when a salary is marked, gets its own on-day reminder below.
    if (salary.covered.includes(t)) continue;
    const enabled =
      t.bucketType === 'expense'
        ? settings.notifyExpenseReminders
        : t.bucketType === 'investment'
          ? settings.notifyInvestmentReminders
          : t.bucketType === 'piggy'
            ? settings.notifyPiggyReminders
            : t.bucketType === 'income'
              ? settings.notifySalaryReminders // recurring income reminders ride the salary toggle
              : false;
    if (!enabled) continue;
    // A piggy that is gone, redeemed or at its goal gets no contribution (the materializer's own rule), so it gets no reminder either (F-81).
    if (t.bucketType === 'piggy' && !piggyTemplateAcceptsContributions(t)) continue;
    const label = t.description || 'Recurring item';
    // Deep-link the logged row to the bucket the reminder belongs to.
    const route =
      t.bucketType === 'expense'
        ? '/spend'
        : t.bucketType === 'investment'
          ? '/invest'
          : t.bucketType === 'income'
            ? '/income'
            : t.bucketType === 'piggy' && t.piggyBankId != null
              ? `/piggy/${t.piggyBankId}`
              : '/spend';
    await scheduleMonthly(
      t.scheduledDay,
      reminderAt.hour,
      reminderAt.minute,
      `${label} is due`,
      `Confirm "${label}" (${formatRupees(t.defaultAmountPaise)}) for this month.`,
      { type: t.bucketType === 'income' ? 'salary_due' : 'recurring_due', route },
      settledFilter([t], settled),
    );
  }

  // 5. Month-end leftover nudge — day before salary, at 19:00.
  // Same clamp-safe day-before path as the salary heads-up, so a day-31 salary gets its nudge on June 29, not on the June 30 payday itself (F-38).
  if (settings.notifyCycleNudges && salary.day != null) {
    await scheduleDayBeforeSalary(
      salary.day,
      nudgeAt.hour,
      nudgeAt.minute,
      'Redistribute your leftover?',
      'Move any leftover Expense balance into Savings or Investments before your next cycle.',
      { type: 'cycle_nudge', route: '/spend/redistribute' },
      nudgeSettledFilter(salary.day),
    );
  }

  // NOTE: the budget-low alert is NOT scheduled here — it's event-driven off the
  // live Expense balance (BudgetAlertSync in _layout → fireBudgetLowAlert), so it
  // fires the moment a spend crosses the threshold, not on this monthly reconcile.
}

// Fire the budget-low alert. Called by BudgetAlertSync when the live Expense balance crosses below the user's threshold (edge-triggered + latched there, so this never double-fires).
// Inside quiet hours the push waits for the window's end, like every scheduled reminder. No-op without permission.
export async function fireBudgetLowAlert(balancePaise: number, settings: AppSettings): Promise<void> {
  await ensureAndroidChannel();
  if (!(await hasNotificationPermission())) return;
  const title = 'Budget running low';
  const body = `Your Expense balance (${formatSignedRupees(balancePaise)}) is below your alert amount.`;
  const data: ReminderData = { type: 'budget_low', route: '/spend' };
  await deliverBudgetAlert(title, body, data, quietWindowEndAfter(new Date(), settings.quietHoursStart, settings.quietHoursEnd));
  // Log directly — this always fires from the foreground BudgetAlertSync bridge,
  // so it's reliably recorded for EARLIER (dedup per cycle = once per episode).
  // Logged at the crossing even when the push is deferred: quiet hours mute the phone, not the in-app history.
  logNotification({ type: 'budget_low', title, body, dedupKey: `budget_low:${logCycleKey()}`, route: data.route });
}

// Withdraw a budget-low alert still waiting out quiet hours, once the balance has recovered above the threshold (its "running low" copy would be stale by morning).
// A no-op when nothing is pending; an already-delivered alert is untouched.
export async function cancelBudgetLowAlert(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(BUDGET_ALERT_ID);
}

// Cancel everything (used when notifications are globally undesired / permission
// denied so nothing lingers).
export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
