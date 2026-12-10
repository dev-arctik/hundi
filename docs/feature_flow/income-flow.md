# Flow: Income Tab (Add / View / Edit / Delete)

**Last Updated:** 2026-06-10
**Status:** Active
**Type:** End-to-End Flow

---

## Overview

The Income tab is Hundi's source event — every money flow originates here. The tab has five reactive screen states driven by a state machine, a manual add flow for one-off income entries, a recurring template system for salary, detail and edit screens for each confirmed entry, and a cascade-delete that atomically removes all four linked auto-split rows.

---

## Architecture Diagram

```
Income Tab (/income)
      │
      ├─ useIncomeData()  ← Drizzle useLiveQuery × 2 + usePendingConfirmations()
      │     ─ confirmed income rows (bucket_type='income', status='confirmed')
      │     ─ active income recurring_templates
      │     ─ pending confirmations (materialised from templates, scoped to income)
      │       → screenState: empty | salaryPending | actionNeededDay1 | actionNeeded | active
      │       → allTimeEarnedPaise, thisCycleEarnedPaise, confirmedIncome, pendingIncome, upcomingSalary
      │
      ├─ [empty / salaryPending]  →  "Add income" CTA  →  /income/add
      │
      ├─ [actionNeededDay1]  →  "Add other income" CTA  →  /income/add
      │                       ACTION NEEDED row tap  →  ConfirmModal (Sg5xn)
      │
      ├─ [actionNeeded]  →  ACTION NEEDED row tap  →  ConfirmModal (Sg5xn)
      │                    UPCOMING row tap  →  ConfirmModal (Sg5xn, early)
      │                    RECENT row tap  →  /income/<id>
      │                    FAB speed-dial  →  /income/add
      │
      └─ [active]  →  UPCOMING row tap  →  ConfirmModal (Sg5xn, early)
                      RECENT row tap  →  /income/<id>
                      FAB speed-dial  →  /income/add


/income/add  (AddIncome)
      │
      ├─ IncomeForm (title, amount, category, date, recurring, note)
      │     └─ AddCategorySheet (if "Add category" chip pressed)
      │           └─ insertCategory() → categories table
      ├─ dirty check  →  useDiscardGuard → DiscardDialog (z2UKv)
      └─ onSubmit  →  addManualIncome()
                        └─ addAutoSplit (4 rows in 1 TX) + optional recurringTemplates insert


/income/<id>  (IncomeDetail)
      │
      ├─ useIncomeEntry(id)  ← useLiveQuery: entry row + sibling group rows
      ├─ edit icon  →  /income/<id>/edit
      └─ delete icon  →  DeleteConfirm dialog (eePLx)
                            └─  deleteAutoSplitGroup() or deleteEntryById() (legacy)


/income/<id>/edit  (EditIncome)
      │
      ├─ IncomeForm (pre-filled from entry)
      ├─ dirty check  →  useDiscardGuard → DiscardDialog (GVfNq)
      ├─ Save  →  updateAutoSplitGroup() (re-splits all 4 rows to current pct)
      │            + optional setRecurringActive(false) or addRecurringTemplate()
      └─ "Delete income"  →  DeleteConfirm dialog (eePLx)
                                └─  deleteAutoSplitGroup() or deleteEntryById()
```

---

## User Flow

### Income Tab States (determined by `screenState`)

1. **Empty** — user arrives on the Income tab for the first time. Large stacks icon + caption. "Add income" CTA at bottom. Tapping → Add Manual Income form.
2. **Salary Pending** — a recurring income template exists but no confirmed income yet. Heading "Salary in N days" (or "Salary due today"). Stat card shows expected amount + salary date. "Add other income" CTA.
3. **Action Needed Day 1** — salary day has arrived and there is no prior income. Heading "Salary day is here". Split card + amber ACTION NEEDED row. "Add other income" CTA at bottom. Tapping the ACTION NEEDED row → Confirm Salary popup (Sg5xn).
4. **Action Needed** — salary is due AND confirmed income already exists. Total-earned hero card + split card + amber ACTION NEEDED row + RECENT list. FAB. Tapping ACTION NEEDED row → Confirm Salary popup.
5. **Active** — confirmed income exists, nothing pending. Total-earned hero + split card + optional UPCOMING row (if salary is due within 5 days) + RECENT list. FAB. Tapping UPCOMING row → Confirm Salary popup (early confirm). Tapping any RECENT row → Income Detail.

### Add Manual Income

6. Tap "Add income" / FAB → `/income/add`. Form pre-fills date = today, category = "Salary".
7. User fills: optional TITLE, required AMOUNT (rupees, whole number), CATEGORY chip (live from `categories` table), DATE RECEIVED, optional RECURRING toggle, optional NOTE.
8. Tapping "Add category" chip opens the Add Category bottom sheet. User picks name + icon, taps Save → `insertCategory()` → chip list re-renders live; new chip auto-selected.
9. Tapping DATE RECEIVED opens CalendarModal. User picks any past/future date, taps confirm → field updates.
10. Tapping the Recurring switch to ON → income will generate a monthly `recurring_templates` row on the chosen date's day.
11. Tapping "Add income" CTA: if amount is empty/invalid → inline error shown; button stays enabled but commit blocked. If valid → `addManualIncome()` → atomic 4-row write → `router.back()`.
12. Tapping the appbar back / hardware back with a dirty form → `DiscardDialog` z2UKv appears. "Keep editing" → dismiss. "Discard" → leave without saving.

### Confirm Salary Popup (Sg5xn)

13. Popup shows source name, editable AMOUNT RECEIVED field (seeded from template default or pending placeholder), auto-split info banner.
14. User may edit the amount (e.g., net of deductions).
15. Tapping **Confirm**: `confirmRecurringEntry()` (pending row) or `confirmUpcomingIncomeEarly()` (early). Both run `addAutoSplit` atomically; screen re-renders via live queries.
16. Tapping **Deny** (pending): `skipRecurringEntry()` marks status=`skipped`. (Early confirm: just dismisses, no write.)

### Income Detail (View)

17. Tapping any RECENT row → `/income/<id>`. Shows hero (title, green amount, allocation date), source chip, optional recurring / note rows, split-breakdown card with 3 sibling amounts.
18. Appbar carries edit (pencil) and delete (trash) icons side by side.
19. Delete icon → Delete Confirm dialog (eePLx) listing all 4 recalibration amounts. Tapping Delete → `deleteAutoSplitGroup()` → `router.back()`.

### Edit Income

20. Edit icon → `/income/<id>/edit`. Same `IncomeForm` pre-filled. Appbar shows "Edit income" + Save action.
21. Amount helper warns "Editing the amount will re-split this income across Expense, Savings, and Investments."
22. Tapping Save: if invalid → inline error. If editing an entry spawned by a recurring template and Recurring toggle is flipped OFF → "Pause this recurring income?" informative dialog first. Confirming → `setRecurringActive(false)` + `updateAutoSplitGroup()`.
23. Turning Recurring toggle ON for a one-off entry → `addRecurringTemplate()` creates a new monthly template on the entry's date's day.
24. "Delete income" danger button at bottom → same eePLx dialog → `deleteAutoSplitGroup()` → `router.dismissTo('/income')`.
25. Back with dirty form → `DiscardDialog` GVfNq.

---

## Technical Flow

### Frontend

| Component | File | Line(s) | Purpose |
|-----------|------|---------|---------|
| `Income` (tab screen) | `src/app/income/index.tsx` | 1–530 | Five-state tab: state machine switch, Confirm Salary popup, FAB speed-dial, RECENT/UPCOMING/ACTION NEEDED sub-renders |
| `AddIncome` | `src/app/income/add.tsx` | 1–114 | Thin route shell: KeyboardAwareScrollView, IncomeForm, dirty-tracking, discard guard, submit handler |
| `IncomeDetail` | `src/app/income/[id]/index.tsx` | 1–209 | Read-only view: useIncomeEntry, hero, source chip, detail rows, split-breakdown card, delete dialog |
| `EditIncome` | `src/app/income/[id]/edit.tsx` | 1–224 | Full edit: useIncomeEntry, IncomeForm pre-filled, save/pause/delete dialogs, discard guard |
| `IncomeForm` | `src/components/IncomeForm.tsx` | 1–147 | Shared controlled field set: TextField (title, amount, note), category chips, DateField, Switch (recurring); pure presenter |
| `AddCategorySheet` | `src/components/AddCategorySheet.tsx` | 1–135 | Generic bottom sheet for adding a custom taxonomy category; inserts into `categories`, fires `onSaved` to auto-select chip |
| `DateField` | `src/components/DateField.tsx` | 1–103 | Labeled inset-pill date field + trailing calendar button; owns CalendarModal open state |
| `Switch` | `src/components/Switch.tsx` | 1–93 | Neumorphic animated toggle (60×32 track, 24px thumb, accent-gradient on state) |
| `DiscardDialog` | `src/components/DiscardDialog.tsx` | 1–35 | Shared unsaved-changes warning; wraps Dialog with ghost "Keep editing" + danger "Discard" |

### API Routes

N/A — Hundi is offline-first. No HTTP calls. All writes are local SQLite via Drizzle.

### Controllers / Business Logic

| Function | File | Line(s) | Purpose |
|----------|------|---------|---------|
| `addManualIncome` | `src/db/repository.ts` | 1255–1291 | Validates amount > 0, reads `app_settings`, runs `addAutoSplit` (4-row TX), optionally inserts `recurring_templates` row |
| `addAutoSplit` (internal) | `src/db/repository.ts` | ~129–163 | Atomic insert of 4 `bucket_entries` rows (income + expense + investment + savings); expense/investment floor, savings absorbs remainder; zero-share rows omitted |
| `updateAutoSplitGroup` | `src/db/repository.ts` | 1311–1374 | LOCKED re-split: reads current `app_settings` pct, rewrites all 4 rows using current (not historical) percentages; inserts receiver row if pct now non-zero; deletes if now zero |
| `deleteAutoSplitGroup` | `src/db/repository.ts` | 1379–1385 | Cascade-delete all rows sharing `transaction_group_id` in one TX |
| `deleteEntryById` | `src/db/repository.ts` | 1390–1392 | Legacy single-row delete for entries without a `transaction_group_id` |
| `confirmRecurringEntry` | `src/db/repository.ts` | 518–... | Updates pending placeholder to `confirmed` with possibly-edited amount; runs `addAutoSplit` for income type |
| `confirmUpcomingIncomeEarly` | `src/db/repository.ts` | 1402–1442 | Early salary confirm: drops any existing pending placeholder for the template, runs `addAutoSplit` dated TODAY, links income row to template id for dedup |
| `skipRecurringEntry` | `src/db/repository.ts` | 1227–... | Marks pending entry status=`skipped` |
| `addRecurringTemplate` | `src/db/repository.ts` | — | Inserts a new `recurring_templates` row (called by Edit when Recurring is toggled ON on a one-off entry) |
| `setRecurringActive` | `src/db/repository.ts` | — | Flips `is_active` on a `recurring_templates` row (called when Recurring is toggled OFF in Edit) |
| `insertCategory` | `src/db/repository.ts` | 1462–1470 | Inserts a user-created `categories` row; dedup enforced at call site (AddCategorySheet pre-validates) |
| `useDiscardGuard` | `src/core/useDiscardGuard.ts` | 1–59 | Intercepts `beforeRemove` navigation event while `dirty`; parks action, exposes keep/discard/allowLeave; allowLeave is ref-based (synchronous) for post-save back |

### State Management

| Hook | File | Line(s) | Role |
|------|------|---------|------|
| `useIncomeData` | `src/state/useIncomeData.ts` | 94–170 | Three live queries (confirmed income, active templates, pending confirmations) → derives `screenState`, `allTimeEarnedPaise`, `thisCycleEarnedPaise`, `confirmedIncome`, `pendingIncome`, `upcomingSalary` |
| `useIncomeEntry` | `src/state/useIncomeEntry.ts` | 20–40 | Two live queries (entry by id + sibling group rows) for Detail/Edit screens; `siblings` = non-income rows sharing `transactionGroupId` |
| `useCategories` | `src/state/useCategories.ts` | 13–23 | Live query of `categories` by taxonomy (seeds first, user-added second); drives the chip row in IncomeForm |
| `usePendingConfirmations` | `src/state/usePendingConfirmations.ts` | — | Materializes due recurring templates into pending `bucket_entries` rows; returns all pending confirmations |

### Database

| Table | Operations | Key Fields |
|-------|-----------|------------|
| `bucket_entries` | INSERT (addAutoSplit × 4), UPDATE (updateAutoSplitGroup, confirmRecurringEntry), DELETE (deleteAutoSplitGroup, skipRecurringEntry) | `bucket_type` (income/expense/investment/savings), `kind='allocation'`, `amount_paise` (paise, always > 0 per CHECK), `status` (pending/confirmed/skipped), `transaction_group_id` (UUID shared across the 4 linked rows), `is_recurring`, `recurring_template_id`, `income_source_type`, `date` (ISO local midnight) |
| `recurring_templates` | INSERT (addManualIncome when recurring=true; addRecurringTemplate from Edit), UPDATE (setRecurringActive) | `bucket_type='income'`, `default_amount_paise`, `description`, `scheduled_day` (1–31), `is_active` |
| `categories` | SELECT (useCategories live), INSERT (insertCategory from AddCategorySheet) | `taxonomy='income'`, `name`, `icon`, `is_seed` (seeds ordered before user-added) |
| `app_settings` | SELECT (getSettings at write time) | `expenses_pct`, `investments_pct`, `savings_pct` (summing to 100; always current at time of write) |

### Real-time Events

N/A — no WebSocket or SSE. Reactivity is Drizzle `useLiveQuery` over SQLite change listeners.

---

## Authentication & Authorization

No auth in Phase 1. The Income tab is accessible only after `OnboardingGate` confirms `profile.onboardingCompleted = true`. No per-entry access control.

---

## Error Handling

| Scenario | Behavior | Where |
|----------|----------|-------|
| Add form: amount field empty / non-positive | `showError = true` → inline error "Enter an amount above ₹0"; submit blocked | `add.tsx:57–60`; `income/[id]/edit.tsx:136–139` |
| Add form: no category selected | `isValid = false` → CTA stays disabled | `add.tsx:55`; `edit.tsx:88` |
| Confirm Salary: amount = 0 | Confirm button disabled (`confirmDisabled={confirmAmountPaise <= 0}`) | `income/index.tsx:517` |
| Edit: toggling Recurring OFF on a template-spawned entry | Pause informative dialog shown before commit (not a hard block — user can proceed after reading) | `edit.tsx:93`, `edit.tsx:140–141` |
| Edit: no `transactionGroupId` on entry | No-op on `updateAutoSplitGroup` path (silent legacy fallback; unreachable on standard add path) | `edit.tsx:104` |
| Delete: entry with no `transactionGroupId` | Falls back to `deleteEntryById(entry.id)` single-row delete | `edit.tsx:148–149`; `[id]/index.tsx:91–92` |
| `updateAutoSplitGroup`: amount ≤ 0 | Throws `'updateAutoSplitGroup: amount must be > 0'` (guarded at UI before reaching DB) | `repository.ts:1312` |
| `addManualIncome`: `app_settings` missing | Throws `'addManualIncome: app_settings missing'` — indicates DB not bootstrapped; never user-visible under normal flow | `repository.ts:1258` |
| Back navigation with dirty form | `useDiscardGuard` intercepts `beforeRemove`; shows `DiscardDialog`; "Discard" replays parked action | `core/useDiscardGuard.ts:37–43` |

---

## Edge Cases

- **Re-split uses CURRENT percentages**: `updateAutoSplitGroup` reads `app_settings` at save time, not the historical split at entry creation (LOCKED DECISION — OQ-I3 in `07-income.md §8`). If the user changed their split between add and edit, the sibling amounts shift accordingly.
- **Zero-share receiver rows**: If a split percentage is 0% at the time of add or edit, no row is written for that bucket (SQLite CHECK forbids `amount_paise = 0`). If the percentage later becomes non-zero on an edit, the row is inserted. If a previously non-zero row's bucket drops to 0% on re-split, the row is deleted.
- **Early confirm dedup**: `confirmUpcomingIncomeEarly` links the created income row to the template id (`recurring_template_id`). The materializer's cycle-window check (`usePendingConfirmations`) sees this confirmed row and skips spawning a duplicate pending placeholder on the scheduled day.
- **Recurring toggle ON for a one-off entry**: Edit creates a new `recurring_templates` row on the entry's date's day. This is a separate template — it does NOT retroactively link to the entry's `recurring_template_id`.
- **Recurring toggle OFF on a template-spawned entry**: `setRecurringActive(templateId, false)` pauses the template. All previously confirmed entries are unchanged. The template can be re-enabled from Settings → Manage Recurrings (not yet built — F-TODO).
- **Early confirm + pending dedup**: If a pending placeholder has already been materialized when the user taps UPCOMING for an early confirm, `confirmUpcomingIncomeEarly` defensively deletes the pending row before inserting the confirmed group. This prevents a double-confirmation scenario.
- **Salary day 29–31**: The date model accepts days 29–31. Month-clamping when the day doesn't exist (e.g., 31 in April) is NOT implemented — `clampDayToMonth()` exists in `src/core/date.ts` but is not called in the income materializer yet. This is F-15 (same as onboarding).
- **Legacy groupless rows**: Entries without a `transaction_group_id` (impossible via current write paths, but possible from older data) fall back to `deleteEntryById` on delete (no cascade) and skip `updateAutoSplitGroup` on edit (no-op). Both callers defensively check for the group id before calling the primary path.
- **`incomeSourceType` case normalization**: `sourceLabel()` in Detail and `incomeMeta()` in the tab capitalize the first character of the stored value, so legacy lowercase rows (`'salary'`) display correctly as `'Salary'` without a migration.

---

## Key Code Snippets

**`addManualIncome` — 4-row atomic write + optional template:**
```ts
// src/db/repository.ts:1261–1290
db.transaction((tx) => {
  addAutoSplit(tx, {
    incomeAmountPaise: a.amountPaise,
    transactionGroupId: randomUUID(),
    date: a.date,
    description: a.title ?? `${a.incomeSourceType} income`,
    incomeSourceType: a.incomeSourceType,
    expensesPct: settings.expensesPct,
    investmentsPct: settings.investmentsPct,
    savingsPct: settings.savingsPct,
  }, now);
  if (a.recurring) {
    tx.insert(recurringTemplates).values({ ... scheduledDay: new Date(a.date).getDate() }).run();
  }
});
```

**`updateAutoSplitGroup` — LOCKED re-split using CURRENT percentages:**
```ts
// src/db/repository.ts:1322–1324
const expense = Math.floor((income * settings.expensesPct) / 100);
const investment = Math.floor((income * settings.investmentsPct) / 100);
const savings = income - expense - investment; // absorbs rounding remainder
```

**`useIncomeData` — state machine derivation:**
```ts
// src/state/useIncomeData.ts:150–159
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
```

**`useDiscardGuard` — beforeRemove interception:**
```ts
// src/core/useDiscardGuard.ts:37–43
navigation.addListener('beforeRemove', (e) => {
  if (!dirtyRef.current || allowRef.current) return;
  e.preventDefault();
  setPendingAction(e.data.action);
});
```

---

## Related Flows

- `docs/feature_flow/onboarding-flow.md` — onboarding writes the initial income + auto-split (the same `addAutoSplit` path used here)
- `docs/planning/07-income.md` — the full Income tab spec this flow implements
- `docs/planning/06-entry-and-confirm-flows.md` — shared mechanics: confirmation principle, add-form anatomy, `addAutoSplit` contract, edit/delete sequences
- `docs/planning/02-data-model.md` — full schema: `bucket_entries`, `recurring_templates`, `categories`
- `docs/build-tracker.md` — income build state, known TODOs (F-15 month-clamping, Settings → Manage Recurrings not yet built)
