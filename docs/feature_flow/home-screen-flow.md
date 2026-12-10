# Flow: Home Screen

**Last Updated:** 2026-07-03
**Status:** Active
**Type:** End-to-End Flow

> **2026-07 reconciliation notes:** the route file moved to `src/app/(tabs)/home.tsx` (tabs navigator) — older `src/app/home.tsx` references below mean that file. Pending confirmations now open the real type-switched popups (`ConfirmModal` / `PiggyContributionModal`), NOT `Alert.alert`. Recent-activity rows render via the shared `src/util/entryRow.ts` derivation (real category icons, `category · paid-with · date` meta, split-share "(For X) · N%") and TAP THROUGH to the entry detail. Confirms are dated TODAY with `occurrence_date` pinning the cycle (migration `0012`).

---

## Overview

The Home screen is the daily-touchpoint screen users land on after onboarding. It derives all values reactively from the local SQLite database (via Drizzle's `useLiveQuery`), branches across four visual states based on a priority state machine, and gives the user one-tap access to confirm/skip pending recurring items, add entries, and navigate to all bucket tabs.

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│  src/app/home.tsx                                                   │
│  Entry: OnboardingGate → /home  (expo-router file-based routing)    │
└──────────────────────┬──────────────────────────────────────────────┘
                       │ calls
           ┌───────────▼────────────────────────────────────┐
           │  src/state/useHomeData.ts                       │
           │  Aggregates 4 live queries + 2 selectors        │
           │  Returns: HomeData bundle                       │
           └───────────┬────────────────────────────────────┘
                       │ drizzle useLiveQuery (re-emits on DB change)
     ┌─────────────────┴───────────────────────────────────────┐
     │                                                         │
     ▼                                                         ▼
  bucket_entries                                  recurring_templates
  (income/expense/piggy             +             (via usePendingConfirmations)
   queries → balance,                               materializes + live-queries
   recent 5 entries)                               pending rows
     │                                                         │
     └─────────────────┬───────────────────────────────────────┘
                       │ shared state
           ┌───────────▼─────────────────────────┐
           │  src/db/repository.ts                │
           │  confirmRecurringEntry()             │
           │  skipRecurringEntry()                │
           │  materializePendingRecurring()       │
           └─────────────────────────────────────┘
```

---

## User Flow

### Empty State (no income ever confirmed)

1. User completes onboarding and is redirected to `/home`.
2. Home queries for confirmed income entries — none exist.
3. `home.hasIncome = false` → the Empty layout renders (frame `pTS7O`).
4. User sees a welcome overline with their name ("WELCOME, NAME"), a "Add income to begin" heading, an accent hero card with a description, and two CTAs.
5. User taps "Add my first income" → routed to `/income/add`.

### Mid-Cycle (income present, nothing pending, balance >= 0)

1. User has confirmed income at least once. `home.screenState = 'midCycle'`.
2. Home shows: "AVAILABLE TO SPEND" overline → balance figure in accent color → "X days to salary" context.
3. Stat row shows Daily Budget (balance ÷ days) and Top Category (placeholder "—" until selector lands).
4. If active piggies exist, the PiggyChip renders: "₹X parked across N piggies". Taps to `/piggy`.
5. Divider, then up to 5 Recent Activity rows (newest-first), each showing icon, headline, meta ("Category · Method · X ago"), and a signed/colored amount.
6. Quick-add FAB (+) renders at bottom-right. Tap opens speed-dial (Income / Expense items).
7. Tapping a speed-dial item routes to `/income/add` or `/spend/add` and collapses the menu. A scrim behind the menu closes it on tap-outside.

### Action-Needed (pending recurring confirmation exists)

1. `home.pendingConfirmations.length > 0` → `home.screenState = 'actionNeeded'` (takes priority over overBudget).
2. Hero and stat row stay normal (accent).
3. Below the stat row: "ACTION NEEDED" overline in amber, then one amber-stroked `ListItem` per pending item.
4. User taps a pending row → the shared confirm popup, type-switched on `entry.bucketType`: income → `ConfirmModal` (editable amount, expected-amount helper, auto-split banner, Deny), expense → `ConfirmModal` with PAID WITH chips + amber overdue context, investment → SIP `ConfirmModal` (category + "Repeats monthly · Nth" from the template), piggy → `PiggyContributionModal` (live goal progress; generic ConfirmModal fallback if the piggy row can't be resolved).
5. Confirm → `confirmRecurringEntry(entry.id, { amountPaise, paymentMethod?, category? })` — the edited amount is ALWAYS passed (the old Alert silently posted the template default). If the pending ROW has no category (a legacy template saved before categories were required), the popup shows that bucket's category chips (`askCategory`) and Confirm is blocked with a red "Pick a category" until one is picked; the pick is written to the row, adopted by the template, and back-filled onto the template's other uncategorised pending rows in the same transaction (F-51):
   - Income: runs `addAutoSplit` (4 atomic entries) + deletes placeholder + calls `spawnAfterIncomeSplitPendings`.
   - Expense / Investment: flips `status = 'confirmed'` in place (+ stamps the PAID WITH pick on expense).
   - Piggy: writes paired ±transfer, deletes placeholder.
   - ALL paths date the ledger row TODAY (the confirm day); `occurrence_date` keeps the cycle dedup exact (migration `0012`).
6. Skip/Deny → `skipRecurringEntry(entry.id)`: flips `status = 'skipped'`, blocks re-materialization until next cycle. The popup's ✕ = cancel (no write).
7. `useLiveQuery` re-emits → the confirmed/skipped row drops out of `pendingConfirmations` → Home re-renders.

### Over-Budget (expense balance negative, nothing pending)

1. `home.isOverBudget = true`, no pending confirmations → `home.screenState = 'overBudget'`.
2. Danger Banner appears above the hero: "Your Expense bucket is over its allocation."
3. Hero figure is red (`theme.red`), signed negative value.
4. Context line prefixed with "You're over budget · ".
5. Daily Budget tile reads **"₹0"** in red with **"over by ₹X"** underneath and a red icon.

The hero colour and the Daily Budget tile follow the balance **sign**, not `screenState` (F-53) — so they are ALSO red / "₹0 · over by ₹X" in the Action-Needed state whenever the Expense balance is negative. Only the danger banner and the "You're over budget ·" context prefix are gated on `screenState === 'overBudget'` (the action list keeps priority for those).
6. Rest of the screen (piggy chip, divider, recent activity) is unchanged.

---

## Technical Flow

### Frontend

| Component | File | Line(s) | Purpose |
|-----------|------|---------|---------|
| `Home` (screen) | `src/app/home.tsx` | 142–412 | Root screen; branches on `home.screenState`; renders all 4 visual states |
| `useHomeData` | `src/state/useHomeData.ts` | 94–187 | Reactive HomeData bundle; 4 live queries + state machine |
| `useProfile` | `src/state/useProfile.ts` | 17–20 | Profile singleton (salary day, name) |
| `usePendingConfirmations` | `src/state/usePendingConfirmations.ts` | 32–70 | Materializes + live-queries pending rows |
| `usePiggyData` | `src/state/usePiggyData.ts` | 36–71 | Active piggies + derived balances |
| `AppBar` | `src/components/AppBar.tsx` | — | Wordmark + notification + settings icons |
| `Banner` | `src/components/Banner.tsx` | — | Danger banner (over-budget state) |
| `HomeStatTile` | `src/components/HomeStatTile.tsx` | 29–62 | Inset stat tile (Daily Budget / Top Category) |
| `PiggyChip` | `src/components/PiggyChip.tsx` | 20–58 | Full-width inset pill showing piggy summary |
| `ListItem` | `src/components/ListItem.tsx` | 72–240 | Entry rows (default variant) + actionNeeded amber-stroked rows |
| `FabMenu` | `src/components/FabMenu.tsx` | — | Quick-add speed-dial (Add Income / Add Expense) |
| `BottomNav` | `src/components/BottomNav.tsx` | — | Bottom nav bar, home tab active |
| `entryVisual` | `src/util/entryVisual.ts` | 24–43 | Color + signed label for a posted entry row |

### API Routes

N/A — offline-first, no network calls. All reads and writes go to local SQLite via Drizzle.

### Business Logic

#### State Machine (`useHomeData.ts:166–172`)

Priority order (highest wins):

```
!hasIncome        → 'empty'
pendingConfirmations.length > 0 → 'actionNeeded'
isOverBudget      → 'overBudget'
else              → 'midCycle'
```

#### `entryVisual` color + label rules (`src/util/entryVisual.ts:24–43`)

| entry.kind | color | label format |
|---|---|---|
| `transfer` | `theme.amber` | `± ₹X` (signed both ways) |
| `spend` | `theme.red` | `− ₹X` |
| `allocation`, `bucketType='income'` | `theme.emerald` | `₹X` (no sign) |
| `allocation`, other buckets | `theme.emerald` | `+ ₹X` |

#### Row icon / headline / meta — SUPERSEDED by `src/util/entryRow.ts` (2026-07, F-45)

Home's private `entryIcon`/`entryHeadline`/`entryMeta`/`timeAgo` helpers were deleted. Recent-activity rows now call the shared `entryRow(entry, rowLookup, theme, { splitPercent, forBucketSuffix: true })`:

- **Icon** — the entry's REAL category/reason/type/source icon from the `categories` table (`useEntryRowLookup`, archived-inclusive); transfers `swap_horiz`; split-share rows use the destination bucket's glyph.
- **Headline** — `description` with per-kind fallbacks; split shares read `"Income split (For Expense)"` etc., never the bare bucket name.
- **Meta** — `category · paid-with · date` pieces ("Jul 1" format — relative time-ago was dropped, product call), rendered via `ListItem.supportingParts` so pieces wrap as whole units. Split shares: `Auto-split · N% · date` with the group's real historical percent (`useSplitIncomeByGroup`).
- **Tap** — `entryDetailPath(entry)` routes to `/spend/[id]` / `/save/[id]` / `/invest/[id]` / `/income/[id]`; piggy rows → `/piggy/[piggyBankId]`.

#### Recent Activity sort order (`useHomeData.ts:132–143`)

Query: `ORDER BY createdAt DESC, CASE bucketType='income' THEN 1 ELSE 0 END, id ASC`

This puts the most recently written entries on top. Within one atomic income confirm (all 4 rows share the same `createdAt`), the income row sorts last (the source goes below its receivers) and the receivers keep Expense → Investment → Savings insert order, matching the split bar.

#### Days to salary (`useHomeData.ts:45–54`)

```
daysToSalary(salaryDay, today):
  thisMonthDay = new Date(year, month, salaryDay)
  if thisMonthDay > startOfDay(today):
    target = thisMonthDay
  else:
    target = new Date(year, month+1, salaryDay)
  return Math.round((startOfDay(target) - startOfDay(today)) / MS_PER_DAY)
```

Returns `null` when `salaryDay` is null; the context line renders "—" and the daily budget tile shows "per day" with no day count.

#### Daily budget (`useHomeData.ts:158`)

`dailyBudgetPaise = (daysToSalary && daysToSalary > 0) ? Math.round(expenseBalancePaise / daysToSalary) : null`

The value stays signed (negative when over budget), but it is presentation-only on Home: when `expenseBalancePaise < 0` the tile shows "₹0" + "over by ₹|balance|" instead of a negative per-day figure (`home.tsx` `dailyValue` / `dailySub`).

### Database

| Table | Operations | Key Fields Used |
|-------|------------|----------------|
| `bucket_entries` | READ (4 live queries) | `bucketType`, `status`, `createdAt`, `amountPaise`, `kind`, `recurringTemplateId`, `piggyBankId`, `date` |
| `bucket_entries` | WRITE (confirm / skip) | `status` (→ `confirmed` or `skipped`), `updatedAt` |
| `recurring_templates` | READ (active set, for materialization trigger) | `id`, `updatedAt`, `isActive` |
| `profile` | READ (live) | `salaryDay`, `name` |
| `piggy_banks` | READ (via `usePiggyData`) | `status`, `createdAt`, `completedAt` |

Indexes used: `idx_entries_bucket_status` (Expense + Income balance queries), `idx_entries_template` (pending confirmation left-join).

### State Management

Hundi uses Drizzle's `useLiveQuery` (not Zustand) for all Home data — the SQLite change listener re-emits every query result when any matching row changes. No explicit store or action dispatch.

| Hook | Source | Re-triggers when |
|------|--------|-----------------|
| `useHomeData` → `expense` live query | `bucket_entries` | Any Expense entry confirmed/added |
| `useHomeData` → `income` live query | `bucket_entries` | First income confirmed |
| `useHomeData` → `recent` live query | `bucket_entries` | Any confirmed entry added |
| `usePendingConfirmations` → `pending` live query | `bucket_entries` | Any pending row confirmed/skipped |
| `usePendingConfirmations` → `templates` live query | `recurring_templates` | Template added/paused/edited |
| `usePiggyData` → `piggies` + `entries` live queries | `piggy_banks` + `bucket_entries` | Piggy created/edited or contribution added |

---

## Authentication & Authorization

None in Phase 1 — fully offline, no user accounts, no JWT. The `OnboardingGate` (`src/state/OnboardingGate.tsx`) redirects to `/onboarding` if `profile.onboardingCompleted = false`; once true it passes through to `/home`. No role checks on any Home action.

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| `confirmRecurringEntry` — entry not found | Throws `Error("confirmRecurringEntry: no entry X")` (crash; not expected in production) |
| `confirmRecurringEntry` — entry not pending | Throws (guards against double-confirm) |
| Piggy confirm with null `piggyBankId` | Throws — caught by the `null` guard at `repository.ts:650` |
| `daysToSalary = null` (no salary day) | Context line shows "—", daily budget shows "—" and sub "per day" — no crash |
| `topCategory = null` (placeholder) | Stat tile shows "—" and "No entries yet" — degrades gracefully |
| DB live query loading (data undefined) | `?? []` / `?? 0` fallbacks in `useHomeData.ts:156–160` prevent undefined access |
| ~~Alert confirm / skip — interim UI~~ | ✅ RESOLVED (2026-07, F-44): the real type-switched popups replaced `Alert.alert`; the amount is editable and always passed to the repo |

---

## Edge Cases

- **Income confirmed at the exact same second as prior entries:** `createdAt DESC` handles this; the income row intentionally sorts *after* its split receivers in the Recent Activity list, so the user sees where the money went before they see the income event.
- **Salary day = 31, month has 30 days:** `clampDayToMonth` in `src/core/date.ts` pins to the last valid day of the month.
- **`daysToSalary = 0`:** `dailyBudgetPaise` returns `null` (avoids division by zero). The context line reads "0 days to salary".
- **Multiple simultaneous pending confirmations:** Each renders as a separate amber `ListItem` row. Confirming one updates the live query; remaining rows stay visible.
- **After-income-split piggy pending (template-less):** `usePendingConfirmations` uses a LEFT JOIN (`leftJoin(recurringTemplates, …)`) so template-less pending rows survive and appear in the action-needed list. The confirm popup reads from the `entry` directly (not the template).
- **Expense bucket negative + pending confirmation:** `actionNeeded` has priority in the state machine — the danger banner and red hero are suppressed until the pending item is resolved.
- **No piggies:** `home.piggy.count = 0` → `PiggyChip` is hidden entirely (not rendered at zero).
- **Empty Recent Activity:** Renders a "No entries yet — tap + to log your first expense" body text (no crash, no empty space).
- **FAB on empty state:** The quick-add FAB is hidden when `home.hasIncome = false` (the empty state has dedicated CTAs that duplicate the FAB's two actions).

---

## Key Code Snippets

### State machine priority (`src/state/useHomeData.ts:166–172`)

```ts
const screenState: HomeScreenState = !hasIncome
  ? 'empty'
  : pendingConfirmations.length > 0
    ? 'actionNeeded'
    : isOverBudget
      ? 'overBudget'
      : 'midCycle';
```

### Recent Activity sort: newest-first with income sinking below its split receivers (`src/state/useHomeData.ts:132–143`)

```ts
db.select()
  .from(schema.bucketEntries)
  .where(eq(schema.bucketEntries.status, 'confirmed'))
  .orderBy(
    desc(schema.bucketEntries.createdAt),
    sql`CASE WHEN ${schema.bucketEntries.bucketType} = 'income' THEN 1 ELSE 0 END`,
    asc(schema.bucketEntries.id),
  )
  .limit(5)
```

### entryVisual — color/label by kind (`src/util/entryVisual.ts:30–43`)

```ts
if (entry.kind === 'transfer') {
  return { color: theme.amber, label: `${entry.amountPaise < 0 ? '− ' : '+ '}${amount}` };
}
if (entry.kind === 'spend') {
  return { color: theme.red, label: `− ${amount}` };
}
return entry.bucketType === 'income'
  ? { color: theme.emerald, label: amount }
  : { color: theme.emerald, label: `+ ${amount}` };
```

### Pending-confirmation handlers (`src/app/(tabs)/home.tsx` — superseded the old Alert, 2026-07)

```ts
// Tap → seed the controlled popup state (amount in paise; PAID WITH for expense)
const onPendingPress = (p: PendingConfirmation) => {
  setConfirmAmountPaise(Math.abs(p.entry.amountPaise));
  if (p.entry.bucketType === 'expense') setConfirmPayment(paymentMethods[0]?.name ?? null);
  setConfirmTarget(p);
};

// Confirm → the EDITED amount (+ payment for expense) always reaches the repo
// `category` = the popup's pick for a legacy uncategorised row (ConfirmModal only calls this once one is picked).
const onConfirmPending = (category?: string) => {
  if (!confirmTarget || confirmAmountPaise <= 0) return;
  confirmRecurringEntry(confirmTarget.entry.id, {
    amountPaise: confirmAmountPaise,
    paymentMethod: confirmTarget.entry.bucketType === 'expense' ? (confirmPayment ?? undefined) : undefined,
    category,
  });
  closeConfirm();
};

// Skip/Deny → skipped for this cycle
const onSkipPending = () => {
  if (confirmTarget) skipRecurringEntry(confirmTarget.entry.id);
  closeConfirm();
};
```

The popup itself is `<ConfirmModal>` parametrized by bucket type (overline / category line / context / helper per type) — piggy pendings with a resolvable piggy row use `<PiggyContributionModal>` instead (live GOAL PROGRESS).

---

## Related Flows

- [`docs/feature_flow/income-flow.md`](./income-flow.md) — How adding/confirming income works (the `/income/add` route the FAB routes to)
- [`docs/feature_flow/onboarding-flow.md`](./onboarding-flow.md) — The OnboardingGate + how onboarding_completed=true hands off to Home
- [`docs/feature_flow/piggy-bank-flow.md`](./piggy-bank-flow.md) — Piggy creation, contributions, and how after_income_split pendings appear on Home
- [`docs/planning/04-home-screen.md`](../planning/04-home-screen.md) — Original implementation brief (the spec this screen was built from)
- [`docs/planning/06-entry-and-confirm-flows.md`](../planning/06-entry-and-confirm-flows.md) — The atomic income split and recurring-confirmation lifecycle
