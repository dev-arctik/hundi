# docs/planning/13-notifications.md
# Notifications feature — stack-agnostic spec: Notification Center screen (iydGo),
# scheduling architecture, notification types catalog, deep-link routing, storage
# model, OS notification-permission flow, and Settings integration. Describes the
# logic, triggers, timing, and data model so any language/framework can build it.

**Type:** Implementation Guide
**Status:** Approved — Ready for Implementation
**Created:** 2026-05-31
**Author:** Devansh Raj

---

## 1. Overview

The notifications feature has two distinct halves:

1. **Notification Center screen** (`iydGo`) — an in-app list of all past and pending notifications, grouped by recency and urgency. The user reads it by tapping the bell icon on any tab app bar.
2. **Notification system** — the underlying notification service module that schedules, cancels, reschedules, and dispatches local on-device notifications to the OS (Phase 1), and accepts pushes from a push-notification service driven by the backend (Phase 2).

**Manual-first principle (Core Rule #1, `docs/overview.md §Key Platform Rules`):** Notifications in Hundi are reminders only. They surface an event and ask the user to act. They never auto-log anything. Salary reminders, recurring expense alerts, piggy bank credit prompts, and leftover redistribute nudges all require an explicit user tap — Confirm or Deny — before any `bucket_entries` row is written. No notification causes a write on its own.

**Phase scope:**

| Phase | Mechanism | What it covers |
|-------|-----------|----------------|
| Phase 1 | A local (on-device) notification scheduler with exact-time scheduling | All salary, recurring, piggy, leftover, and alert notifications |
| Phase 2 | A push-notification service (server-triggered) | Admin-pushed tips, announcements, system messages |

This document covers Phase 1 fully and notes Phase 2 boundaries where relevant.

---

## 2. Notification Center Screen Spec

### 2.1 Frame Reference

Pencil frame: `iydGo` — "Notifications — Center"
Canvas position: x=1364, y=9142
Frame: 360 × (tall — clips overflow), `fill: $bg-light`, `layout: vertical`, `clip: true`

### 2.2 Screen Layout

```
┌─────────────────────────────────────────────────┐
│  [← Notifications]           [done_all icon]    │  ← qIvja UCeal app-bar ref
│                                                 │    "Notifications" title, back arrow
│                                                 │    right action: done_all (mark all read)
│  [All] [Income] [Spend] [Alerts]                │  ← R4nrp filter-row
│                                                 │    chip-selection refs; "All" active (eOmyN)
│                                                 │    others inactive (c19HY)
│  TODAY · NEW                                  3 │  ← section-TODAY (mGPRy)
│  ┌─────────────────────────────────────────┐    │    eyebrow: $accent, bold, $ls-widest
│  │ [payments icon]  Gradscaler salary due  │    │    count: $text-secondary
│  │                  today                  │    │    card-income-due (JFmSy)
│  │ ₹45,000 expected · confirm to split ... │    │    raised neumorphic: blur=7 offset=±3
│  │                     [Edit]  [Confirm ₹] │    │    actions: Edit ghost + Confirm primary
│  └─────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────┐    │    card-recurring-expense (wsm5c)
│  │ [restaurant icon]  Netflix subscription │    │    $spent-top icon, title + body
│  │                    due                  │    │
│  │ ₹649 · monthly recurring. Tap Confirm  │    │
│  │                     [Skip]  [Confirm ₹] │    │
│  └─────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────┐    │    card-piggy-credit (B95CoC)
│  │ [savings icon]  Add to Trip to Goa      │    │    $saved-top icon
│  │                 piggy bank?             │    │
│  │ ₹1,500 scheduled for today ...          │    │
│  │                   [Skip]  [Add ₹1,500]  │    │
│  └─────────────────────────────────────────┘    │
│                                                 │
│  NEEDS ATTENTION                              2 │  ← section-NEEDS-ATTENTION (o7d8lB)
│  ┌─────────────────────────────────────────┐    │    eyebrow: $saved-top (amber), bold
│  │ [warning icon]  You've used 80% of     │    │    card-attn-low-expense (wI2iV)
│  │                 your Expense budget     │    │
│  │ ₹57,600 of ₹72,000 spent this cycle.   │    │
│  │         [Dismiss]  [View spending]     │    │
│  └─────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────┐    │    card-attn-redistribute (v3rwy)
│  │ [celebration icon]  You saved ₹14,400   │    │    $accent icon
│  │                     this cycle 🎉       │    │
│  │ Redistribute the surplus to Savings ... │    │
│  │    [Keep in Expense]  [Redistribute]   │    │
│  └─────────────────────────────────────────┘    │
│                                                 │
│  EARLIER                           [Clear all]  │  ← section-EARLIER (v8tjP)
│  ┌─────────────────────────────────────────┐    │    eyebrow: $text-secondary
│  │ [calendar icon]  Salary expected        │    │    "Clear all" ghost btn (F5u97o)
│  │                  tomorrow         Yesterday│  │    income heads-up acknowledged (z9U421)
│  │ Gradscaler · ₹45,000 · heads-up         │    │    $bg-elevated fill, opacity: 0.85
│  │ confirmed.                              │    │
│  └─────────────────────────────────────────┘    │
│  [Piggy goal reached — 2d ago]                  │    uQt0w (celebration icon, $saved-top)
│  [Backup exported — 4d ago]                     │    e4dhta ($success icon, cloud_done)
│                                                 │
│  [tune icon]  Notification settings             │  ← oIyu0 chip-assist (T8Xhh ref)
│                                                 │    footer, centered, links to Settings
└─────────────────────────────────────────────────┘
```

### 2.3 Section Groups

The Notification Center uses three named sections. The grouping logic drives both the design source and the client implementation:

| Section | Pencil ID | Eyebrow style | Content rule |
|---------|-----------|---------------|--------------|
| TODAY · NEW | `mGPRy` | `$accent`, bold, `$ls-widest` | All unread notifications dated today; shown in descending urgency (actionable first) |
| NEEDS ATTENTION | `o7d8lB` | `$saved-top` (amber), bold | Unread alerts that are not due today — low-balance warnings, leftover redistribute prompts (see §3 for distinction) |
| EARLIER | `v8tjP` | `$text-secondary` | All read / acknowledged notifications, newest first. Dimmed: `$bg-elevated` fill, `opacity: 0.85` |

Section count badge: a `W9BpFE` (TypeStyle/Meta) ref showing the numeric count in `$text-secondary` to the right of the eyebrow. Hidden when count = 0.

**Section visibility rule:** A section is hidden entirely (not rendered) when it has zero items. The EARLIER section's "Clear all" button hard-deletes acknowledged records from the data store (see §6.3).

### 2.4 Notification Card Anatomy

All interactive (today/attention) notification cards share this structure:

```
card (frame, $bg-light, $r-md, raised neumorphic blur=7 offset=±3, padding: $s4, gap: $s4)
├── row-content (horizontal, gap: $s3, width: fill_container)
│   ├── icon-tile (32×32 frame, $inset-fill, $r-pill, justifyContent: center, alignItems: center)
│   │     └── icon (18×18, Material Symbols Rounded, semantic color)
│   └── text-col (vertical, gap: 2, width: fill_container)
│         ├── title (mtYN5 ref, fontWeight: 600, $lh-headline, textGrowth: fixed-width)
│         └── body (msd0v ref, $text-secondary, $lh-body, textGrowth: fixed-width)
└── row-actions (horizontal, justifyContent: end, alignItems: center, gap: $s3)
      ├── [secondary ghost btn] (F5u97o ref, small — for "Skip", "Edit", "Dismiss", "Keep in Expense")
      └── [primary btn] (h4eoD ref — for "Confirm ₹X", "Add ₹X", "Redistribute", "View spending")
```

Acknowledged (EARLIER) cards use a simpler layout:

```
card (frame, $bg-elevated, $r-md, no shadow, padding: $s4, gap: $s3, opacity: 0.85)
├── icon-tile (same 32×32 pattern)
└── main-col (vertical, gap: 2, width: fill_container)
      ├── header (horizontal, justifyContent: space_between, gap: $s2)
      │     ├── title (mtYN5 ref, fontWeight: 600, textGrowth: fixed-width, width: fill_container)
      │     └── timestamp (QBOvd/Micro ref, $text-secondary)
      └── body (msd0v ref, $text-secondary, $lh-body, textGrowth: fixed-width)
```

### 2.5 Filter Row

```
R4nrp: horizontal, gap: $s2, padding: [$s4, $s5], alignItems: center, width: fill_container
  Z1cjmC  "All"    — eOmyN (chip-selection-active-text ref) — active state
  w4GhSC  "Income" — c19HY (chip-selection-inactive-text ref) — inactive
  qjy4U   "Spend"  — c19HY — inactive
  j9O7Q   "Alerts" — c19HY — inactive
```

Tapping a filter chip: swaps active/inactive state (one active at a time), re-filters the notification list in the Notification Center's reactive state. The filter scopes which `NotificationRecord.notificationType` values are shown. "All" shows everything.

| Chip | Types shown |
|------|-------------|
| All | Every type |
| Income | `salary_due`, `salary_upcoming`, `salary_ignored` |
| Spend | `recurring_expense_due`, `recurring_investment_due` |
| Alerts | `expense_low_balance`, `leftover_redistribute`, `piggy_goal_reached`, `piggy_credit_trigger`, `piggy_budget_warning` |

### 2.6 App Bar

`qIvja` — UCeal ref (back-only app bar with right icon button):
- Title: "Notifications" (overrides `Sl5Da` descendant)
- Right action: `done_all` icon (Material Symbols Rounded) — tapping marks all notifications read (sets `NotificationRecord.isRead = true` for all)
- The `tI6oV` (save button area from UCeal) is disabled (`enabled: false`) and replaced with the `done_all` icon

### 2.7 Footer

`Y8Qgs` — centered, `padding: [$s4, 0, $s2, 0]`:
- `oIyu0` — T8Xhh chip-assist ref with `tune` icon, label "Notification settings"
- Tapping navigates to Settings → Notifications section (route `settingsNotifications`) — see §8.

### 2.8 Empty State

When all three sections are empty (no notifications at all):

```
body centered:
  [notifications_off icon, $text-secondary, 40×40]
  "All quiet here" — H1 heading, $text-secondary
  "Your reminders and alerts will appear here when something needs attention."
  — body text, $text-secondary, centered, textGrowth: fixed-width
```

No Pencil frame currently exists for this state — implement using the shared empty-state component (conceptual location: shared/core components, feedback group) with the above copy.

### 2.9 Component Composition Map

| Section | Component | Kit ref / Pencil ID |
|---------|-----------|---------------------|
| Screen root | Notification Center screen — feature module `notifications`, screens | `iydGo` |
| App bar | App bar component | `UCeal` (`qIvja`) |
| Filter row | Notification filter row component — feature `notifications`, components | `R4nrp` |
| Section header | Notification section header — inline component | `mGPRy/zrrH7`, `o7d8lB/mV5XR`, `v8tjP/spYQJ` |
| Actionable card (income, expense, piggy) | Actionable notification card — feature `notifications`, components | `JFmSy`, `wsm5c`, `B95CoC` |
| Alert card (low balance, redistribute) | Alert notification card — feature `notifications`, components | `wI2iV`, `v3rwy` |
| Acknowledged card | Acknowledged notification card — feature `notifications`, components | `z9U421`, `uQt0w`, `e4dhta` |
| Empty state | Shared empty-state component | — |
| Footer settings chip | Shared chip component (chip-assist) | `oIyu0` (`T8Xhh`) |

### 2.10 Reactive State Chain

```
notificationCenter (reactive)        observes the notification_records entity
  → notificationRecords (reactive)   observable List<NotificationRecord>
  → notificationFilter (state)       selected filter (All/Income/Spend/Alerts)

Derived at presentation layer from notificationCenter:
  todayNewNotifications           List<NotificationRecord> — today + unread
  attentionNotifications          List<NotificationRecord> — older unread non-actionable alerts
  earlierNotifications            List<NotificationRecord> — read/acknowledged, newest first

markAllRead (action)               updates isRead on all records
clearEarlier (action)              hard-deletes EARLIER section records
```

**Reactive state location:** feature module `notifications`, state/providers folder.

The notification-records reactive value observes the `notification_records` entity via the data-access layer's "watch all" query. Any write to that entity (new notification recorded, mark-as-read) re-emits and triggers a rebuild of the Notification Center screen. (This is the standard "computed value that re-emits when its source changes" pattern used across the app.)

---

## 3. Notification Types Catalog

Every notification Hundi can generate, with its trigger, copy, settings toggle, and deep-link destination.

| # | Name | `notificationType` key | Trigger condition (source doc) | Title | Body | When scheduled | Deep-link destination | Settings toggle (§8) |
|---|------|----------------------|-------------------------------|-------|------|---------------|----------------------|---------------------|
| 1 | Salary upcoming | `salary_upcoming` | Day before `profile.salary_day` (doc `07 §5`) | "Your salary is expected tomorrow" | "{source} · ₹{expected} — heads-up for tomorrow" | `scheduled_day - 1` at 9:00 AM | Income tab → Upcoming section | "Salary reminders" |
| 2 | Salary due | `salary_due` | On `profile.salary_day` — a pending entry is created (doc `07 §5`) | "Salary day is here" | "{source} · ₹{expected} — tap to confirm and split into your buckets." | Exact-time alarm at `scheduled_day` 9:00 AM | Income tab → `Sg5xn` Confirm Salary Popup | "Salary reminders" |
| 3 | Salary ignored (daily reminder) | `salary_ignored` | Every day the pending salary entry persists unresolved (doc `07 §5`; `06 §4.4`) | "Still waiting on your salary" | "You haven't confirmed {source} salary yet — tap to review." | Daily at 12:00 PM until user Confirms or Denies | Income tab → `Sg5xn` Confirm Salary Popup | "Salary reminders" |
| 4 | Recurring expense due | `recurring_expense_due` | On `recurring_templates.scheduled_day` for a `bucket_type = expense` template (doc `08 §6`) | "{template.description} is due" | "₹{default_amount} · monthly recurring. Confirm to log this expense." | Exact-time alarm at `scheduled_day` 9:00 AM | Expense tab → `VmDPA` Confirm Recurring Popup | "Recurring reminders" |
| 5 | Recurring investment (SIP) due | `recurring_investment_due` | On `recurring_templates.scheduled_day` for `bucket_type = investment` (doc `10 §6.2`) | "{template.description} SIP due" | "₹{default_amount} · monthly SIP. Confirm to log this investment." | Exact-time alarm at `scheduled_day` 9:00 AM | Investments tab → action-needed surface `Kdx9o`; tapping the pending SIP row opens SIP confirm popup `CxqiZ` | "Recurring reminders" |
| 6 | Piggy credit trigger (custom date) | `piggy_credit_trigger` | On `piggy_banks.trigger_day` when `trigger_type = specific_date` and `action_required = false` (doc `overview.md §Piggy Bank`) | "Time to add to {piggy.name}" | "₹{monthly_amount} scheduled today · from Expense bucket." | Exact-time alarm at `trigger_day` 9:00 AM | Expense tab → Piggy Bank contribution confirm popup `U9BoS` | "Piggy reminders" |
| 7 | Piggy budget warning | `piggy_budget_warning` | Before piggy `trigger_day` if `Expense.balance < piggy.monthly_amount_paise` (tech-overview §Notification Types) | "Low Expense balance for {piggy.name}" | "₹{balance} left in Expense — may not cover ₹{monthly_amount} piggy contribution on {trigger_day}." | 1 day before `trigger_day` 10:00 AM | Expense tab | "Piggy reminders" |
| 8 | Expense low balance | `expense_low_balance` | Service layer: `Expense.balance` drops below user-set threshold in `app_settings.expense_alert_threshold_paise` (overview.md §Notifications System) | "Expense budget running low" | "₹{balance} left until next salary on {salary_day}." | Triggered immediately on balance drop event | Expense tab | "Budget alerts" (with amount threshold field) |
| 9 | Leftover redistribute | `leftover_redistribute` | Day before `profile.salary_day` OR last day of calendar month if `salary_day` is null; only fires when `Expense.balance > 0` (doc `06 §9.1`; `08 §10`) | "You saved ₹{balance} this cycle 🎉" | "Redistribute the surplus to Savings or Investment before salary lands tomorrow?" | Computed trigger date at 8:00 PM | Expense tab → `DneUi` Leftover Redistribute screen | "End-of-cycle nudges" |
| 10 | Piggy goal reached | `piggy_goal_reached` | Service layer: after any `addPiggyCredit()`, check `SUM(bucket_entries WHERE piggy_bank_id = X) >= piggy_banks.goal_amount_paise` (tech-overview §Notification Types) | "{piggy.name} is full! 🎉" | "₹{goal_amount} saved. Tap Redeem when you're ready." | Immediate — triggered on balance check post-write | Expense tab → Piggy Bank detail screen | "Piggy reminders" |
| 11 | App tips / updates | `admin_push` | Admin-controlled via the backend's `POST /notifications/send` endpoint (Phase 2 only, tech-overview §API) | Admin-authored | Admin-authored | Delivered via the push-notification service | Depends on content | "App updates" (Phase 2) |

**Notes on triggering conditions:**

- Notifications 1–3 (salary) reference doc `07-income.md §5` (salary-cycle logic and the Day-1 / Action-Needed state machine). Salary notifications are only scheduled when `profile.salary_day` is non-null AND a `recurring_templates` row exists for the salary source.
- Notifications 4–5 (recurring) reference doc `08-expense.md §6` and the equivalent Investment tab flow (`10-investment.md §6`). They are scheduled on template creation and rescheduled on each confirmed cycle.
- Notifications 6–7 (piggy) reference `docs/overview.md §Piggy Bank` and the Piggy Bank contribution flow (`11-piggy-bank.md §6`). Notification 6 only fires for `trigger_type = specific_date`. Direct-cut piggies show the contribution in the income popup, not as a separate notification. Manual piggies have no trigger notification.
- Notifications 8 and 10 are service-layer triggered on data-store write events, not scheduled by the timed-alarm path. They are dispatched immediately when the balance condition is met.
- Notification 9 (leftover redistribute) is computed: the notification service's `scheduleLeftoverRedistributeNotification()` is called after every income confirmation and after every salary-day or month-end transition.

---

## 4. Scheduling Architecture

### 4.1 The Scheduling Model

The notification service module owns all scheduling logic (conceptual location: shared/core services). It is a single shared instance (not part of reactive state itself) — feature code accesses it through the app's dependency-injection / service-locator mechanism (a reactive accessor that hands out the singleton).

**Key principle from `docs/tech-overview.md §Notification Architecture`:** Every recurring notification pair (`day-before heads-up` + `due-date confirmation`) is scheduled as a pair. On confirm or deny, both are cancelled and the next cycle's pair is rescheduled.

```
Notification service responsibilities:
  scheduleRecurringSalaryPair(templateId, salaryDay)
    → schedules alarm ID (salaryDay-1) at 9 AM: "salary_upcoming"
    → schedules alarm ID (salaryDay) at 9 AM: "salary_due"

  scheduleDailyReminder(pendingEntryId)
    → schedules repeating daily alarm at 12 PM until cancelled

  scheduleRecurringExpensePair(templateId, scheduledDay)
    → same pattern as salary pair (heads-up removed for recurring expense — only due-date alarm)

  scheduleRecurringSIPPair(templateId, scheduledDay)
    → same pattern for Investment recurring templates

  schedulePiggyContribution(piggyId, triggerDay)
    → schedules alarm at triggerDay 9 AM
    → schedules piggy_budget_warning at (triggerDay - 1) 10 AM

  scheduleLeftoverRedistribute(salaryDay, isMonthEnd)
    → schedules alarm at (salaryDay - 1) 8 PM, or last-day-of-month 8 PM

  cancelAllForTemplate(templateId)
    → cancels ALL alarm IDs associated with this template

  cancelDailyReminder(pendingEntryId)
    → cancels daily alarm for this entry

  dispatchImmediateAlert(type, payload)
    → fires an immediate notification (not scheduled) for low-balance and goal-reached events
```

### 4.2 Notification IDs

The local notification scheduler keys each scheduled notification by an integer ID. Use a deterministic ID scheme to avoid collisions and support cancellation:

| Notification type | ID formula | Example |
|------------------|-----------|---------|
| Salary upcoming | `1000 + templateId` | template 3 → ID 1003 |
| Salary due | `2000 + templateId` | template 3 → ID 2003 |
| Salary daily reminder | `3000 + pendingEntryId` | entry 42 → ID 3042 |
| Recurring expense due | `4000 + templateId` | template 7 → ID 4007 |
| Recurring investment due | `5000 + templateId` | template 9 → ID 5009 |
| Piggy credit (custom date) | `6000 + piggyId` | piggy 2 → ID 6002 |
| Piggy budget warning | `7000 + piggyId` | piggy 2 → ID 7002 |
| Expense low balance | `8000` | singleton (only one at a time) |
| Leftover redistribute | `9000` | singleton (only one at a time) |
| Piggy goal reached | `10000 + piggyId` | piggy 2 → ID 10002 |

Singleton IDs (8000, 9000) are safe because at most one of each fires at a time and the prior one is cancelled before the new one fires.

### 4.3 Scheduling Triggers in the App Lifecycle

| App event | Notification action |
|-----------|-------------------|
| Salary recurring template created | `scheduleRecurringSalaryPair(templateId, salaryDay)` |
| Expense recurring template created | `scheduleRecurringExpensePair(templateId, scheduledDay)` |
| Investment (SIP) recurring template created | `scheduleRecurringSIPPair(templateId, scheduledDay)` |
| Piggy bank created with `trigger_type = specific_date` | `schedulePiggyContribution(piggyId, triggerDay)` |
| Income confirmed | (1) Cancel all salary alarms for that template. (2) Reschedule for next cycle. (3) Check `Expense.balance` for low-balance threshold. (4) Schedule next leftover redistribute alarm. (5) Check each piggy `after_income_split` — fire immediate `dispatchImmediateAlert(piggy_credit_trigger)` for each. |
| Recurring expense confirmed (user taps Confirm) | `cancelAllForTemplate(templateId)` → `scheduleRecurringExpensePair(templateId, nextCycleDay)` |
| Recurring expense denied | `cancelAllForTemplate(templateId)` → `scheduleRecurringExpensePair(templateId, nextCycleDay)` |
| Salary ignored (popup dismissed) | `scheduleDailyReminder(pendingEntryId)` |
| User Confirms or Denies pending salary | `cancelDailyReminder(pendingEntryId)` |
| Piggy bank contribution made | Check balance vs goal → `dispatchImmediateAlert(piggy_goal_reached)` if met |
| Expense balance drops | Check vs `app_settings.expense_alert_threshold_paise` → `dispatchImmediateAlert(expense_low_balance)` if crossed |
| Template `is_active` set to false | `cancelAllForTemplate(templateId)` |
| `profile.salary_day` changed in Settings | Cancel old salary pair for all salary templates → `scheduleRecurringSalaryPair` for all active salary templates with new `salaryDay` |
| App bootstrap (on device reboot — OS "boot completed" signal) | `rescheduleAll()` — reads all active templates and active piggy banks from the data store, reschedules all alarms from scratch |

### 4.4 Timezone Handling

All scheduled times are computed in the device's **local timezone** using a timezone-aware datetime type (a date/time value carrying its zone, so the scheduler can compute correct wall-clock instants).

```
nextScheduledTime(dayOfMonth, hour, minute):
  now       = current local datetime
  scheduled = local datetime (now.year, now.month, dayOfMonth, hour, minute)
  # If the target date has already passed this month, move to next month
  if scheduled < now:
    scheduled = local datetime (now.year, now.month + 1, dayOfMonth, hour, minute)
  return scheduled
```

**DST transitions:** A timezone-aware datetime handles DST automatically — it stores wall-clock time in the local timezone, not a fixed UTC offset. No special handling is required.

**February and 29/30/31 day issue:** All recurring templates use `scheduled_day` capped at 1–28 (a `CHECK BETWEEN 1 AND 28` constraint on `recurring_templates.scheduled_day` — from `docs/tech-overview.md §Schema §recurring_templates`). This eliminates February edge cases entirely.

### 4.5 Idempotency

Before scheduling any alarm, the notification service checks for an already-active schedule:

```
scheduleRecurringSalaryPair(templateId, salaryDay):
  # Check if a pending entry already exists for this cycle
  existingPending = countPendingEntriesForTemplate(templateId)
  if existingPending > 0:
    return   # already scheduled for this cycle; skip

  # Cancel any stale alarms for this template before rescheduling
  cancel(1000 + templateId)
  cancel(2000 + templateId)

  # Schedule fresh pair
  scheduleAt(id = 1000 + templateId, ...)   # upcoming
  scheduleAt(id = 2000 + templateId, ...)   # due date
```

The `status = 'pending'` row in `bucket_entries` serves as the authoritative "is this already active?" flag (from `docs/planning/06-entry-and-confirm-flows.md §4.1`). Pending entries ARE the queue — not a separate notification state table.

### 4.6 Notification Channel Configuration

The local notification scheduler organizes notifications into **channels** (named delivery categories the OS exposes to the user, each with its own importance level and user-controllable settings). Define these channels once during bootstrap:

| Channel ID | User-facing name | Description | Importance |
|------------|------------------|-------------|------------|
| `hundi_salary` | Salary Reminders | Reminders to confirm your salary | High |
| `hundi_recurring` | Recurring Reminders | Upcoming recurring expense and SIP reminders | Default |
| `hundi_alerts` | Budget Alerts | Low balance warnings and end-of-cycle nudges | High |
| `hundi_piggy` | Piggy Bank | Piggy bank contribution triggers and goal alerts | Default |

Channel IDs are stable — changing them breaks existing user preferences. They map to the Settings toggles in §8.

---

## 5. Deep-Link Routing

All notification taps go through the app's navigation/routing layer. The local notification scheduler delivers a tap response callback to the client, providing the `notificationId` and a `payload` (a JSON string).

The notification service's `handleNotificationTap(payload)` decodes the payload and dispatches to the router.

| Notification type | Deep-link destination | Navigation action |
|------------------|----------------------|-------------------|
| `salary_upcoming` | Income tab (no popup) | navigate to `income` route |
| `salary_due` | Income tab → auto-show Confirm Salary Popup | navigate to `income` + set the "show confirm-salary popup" signal = pendingEntryId |
| `salary_ignored` | Same as `salary_due` | Same |
| `recurring_expense_due` | Expense tab → auto-show Confirm Recurring Popup | navigate to `expenses` + set the "show confirm-expense popup" signal = pendingEntryId |
| `recurring_investment_due` | Investments tab → auto-show action-needed state (`Kdx9o`); pending SIP row tap opens `CxqiZ` SIP confirm popup | navigate to `investments` + set the "show pending-SIP banner" signal = pendingEntryId |
| `piggy_credit_trigger` | Expense tab → auto-show piggy contribution confirm popup `U9BoS` | navigate to `expenses` + set the "show piggy-contribution popup" signal = piggyBankId |
| `piggy_budget_warning` | Expense tab | navigate to `expenses` |
| `expense_low_balance` | Expense tab | navigate to `expenses` |
| `leftover_redistribute` | Expense tab → push `DneUi` Leftover Redistribute screen | navigate to `expenses`, then push the `leftoverRedistribute` route |
| `piggy_goal_reached` | Expense tab (piggy bank detail — doc 11) | navigate to `expenses` + push the piggy-detail route for `piggyId` |
| `admin_push` (Phase 2) | Depends on content; default: Home tab | Payload-driven |

**Implementation note:** The popup auto-show mechanism uses a small piece of reactive state (a nullable id signal — "show confirm-salary popup", "show confirm-expense popup", etc.) that the tab screen observes. When non-null, the screen shows the confirm popup for that `pendingEntryId` on first frame. The popup resets the signal back to null on dismiss.

**Route constants:** All route names are defined centrally in the routing layer (doc `01 §1`). The routes `leftoverRedistribute` and `piggyDetail(id)` need to be added there when those features are built.

**App-closed tap handling:** When the app is launched by tapping a notification while it was closed, the local notification scheduler stores the tap response and delivers it on app startup (an "app-launched-from-notification" query). The bootstrap sequence (doc `01 §2`) should query this after the bootstrap state resolves and before navigating to Home — if a launch notification is found, navigate to the deep-link destination instead of Home.

---

## 6. Notification Storage and History

### 6.1 Storage Model

The Notification Center list is backed by a new additive `notification_records` entity in the local data store. This is a Phase 1 addition — it is not currently in `docs/tech-overview.md §Schema` (which defines `profile`, `app_settings`, `bucket_entries`, `piggy_banks`, `recurring_templates`) and must be added via a numbered schema migration.

**Why a dedicated entity rather than deriving the list from `bucket_entries`:**

The Notification Center shows events that do not have a 1:1 mapping to `bucket_entries` rows. Low-balance alerts, upcoming heads-up notifications, and acknowledged piggy goal celebrations are system events — they are not entries in any bucket. Deriving them from `bucket_entries` status would be fragile. A dedicated entity gives clean query patterns, a timestamp, and read/unread state.

### 6.2 `notification_records` Entity

**Entity definition to add to the data store:**

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | integer, auto-increment | No | PK |
| `notification_type` | text (enum string) | No | One of the keys from §3: `salary_due`, `recurring_expense_due`, etc. |
| `title` | text | No | Rendered title text (pre-built at dispatch time) |
| `body` | text | No | Rendered body text |
| `is_read` | boolean | No | `false` = unread (TODAY/NEEDS ATTENTION sections); `true` = read (EARLIER section) |
| `created_at` | datetime | No | When the notification was dispatched |
| `related_entry_id` | integer, FK → `bucket_entries.id` | Yes | For actionable notifications tied to a specific pending entry |
| `related_template_id` | integer, FK → `recurring_templates.id` | Yes | For recurring notifications |
| `related_piggy_id` | integer, FK → `piggy_banks.id` | Yes | For piggy-related notifications |
| `payload_json` | text | Yes | Raw JSON payload for deep-link reconstruction |

**Data-access layer:** a notification-records repository/access object (conceptual location: shared/core data-access).

**Key data-access methods:**

```
# Watch all records for the Center (ordered newest-first)
watchAll() -> reactive stream of List<NotificationRecord>

# Watch unread count (for bell badge on app bars)
watchUnreadCount() -> reactive stream of integer

# Insert a new record when a notification fires
insertRecord(record) -> new id

# Mark one or all as read
markRead(id)
markAllRead()

# Hard-delete acknowledged (EARLIER) records — user taps "Clear all"
deleteAcknowledged()

# Hard-delete all — called during full data wipe / import
deleteAll()
```

### 6.3 Read / Unread State

- **Unread** (`is_read = false`): appears in TODAY or NEEDS ATTENTION sections (depending on `created_at` date and whether the notification is actionable or informational).
- **Read** (`is_read = true`): moves to EARLIER section, rendered with `$bg-elevated` fill and `opacity: 0.85`.

**When a record is marked read:**

| Action | When `is_read` flips to `true` |
|--------|-------------------------------|
| User taps Confirm / Deny on an actionable card | On successful data-store write completion |
| User taps Dismiss on an alert card | Immediately on tap |
| User taps "done_all" mark-all-read button | All records immediately |
| User opens the Notification Center | NOT automatically marked read on open — the user must explicitly act or mark-all. The bell badge count does not clear just by opening the center. |

**Why not auto-mark-read on open:** Salary confirmations and recurring expense confirmations are the most important interactions in Hundi. Auto-clearing the unread state the moment the user opens the Center would make it feel like the notification was handled when it wasn't. The user must explicitly act or use mark-all.

### 6.4 Retention

- `notification_records` rows older than **90 days** and with `is_read = true` are deleted automatically. This cleanup runs once per app session in the notification service's `runDailyMaintenance()` routine.
- Unread records are never auto-deleted regardless of age — they remain in NEEDS ATTENTION until the user acts.
- "Clear all" in the EARLIER section calls the data-access `deleteAcknowledged()` — hard-deletes all read records immediately.

### 6.5 Bell Badge

The bell icon on all tab app bars (`mfqOl` ref) shows a `l9NiT` badge ref with the unread count when > 0.

**Reactive value:** an unread-notification-count value — a reactive integer that observes the data-access `watchUnreadCount()` and re-emits on change.

```
# Conceptual location: shared/core services
unreadNotificationCount = reactive(
  observe: dataStore.notificationRecords.watchUnreadCount()
)
```

The app-bar bell in every tab screen observes this value. When count > 0, it renders the `IQ1zY` (icbtn-with-badge ref) variant; when 0, it renders the standard `Kwbqt` icon button.

---

## 7. Permissions

### 7.1 OS Notification Permission (runtime)

Modern mobile OS versions require a runtime "post notifications" permission (the reference target is Android — Android 13 / API 33 introduced the `POST_NOTIFICATIONS` runtime permission; iOS has an equivalent prompt). The app must request this permission before scheduling any notification.

**When to request:** During onboarding — after the user completes the Split step and before navigating to Done (`docs/planning/03-onboarding-flow.md §Summary`). The timing is intentional: the user has just set up their salary day, so the value of salary reminders is immediately obvious.

**Request flow:**

```
Onboarding Step — Done transition:
  ↓
notificationService.requestPermission()
  ↓
OS shows system permission dialog:
  "Allow Hundi to send you notifications?"
  ↓
  ┌── Granted ──────────────────────────────────────────┐
  │   notificationService.scheduleAll()                 │
  │   (schedules salary pair + all active templates)    │
  └─────────────────────────────────────────────────────┘
  ┌── Denied ───────────────────────────────────────────┐
  │   Show inline banner on Done screen:                │
  │   "Notifications are off — you won't receive       │
  │    salary reminders. Enable in system Settings."   │
  │   [Open Settings] button → deep-link to the app's  │
  │                            OS notification settings │
  └─────────────────────────────────────────────────────┘
```

**Graceful degradation:** The app functions fully without notification permission. The user can manually open each tab to check for pending entries. The Notification Center screen shows an empty state. The bell badge does not appear. Pending entries still appear in each tab's ACTION NEEDED / Upcoming section — the app does not gate any functionality on notification permission.

### 7.2 Exact-Alarm Permission

From `docs/tech-overview.md §Known Limitations`:

> Exact-alarm scheduling restriction on Android 12+: scheduling exact-time alarms requires an explicit user permission grant. Medium severity — setup friction. Required during onboarding; app explains why the permission is needed.

The local notification scheduler is configured to request exact, allow-while-idle delivery. If the permission is not granted:

- Alarms fall back to inexact delivery (may be delayed by the OS battery optimizer).
- A one-time explainer is shown in the Notification Center's empty state or in Settings → Notifications: "For accurate salary reminders, allow Hundi to schedule exact alarms." with a [Grant] button.

### 7.3 Reschedule-After-Reboot

The app declares the OS capability to receive a "device boot completed" signal so it can reschedule all alarms after a reboot (scheduled OS alarms are cleared by a reboot). On the boot-completed signal:

```
# Called by the platform boot-completed handler
onBootCompleted():
  notificationService.rescheduleAll()
```

`rescheduleAll()` queries all active `recurring_templates` and active `piggy_banks` from the data store and rebuilds all alarms from scratch. It should be idempotent — cancels all existing IDs in the ID space before re-creating.

---

## 8. Settings Integration

The Settings → Notifications section (from the planned doc 12 — not yet written) exposes per-type toggles that control whether each notification category fires. These toggles are persisted in `app_settings` (an entity in the data store, see `docs/tech-overview.md §Schema §app_settings`).

### 8.1 Proposed Schema Additions to `app_settings`

The following boolean and integer columns must be added to `app_settings` via a numbered schema migration:

| Column | Type | Default | Controls |
|--------|------|---------|---------|
| `notify_salary_reminders` | boolean | `true` | Types 1, 2, 3: salary upcoming, due, ignored |
| `notify_recurring_reminders` | boolean | `true` | Types 4, 5: recurring expense and investment due |
| `notify_piggy_reminders` | boolean | `true` | Types 6, 7, 10: piggy credit, budget warning, goal reached |
| `notify_budget_alerts` | boolean | `true` | Type 8: expense low balance |
| `expense_alert_threshold_paise` | integer | `500000` (₹5,000) | The rupee threshold that triggers type 8 |
| `notify_cycle_nudges` | boolean | `true` | Type 9: leftover redistribute |
| `notify_app_updates` | boolean | `true` | Type 11 (Phase 2): admin pushes via the push-notification service |

### 8.2 How Toggles Interact with Scheduling

```
# The notification service reads app_settings before scheduling any alarm.
# If the relevant toggle is false, the schedule call is a no-op.

scheduleRecurringSalaryPair(templateId, salaryDay):
  settings = appSettings.get()
  if not settings.notifySalaryReminders:
    return   # toggle off → skip
  # ... proceed with scheduling
```

When a toggle is flipped off in Settings:
- `notificationService.cancelCategory(salary)` is called immediately.
- All previously scheduled alarms for that category are cancelled.

When a toggle is flipped on:
- `notificationService.rescheduleCategory(salary)` rebuilds all alarms for that category from active templates.

**Budget alert threshold:** When `expense_alert_threshold_paise` changes in Settings, it takes effect on the next balance update cycle. There is no retroactive check — the threshold is only evaluated when `Expense.balance` changes (on any bucket write).

---

## 9. Module and Service Map

Conceptual organization (feature-first; shared code used by 2+ features lives in core). Any stack can mirror these modules:

```
Shared / core layer
├── services
│   ├── notification service        # Main scheduler / dispatcher singleton
│   └── notification accessors      # the service accessor + unread-count reactive value
├── data store
│   ├── data-access
│   │   └── notification-records access object   # CRUD for the notification_records entity
│   └── schema definition          # Add notification_records entity + new app_settings columns
└── routing
    └── route registry             # Add `notifications`, `settingsNotifications` routes

Feature modules
└── notifications
    ├── screens
    │   └── Notification Center screen   # Main screen (iydGo)
    ├── components
    │   ├── notification filter row       # Filter chips (R4nrp)
    │   ├── notification section header    # TODAY/NEEDS ATTENTION/EARLIER headers
    │   ├── actionable notification card   # Interactive cards (JFmSy, wsm5c, B95CoC)
    │   ├── alert notification card        # Alert cards (wI2iV, v3rwy)
    │   └── acknowledged notification card # Read cards (z9U421, uQt0w, e4dhta)
    └── state
        └── notification center state      # center reactive value, filter, mark-read, clear
```

**Entry points to the notification service:**

| Caller | Call site | What it triggers |
|--------|-----------|-----------------|
| Bucket repository — `addAutoSplit()` | After successful income write | `scheduleRecurringSalaryPair` (next cycle), `scheduleLeftoverRedistribute`, immediate piggy checks |
| Bucket repository — `confirmPendingEntry()` | After recurring expense/SIP confirm | `scheduleRecurringExpensePair` / `scheduleRecurringSIPPair` (next cycle), `cancelDailyReminder` if salary |
| Bucket repository — `deletePendingEntry()` | On deny | Same as confirm — reschedule next cycle |
| Bucket repository — `addPiggyCredit()` | After piggy contribution | Check goal → `dispatchImmediateAlert(piggy_goal_reached)` if met |
| Bucket repository — `addEntry()` | After any expense | Check balance vs threshold → `dispatchImmediateAlert(expense_low_balance)` |
| Recurring-template access — `insertTemplate()` | On template creation | `scheduleRecurringExpensePair` or salary or SIP pair |
| Recurring-template access — `updateTemplate(isActive: false)` | On template pause | `cancelAllForTemplate(templateId)` |
| App-settings access — `upsertSettings()` | On salary_day change in Settings | Reschedule salary pair for all active templates |
| Boot-completed handler | Device reboot | `rescheduleAll()` |

---

## 10. Validation and Edge Cases

| Case | Behavior |
|------|---------|
| Notification fires while app is in foreground | The local notification scheduler can be configured to show or suppress foreground notifications. Hundi suppresses the system banner for foreground notifications and instead writes directly to `notification_records` and updates the in-app bell badge. The Notification Center updates reactively. |
| Notification fires while app is in background / killed | A standard OS notification appears in the system tray. On tap, the scheduler's tap-response callback handles deep-link routing (§5). |
| Device rebooted — alarms lost | The boot-completed signal fires `rescheduleAll()`. If the scheduled date was missed while the device was off, alarms for past dates are skipped. The pending `bucket_entries` rows remain unresolved and appear in the relevant tab's ACTION NEEDED section. The daily reminder (`salary_ignored`) is rescheduled starting from the reboot date. |
| Notification permission denied | All scheduling calls no-op (checked in the notification service at the top of each schedule method). Pending entries still surface in tab screens. A non-blocking banner in the Notification Center empty state explains how to re-enable. |
| Exact-alarm permission not granted | Alarms are scheduled inexact. Delivery may be delayed. No functionality is blocked. |
| `profile.salary_day` is null (user skipped salary during onboarding) | No salary pair notifications are scheduled. Leftover redistribute uses month-end fallback. Types 1–3 are not scheduled. |
| Recurring template `is_active = false` | `cancelAllForTemplate()` is called on the toggle flip. No new alarms are scheduled until `is_active` returns to `true`. |
| Two salary templates for the same user (multiple income sources) | Each template gets its own alarm pair with its own ID range (`1000 + templateId`). Both fire on their respective `scheduled_day` values. This is correct — each income source can have a different scheduled day. |
| `expense_alert_threshold_paise = 0` | The low-balance alert fires immediately on any spend. This is a valid user choice but potentially noisy. Settings UI should enforce a minimum of ₹100 (100 paise = 1 rupee) to prevent accidental zero entry. |
| Piggy bank `trigger_type = after_income_split` | No `schedulePiggyContribution` call — this piggy fires immediately as part of `addAutoSplit()` via `dispatchImmediateAlert`. No alarm is scheduled. |
| Piggy bank `trigger_type = manual` | No notification is scheduled. No alarm. No record written until user taps Top Up. |
| Double income confirmation guard | `scheduleRecurringSalaryPair` checks `countPendingEntriesForTemplate(templateId)` before scheduling. If a pending entry already exists, scheduling is skipped (idempotency — §4.5). |
| DST transition | A timezone-aware datetime handles DST automatically. A 9 AM wall-clock alarm stays at 9 AM local time after the clock change. |
| Cycle with no confirmed income (`Expense.balance = 0`) | `scheduleLeftoverRedistribute` skips the alarm — the trigger condition requires `Expense.balance > 0` (`06 §9.1`). |

---

## 11. Open Questions

### OQ-1: `notification_records` schema migration number — RESOLVED

**Resolution:** Assigned to **migration v3** (`schemaVersion = 3`). The full `notification_records` entity definition, the notification-records access-object method signatures, the 7 new `app_settings` notification columns, and the `v3_notifications` migration are documented in `docs/planning/02-data-model.md §Table Definitions §6` and `§Migration Plan §v3`. Migration definition (conceptual location: data store, migrations): `v3_notifications`.

---

### OQ-2: `app_settings` — `expense_alert_threshold_paise` initial seed

**Question:** The `app_settings` singleton row (id=1) is seeded during onboarding. When `expense_alert_threshold_paise` is added via migration, what default should the migration insert?

**Default if unresolved:** ₹5,000 (500000 paise). This is a sensible default for the target user earning ₹40,000–₹85,000/month with a 60% expense split.

---

### OQ-3: Phase 1 / Phase 2 boundary for admin notifications

**Question:** The `admin_push` notification type (type 11) is delivered via the push-notification service. In Phase 1, the push-notification service is not integrated. Should the Notification Center show a stub row type for admin pushes in Phase 1, or is the entire admin push surface deferred to Phase 2?

**Default if unresolved:** Fully deferred to Phase 2. The `notify_app_updates` toggle in `app_settings` is still added (so the Settings UI can show a placeholder), but the push dispatch path is not implemented until Phase 2. No push-notification-service dependency in Phase 1.

---

### OQ-4: Notification Center route entry point

**Question:** The bell icon is visible on tab app bars. `doc 01 §1` defines the route graph for Phase 1 — the Notification Center is not listed as a named route. Should `/notifications` be a push route (modal or full-screen) off any tab, or a tab-level route?

**Default if unresolved:** Push route — pushed onto the navigation stack from any bell icon tap. It sits outside the bottom-nav shell (no bottom nav shown on the Notification Center, matching the `UCeal` back-only app bar in the Pencil design). Add a `notifications = '/notifications'` route to the route registry and register it as a non-shell route in the router.

---

### OQ-5: Notification Center screen height

**Question:** Frame `iydGo` in Pencil does not have an explicit height set (it clips overflow). The designed content across all three sections with the filter row is significantly taller than 780px. Should the client implementation be a single scrollable column, or does the Pencil design intend a fixed-height collapsed state?

**Default if unresolved:** The client implementation wraps the `content` frame in a scrollable container (a vertically scrolling list, optionally with section-based slivers). The screen is not paginated. All sections render in a single scrollable column. The filter row and app bar are pinned (not part of the scroll).

---

## Related Documents

| Document | Relationship |
|----------|-------------|
| [`docs/overview.md §Notifications System`](../overview.md) | Source of truth for notification types, quiet hours, and push-channel purpose |
| [`docs/tech-overview.md §Notification Architecture`](../tech-overview.md) | Scheduling model, exact-alarm permission, reschedule-after-reboot, notification channels, push service Phase 2 |
| [`docs/planning/06-entry-and-confirm-flows.md §4`](06-entry-and-confirm-flows.md) | Confirm popup flow (§4.2 salary, §4.3 recurring); pending entries ARE the queue (§4.1) |
| [`docs/planning/07-income.md §5`](07-income.md) | Salary-cycle logic, Day-1 state, Action Needed state machine — triggers for types 1–3 |
| [`docs/planning/08-expense.md §6`](08-expense.md) | Recurring expense materialization and idempotency — trigger for type 4; Leftover Redistribute trigger for type 9 |
| [`docs/planning/10-investment.md §6`](10-investment.md) | SIP recurring template — trigger for type 5; action-needed surface `Kdx9o` and SIP confirm popup `CxqiZ` documented in §6.3–6.4 |
| [`docs/planning/11-piggy-bank.md §6`](11-piggy-bank.md) | Piggy contribution trigger, budget warning, goal-reached flow — triggers for types 6, 7, 10; contribution confirm popup `U9BoS` documented in §6; action-required surfaces `ESVnK` + `E5FOS` documented in §4.3 |
| [`docs/planning/12-settings.md §6`](12-settings.md) | Settings → Notifications toggles and threshold field; schema additions are in §8.1 of this doc |
| [`docs/planning/01-phase1-architecture.md §1`](01-phase1-architecture.md) | Route graph — the `notifications` route must be added as a non-shell route |
| [`docs/planning/02-data-model.md`](02-data-model.md) | Pre-Bucket Model schema doc (v1.1, pending rewrite); additive `notification_records` entity and `app_settings` columns proposed here supersede any notification-related schema in that doc |

---

*Created: 2026-05-31*
