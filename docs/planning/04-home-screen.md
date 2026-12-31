# Hundi — Home Screen

**Type:** Implementation Guide (stack-agnostic)
**Status:** Approved — Ready for Implementation
**Created:** 2026-05-13
**Last Updated:** 2026-05-31
**Author:** Devansh Raj

---

## Summary

This document is the complete implementation brief for Hundi's Home screen — the daily-touchpoint screen the user lands on after completing onboarding. It covers every visual state, layout section, component composition, the reactive derived-state dependency tree, the state machine, data conditions for each state, all interaction behaviors, and edge-case handling. It describes the **logic and product rules** so a developer can build this screen in any language/framework.

The Home screen is the most complex screen in Phase 1. It is the first thing the user sees every time they open the app and must satisfy the 3-second rule (`docs/overview.md §Home Screen`: "Users should be able to see their financial health at a glance in under 3 seconds").

**Entry point:** the Home screen module (conceptually the home feature's root screen).

**Navigated to from:** onboarding submit → the profile state emits `onboarding_completed = true` → the navigation/routing layer's onboarding route guard redirects to the Home route. See `docs/planning/03-onboarding-flow.md §Step 6`.

**Design frames (active states in `design/hundi_design.pen`):**

| Frame ID | State |
|---|---|
| `pTS7O` | Empty — no income ever confirmed |
| `W9558` | Mid-Cycle / Active — income confirmed, entries present |
| `W20nqV` | FAB menu — speed-dial overlay open |
| `xeIgV` | Over Budget — Expense bucket is negative |
| `G3ow2P` | Action Needed — pending confirmation(s) present |

**Three sections of the redesigned Home screen (frame `W9558`):**
1. **Hero — "Available to spend"** — a bare accent-colored figure (Expense bucket Remaining) on the page background, no card or shadow. "AVAILABLE TO SPEND" overline above it, "X days to salary" context below.
2. **Stat row** — two inset tiles side by side: Daily Budget and Top Category.
3. **Piggy chip + Recent Activity** — compact piggy summary row, a divider, then a short list of recent entries.

---

## Scope

### In Scope

- All 5 visual states of the Home screen (empty/no-income · mid-cycle/active · FAB menu open · over-budget · action-needed)
- App bar layout and interaction (wordmark, notifications bell, settings icon)
- Available-to-spend hero (Expense bucket Remaining, bare accent figure — no card)
- Stat tiles row (Daily Budget + Top Category)
- Piggy chip (compact summary with trailing chevron)
- Recent Activity list (short list of entry-row components)
- Quick-add FAB and FAB speed-dial (frame `W20nqV`)
- Over-budget danger banner (frame `xeIgV`)
- Action-needed amber card (frame `G3ow2P`)
- All reactive derived-state values Home reads from
- Bottom navigation bar (Home tab active)

### Out of Scope

- Income entry addition form (Income screen spec)
- Expense entry form (Expenses screen spec)
- Settings screen (separate spec)
- Analytics tab (Phase 2)
- Backend sync (Phase 2)
- 7-day upcoming events section (not present in current mockup — deferred, see §Deferred Items)
- Monthly summary snapshot (not present in current mockup — deferred, see §Deferred Items)

---

## Route & Navigation Context

```
[/onboarding done] → onboarding route guard redirect → [/home]
                                              │
                            Shell layout (the bottom nav is always visible)
                                              │
                          ┌───────────────────┼───────────────────┐
                          ▼                   ▼                   ▼
                       [/income]         [/expenses]          [/savings]
                                                                   │
                                                          [/investments]
```

Home is tab index 0. Bottom nav renders 5 items: Home / Income / Spend / Save / Invest.
Settings is accessible from the Home app bar → the Settings route (inside the same shell, no bottom nav change — see `01-phase1-architecture.md §1`).

**Hardware/system back from Home:** The shell intercepts the system back action. Pressing back from Home does not navigate anywhere — consistent with mobile tab-root conventions (reference target is Android).

---

## Data Architecture

### Entities Home Reads From

Home reads from four entities via the reactive derived-state chain. All come from `docs/planning/02-data-model.md`.

| Entity | What Home Needs |
|-------|----------------|
| `profile` | `monthly_expected_income`, `salary_day`, `currency_code`, `name` (for the empty-state welcome) |
| `bucket_entries` | All confirmed entries — the reactive Expense bucket-balance value for the available-to-spend hero; recent entries for the Recent Activity list |
| `piggy_banks` | Active piggy bank count + balances summed for the piggy chip |
| `app_settings` | `expenses_pct`, `investments_pct`, `savings_pct` — split percentages; also `salary_day` anchor for "days to salary" computation |
| `recurring_templates` | Active templates — for the pending confirmation surface (Action Needed state) |

**Key data invariant (from `02-data-model.md §Database Invariants`):** Bucket balance is never stored as a column. It is always computed as the sum of `amount` over the bucket's entries where `bucket_type = ?` and `status = confirmed` (e.g., in SQL: `SUM(amount_paise) WHERE bucket_type = ? AND status = 'confirmed'`). Home must recompute this whenever its source data changes, not cache it locally.

**Amount storage (from `02-data-model.md §Design Decision 1`):** All amounts are stored as integer **minor units** (paise; ₹1 = 100 paise). Integer money avoids float rounding errors. The display layer divides by 100 for formatting.

**"Available to spend" derivation:** The hero figure is the reactive Expense bucket-balance value. It is the true running balance of the Expense bucket — all auto-split credits minus all expense spend and piggy transfers, confirmed only. When this value is negative, the over-budget state activates.

---

## Reactive Derived-State Tree

Home composes several reactive (observable) derived values — each is a computed value that re-emits whenever its source data changes. The dependency order below matches `docs/tech-overview.md §Reactive State Hierarchy` — lower-level values are listed first. "Parameterized by bucket type" means the same derived value is instantiated per bucket (Income/Expense/Savings/Investment).

```
Level 0 — Platform primitives (already resolved by bootstrap)
  database handle             core / data-access layer
  preferences handle          core / preferences layer

Level 1 — Bootstrap / Settings (already resolved by bootstrap)
  profile state               core / profile — observable stream over the profile
                              entity, emits ProfileRow | null
  theme-mode state            core / theme
  app-settings state          core / preferences — observable stream over the
                              app_settings singleton (the row WHERE id = 1),
                              emits AppSettingsRow | null

Level 2 — Bucket balance engine
  bucket-balance value (by bucket type)
                              observable — "remaining" for a bucket:
                              SUM of ALL confirmed signed entries for the bucket
                              ← available-to-spend hero reads the Expense bucket

  bucket-allocated value (by bucket type)
                              observable — "allocated" for a bucket:
                              income-split allocation entries PLUS main-bucket
                              transfer adjustments (excludes piggy round-trips)

  bucket-spent value (by bucket type)
                              observable — "spent" for a bucket:
                              SUM of |amount| WHERE kind = spend AND
                              amount < 0 AND status = confirmed

  active-piggies-total value  core / piggy state
                              integer (minor units) — SUM of active piggy bucket
                              balances. Conceptually:
                                SUM(amount) over bucket_entries
                                JOIN piggy_banks ON piggy_bank_id = piggy_banks.id
                                WHERE piggy_banks.status = 'active'
                                  AND bucket_entries.status = 'confirmed'
                              Returns 0 when no active piggies exist.

  active-piggy-count value    core / piggy state
                              integer — COUNT of active piggy_banks rows
                              Used for the piggy chip copy ("across N piggies")

Level 3 — Feature values (home-specific)
  recent-entries value        home feature / state
                              observable list of entries — depends on:
                                the bucket_entries entity (observable stream)
                              Filter: status = confirmed, ORDER BY date DESC
                              Limit: 5 most recent entries shown on Home
                              Sorted: most recent first

  daily-budget value          home feature / state
                              derived, no data-store query:
                                expenseRemaining = Expense bucket-balance value
                                daysRemaining    = days until salary_day from today
                                perDay           = expenseRemaining / daysRemaining
                                (returns 0 / shows "—" when salary_day not set or
                                daysRemaining == 0)

  top-category value          home feature / state
                              observable | null — depends on:
                                bucket_entries (observable stream)
                              Query: GROUP BY category WHERE bucket_type = expense
                                AND kind = spend AND status = confirmed
                                current cycle only (entries since last income split)
                              Returns null when no expense entries exist yet

  pending-confirmation value  home feature / state
                              observable list — depends on:
                                the recurring_templates entity (observable stream)
                              Filter: templates whose due_day_of_month is today
                                AND no confirmed entry exists for this template
                                in the current cycle
                              Used for the Action Needed state surface

  home-screen-state value     home feature / state
                              derived enum, computed from:
                                bucket-allocated value (Income)
                                bucket-balance value (Expense)
                                pending-confirmation value
```

### DailyBudget Data Shape

```
DailyBudget — derived stat for the Daily Budget tile.
  Computed from Expense Remaining ÷ days until salary — no data-store round-trip.

  fields:
    perDayPaise  : integer (minor units) — per-day amount remaining;
                   may be NEGATIVE if over-budget
    daysToSalary : integer — calendar days until profile.salary_day

  derived:
    isRecovery   : boolean = (perDayPaise < 0)
                   true when the daily budget is a recovery figure (over-budget path)
```

### TopCategory Data Shape

```
TopCategory — the highest-spend expense category in the current cycle.
  Null when no spend entries exist yet.

  fields:
    label      : text   — e.g., "Food"
    totalPaise : integer (minor units) — total spent in this category this cycle
    pctOfSpend : integer — e.g., 33 (percent of total expense spend)
```

---

## Visual States

The Home screen has five distinct visual states. The home-screen-state value exposes an enum that the Home screen uses to switch between layouts.

```
HomeScreenState enum — the four data-driven states.
  (FAB menu open is an interaction overlay, NOT a data state — it is handled with
   local UI state inside the screen.)

  empty         no income ever confirmed AND monthly_expected_income == 0
                (covers both "salary skipped" and "app fresh-install" cases)
  midCycle      income confirmed, Expense Remaining >= 0
  overBudget    income confirmed, Expense Remaining < 0
  actionNeeded  income confirmed + pending-confirmation value is non-empty
```

The home-screen-state value computes which state is active (pure computation — no data-store writes):

```
COMPUTE homeScreenState:
  incomeAllocated = bucket-allocated value (Income)      // observe
  expenseBalance  = bucket-balance value (Expense)       // observe
  pending         = pending-confirmation value           // observe

  hasIncome = (incomeAllocated ?? 0) > 0

  // No income ever confirmed — show the empty welcome state.
  IF NOT hasIncome: RETURN empty

  // Pending confirmation(s) exist — action needed takes priority over mid-cycle.
  // It does NOT suppress the hero; it adds the amber card below it.
  IF (pending ?? []) is non-empty: RETURN actionNeeded

  // Expense bucket has gone negative — over-budget with danger banner.
  balance = expenseBalance ?? 0
  IF balance < 0: RETURN overBudget

  RETURN midCycle
```

**Priority note:** `actionNeeded` and `overBudget` can theoretically co-exist (over-budget AND a pending recurring confirmation). `actionNeeded` is emitted first because the user should confirm or dismiss the pending item before seeing the over-budget analysis. If the confirmed entry pushes the balance further negative, `overBudget` will surface on the next state evaluation.

---

## State 1 — Empty (No Income Yet) — Frame `pTS7O`

**Data conditions:**
- `bucket_entries`: no rows with `bucket_type = income AND kind = allocation AND status = confirmed`
- OR `profile.monthly_expected_income = 0` (salary skipped)

**What the user sees:**

```
┌──────────────────────────────────────────────┐
│  hundi              [bell]  [settings]       │ ← app bar (wordmark left, icons right)
│                                              │
│  WELCOME, {NAME}                             │ ← overline ($text-secondary)
│                                              │
│  ┌──────────────────────────────────────┐    │ ← large accent/purple hero card
│  │  [piggy/bank icon]                   │    │
│  │                                      │    │
│  │  Your buckets are ready              │    │
│  │  Confirm your first income and       │    │
│  │  Hundi will split it into Expense,   │    │
│  │  Savings, and Investment buckets     │    │
│  │  automatically.                      │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────────────────────┐    │ ← primary button (full width)
│  │       Add my first income            │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  Just exploring? Log an expense →            │ ← ghost / secondary link
│                                              │
│                          [+ FAB]             │ ← Quick-add FAB (always visible)
│                                              │
│  ┌──────────────────────────────────────┐    │ ← bottom nav (always visible)
│  │  Home  Income  Spend  Save  Invest   │    │
│  └──────────────────────────────────────┘    │
└──────────────────────────────────────────────┘
```

**Component: empty-home hero** — a raised card (accent/purple gradient fill, large radius, generous padding) containing:
- A large savings/bank icon (~48px) in white
- Body copy as above
- Card background: the accent gradient (or a subtle purple-tinted raised container) from the theme's design-token set

**Key behaviors:**
- "Add my first income" CTA → navigate to the Income route (switches to Income tab)
- "Just exploring? Log an expense →" ghost link → opens the Quick-Add FAB overlay (same as FAB tap) so the user can log without setting income first
- Quick-add FAB is visible and functional — logging expenses before income is valid. The Expense bucket balance goes negative and resolves when income is later confirmed (Core Rule #2 in `docs/overview.md`)
- There is no upcoming events section and no stat tiles in this state — no data to display

**State exit trigger:** User confirms income via Income tab → the data-access layer's "add auto-split" writes 4 `bucket_entries` rows atomically → the bucket-allocated value (Income) emits non-zero → home-screen-state transitions to `midCycle` or `actionNeeded`

**"Salary day set but not confirmed" note:** This case (split configured, salary day saved, but no income confirmed yet) is NOT a separate state or frame. It falls into `empty` — the welcome card remains the hero. If a recurring income template fires (today >= salary_day), the quick-confirm notification will arrive and the user confirms income via the Income tab, not from an inline Home card. A dedicated "pending income inline card" on Home is dropped in favor of the notification-driven Income tab flow.

---

## State 2 — Mid-Cycle (Active) — Frame `W9558`

**Data conditions:**
- `bucket_entries`: at least one income allocation group confirmed
- the Expense bucket-balance value >= 0
- the pending-confirmation value is empty

**What the user sees:**

```
┌──────────────────────────────────────────────┐
│  hundi              [bell]  [settings]       │ ← app bar
│                                              │
│  AVAILABLE TO SPEND                          │ ← overline ($text-secondary, uppercase)
│  ₹14,500                                     │ ← Display / hero figure ($accent, Display type)
│  12 days to salary                           │ ← context line ($text-secondary)
│                                              │
│  ┌──────────────┐  ┌──────────────┐          │ ← two inset stat tiles (side by side)
│  │ DAILY BUDGET │  │ TOP CATEGORY │          │
│  │ ₹1,208       │  │ Food         │          │
│  │ per day · 12d│  │ ₹15,000 · 33%│          │
│  └──────────────┘  └──────────────┘          │
│                                              │
│  [savings icon]  ₹10,200 parked across       │ ← piggy chip (inset pill, trailing chevron)
│                  2 piggies          [›]      │
│                                              │
│  ─────────────────────────────────────────   │ ← Divider
│                                              │
│  RECENT ACTIVITY                             │ ← section label (overline)
│  ┌──────────────────────────────────────┐    │
│  │  [icon]  Lunch · Punjab Grill  −₹450 │    │ ← entry row (§38 hundi_design.pen)
│  │  [icon]  Petrol                −₹600 │    │
│  │  [icon]  Electricity           −₹600 │    │
│  └──────────────────────────────────────┘    │
│                                              │
│                          [+ FAB]             │
│  ┌──────────────────────────────────────┐    │
│  │  Home  Income  Spend  Save  Invest   │    │
│  └──────────────────────────────────────┘    │
└──────────────────────────────────────────────┘
```

**Key behaviors:**
- Hero figure is the Expense bucket-balance value divided by 100, formatted with the Indian number system (₹1,20,000 style)
- "X days to salary" context is computed from `profile.salary_day` — calendar days from today until the next salary date. When `salary_day` is null, context line shows "—" (no anchor available)
- Daily Budget tile: `expenseRemaining / daysToSalary` per day. Stat from the daily-budget value
- Top Category tile: category with highest spend this cycle. Stat from the top-category value. If the cycle has no spends, the tile shows "—" / "No spends since salary" ("No spends this month" without a salary). The cycle runs from the day the salary was last **confirmed** until the next one is confirmed, so a late salary keeps the old cycle going (F-98).
- Piggy chip: hidden when the active-piggy-count value == 0 (no active piggies). Visible when piggies exist
- Recent Activity: up to 5 most recent entries from the recent-entries value, most recent first. Each row is an entry-row component (the shared `HundiEntryRow` reusable). Empty state: "No entries yet — use the + button to log your first expense"

---

## State 3 — FAB Menu Open — Frame `W20nqV`

**Trigger:** User taps the quick-add FAB.

This is an interaction overlay on top of the active Home (mid-cycle or action-needed layout). It is not a data-driven state — it is managed with local UI state (an `isFabMenuOpen` boolean held by the Home screen).

**What the user sees:** The active Home layout (mid-cycle hero, stat tiles, piggy chip, recent activity) with the FAB speed-dial expanded: the FAB icon rotates to a close `×`, and 2–3 action items appear above it as floating mini-buttons:
- "Add Expense" — taps to the quick-add expense form
- "Add Income" — taps to the Income tab
- "Add Investment" — taps to the Investments tab

A semi-transparent scrim covers the Home content behind the speed-dial. Tapping the scrim closes the menu without any action.

**Component:** the FAB-menu speed-dial (the shared `HundiFabMenu` reusable).
**UI kit reference:** §12 FAB menu · `hundi_design.pen`

---

## State 4 — Over Budget — Frame `xeIgV`

**Data conditions:**
- `bucket_entries`: income confirmed
- the Expense bucket-balance value < 0

**What the user sees:**

```
┌──────────────────────────────────────────────┐
│  hundi              [bell]  [settings]       │
│                                              │
│  ┌──────────────────────────────────────┐    │ ← danger banner (top, before hero)
│  │  ⚠  Your Expense bucket is over its  │    │
│  │     allocation. Review your spending. │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  AVAILABLE TO SPEND                          │
│  − ₹3,200                                    │ ← hero figure in $spent-top (red)
│  You're over budget · 12 days to salary      │ ← context in $text-secondary
│                                              │
│  ┌──────────────────────────────────────┐    │ ← stat tiles — Daily Budget tile shows
│  │ DAILY BUDGET  │  TOP CATEGORY        │    │   "₹0" in red, no negative allowance
│  │ ₹0            │  Food                │    │
│  │ over by ₹3,200│  ₹15,000 · 33%       │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  [piggy chip — if piggies exist]             │
│                                              │
│  RECENT ACTIVITY                             │
│  [entry list]                                │
│                                              │
│                          [+ FAB]             │
└──────────────────────────────────────────────┘
```

**Key behaviors:**
- Hero figure renders in the "spent" semantic color (red), prefixed with `−`
- Context line changes to "You're over budget · X days to salary"
- Danger banner: the shared banner component's danger variant. Appears above the hero. Copy: "Your Expense bucket is over its allocation. Review your spending."
- Daily Budget tile shows **"₹0"** in red with **"over by ₹{|expenseBalance|}"** as its sub-label, and a red icon. There is no daily allowance while overspent, so a negative "per day" figure is never shown (user decision 2026-09-29; replaces the earlier "per day to recover" recovery figure).
- **Sign rule (user decision 2026-09-29):** the hero figure colour and the Daily Budget tile follow the **sign of the Expense balance in every state**, including Action Needed. Only the danger banner and the "You're over budget ·" context prefix are gated on the Over-Budget state, where the action list keeps priority. This overrides the earlier rule that the hero "stays normal" while a confirmation is pending: a "− ₹X" figure in accent purple read as wrong.
- App does NOT block expense logging. Over-budget is a warning, not a lock (Core Rule #2 in `docs/overview.md`)
- Piggy chip and Recent Activity render as normal

**Banner animation:** slide + fade from the top, 400ms, slow ease-out (the `AppMotion.slow` token)

---

## State 5 — Action Needed (Pending Confirmation) — Frame `G3ow2P`

**Data conditions:**
- `bucket_entries`: income confirmed
- the pending-confirmation value returns at least one item
- the Expense bucket-balance value >= 0 (if also over-budget, `overBudget` takes priority — see §State Machine note)

**What the user sees:**

```
┌──────────────────────────────────────────────┐
│  hundi              [bell]  [settings]       │
│                                              │
│  AVAILABLE TO SPEND                          │
│  ₹14,500                                     │ ← normal hero (not danger)
│  12 days to salary                           │
│                                              │
│  [stat tiles — normal]                       │
│                                              │
│  ┌──────────────────────────────────────┐    │ ← ACTION NEEDED amber card
│  │  [priority_high icon]                │    │   amber stroke, inset fill
│  │  ACTION NEEDED                       │    │   overline ($text-secondary)
│  │  Rent · HDFC                         │    │   title
│  │  Due today · Tap to confirm          │    │   meta
│  │                           ₹15,000    │    │   amount (right-aligned)
│  └──────────────────────────────────────┘    │
│                                              │
│  [piggy chip — if piggies exist]             │
│                                              │
│  RECENT ACTIVITY                             │
│  [entry list]                                │
│                                              │
│                          [+ FAB]             │
└──────────────────────────────────────────────┘
```

**Component: action-needed card** — a raised inset-fill card with an amber stroke border, large radius, generous padding. Contains:
- A `priority_high` amber icon (left)
- "ACTION NEEDED" overline label
- Entry title (e.g., "Rent · HDFC")
- Meta line ("Due today · Tap to confirm")
- Amount right-aligned

**Key behaviors:**
- Tapping the card opens the confirmation popup (the shared `HundiConfirmPopup`, §37 `hundi_design.pen`) pre-filled with `recurring_template.default_amount_paise`
- Multiple pending items: show one card per item, stacked vertically. Each taps to its own popup
- Confirming the last pending item causes the pending-confirmation value to emit empty → home-screen-state drops back to `midCycle`

---

## Layout Sections (Top to Bottom)

### Section 1 — App Bar

**Component:** the app bar (the shared `NeuAppBar` reusable, §29 `hundi_design.pen`)

**Layout:**
- Left: "hundi" wordmark — rendered via the app bar's title, using the closest matching heading type style at 18px. The "hundi" brand string is lowercase per `design-overview.md §Wordmark`. Color: the "accent" semantic color (one-off recolor)
- Right: two icon-button actions in the bar's actions slot:
  - notifications bell icon — extra-small size — taps to the Notifications route
  - settings icon — extra-small size — taps to the Settings route

**Shadow:** the "raised" shadow token on the app-bar container — the app bar applies this internally
**Padding:** horizontal `AppSpacing.s5`, vertical `AppSpacing.s4` (internal to the app bar)
**Border radius:** medium radius (`AppRadius.brMd`, internal to the app bar)

**Note:** The old spec referenced a theme-toggle icon on the Home app bar. The redesigned Home has a notifications bell (new) + settings icon only. The theme toggle is moved to Settings.

---

### Section 2 — Available-to-Spend Hero

**Component:** the available-to-spend hero.

This replaces the old four bucket-summary-card stack. There are no raised cards here — the hero sits bare on the page background.

```
┌──────────────────────────────────────────────┐
│  AVAILABLE TO SPEND                          │ ← overline: Inter 11px/700 uppercase
│  ₹14,500                                     │ ← hero: PJS Display / large, $accent
│  12 days to salary                           │ ← context: Inter 14px/400, $text-secondary
└──────────────────────────────────────────────┘ (no card/shadow — bare on bg)
```

**Typography (pick the matching named type style; never fabricate sizes):**

| Element | Token | Color |
|---------|-------|-------|
| "AVAILABLE TO SPEND" overline | Inter 11px / weight 700 / uppercase / letter-spacing 0.14em | `$text-secondary` |
| Figure "₹14,500" | PJS Display (largest available, ~48px / Display style) / weight 800 / tabular figures | "accent" semantic color (normal state) · "spent" semantic color (over-budget) |
| Context "12 days to salary" | Inter 14px / weight 400 | `$text-secondary` |

**Amount formatting:** Indian number system (e.g. format mask `#,##,###`). Amount from the Expense bucket-balance value divided by 100. Over-budget amount shows `−` prefix before the `₹` sign.

**"X days to salary" computation:**
```
// Part of the daily-budget value (or a dedicated days-to-salary value).
// Returns null when salary_day is not set — context line renders "—".
FUNCTION daysToSalary(salaryDay, today) -> integer | null:
  thisMonth = date(today.year, today.month,     salaryDay)
  nextMonth = date(today.year, today.month + 1, salaryDay)
  // Use the next occurrence that is strictly in the future.
  IF thisMonth is after today: RETURN (thisMonth - today) in whole days
  RETURN (nextMonth - today) in whole days
```

**Placement:** `AppSpacing.s6` (32px) top margin from the app bar. `AppSpacing.s5` horizontal padding. Centered or left-aligned per the design frame `W9558`.

---

### Section 3 — Stat Tiles Row

**Component:** the home stat row.

A horizontal row of two inset tiles (equal width, each fills half the available space). Gap: `AppSpacing.s3` between tiles.

Each tile is an inset-shadow container (the shared inset treatment) with medium radius, `AppSpacing.s4` padding:

```
┌──────────────────┐  ┌──────────────────┐
│  DAILY BUDGET    │  │  TOP CATEGORY    │  ← overline (Inter 10px/700 uppercase, $text-secondary)
│  ₹1,208          │  │  Food            │  ← value (PJS 20px/700, $accent or semantic)
│  per day · 12d   │  │  ₹15,000 · 33%  │  ← sub-label (Inter 12px/400, $text-secondary)
└──────────────────┘  └──────────────────┘
```

**Daily Budget tile:**
- Value from `dailyBudget.perDayPaise / 100`, formatted in the Indian number system
- Sub-label: "per day · {daysToSalary}d to salary"
- Negative Expense balance (any state, incl. Action Needed): value "₹0" in red, sub-label "over by ₹{|balance|}", red icon
- When `salary_day` null: value shows "—"

**Top Category tile:**
- Value from `topCategory?.label` (e.g., "Food")
- Sub-label: "₹{total} · {pct}% of spend"
- When null (no spends this cycle): value shows "—", sub-label shows "No spends since salary", or "No spends this month" without a salary

---

### Section 4 — Piggy Chip

**Component:** the piggy chip.

An inset pill row spanning full width. Left: savings icon. Middle: "₹{total} parked across {count} piggies". Right: trailing chevron-right icon.

**Visibility:** Hidden entirely when the active-piggy-count value == 0.

**Typography:**
- Copy: Inter 14px / weight 500 / `$text-primary`
- Icon + chevron: "accent" semantic color or `$text-secondary`

**Tap behavior:** Navigates to the Piggy Bank list. Route: the Expenses route with a scroll-to-piggies param, or a dedicated piggies route if that route exists.

**Pressed state:** inset press feedback per `feedback_pressed_state.md`.

**Placement:** `AppSpacing.s4` top margin from the stat tiles.

---

### Section 5 — Divider

A standard horizontal divider (the shared `NeuDivider`). `AppSpacing.s4` vertical margin.

---

### Section 6 — Recent Activity

**Component:** the recent-activity list.

**Section header:** "RECENT ACTIVITY" overline label (Inter 11px / weight 700 / uppercase / `$text-secondary`). `AppSpacing.s3` gap below it.

**Entry rows:** the entry-row component (the shared `HundiEntryRow` reusable, §38 `hundi_design.pen`). Up to 5 rows from the recent-entries value.

Each row:
```
┌──────────────────────────────────────────────┐
│  [icon well]  Lunch · Punjab Grill   −₹450   │
└──────────────────────────────────────────────┘
```

Entry-row inputs (from `hundi_design.pen`):
```
entryRow(
  icon       = restaurant icon              // category icon
  title      = "Lunch · Punjab Grill"       // entry label + optional merchant
  meta       = "Food · GPay · 18 Apr"       // category · payment method · date
  amount     = "− ₹450"
  bucketColor= "spent" semantic color       // color for the icon-well background tint
)
```

**Empty state:** When the recent-entries value returns empty, render a single faint placeholder: "No entries yet — tap + to log your first expense" in Inter 14px / `$text-secondary`, centered.

**Placement:** `AppSpacing.s5` horizontal padding, `AppSpacing.s3` top margin from the divider.

---

### Section 7 — Quick-Add FAB

**Component:** the FAB (the shared `NeuFab` reusable, §12 FAB `hundi_design.pen`)
**Placement:** floating action button, anchored bottom-end (end-float).

**Visual spec:**
- 60×60px circular raised FAB with the large "raised" shadow token
- Icon: `add` icon at 28px, white
- Background: the "accent" gradient
- Pressed state: inset (raised → inset per `feedback_pressed_state.md`)

**Tap behavior:** Expands to the FAB speed-dial (frame `W20nqV` — see §State 3).

---

### Section 8 — Bottom Navigation Bar

**Component:** the bottom nav (the shared `NeuBottomNav` reusable, §31 `hundi_design.pen`)

**Tabs (5 items):**

| Index | Icon | Label | Route |
|-------|------|-------|-------|
| 0 | home icon | Home | Home route |
| 1 | arrow-downward icon | Income | Income route |
| 2 | arrow-upward icon | Spend | Expenses route |
| 3 | savings icon | Save | Savings route |
| 4 | trending-up icon | Invest | Investments route |

Active item: wrapped in the inset treatment. Active color: "accent" semantic color. Inactive: `$text-muted`.

---

## Confirmation Popup (Action Needed)

When the Home screen is in the `actionNeeded` state, tapping an action-needed card opens the confirmation popup.

**Component:** the confirmation popup (the shared `HundiConfirmPopup` reusable).
**UI kit reference:** §37 `hundi_design.pen`

Its inputs (from the kit entry-row demo):
```
confirmPopup(
  payerLabel = "RECURRING EXPENSE"
  payerName  = "Rent · HDFC"
  amountLabel= "AMOUNT DUE"
  amount     = "15,000"
  helperText = "Expected ₹15,000 · edit if amount changed"
  onConfirm  = () => { write entry, cancel notification }
  onDeny     = () => { mark denied, remove from pending }
)
```

**On Confirm:**
1. Write a single `bucket_entries` row (kind=spend, bucket_type=expense, status=confirmed) via the data-access layer's "add entry"
2. Cancel the pending notification via the notification scheduler ("cancel for entry")
3. Schedule the next-cycle reminder for this recurring template
4. State reacts: the Expense bucket-balance value recomputes → hero figure updates → home-screen-state re-evaluates
5. Popup dismisses

**On Deny:**
1. Update or delete the pending entry
2. Cancel notification via the notification scheduler
3. The pending-confirmation value emits empty → home-screen-state returns to `midCycle`

---

## Animation Spec

| Element | Trigger | Duration | Curve | Notes |
|---------|---------|----------|-------|-------|
| Hero figure | Expense balance changes (value re-emits) | 200ms | `AppMotion.fast` | animated text swap |
| Danger banner enter | `expenseBalance < 0` | 400ms | `AppMotion.slow` ease-out | slide + fade from top |
| Danger banner exit | `expenseBalance >= 0` | 200ms | `AppMotion.fast` | fade out |
| Action needed card enter | pending-confirmation value non-empty | 300ms | `AppMotion.standard` | slide from below |
| FAB pressed state | Tap down | 120ms | Spring | raised → inset per `feedback_pressed_state.md` |
| FAB speed-dial open | FAB tap | 300ms | `AppMotion.slow` ease-out | Items stagger up, scrim fades in |
| Piggy chip | active-piggy-count value changes | 200ms | `AppMotion.fast` | animated fade in/out |

---

## Scroll Behavior

Home is a single scrollable list of sections. The app bar and bottom nav stay fixed.

**Scroll order:**
1. Available-to-spend hero (bare, no card)
2. Stat tiles row
3. Piggy chip (conditional)
4. Divider
5. Recent Activity list (variable height, up to 5 rows)
6. Extra bottom padding to clear the FAB

Clamping scroll physics (no over-scroll bounce; reference target is Android default). No bouncing physics.

**Pull-to-refresh:** Not implemented. The reactive data streams keep the UI live. Pull-to-refresh teaches a false "data might be stale" mental model for a fully offline app.

---

## Empty States

| Location | Trigger | Copy |
|----------|---------|------|
| Recent Activity | recent-entries value returns empty | "No entries yet — tap + to log your first expense" |
| Daily Budget tile | `salary_day` null | Show "—" as value |
| Top Category tile | top-category value returns null | Value: "—" · Sub-label: "No spends since salary" / "No spends this month" |
| Piggy chip | active-piggy-count value == 0 | Chip hidden entirely (no empty state shown) |

---

## Validation Rules

| Rule | Condition | Behavior |
|------|-----------|----------|
| Expense bucket may go negative | `Expense Remaining < 0` | Show over-budget visuals but do NOT block expense logging |
| Hero shows `₹0` until income confirmed | bucket-allocated value (Income) returns 0 | `empty` state shown instead of hero |
| Split percentages always sum to 100% | Enforced at the data-store level via an `app_settings` check constraint | Home reads the already-validated split from the app-settings value |
| Only confirmed entries count | `bucket_entries.status = pending` | Only `confirmed` rows contribute to the bucket-balance value. The "watch remaining" query filters by `status = confirmed` |
| Amounts always stored as positive in DB | `CHECK(amount_paise != 0)` | Hero formats negative balance as the raw balance from the bucket-balance value — negative is valid (over-budget) |

---

## Notification Integration

The Home screen does not schedule notifications — that is the notification scheduler's responsibility. But Home reacts to notification-driven state changes:

| Notification fired | Home effect |
|-------------------|-------------|
| Recurring confirmation notification tapped | App opens → pending-confirmation value returns non-empty → home-screen-state emits `actionNeeded` → amber action-needed card appears |
| Expense depletion warning notification tapped | App opens → Expense bucket-balance value < 0 → home-screen-state emits `overBudget` → danger banner + red hero |

**Notification → Home connection via shared state:** When the user taps a notification and the app opens to `/home`, the routing redirect does NOT fire (already on Home). The Home screen observes the relevant derived values — picks up the relevant state reactively on the next render.

---

## Module Map

Conceptual locations (feature-first organization — shared code used by 2+ features lives in core; each feature owns its screens, components, and feature-local state):

| Module / unit | Purpose |
|------|---------|
| home feature — root screen | Watches home-screen-state, builds the scroll view and conditionally renders each section. Pure presentation — all data from reactive values |
| home feature — available-to-spend hero | Bare hero component — "AVAILABLE TO SPEND" overline, large accent figure, "X days to salary" context. No card. |
| home feature — home stat row | Two inset stat tiles side by side — Daily Budget and Top Category |
| home feature — piggy chip | Inset pill row — savings icon, "₹X parked across N piggies", trailing chevron. Hidden when no active piggies. |
| home feature — recent-activity list | Section label + up to 5 entry-row components from the recent-entries value |
| home feature — empty-home hero | Accent card for the empty/no-income state — icon, copy, CTA button, ghost link |
| home feature — action-needed card | Amber-stroked inset card for pending confirmations — icon, title, meta, amount, tap-to-confirm |
| home feature — state | All home-specific derived values: home-screen-state, recent-entries, daily-budget, top-category, pending-confirmation |
| core — bucket repository (data-access layer) | "add auto-split", "add entry", "watch allocated", "watch spent", "watch remaining" |
| core — bucket state | bucket-balance / bucket-allocated / bucket-spent values, parameterized by bucket type |
| core — piggy state | active-piggies-total value, active-piggy-count value |
| core — app-settings state | reads the `app_settings` singleton reactively |
| core — entry-row component | the shared entry display row (§38 `hundi_design.pen`) |
| core — confirmation popup | the shared confirmation modal for pending entries (§37 `hundi_design.pen`) |

---

## Data Write Sequence on Home (Pending Confirmation)

When the user confirms a pending recurring item via the Home action-needed card:

```
// Lives in a home controller, or called directly via the bucket repository.

// 1. Write a single confirmed entry for the recurring item.
bucketRepository.addEntry(
  bucketType          = Expense
  kind                = spend
  amount              = -editedAmount        // negative (minor units) for an expense
  date                = now
  description         = template.label
  recurringTemplateId = template.id
  status              = confirmed
)

// 2. Cancel the pending notification.
notificationScheduler.cancelForEntry(
  entryType  = expense
  templateId = template.id
)

// 3. Schedule the next-cycle reminder.
IF template.isActive:
  notificationScheduler.scheduleNextCycleReminder(
    templateId    = template.id
    dueDayOfMonth = template.scheduledDay
  )

// 4. Reactive state reacts automatically:
//    Expense bucket-balance value → recomputes → hero figure updates
//    pending-confirmation value   → re-queries  → card disappears
//    home-screen-state value      → re-evaluates → state may change
```

---

## Home Screen Skeleton (Pseudocode)

```
// Home screen — daily touchpoint. Available-to-spend hero, stat tiles, piggy chip,
// recent activity. All data comes from reactive derived values; the screen is pure
// presentation. Each "observe X" subscribes to a value and re-renders when it emits.

RENDER HomeScreen:
  screenState    = observe home-screen-state value
  expenseBalance = observe bucket-balance value (Expense)
  daily          = observe daily-budget value
  topCat         = observe top-category value
  recentEntries  = observe recent-entries value
  piggiesTotal   = observe active-piggies-total value
  piggiesCount   = observe active-piggy-count value
  pending        = observe pending-confirmation value

  screen with background = theme scaffold background:
    floatingActionButton = QuickAddFab, anchored bottom-end
    // The bottom nav lives in the shell layout — not here.

    body (within safe area), vertical column:

      AppBar(
        title   = "hundi"
        actions = [
          IconButton(icon = notifications, size = xs, onPress = push Notifications route)
          IconButton(icon = settings,      size = xs, onPress = push Settings route)
        ]
      )

      scrollable list (clamping physics), fills remaining height:

        // Empty state — no income confirmed yet.
        IF screenState == empty:
          EmptyHomeHero()

        // Active home content (mid-cycle / over-budget / action-needed).
        IF screenState != empty:

          // Over-budget danger banner (above hero).
          IF screenState == overBudget:
            padding (s5, s4, s5, 0):
              Banner(variant = danger,
                     message = "Your Expense bucket is over its allocation. Review your spending.")

          // Available-to-spend hero.
          padding (s5, s6, s5, 0):
            AvailableToSpendHero(
              balancePaise = expenseBalance ?? 0
              daysToSalary = daily?.daysToSalary
              isOverBudget = (screenState == overBudget)
            )

          // Stat tiles row.
          padding (s5, s4, s5, 0):
            HomeStatRow(daily = daily, topCategory = topCat)

          // Action-needed cards (below stat tiles).
          IF screenState == actionNeeded:
            padding (s5, s4, s5, 0):
              column:
                FOR each template IN (pending ?? []):
                  ActionNeededCard(template = template)

          // Piggy chip (hidden when no active piggies).
          IF (piggiesCount ?? 0) > 0:
            padding (s5, s4, s5, 0):
              PiggyChip(totalPaise = piggiesTotal ?? 0, count = piggiesCount ?? 0)

          // Divider.
          padding (vertical s4):
            Divider()

          // Recent Activity.
          padding (s5, 0, s5, 0):
            RecentActivityList(entries = recentEntries ?? [])

        // Bottom padding to clear the FAB.
        spacer height 96
```

---

## Deferred Items

The following items appeared in the previous spec (`v1.0`) or the original `docs/overview.md` flag note but are NOT present in the current mockup frame `W9558`. They are deferred pending product owner confirmation:

| Item | Previous location | Status |
|------|------------------|--------|
| 7-day upcoming events section | §Section 4 in old spec | Not present in `W9558` mockup. In-tab Upcoming sections (Income/Expenses, 5-day window) remain in their own tabs. Deferred until confirmed. |
| Monthly summary snapshot (4 stat cards: Income / Spent / Saved / Invested) | §Section 3 in old spec | Not present in `W9558` mockup. Deferred until confirmed. |
| Per-piggy progress bars on Home | §Piggies section in old spec | Replaced by compact piggy chip in the redesign. Progress bars are on the Piggy Bank tab, not Home. |

See `docs/overview.md §Home Screen` for the flag note.

---

## Log Events

| Event | When | Data |
|-------|------|------|
| `home_screen_viewed` | On every Home screen mount | `{'state': homeScreenState.name}` |
| `home_add_income_cta_tapped` | User taps "Add my first income" (empty state) | `{}` |
| `home_explore_link_tapped` | User taps "Just exploring? Log an expense →" (empty state) | `{}` |
| `home_action_card_tapped` | User taps an action-needed card | `{'template_id': int, 'entry_type': str}` |
| `home_action_confirmed` | User confirms via popup from the action-needed card | `{'amount_paise': int, 'template_id': int}` |
| `home_action_denied` | User denies via popup from the action-needed card | `{'template_id': int}` |
| `home_piggy_chip_tapped` | User taps the piggy chip | `{'total_paise': int, 'count': int}` |
| `home_recent_entry_tapped` | User taps a Recent Activity row | `{'entry_id': int, 'bucket_type': str}` |
| `home_quick_add_tapped` | User taps the Quick-Add FAB | `{}` |
| `home_quick_add_entry_saved` | User saves an entry via Quick-Add speed-dial | `{'amount_paise': int, 'category': str}` |
| `home_notifications_tapped` | User taps the bell icon | `{}` |
| `home_settings_tapped` | User taps the Settings icon | `{}` |

---

## Implementation Build Order

Recommended sequence within this feature:

1. **Bucket repository (data-access)** — "watch remaining" for the Expense bucket as the foundation for the hero figure. "add entry" for confirmation writes.
2. **Bucket state values** — Expense bucket-balance, Income bucket-allocated, active-piggies-total, active-piggy-count
3. **Available-to-spend hero component** — bare hero with overline / large figure / context line. Start with State 2 (mid-cycle, positive balance).
4. **home-screen-state value** — wire all 4 data states. FAB menu stays as local boolean UI state.
5. **Empty-home hero component** — welcome card + CTA. State 1.
6. **daily-budget + top-category values** — derived stats for the tile row.
7. **Home stat row component** — two inset tiles. Wire daily + top-cat values.
8. **recent-entries value** — last 5 confirmed entries, observable stream.
9. **Recent-activity list component** — section header + entry-row loop.
10. **Piggy chip component** — conditional, inset pill.
11. **State 4 (`overBudget`)** — danger banner + red hero treatment.
12. **pending-confirmation value** — recurring templates due today with no confirmed entry.
13. **Action-needed card + confirmation-popup wiring** — State 5 (action needed).
14. **FAB speed-dial** (quick-add FAB, frame `W20nqV`) — last, as it is independent of data states.

---

## Open Questions

### OQ-1: Upcoming Events on Home

`docs/overview.md §Home Screen` flag asks: is the 7-day upcoming events section on Home still planned, or deferred/cut? The current mockup (`W9558`) does not show it. Resolve before implementation reaches the stat row.

### OQ-2: Monthly Summary Snapshot

Same flag — is the 4-stat monthly snapshot (income / spent / saved / invested this cycle) planned or cut? Not in the current mockup.

### OQ-3: Expense Depletion Advisory Banner

When `Expense.Remaining > 0` but spend rate projects depletion before salary day: show an amber advisory banner? Condition: `(spent / daysElapsed) × daysRemaining > expenseRemaining`. Requires reliable `daysElapsed` anchor from income confirmation date. Deferred to post-MVP micro-sprint.

---

## Related Docs

| Document | Why it matters |
|----------|---------------|
| `docs/planning/01-phase1-architecture.md` | Reactive state hierarchy, routing, bootstrap sequence, state-management conventions |
| `docs/planning/02-data-model.md` | All entity definitions: `bucket_entries`, `piggy_banks`, `app_settings`, `profile`, `recurring_templates`; data-access objects; bucket repository; 22 invariants |
| `docs/planning/03-onboarding-flow.md` | Salary Skip Cascade — the empty-budget state contract; data write sequence for the first `app_settings` row |
| `docs/overview.md` | §Home Screen, §Bucket Model, §Income Bucket Is Different, §Key Platform Rules |
| `docs/tech-overview.md` | §Reactive State Hierarchy, §Bucket repository pattern, ADR-005, ADR-015 |
| `docs/design-overview.md` | Typography (Display slot for hero figure), color tokens (`$accent`, `$text-secondary`, "spent" semantic color), spacing, radius |
| `docs/feature_flow/neumorphism-system.md` | The inset container (stat tiles + piggy chip inset treatment), the raised-shadow tokens — read before building the piggy chip or home stat row |
| `design/hundi_design.pen` | §29 App bar (`NeuAppBar`), §31 Bottom nav (`NeuBottomNav`), §37 Confirm popup (`HundiConfirmPopup`), §38 Entry rows (`HundiEntryRow`) |

---

*Created: 2026-05-13*
*Last Updated: 2026-05-31*
*Sources: `docs/overview.md` (v2.1), `docs/tech-overview.md`, `docs/design-overview.md`, `docs/planning/01-phase1-architecture.md`, `docs/planning/02-data-model.md`, `docs/planning/03-onboarding-flow.md`, `design/hundi_design.pen`, commit `89c7d15` (Home hero redesign)*
