# Flow: Piggy Bank

**Last Updated:** 2026-05-28
**Status:** Active — Design complete (reference screens done); client implementation planned Phase 1
**Type:** End-to-End Flow (language/framework-agnostic — describes logic, data concepts, and product rules)

---

## Overview

Piggy Bank is a first-class bucket type in Hundi — a named, goal-based saving target funded exclusively from the Expense bucket. Every contribution and withdrawal is a paired ±entry (kind=transfer) between the Expense bucket and the Piggy bucket, so money never appears or disappears and the Allocated invariant across main buckets is preserved. Ten screens cover the complete lifecycle: list (empty and active), create, active detail, goal-reached detail, edit, delete confirmation, top up, withdraw, and redeem celebration.

---

## Architecture Diagram

```
User taps "Piggy Banks" from Home or Expense screen
        │
        ▼
Piggy Bank List Screen
  ├── Empty state (no piggies) → Create New
  └── Active goals + Archived section
        │
        ├── Tap "+" / "Create your first piggy"
        │         │
        │         ▼
        │   Create New Screen
        │   (goal name · target amount · monthly contribution · trigger type)
        │         │
        │         ▼
        │   Active Detail Screen ──────────────────────────┐
        │   (progress ring · deposit history)              │
        │         │                                        │
        │    ┌────┴────────┐                               │
        │    │             │                               │
        │  Top Up       Withdraw                         Edit (pencil icon)
        │    │             │                               │
        │    ▼             ▼                               ▼
        │  Top Up       Withdraw                      Edit Screen
        │  Screen       Screen                        (same form as Create)
        │                 │
        │                 │ (also: overflow menu → early redeem)
        │                 │
        │         ▼
        │   Goal Reached Detail Screen
        │   (100% ring · green · Redeem button)
        │         │
        │         ▼
        │   Redeem Celebration Screen
        │   (indigo gradient · ₹X credited back to Expense)
        │
        └── Tap archived row → read-only history (not a separate screen)

Piggy bucket ──paired ±entry (kind=transfer, transfer_id)──► Expense bucket
  • Contribution:   Expense −₹X  +  Piggy +₹X
  • Withdrawal:     Piggy −₹X    +  Expense +₹X
  • Redeem (full):  Piggy −₹total + Expense +₹total  (paired transfer; piggy balance → ₹0, then archived)
```

---

## User Flow

### Creating a Piggy Bank

1. User opens Piggy Banks from Home or Expense tab; sees empty state if no piggies exist
2. Taps "Create your first piggy" (empty state CTA) or the `+` icon on the app bar (active list)
3. Create New screen: fills in goal name, target amount, monthly contribution
4. Selects trigger type — one of three options:
   - **Direct cut after salary** — contribution fires automatically inside the income confirmation popup (no separate popup per cycle)
   - **Custom date** — user picks a day (1–28); a confirmation popup fires on that day each month
   - **Manual** — no auto-trigger; user initiates via Top Up on-demand
5. An info banner reads "Funded from your Expense budget" — disclosure of what bucket is affected
6. Taps "Create piggy bank" → piggy created; piggy row appears on the list

### Monthly Contribution (Custom Date trigger)

1. On the user's chosen trigger day, a local notification fires
2. User opens app; confirmation popup appears: "Add ₹X to <name> piggy bank?"
3. User taps Accept → paired entries written:
   - `bucket_entries`: Expense `−₹X`, `kind=transfer`, `transfer_id=T1`
   - `bucket_entries`: Piggy `+₹X`, `kind=transfer`, `transfer_id=T1`, `piggy_bank_id=<id>`
4. User taps Deny → skip this cycle, no entries created
5. User dismisses popup → `action_required=true`, `pending_action_count` incremented; "Action required" badge appears on the piggy card

### Monthly Contribution (Direct Cut trigger)

1. When user confirms their salary, the income confirmation popup shows the split breakdown including the piggy contribution line
2. Contribution is deducted automatically — no second popup
3. Same paired ±entries as above, written atomically with the 4-entry income split group

### Viewing Active Detail

1. User taps a piggy card from the list
2. Active Detail screen: shows goal name, progress ring (% and ₹X of ₹Y), deposit history timeline, monthly amount, ETA, trigger type
3. Two action buttons: **Top up** (primary) and **Withdraw** (secondary)
4. App bar: back arrow, edit (pencil), delete (trash)
5. Overflow menu (three-dot) contains early Redeem option (hidden from main eyeline until 100% goal)

### Top Up (Manual Contribution)

1. From Active Detail, user taps "Top up"
2. Top Up screen: shows piggy context card (name, progress bar, stats), amount field pre-filled with monthly contribution amount
3. Quick-amount chips offer preset values
4. Info banner: "₹X available now. After this top-up: new balance ₹Y · Z%."
5. CTA: "Top up ₹X" — on confirm, paired entries written (Expense − / Piggy +)

### Withdraw (Partial, Mid-Goal)

1. From Active Detail, user taps "Withdraw"
2. Withdraw screen: same piggy context card layout, amount field
3. Warning banner (amber): "This sets your goal back" — shows impact on projected completion date
4. CTA: "Withdraw ₹X" — on confirm, paired entries: Piggy −₹X / Expense +₹X
5. Piggy remains active; progress bar updates to reduced balance

### Goal Reached

1. When piggy balance reaches the target, a celebration popup fires
2. Goal Reached Detail screen: 100% ring filled in green, "GOAL REACHED" badge, Redeem button promoted to primary action
3. Timeline shows "Final contribution · goal reached" on the last deposit entry

### Redeem (Full, at Goal)

1. User taps "Redeem" from Goal Reached Detail screen
2. Redeem Celebration screen: full-bleed indigo gradient, `₹total` hero amount, explanation note ("₹X will be added back in your Expense budget. When you make the purchase, add it as an expense yourself")
3. "Redeem ₹X" pill button + "Maybe later" text link
4. On confirm:
   - Paired ± entries written atomically: Piggy `−fullBalance` (kind=transfer, transfer_id=T, piggy_bank_id set) + Expense `+fullBalance` (kind=transfer, transfer_id=T, description "credited ₹X from <name>")
   - `piggy_banks.status` → `completed`, `completed_at` timestamped
   - Piggy balance → ₹0; historical deposit entries are preserved read-only
5. Piggy moves to "Archived" section on the list (read-only, shows "Redeemed · Month Year · ₹{goalAmount}")

### Editing a Piggy

1. User taps the pencil icon on Active Detail app bar
2. Edit screen: same form as Create, pre-populated; target amount shows current balance as minimum ("Current balance: ₹X — target can't be lower than this")
3. Taps "Save changes" → piggy updated; returns to Active Detail

### Deleting a Piggy

1. User taps trash icon on Active Detail app bar
2. Delete Confirmation dialog: "Delete <name>?" — warns that current balance will return to Expense bucket and unlike Redeem, this is not archived
3. Confirm → piggy deleted, balance returned to Expense as a transfer entry; Deny → dialog dismissed

---

## Technical Flow

### Design Reference Screens (design artifacts)

These are the canonical design artifacts authored in the design tool; frame IDs are kept for traceability back to the source design file. They define the intended layout for the client implementation regardless of UI framework.

| Screen | Frame ID | Purpose |
|--------|----------|---------|
| Piggy Bank — Empty | `MXtVf` | Zero-state — no piggies; centered icon + desc + CTA |
| Piggy Bank — Active (with goals) | `FlEkX` | List of active piggy cards + archived toggle + create FAB |
| Piggy Bank — Create New | `JxPQv` | Form: name, target, monthly, trigger; info banner |
| Piggy Bank — Active Detail | `grXNu` | Ring hero, stats, Top Up / Withdraw buttons, deposit timeline |
| Piggy Bank — Goal Reached (Detail) | `Izpyz` | 100% ring in green, Redeem primary action, final timeline |
| Piggy Bank — Edit | `ZewoL` | Pre-populated create form; Save changes CTA |
| Piggy Bank — Delete Confirmation | `ag0y0` | Backdrop + dialog; warns about non-archive deletion |
| Piggy Bank — Top Up | `A5i6Fg` | Context card, amount field, quick chips, impact banner |
| Piggy Bank — Withdraw | `Gs9Pq` | Context card, amount field, quick chips, amber warning banner |
| Piggy Bank — Redeem (Celebration) | `kdyr8` | Full-bleed indigo gradient celebration; Redeem pill + Maybe later |

### Client Components & Modules (planned)

Conceptual components and module locations. Names are conceptual; the module organization is feature-first (each feature owns its screens, components, state, and feature-local data wiring), with shared components living in the core/shared layer.

| Component | Module location | Purpose |
|-----------|-----------------|---------|
| Piggy Card (shared component) | core/shared components → domain components | Goal card shown on list — emoji, name, %, progress bar, Top Up / Withdraw buttons |
| Confirm Popup | core/shared components → domain components | Reused for piggy contribution popup (Custom Date / Manual triggers) |
| Entry Row | core/shared components → domain components | Deposit history timeline rows in Active Detail and Goal Reached Detail |
| Celebration Card | core/shared components → domain components | Indigo-gradient card; Redeem screen adapts this pattern |
| Piggy Bank screens | piggy-bank feature → screens | Feature screens — not yet created |
| Piggy Bank state | piggy-bank feature → state (reactive derived state) | Reactive observable values + state controller — not yet created |
| Piggy Bank data wiring | piggy-bank feature → data | Feature-local data-access over the single repository — not yet created |

### API Routes

N/A — Phase 1 is fully offline. No network calls for any Piggy Bank operation.

### Controllers / Business Logic (planned — core budget/split service)

| Operation | Logic | DB writes |
|-----------|-------|-----------|
| Create piggy | Validate name non-empty, target > 0, monthly > 0; write `piggy_banks` row | 1 row in `piggy_banks` |
| Contribute | Check Expense balance ≥ contribution amount; write 2 paired entries atomically | 2 rows in `bucket_entries` (Expense −, Piggy +), same `transfer_id` |
| Withdraw | Check piggy balance ≥ withdraw amount; write 2 paired entries atomically | 2 rows in `bucket_entries` (Piggy −, Expense +), same `transfer_id` |
| Redeem | Write paired Piggy −/Expense + transfer atomically; archive piggy (`status=completed`). Piggy balance → ₹0. | Update `piggy_banks.status`, 2 rows in `bucket_entries` (Piggy −, Expense +, same `transfer_id`) |
| Edit | Validate new target ≥ current piggy balance; update `piggy_banks` row | Update `piggy_banks` |
| Delete | Return balance to Expense if balance > 0 (paired entry or single transfer); delete `piggy_banks` row | 1–2 rows in `bucket_entries` if balance > 0; delete `piggy_banks` row |

### Local Data Store

Three entities (tables) back Piggy Bank. Operations are stated as the generic relational concepts (insert / select / update / delete / sum aggregate); field types are described generically — amounts are stored as integer **minor units** (paise = 1/100 ₹) to avoid float rounding errors.

| Entity | Operations | Key Fields Used |
|--------|-----------|----------------|
| `piggy_banks` | insert (create), select (list/detail), update (edit, archive, action_required), delete | `id` (integer), `name` (text), `goal_amount_paise` (integer minor units), `monthly_amount_paise` (integer minor units), `trigger_type` (text/enum), `trigger_day` (integer), `status` (text/enum), `action_required` (boolean), `pending_action_count` (integer), `completed_at` (datetime) |
| `bucket_entries` | insert (contribute/withdraw/redeem), select (deposit history), sum (balance) | `bucket_type` (`piggy` or `expense`), `kind` (`transfer`), `amount_paise` (integer minor units), `piggy_bank_id` (integer, nullable), `transfer_id` (text), `date` (datetime), `description` (text) |
| `recurring_templates` | insert (create piggy with custom-date trigger), select (notification scheduler) | `bucket_type=piggy`, `piggy_bank_id` (integer), `scheduled_day` (integer), `default_amount_paise` (integer minor units), `is_active` (boolean) |

### Reactive Derived State (planned)

The UI is driven by reactive (observable) derived values that re-emit whenever their source data changes, plus a single state controller that performs mutations. Each value below is a computed value over the local data store; writing entries causes the dependent values to recompute automatically.

| Reactive value | Kind | Purpose |
|----------------|------|---------|
| `activePiggyBanks` | reactive stream of piggy-bank list | Observes `piggy_banks WHERE status = 'active'`; drives the list screen |
| `piggyBankDetail(id)` | reactive stream of a single piggy bank, parameterized by id | Single piggy observation for detail / edit screens |
| `piggyBalance(id)` | reactive stream of integer minor units, parameterized by id | `sum(amount_paise) WHERE bucket_type=piggy AND piggy_bank_id=id AND status=confirmed`; drives progress ring and context card |
| `piggyEntries(id)` | reactive stream of entry list, parameterized by id | Deposit history timeline for the detail screen |
| `activePiggiesTotal` | reactive stream of integer minor units | Sum of all active piggy balances; drives the "₹X in piggies" footnote on Expense card |
| `piggyBankController` | state controller / mutator (async) | Handles create / edit / delete / contribute / withdraw / redeem mutations |

### Real-time Events

N/A — Phase 1 has no server push (no WebSocket or SSE layer). The local data store emits change events, and the reactive derived values above re-emit to update the UI.

### Notification Architecture (planned — core notification scheduler service)

Uses a local (on-device) notification scheduler. No push-notification service is involved in Phase 1.

| Trigger | Channel | Content |
|---------|---------|---------|
| Custom Date | Local notification scheduler — exact alarm on `trigger_day` each month | "Add ₹X to <name>? Tap to confirm your monthly contribution." |
| Direct Cut | No separate notification — fires silently inside the income confirmation event | Contribution line shown in income popup split breakdown |
| Manual | No notification — user opens app and taps Top Up | — |
| Action Required (dismissed popup) | Re-notification on next trigger cycle until resolved | "You have X pending contribution(s) for <name>." |
| Goal Reached | Local notification scheduler — fires when balance ≥ target after a contribution | "🎉 <name> goal reached! ₹X saved. Tap to redeem." |

---

## Authentication & Authorization

Phase 1: No auth. Single device, single user profile (singleton `profile` table, `id=1`). All piggy bank operations are implicitly authorized because there is only one user and no login flow.

---

## Error Handling

| Scenario | Behavior |
|----------|---------|
| Contribution amount > Expense Remaining | Block confirm, show error: "Not enough in your Expense budget (₹X available)" |
| Withdraw amount > Piggy balance | Block confirm, show error: "Piggy balance is only ₹X" |
| New target < current piggy balance | Edit form blocks save: helper text "Current balance: ₹X — target can't be lower than this" |
| Piggy name empty | Create/Edit CTA disabled until name is non-empty |
| Delete with balance > 0 | Dialog warns explicitly: "This piggy has ₹X. Deleting will return the balance to your Expense bucket." |
| `pending_action_count` > 1 | Piggy card shows "Action required (N pending)"; opens a catch-up flow where user resolves each pending cycle individually |

---

## Edge Cases

- **Expense bucket goes negative before confirming income:** Piggy contribution is blocked if Expense Remaining < contribution amount. The app shows "Nothing available in Expense to move right now." (bucket at or below zero) or "Only ₹X available in Expense." (amount too large). The user must first confirm income to fill the Expense bucket, then contribute.
- **Direct cut fires when Expense is underfunded:** The income confirmation popup shows the split breakdown including the piggy line. If Expense split − piggy amount would leave Expense at a very low balance, the popup shows the exact resulting Expense balance. The contribution still fires — no automatic block on Direct Cut trigger. The user gave intentional consent at piggy creation.
- **Multiple piggies with Direct Cut trigger on same salary:** Each piggy contributes sequentially. The income confirmation popup shows all contributions as line items in the split breakdown.
- **Piggy dismissed count overflow:** `pending_action_count` can grow indefinitely if the user keeps dismissing. The catch-up flow shows each pending cycle as an individual Accept/Deny card — one at a time, not batched.
- **Redeem with "Maybe later" on the celebration screen:** Returns user to the Goal Reached Detail screen. The Redeem button remains primary; the piggy stays at 100% until explicitly redeemed.
- **Early Redeem via overflow menu (goal < 100%):** Available in the three-dot overflow menu on the Active Detail app bar. Same celebration screen fires, same paired Piggy −/Expense + transfer, same archive mechanism. Deliberately hidden from the primary eyeline to avoid accidental early archive.
- **Archived piggies are excluded from "₹X in piggies" footnote:** Only `status=active` piggies are counted in the `activePiggiesTotal` reactive value. Completed piggies are history, not active commitments.
- **Negative piggy balance:** Not possible by design. `amount_paise` carries a non-zero constraint (e.g., in SQL: `CHECK(amount_paise != 0)`), withdraw is blocked if withdraw > current balance. The service layer validates before writing.

---

## Key Logic (Pseudocode)

### Piggy Bank Card component (shared domain component)

The list card is a presentational component. Its inputs (display strings are formatted from integer minor units by a small formatting helper):

```
COMPONENT PiggyCard:
  inputs:
    emoji
    name
    goal      # e.g. "₹10,200 of ₹15,000 · ₹1,500/mo"
    percent   # whole number — decoupled from `value` for display
    value     # progress bar fill in range [0.0, 1.0]
    timeline  # e.g. "4 months in · ~3 months to go"
    onTopUp   # optional callback
    onWithdraw # optional callback
```

### Paired ±entry invariant (planned — core budget/split service)

What every contribution write must do — a single atomic transaction writing two paired entries that net to zero across the system:

```
# Every piggy contribution = atomic 2-row write
TRANSACTION (atomic):
  addEntry(
    bucket      = Expense,
    kind        = transfer,
    amount      = -contribution,        # negative = out of Expense (integer minor units)
    transferId  = T,
    date        = today,
    description = "Contribution to <piggyName>")
  addEntry(
    bucket      = Piggy,
    kind        = transfer,
    amount      = +contribution,        # positive = into Piggy
    transferId  = T,
    piggyId     = id,
    date        = today,
    description = "Monthly contribution")

# After the transaction commits, the entries change-stream emits, so:
#   - the reactive Expense bucket-balance value recomputes
#   - piggyBalance(id) recomputes
#   - activePiggiesTotal recomputes
```

### Redeem (paired transfer + archive)

```
# Redeem = a real paired transfer (Piggy − + Expense +) then archive the piggy.
# Symmetric with partial withdrawal — both sides share one transferId.
TRANSACTION (atomic):
  T = newTransferId()
  # Piggy −entry (money leaving the piggy)
  addEntry(
    bucket     = Piggy,
    kind       = transfer,
    amount     = -currentPiggyBalance,  # negative = leaving piggy
    transferId = T,
    piggyId    = id,
    date       = today)
  # Expense +entry (money returning to Expense)
  addEntry(
    bucket      = Expense,
    kind        = transfer,
    amount      = +currentPiggyBalance, # positive = back into Expense
    transferId  = T,
    date        = today,
    description = "Credited ₹<amount> from <piggyName>")
  # Archive the piggy — balance is now ₹0 (paired entries net to zero)
  archivePiggy(id, completedAt = now())

# Completed-piggy cards display goal_amount_paise, NOT the live balance — live balance is ₹0.
```

---

## Data Invariants (Piggy-Specific)

These must hold after every Piggy Bank write operation:

- **Σ Allocated across main buckets = total confirmed income** — Piggy transfers are `kind=transfer` and do NOT count toward Allocated. Expense's Allocated number never changes when a piggy is credited or redeemed. The invariant is preserved by design.
- **`piggy_bank_id` is non-null IFF `bucket_type = piggy`** — enforced at service layer before every insert.
- **Every piggy operation writes paired ± entries** — contribution, withdrawal, AND redeem all write two entries sharing a `transfer_id`. One-sided piggy transfers are a bug. `piggy_banks.status = 'completed'` is set on top of the paired transfer, not instead of it. The deposit history entries on the piggy bucket remain intact as the immutable audit trail.
- **Completed-piggy balance is ₹0** — the redeem −entry on the piggy nets out all deposits. UI must display `goal_amount_paise` (or deposit sum), not the live computed balance, to show a meaningful amount on archived piggy cards.
- **`pending_action_count` ≥ 0** — the service layer never decrements below zero. `action_required = true` IFF `pending_action_count > 0`.

---

## Related Flows

- `docs/feature_flow/neumorphism-system.md` — how neumorphic raised cards and inset containers render (applies to the raised card wrapping the Piggy Card and the context card in Top Up / Withdraw screens)
- `docs/overview.md §Piggy Bank` — product rules: trigger types, partial withdraw behavior, redeem visibility rules, dismiss-pending counter, archived piggies UI
- `docs/overview.md §The Bucket Model` — signed entry model, kind=transfer rules, Allocated invariant, piggy vs main-bucket transfer distinction
- `docs/overview.md §Inter-Bucket Transfers` — the full transfer table and why piggy transfers don't shift Allocated
- `docs/tech-overview.md §Database Design` — `bucket_entries` schema (full column spec), `piggy_banks` schema (full column spec), reactive state chain, data invariants
