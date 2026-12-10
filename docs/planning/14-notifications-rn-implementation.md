# docs/planning/14-notifications-rn-implementation.md
# React Native implementation guide for the Notifications feature — translates the
# stack-agnostic 13-notifications.md spec into concrete Expo / Drizzle / Zustand
# patterns: schema migration, notification service module, Notification Center screen,
# settings integration, permission flow, and boot-completed rescheduling.

# Feature: Notifications — React Native Implementation

**Version:** v1.0
**Status:** Approved — Ready for Implementation
**Type:** Implementation Guide
**Created:** 2026-06-05
**Last Modified:** 2026-06-05

> **Pre-requisite reading:** `docs/planning/13-notifications.md` is the product-level spec for this feature — it defines every notification type, the scheduling model, the data model, deep-link routing, and Settings integration. This document is the RN-layer translation of that spec. Read 13 first.

---

## Problem Statement

The notifications feature is fully specced in `docs/planning/13-notifications.md` but no React Native implementation exists yet. The RN codebase (`hundi-reactnative/`) has:

- The `notification_records` table deferred from the schema (`src/db/schema.ts:6`)
- `app_settings` already has all 7 notification toggles and the threshold column (`src/db/schema.ts:47–53`)
- No `expo-notifications` dependency in `package.json`
- No notification service module, no Notification Center screen, no bell badge reactive value

This guide specifies what to build, in what order, and how each piece maps to the existing codebase patterns.

---

## Goals & Success Criteria

- Salary reminders fire on-device at the right time and deep-link into the Income tab
- Recurring expense and SIP reminders fire and deep-link into the correct tab
- Piggy contribution triggers, budget warnings, and goal-reached alerts fire on-event
- Low-balance and leftover redistribute alerts fire and link to the Expense tab
- The Notification Center screen shows all past and pending notifications grouped by recency
- The bell badge on every tab app bar reflects the unread count reactively
- All toggles in Settings → Notifications suppress or enable each category
- App reboots don't lose scheduled alarms
- Permission request happens at onboarding Done step; graceful degradation if denied

**Definition of done:** A user who completes onboarding with a salary day set should receive a "your salary is expected tomorrow" notification the day before, and "salary day is here" on the day itself, with a tap that opens the Income tab's confirm-salary popup.

---

## Requirements

### Functional Requirements

- **FR-001:** Add `expo-notifications` as a dependency (requires `expo-notifications` + a native rebuild via `expo prebuild` or EAS Build).
- **FR-002:** Add `notification_records` table to the Drizzle schema and generate migration `0003_*`.
- **FR-003:** Implement `NotificationService` singleton — schedules, cancels, and dispatches all alarm types from `13-notifications.md §4`.
- **FR-004:** Implement `NotificationRecordsRepository` — Drizzle access layer for `notification_records` with `watchAll`, `watchUnreadCount`, `insertRecord`, `markRead`, `markAllRead`, `deleteAcknowledged`, `deleteAll`.
- **FR-005:** Implement `useUnreadNotificationCount` — a `useLiveQuery`-backed hook that drives the bell badge.
- **FR-006:** Implement the Notification Center screen at `src/app/notifications.tsx` (route `/notifications`) — a non-shell push route with the `UCeal`-style `AppBar`, filter chips, and three sections (TODAY/NEEDS ATTENTION/EARLIER).
- **FR-007:** Integrate the notification service into the existing repository write paths in `src/db/repository.ts`.
- **FR-008:** Request notification permission on the onboarding Done step (`src/app/onboarding/done.tsx`).
- **FR-009:** Register the boot-completed background task so scheduled alarms survive device reboots.
- **FR-010:** Update Settings (`src/app/settings.tsx` — not yet created) with a Notifications section that reads and writes the `app_settings` toggles and threshold.

### Non-Functional Requirements

- Notification scheduling is idempotent — calling `scheduleRecurringSalaryPair` twice for the same template does not create duplicate alarms.
- The `notification_records` table is append-only except for `is_read` updates and the explicit "Clear all" hard-delete. No silent deletes.
- Auto-cleanup of records older than 90 days runs once per session (not on every write).
- The bell badge reactive value is derived from `useLiveQuery` on `notification_records` — same pattern as `useProfile` (`src/state/useProfile.ts`) and `useSettings` (`src/state/useSettings.ts`).
- All colors, typography, spacing, and radius values come from `@/theme` — no raw literals.
- All new screens and components use the existing shared components (`AppBar`, `Chip`, `Surface`, `Card`, `Button`, `IconButton`, `Divider`, `Icon`).

### Assumptions

- `expo-notifications` will be installed and a new dev-client/EAS build will be triggered by the user before the notifications feature runs on device. The user must approve this rebuild.
- The Settings screen (`/settings`) does not exist yet — FR-010 will need to be deferred until that screen is built, OR the Notifications section can be added as a standalone push route `/settings/notifications` now.
- `piggy_banks` table is not yet in the schema (deferred per `src/db/schema.ts:6`). Notifications that reference a piggy bank (`piggy_credit_trigger`, `piggy_budget_warning`, `piggy_goal_reached`) will be implemented when piggy banks land.

---

## User Stories

| Priority | Story | Acceptance Criteria |
|----------|-------|---------------------|
| Must | As a user with a salary day set, I want to receive a heads-up the day before payday so I know to prepare. | A notification fires at 9 AM on `salary_day - 1`. Tapping navigates to the Income tab. |
| Must | As a user on payday, I want a notification prompting me to confirm my salary so my buckets fill. | A notification fires at 9 AM on `salary_day`. Tapping opens the confirm-salary popup. |
| Must | As a user who dismissed the salary popup, I want daily reminders until I resolve it so I don't forget. | A repeating daily 12 PM notification fires until the pending entry is confirmed or denied. |
| Must | As a user, I want a Notification Center where I can see all reminders at once. | `/notifications` screen shows TODAY, NEEDS ATTENTION, and EARLIER sections with correct cards. |
| Must | As a user, I want to mark all notifications read with one tap. | The `done_all` icon button in the app bar sets `is_read = true` on all records. |
| Should | As a user approaching my expense budget limit, I want a low-balance alert so I can adjust spending. | A notification fires when `Expense.balance` drops below `app_settings.expense_alert_threshold_paise`. |
| Should | As a user with a recurring expense template, I want a reminder on the due date. | A notification fires at 9 AM on `scheduled_day`. Tapping opens the confirm-recurring popup. |
| Should | As a user with surplus at cycle end, I want a redistribute nudge so I don't leave money idle. | A notification fires at 8 PM on `salary_day - 1` (or month-end) when `Expense.balance > 0`. |
| Could | As a user who denied notification permission, I want to re-enable it from the app. | Settings → Notifications shows an "Enable" button that deep-links to OS notification settings. |

---

## Technical Design

### Architecture Overview

```
┌────────────────────── src/db/ ──────────────────────────────────────────┐
│  schema.ts          — add notificationRecords table                      │
│  repository.ts      — call notificationService.* after write paths       │
│  NotificationRecordsRepository  — watchAll / watchUnreadCount / CRUD     │
└────────────────────────────────────────────────────────────────────────┘
                              ↑ reads / writes
┌─────────────── src/core/notifications/ ────────────────────────────────┐
│  NotificationService.ts   — singleton; schedule / cancel / dispatch     │
│  notificationChannels.ts  — channel definitions (salary, recurring,…)   │
│  notificationIds.ts       — deterministic ID formulas                    │
│  notificationHandlers.ts  — handleNotificationTap() → router dispatch   │
└────────────────────────────────────────────────────────────────────────┘
                              ↑ consumed by
┌──────────────── src/state/ ──────────────────────────────────────────── ┐
│  useUnreadNotificationCount.ts   — useLiveQuery → integer badge count    │
│  useNotifications.ts             — watchAll → filtered lists per section │
└────────────────────────────────────────────────────────────────────────┘
                              ↑ consumed by
┌──────────────── src/app/ ────────────────────────────────────────────── ┐
│  notifications.tsx               — Notification Center screen             │
│  onboarding/done.tsx             — permission request on "Open Hundi"    │
└────────────────────────────────────────────────────────────────────────┘
                              ↑ background task
┌──────────────── src/tasks/ ──────────────────────────────────────────── ┐
│  rescheduleOnBoot.ts     — TaskManager background task; rescheduleAll()  │
└────────────────────────────────────────────────────────────────────────┘
```

### Component Breakdown

| Component | File | Purpose |
|-----------|------|---------|
| `notificationRecords` (Drizzle table) | `src/db/schema.ts` | Append-only history table; maps to `13-notifications.md §6.2` |
| `NotificationRecordsRepository` | `src/db/NotificationRecordsRepository.ts` | Drizzle access layer; watch queries and CRUD |
| `NotificationService` | `src/core/notifications/NotificationService.ts` | `expo-notifications` wrapper — schedules, cancels, dispatches |
| `notificationChannels` | `src/core/notifications/notificationChannels.ts` | Channel config (4 channels from `13-notifications.md §4.6`) |
| `notificationIds` | `src/core/notifications/notificationIds.ts` | Deterministic integer ID formulas |
| `handleNotificationTap` | `src/core/notifications/notificationHandlers.ts` | Decodes payload, calls `router.push` / signals |
| `useUnreadNotificationCount` | `src/state/useUnreadNotificationCount.ts` | `useLiveQuery` → integer — drives the bell badge |
| `useNotifications` | `src/state/useNotifications.ts` | Full list → `today`, `needsAttention`, `earlier` sections + filter |
| `Notification Center screen` | `src/app/notifications.tsx` | Full-screen push route; `iydGo` Pencil frame |
| `NotificationCard` | `src/components/notifications/NotificationCard.tsx` | Actionable card (income/recurring/piggy) + acknowledged variant |
| `AlertCard` | `src/components/notifications/AlertCard.tsx` | Alert cards (low-balance, redistribute) |
| `NotificationSectionHeader` | `src/components/notifications/NotificationSectionHeader.tsx` | TODAY/NEEDS ATTENTION/EARLIER eyebrow headers |
| `rescheduleOnBoot` | `src/tasks/rescheduleOnBoot.ts` | `expo-task-manager` background task |

### Data Models / Schema Changes

Add to `src/db/schema.ts` — new table `notification_records` (generate migration `0003_*` via `npx drizzle-kit generate`):

```ts
export const notificationRecords = sqliteTable(
  'notification_records',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    notificationType: text('notification_type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
    relatedEntryId: integer('related_entry_id'),         // FK → bucket_entries.id (nullable)
    relatedTemplateId: integer('related_template_id'),   // FK → recurring_templates.id (nullable)
    relatedPiggyId: integer('related_piggy_id'),         // FK → piggy_banks.id (nullable, deferred)
    payloadJson: text('payload_json'),
  },
  (t) => [
    index('idx_notif_is_read').on(t.isRead),
    index('idx_notif_created_at').on(t.createdAt),
    index('idx_notif_type').on(t.notificationType),
  ],
);

export type NotificationRecord = typeof notificationRecords.$inferSelect;
export type NewNotificationRecord = typeof notificationRecords.$inferInsert;
```

`app_settings` already has all 7 notification columns and the threshold (`src/db/schema.ts:47–53`). No schema change needed there.

### Notification Service — Key Method Signatures

File: `src/core/notifications/NotificationService.ts`

```ts
class NotificationService {
  // Registers channels and tap listeners. Call once in _layout.tsx after DB is ready.
  async bootstrap(): Promise<void>

  // Requests runtime permission. Returns true if granted.
  async requestPermission(): Promise<boolean>

  // Salary pair: "upcoming" (day-1 9 AM) + "due" (salary_day 9 AM).
  async scheduleRecurringSalaryPair(templateId: number, salaryDay: number): Promise<void>

  // Daily 12 PM reminder while salary pending entry is unresolved.
  async scheduleDailyReminder(pendingEntryId: number): Promise<void>
  async cancelDailyReminder(pendingEntryId: number): Promise<void>

  // Recurring expense and investment (SIP) due-date alarms (9 AM on scheduledDay).
  async scheduleRecurringExpensePair(templateId: number, scheduledDay: number): Promise<void>
  async scheduleRecurringSIPPair(templateId: number, scheduledDay: number): Promise<void>

  // Cancel all alarms for a template (used on confirm, deny, and pause).
  async cancelAllForTemplate(templateId: number): Promise<void>

  // Piggy alarms — deferred until piggy_banks table lands.
  async schedulePiggyContribution(piggyId: number, triggerDay: number): Promise<void>

  // End-of-cycle redistribute nudge (8 PM on salary_day-1 or month-end).
  async scheduleLeftoverRedistribute(salaryDay: number | null): Promise<void>

  // Immediate alerts (not scheduled) — low balance, goal reached.
  async dispatchImmediateAlert(type: NotificationType, payload: NotificationPayload): Promise<void>

  // Reschedule all from scratch (called on boot-completed).
  async rescheduleAll(): Promise<void>

  // Cancel entire category (called when a Settings toggle is turned off).
  async cancelCategory(category: NotificationCategory): Promise<void>

  // Reschedule entire category (called when a Settings toggle is turned on).
  async rescheduleCategory(category: NotificationCategory): Promise<void>

  // Handle a tap response — decode payload, call router.
  handleNotificationTap(response: NotificationResponse): void
}

export const notificationService = new NotificationService();
```

### Notification ID Formulas

File: `src/core/notifications/notificationIds.ts`

```ts
// From 13-notifications.md §4.2 — deterministic, stable, cancel-safe.
export const NotifIds = {
  salaryUpcoming: (templateId: number) => 1000 + templateId,
  salaryDue:      (templateId: number) => 2000 + templateId,
  salaryDaily:    (entryId: number)    => 3000 + entryId,
  expenseDue:     (templateId: number) => 4000 + templateId,
  sipDue:         (templateId: number) => 5000 + templateId,
  piggyCredit:    (piggyId: number)    => 6000 + piggyId,
  piggyBudgetWarn:(piggyId: number)    => 7000 + piggyId,
  expenseLowBal:  ()                   => 8000,         // singleton
  leftoverRedist: ()                   => 9000,         // singleton
  piggyGoal:      (piggyId: number)    => 10000 + piggyId,
} as const;
```

### Notification Channel Config

File: `src/core/notifications/notificationChannels.ts`

```ts
// From 13-notifications.md §4.6 — 4 channels, IDs are stable (never change).
export const CHANNELS = [
  { id: 'hundi_salary',    name: 'Salary Reminders',     importance: AndroidImportance.HIGH },
  { id: 'hundi_recurring', name: 'Recurring Reminders',  importance: AndroidImportance.DEFAULT },
  { id: 'hundi_alerts',    name: 'Budget Alerts',        importance: AndroidImportance.HIGH },
  { id: 'hundi_piggy',     name: 'Piggy Bank',           importance: AndroidImportance.DEFAULT },
] as const;
```

### Next Scheduled Time Utility

File: `src/core/date.ts` — extend with:

```ts
// Computes the next wall-clock occurrence of (dayOfMonth, hour, minute) in local
// timezone. If that date has already passed this month, returns next month.
// Used by all timed notification schedulers.
export function nextScheduledTime(dayOfMonth: number, hour: number, minute: number): Date
```

### Reactive State Hooks

`src/state/useUnreadNotificationCount.ts`:
```ts
// Mirrors useProfile / useSettings pattern — useLiveQuery on notification_records
// filtered to is_read = false. Returns integer (0 when no unread).
export function useUnreadNotificationCount(): number
```

`src/state/useNotifications.ts`:
```ts
// Full watchAll list split into today / needsAttention / earlier sections, with
// a filter state (all | income | spend | alerts) applied client-side.
type NotificationFilter = 'all' | 'income' | 'spend' | 'alerts';

export function useNotifications(): {
  today: NotificationRecord[];
  needsAttention: NotificationRecord[];
  earlier: NotificationRecord[];
  filter: NotificationFilter;
  setFilter: (f: NotificationFilter) => void;
  markAllRead: () => void;
  clearEarlier: () => void;
}
```

### Deep-Link Routing

`handleNotificationTap` in `src/core/notifications/notificationHandlers.ts` decodes the `payload_json` and calls `expo-router`'s `router.push` or `router.replace`:

| `notificationType` | Navigation call |
|--------------------|----------------|
| `salary_upcoming` | `router.push('/income')` |
| `salary_due` | `router.push('/income')` + set `showConfirmSalary` signal = `pendingEntryId` |
| `salary_ignored` | Same as `salary_due` |
| `recurring_expense_due` | `router.push('/spend')` + set `showConfirmExpense` signal = `pendingEntryId` |
| `recurring_investment_due` | `router.push('/invest')` + set `showPendingSIP` signal = `pendingEntryId` |
| `expense_low_balance` | `router.push('/spend')` |
| `leftover_redistribute` | `router.push('/spend')`, then `router.push('/leftover-redistribute')` |
| `piggy_*` | `router.push('/spend')` (+ piggy-specific sub-route when that screen exists) |

Signals (nullable atom per popup type) live in `src/state/` — each tab screen observes its relevant signal; when non-null, the popup opens on first render, then the signal resets to null on dismiss.

### Integration Points

Calls to `notificationService.*` must be added to `src/db/repository.ts` at the following write paths:

| Write function | After success, call |
|----------------|---------------------|
| `runOnboardingTransaction` (salary not skipped) | `scheduleRecurringSalaryPair(templateId, salaryDay)` — only if a salary recurring template is created during onboarding (currently not auto-created; add as part of this feature) |
| `addRecurringTemplate` (bucketType = 'income') | `scheduleRecurringSalaryPair(newId, scheduledDay)` |
| `addRecurringTemplate` (bucketType = 'expense') | `scheduleRecurringExpensePair(newId, scheduledDay)` |
| `addRecurringTemplate` (bucketType = 'investment') | `scheduleRecurringSIPPair(newId, scheduledDay)` |
| `setRecurringActive(id, false)` | `cancelAllForTemplate(id)` |
| `setRecurringActive(id, true)` | reschedule for the relevant type (query template to determine type) |
| `confirmPendingEntry` (future — salary confirm) | `cancelAllForTemplate(templateId)`, `cancelDailyReminder(entryId)`, `scheduleRecurringSalaryPair(templateId, salaryDay)` (next cycle), `scheduleLeftoverRedistribute(salaryDay)` |
| `confirmPendingEntry` (recurring expense) | `cancelAllForTemplate(templateId)`, `scheduleRecurringExpensePair(templateId, nextCycleDay)` |
| `addEntry` (any expense that reduces Expense balance) | check balance vs threshold → `dispatchImmediateAlert('expense_low_balance', ...)` |

`repository.ts` must import `notificationService` from `src/core/notifications/NotificationService.ts`. All `notificationService` calls are fire-and-forget (`void`-returning async) — they do not block the synchronous Drizzle transaction.

---

## Implementation Plan

### Phases

| Phase | Tasks | Dependencies |
|-------|-------|-------------|
| A — Schema + Data Layer | Add `notificationRecords` to schema. Generate migration `0003_*`. Run `expo prebuild` / EAS rebuild. Add `NotificationRecordsRepository`. Export from `src/db/index.ts`. | `expo-notifications` installed first (needs native rebuild) |
| B — Notification Service | Create `src/core/notifications/` folder. Implement `notificationIds.ts`, `notificationChannels.ts`, `NotificationService.ts`. Add `nextScheduledTime` to `src/core/date.ts`. Hook `bootstrap()` into `_layout.tsx` after DB is ready. | Phase A complete |
| C — Reactive State | Implement `useUnreadNotificationCount` and `useNotifications` hooks in `src/state/`. Add bell badge to `AppBar.tsx` (observe `useUnreadNotificationCount`, swap `IconButton` for badge variant when > 0). | Phase B complete |
| D — Notification Center Screen | Create `src/app/notifications.tsx` and `src/components/notifications/` folder. Implement `NotificationCard`, `AlertCard`, `NotificationSectionHeader`. Register `/notifications` route in the `Stack` in `_layout.tsx`. | Phase C complete |
| E — Permission + Onboarding | Add permission request to `done.tsx` — after `submit()` succeeds, call `notificationService.requestPermission()`. Show inline banner on denial. | Phase D complete (or can be parallelized after Phase B) |
| F — Repository Integration | Add `notificationService.*` calls in `repository.ts` at all write paths from the integration table above. | Phase B complete |
| G — Boot-Completed Task | Create `src/tasks/rescheduleOnBoot.ts` using `expo-task-manager`. Register in `app.json` with the correct `backgroundModes`. | Phase B complete |
| H — Settings Integration | When the Settings screen is built, add a Notifications section that reads/writes the `app_settings` notification columns via `saveSplit`-style mutations. Toggle-off calls `notificationService.cancelCategory(...)`. | Phase D complete |

### Suggested Build Order

Build **A → B → F** first — gets scheduling working end-to-end on real data even without the UI. Then **C → D** for the visible screen. Then **E** for the permission flow. Then **G** for reboot resilience. **H** is last because it depends on the Settings screen existing.

---

## Testing Strategy

- [ ] **Unit — NotificationService scheduling:** Mock `expo-notifications`. Call `scheduleRecurringSalaryPair(3, 15)` and assert that IDs 1003 (upcoming) and 2003 (due) are scheduled at the correct wall-clock times.
- [ ] **Unit — nextScheduledTime:** Test that a day-of-month already passed this month returns a date in next month.
- [ ] **Unit — idempotency:** Call `scheduleRecurringSalaryPair` twice for the same templateId. Assert only one alarm pair exists (second call no-ops because pending entry already exists).
- [ ] **Unit — cancelAllForTemplate:** After scheduling, call cancel. Assert both alarm IDs are cancelled.
- [ ] **Integration — notificationRecords repository:** Insert a record, `watchAll()` emits it. `markAllRead()` flips `is_read`. `deleteAcknowledged()` removes read records. Unread records survive `deleteAcknowledged`.
- [ ] **Integration — useUnreadNotificationCount:** With 3 unread records, hook returns 3. After `markAllRead`, returns 0.
- [ ] **Integration — section grouping:** A record with `createdAt = today` and `is_read = false` lands in `today`. A record with `createdAt = yesterday` and `is_read = false` lands in `needsAttention`. A record with `is_read = true` lands in `earlier`.
- [ ] **Edge case — permission denied:** When `requestPermission()` returns false, all schedule calls no-op. `useUnreadNotificationCount` still works. Notification Center shows empty state.
- [ ] **Edge case — salary_day = null:** No salary pair is scheduled. `scheduleLeftoverRedistribute(null)` uses month-end fallback. No crash.
- [ ] **Edge case — threshold = 0:** `dispatchImmediateAlert` fires on any spend. Settings UI minimum of ₹100 (100 paise) is enforced.
- [ ] **Edge case — boot-completed:** After calling `rescheduleAll()`, assert all active templates and piggy banks have their alarms re-created. Stale IDs from the previous session are cancelled first.
- [ ] **Manual — device test:** With a salary day of `today + 1` in the test profile, advance device clock to `today` at 9 AM and confirm the "salary day is here" notification appears and deep-links correctly.

---

## Rollout & Deployment

**No feature flag** — notifications is a cohesive feature; ship it complete or hold it entirely.

**Dependency install:** `expo install expo-notifications expo-task-manager` — this modifies `package.json` and requires a native rebuild. The user must run `expo prebuild` (or trigger an EAS Build) before testing on device. Web and Expo Go do not support `expo-notifications` fully.

**Migration:** Migration `0003_*` is generated by running `npx drizzle-kit generate` after the schema addition in Phase A. The migration file is committed alongside the schema change. Existing users' `app_settings` rows already have the notification columns (added in the current schema); no data migration is needed for `app_settings`.

**Rollback:** Remove the `notificationRecords` table via a `0004_*` drop migration. Cancel all pending notifications via `notificationService.cancelAll()` before rollback.

**`app.json` additions for background task:**
```json
{
  "expo": {
    "android": {
      "permissions": ["POST_NOTIFICATIONS", "SCHEDULE_EXACT_ALARM", "RECEIVE_BOOT_COMPLETED"]
    },
    "plugins": [
      ["expo-notifications", {
        "icon": "./assets/images/notification-icon.png",
        "color": "#6366F1",
        "sounds": []
      }]
    ]
  }
}
```

---

## Risks & Mitigations

| Risk | Severity | Likelihood | Mitigation |
|------|----------|-----------|------------|
| **`expo-notifications` requires native rebuild** — breaks Expo Go workflow | High | High | Accept: document the rebuild step clearly in Phase A. Team switches to dev-client after this feature. |
| **SCHEDULE_EXACT_ALARM permission dialog** on Android 12+ — setup friction | Med | High | Show an explainer in the permission flow at onboarding Done step; provide a [Grant] button in Settings → Notifications if not granted. |
| **Boot-completed alarm loss** — rescheduling is async and can fail silently | Med | Low | `rescheduleAll` wraps all scheduling in try/catch; logs failures to a local error store (or console in dev). Pending entries in the DB serve as a fallback — they remain visible in tab ACTION NEEDED sections. |
| **Drizzle transaction + async notification calls** — notification fires before DB write commits | Low | Low | All `notificationService.*` calls are placed AFTER the Drizzle `.run()` / `.transaction()` call returns. Fire-and-forget pattern; the scheduler does not roll back on DB failure. |
| **Multiple salary templates** (multiple income sources) — ID space collision | Low | Low | ID formulas use `templateId` offsets per `notificationIds.ts`. Each template gets its own ID range. Tested in unit tests. |
| **Settings screen not yet built** — FR-010 (toggle integration) blocked | Low | High | Build notifications feature through Phase G; Settings integration (Phase H) is deferred and called out explicitly as a follow-up. Toggles are already in the DB — just not yet surfaced in UI. |

---

## Open Questions

- [ ] **OQ-1: Salary recurring template auto-creation during onboarding** — `runOnboardingTransaction` does not currently create a `recurring_templates` row for the salary. Should a salary recurring template be auto-created at onboarding completion (using `profile.salary_day` and `profile.monthly_expected_income`) so the notification scheduler has a `templateId` to work with? Or should the recurring template be created only when the user explicitly sets up a recurring income in the Income tab? — Needs answer from Devansh before Phase A begins.

- [ ] **OQ-2: expo-notifications notification icon asset** — The `app.json` plugin config references `./assets/images/notification-icon.png`. This asset does not currently exist. Should the hundi logo adaptive foreground SVG (`design/assets/hundi-logo-adaptive-foreground.svg`) be used, or a monochrome icon? What size? — Needs answer before Phase A build.

- [ ] **OQ-3: Foreground notification suppression** — Per `13-notifications.md §10`, when the app is in foreground, the system OS banner is suppressed and a `notification_records` row is inserted directly. The bell badge updates reactively. This requires a `NotificationReceived` listener in `NotificationService`. Confirm this behavior is desired — or should the OS banner still show while the user is in the app? — Needs answer from Devansh before Phase B.

- [ ] **OQ-4: Quiet hours enforcement** — `app_settings` has `quiet_hours_start` and `quiet_hours_end` columns but they are not yet used. Should `NotificationService` check these before dispatching immediate alerts (`expense_low_balance`, `piggy_goal_reached`)? Timed alarms (9 AM salary) are assumed to always be OK since the user sets the salary day. — Needs answer before Phase F.

---

## References

| Document | Relationship |
|----------|-------------|
| [`docs/planning/13-notifications.md`](13-notifications.md) | Primary product spec — this doc is the RN-layer implementation of that spec |
| [`docs/planning/01-phase1-architecture.md §1`](01-phase1-architecture.md) | Route graph — `/notifications` route must be added as a non-shell Stack route |
| [`docs/planning/02-data-model.md`](02-data-model.md) | Data model — `notification_records` is migration v3 (now `0003_*` in Drizzle) |
| [`docs/planning/07-income.md §5`](07-income.md) | Salary-cycle logic — triggers for salary notification types 1–3 |
| [`docs/planning/08-expense.md §6`](08-expense.md) | Recurring expense materialization — trigger for type 4; leftover redistribute type 9 |
| [`docs/planning/10-investment.md §6`](10-investment.md) | SIP recurring template — trigger for type 5 |
| [`docs/planning/11-piggy-bank.md §6`](11-piggy-bank.md) | Piggy contribution trigger, budget warning, goal-reached — types 6, 7, 10 |
| [`docs/planning/12-settings.md`](12-settings.md) | Settings — Notifications toggles and threshold field |
| `src/db/schema.ts` | Drizzle schema — add `notificationRecords` table |
| `src/db/repository.ts` | Repository — add notification service calls after write paths |
| `src/app/_layout.tsx` | Root layout — add `notificationService.bootstrap()` after DB ready; add `/notifications` route to Stack |
| `src/app/onboarding/done.tsx` | Onboarding Done — add permission request before/after `submit()` |
| `src/state/useProfile.ts` | Pattern reference — `useLiveQuery` hook pattern to copy for `useUnreadNotificationCount` |
| `src/state/useSettings.ts` | Pattern reference — `useLiveQuery` hook pattern for notification hooks |
| `src/components/AppBar.tsx` | Bell badge integration point — add unread count badge to trailing actions |
| `src/core/date.ts` | Extend with `nextScheduledTime` utility |

---

*Created: 2026-06-05*
