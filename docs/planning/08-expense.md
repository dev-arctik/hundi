# docs/planning/08-expense.md
# Expense tab implementation guide — all 14 screens (13 designed + 1 recurring edit),
# state machine, reactive (derived) state tree, data-store reads/writes, and edge-case
# rules for the Expense bucket. Stack-agnostic: describes logic, data concepts, and
# product rules any language/framework can implement. References
# 06-entry-and-confirm-flows.md for shared mechanics; documents only what is
# Expense-specific.

**Type:** Implementation Guide
**Status:** Approved — Ready for Implementation
**Created:** 2026-05-31
**Author:** Devansh Raj

---

## 1. Overview & Relationship to Doc 06

The Expense tab is the most active screen in Hundi. Every day the user opens the app to see what is available to spend and to log purchases. Unlike the passive Savings and Investment tabs, the Expense tab has a rich set of sub-features: recurring expense confirmations, piggy banks, a Transfer flow, a Leftover Redistribute flow, category and payment-method management, and an embedded Upcoming section.

### What belongs in this doc vs. doc 06

| Topic | Where documented |
|---|---|
| Confirmation principle (nothing auto-logs) | `06 §2` — cite only |
| Add-entry form anatomy (amount field, date picker, note field) | `06 §3.2` — cite only |
| Recurring confirm popup widget composition | `06 §4.3` — cite only, with Expense-specific field overrides here |
| Edit flow (Detail → Edit → Save sequence) | `06 §6` — cite only |
| Delete flow (confirm dialog → hard delete) | `06 §7` — cite only |
| Transfer flow (paired ± entries, DB write) | `06 §8` — cite only |
| Leftover Redistribute | `06 §9` — cite only |
| Add-sub-entity overlays (category, payment method) | `06 §10` — cite only |
| Kit component IDs | `06 §11` — primary reference; additions listed in §12 below |
| Data-store write patterns and atomicity rules | `06 §12` — cite only |
| Reactive propagation chain | `06 §13` — cite only |
| Shared validation rules catalog | `06 §14` — cite only |
| Expense-specific fields (category, payment method) | **This doc — §5, §6, §7, §13** |
| Expense bucket state machine (Empty → Active) | **This doc — §4** |
| Hero card layout (Available to Spend, Allocated, Spent) | **This doc — §3 per-screen specs** |
| Piggy bank appearance on the Expense screen | **This doc — §11** |
| Expense tab module and state map | **This doc — §12** |
| Expense-specific edge cases (negative balance display, orphaned entries) | **This doc — §13** |

### Core rules that apply to the Expense tab

All from `docs/overview.md §Key Platform Rules` and `CLAUDE.md §Core Rules`:

1. **Expense can go negative** — logging expenses before income confirmation is allowed and resolves naturally when income fires. The app never blocks this.
2. **Piggy Bank is a sub-bucket of Expense** — funded via paired ±entries from Expense only. It is NOT a fourth split category. Piggy transfers do NOT shift Expense's `Allocated` total.
3. **No rollover toggle** — surplus persists naturally; Leftover Redistribute is the structured end-of-cycle action.
4. **Nothing auto-logs** — every manual and recurring expense requires explicit user confirmation. See `06 §2`.
5. **`expense_category` and `payment_method` are required fields** on every expense entry — an incomplete submit shows a red "Pick …" reason under the group (the CTA stays tappable — F-52).

---

## 2. Screen Inventory

| # | Frame ID | Screen Name | State Represented |
|---|---|---|---|
| 1 | `Cx0fW` | Empty Screen | No income confirmed; Expense bucket has no allocation entries |
| 2 | `MvqRu` | Funded, No Spend Yet | Income confirmed; Expense Allocated > 0; no spend entries yet |
| 3 | `VeH8N` | Active, Mid-Cycle | Income confirmed; spend entries present; piggy banks active |
| 4 | `w82WP` | Active (Single Piggy) | Same as Active mid-cycle but with one active piggy card shown in the piggy section |
| 5 | `VmDPA` | Confirm Recurring Popup | Recurring expense is pending — overlay on whichever tab screen it appears |
| 6 | `wcHGn` | Add Manual Expense | Full-screen entry form for a new manual expense |
| 7 | `Qsk8N` | Detail (View) | Read-only view of a single confirmed expense entry |
| 8 | `VgDbp` | Edit (from View) | Editable form for an existing confirmed expense entry |
| 9 | `K0SI6` | Delete Confirm Popup | Delete confirmation dialog — overlay on Detail or Edit screen |
| 10 | `S6RjE` | Add Category (overlay state) | Bottom-sheet overlay over the Add/Edit form for creating a new category |
| 11 | `u1KM0` | Add Payment Method (overlay state) | Bottom-sheet overlay over the Add/Edit form for creating a new payment method |
| 12 | `c7R8RX` | New Transfer | Full-screen form for transferring money from Expense → Savings or Investment |
| 13 | `DneUi` | Leftover Redistribute | Cycle-end action screen for distributing Expense surplus |
| 14 | `rN4Zb` | Expense — Edit Recurring | Edit form for an existing `recurring_templates` row (expense type) |

---

## 3. Per-Screen Specifications

---

### Screen 1 — Empty Screen (`Cx0fW`)

**State & data condition:** No confirmed allocation entry exists for the Expense bucket. The reactive *Expense Allocated* value returns 0. This is the state immediately after onboarding when the user skipped salary, or when the user navigates to the Expense tab before confirming any income.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell icon]   [settings icon]  │  ← mfqOl app-bar ref
│                                              │
│  EXPENSES                                    │  ← overline, $text-secondary
│  Your budget arrives                         │  ← h1-scale heading
│  with income                                 │
│                                              │
│  [piggy bank icon — large, centered]         │  ← illustration placeholder
│                                              │
│  Hundi keeps spending in its own bucket.     │  ← caption body, centered, $text-secondary
│  Every income you confirm tops up your       │
│  expense budget per your split — and you     │
│  log spending from there.                    │
│                                              │
│  [  Confirm your income first  ]             │  ← u9o94Q primary CTA ref (full-width)
│                                              │
│  [bottom nav]                                │  ← Ik6uc nav ref
└──────────────────────────────────────────────┘
```

**Layout sections:**
- `top-wrap` — `mfqOl` app-bar ref; app-bar shows "hundi" wordmark + bell + settings icons; no back arrow (tab root)
- `body` — vertical, `justifyContent: space_between`, `padding: [$s4, $s5]`; three children: `heading` (overline "EXPENSES" + h1 title), `caption-card` (illustration + body copy), `cta` (primary CTA)
- `nav-wrap` — `Ik6uc` bottom nav ref

**Component composition:**

| Section | Component (conceptual) | Kit ref |
|---|---|---|
| App bar | App-bar component (shared, navigation layer) | `mfqOl` |
| Heading overline | Text in overline style (label-small + wide letter-spacing) | `msd0v` pattern |
| Primary CTA | Primary button component (shared) | `u9o94Q` |
| Bottom nav | Bottom-nav component (tab shell) | `Ik6uc` |

**Reactive state watched:**
- *Expense Allocated* (reactive bucket value) — to determine this state (returns 0)
- *Expense screen state* (computed value) — resolves to `empty`

**Data-store reads:** None specific to this screen. The state is derived from the Allocated value being 0.

**Interactions:**
- "Confirm your income first" CTA → navigate to the Income tab to trigger the income confirmation popup
- Settings icon → push the Settings screen
- Bell icon → notification center (if designed; otherwise no-op in Phase 1)
- Bottom nav tabs → standard tab switch

**Edge cases:**
- If the user logs a manual expense while Expense bucket is empty, the balance goes negative. The screen transitions from Empty to Active (negative state) — see §4 state machine.
- The Empty state is also shown when the user has denied all income confirmation popups and no allocation entry has ever been written.

---

### Screen 2 — Funded, No Spend Yet (`MvqRu`)

**State & data condition:** Income confirmed; at least one `bucket_entries` row with `bucket_type = 'expense'`, `kind = 'allocation'`, `status = 'confirmed'` exists. No `kind = 'spend'` entries on the Expense bucket yet. The reactive *Expense Spent* value returns 0.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell]  [settings]             │  ← mfqOl app-bar ref
│                                              │
│  ┌──────────────────────────────────────┐    │  ← hero-card (raised neumorphic, $r-md)
│  │          ₹42,500                     │    │    U0F1ZR ref — large accent figure
│  │      AVAILABLE TO SPEND              │    │    msd0v ref — overline label
│  │  ┌─────────────────────────────┐     │    │
│  │  │  ALLOCATED    |   SPENT     │     │    │    stats-row (inset pill, $r-pill)
│  │  │  ₹42,500      |   ₹0        │     │    │    msd0v labels + mtYN5 values
│  │  └─────────────────────────────┘     │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  PIGGY BANKS                                 │  ← piggy-section (hidden if no active piggies)
│  ┌──────────────────────────────────────┐    │
│  │  Save for goals                      │    │    prompt card if no piggies exist
│  │  Trip, gadget, emergency fund        │    │
│  │                         [Start one]  │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ALL EXPENSE                                 │  ← recent-section section label
│  ┌──────────────────────────────────────┐    │
│  │  [icon]  May salary          +₹42,500│    │  ← ezfaq entry-row-default ref
│  │          Auto-split · May 1          │    │    allocation entry (green)
│  └──────────────────────────────────────┘    │
│                                              │
│                         [FAB +]              │  ← lLJ14 FAB ref
│  [bottom nav]                                │
└──────────────────────────────────────────────┘
```

**Hero card anatomy (from Pencil `uxTad` node data):**
- Container: raised neumorphic (`$bg-elevated`, `$r-md`, `shadow-light`/`shadow-dark` blur=14 offset=±6), `padding: $s3`, gap: `$s2`
- **Large figure:** `U0F1ZR` ref — Expense Remaining (balance) in `$accent` color, centered, large tabular figures
- **Overline:** `msd0v` ref — "AVAILABLE TO SPEND" label, `$text-secondary`, centered, `$ls-wide`
- **Stats row (`rOedd`):** Inset pill (`$inset-fill`, `$r-pill`, `padding: [$s2, $s4]`), horizontal flex with `$s3` gap and a `$divider` 1px vertical separator between two columns:
  - Left column: `msd0v` "ALLOCATED" + `mtYN5` amount value
  - Right column: `msd0v` "SPENT" + `mtYN5` amount value

**Note on hero design vs. Home screen:** The Expense tab hero card shows "AVAILABLE TO SPEND" with Allocated and Spent in a compact stats row — this is the full Expense tab view. The Home screen shows a bare bold accent figure with no card chrome (per `docs/overview.md §Home Screen`). These are intentionally distinct: the Home hero is a 3-second verdict; the Expense tab hero is a ledger summary with context.

**Component composition:**

| Section | Component (conceptual) | Kit ref |
|---|---|---|
| App bar | App-bar component | `mfqOl` |
| Hero card | Expense hero-card component (feature: expense) | `uxTad` node pattern |
| Large figure | Text in display style, accent color (theme token) | `U0F1ZR` |
| Stats row label | Text in label-small style | `msd0v` |
| Stats row value | Text in title-medium style, tabular figures | `mtYN5` |
| Piggy section | Piggy-banks section component (feature: expense) | see §11 |
| Entry list | Entry-list component (feature: expense) | `ezfaq` rows |
| FAB | Floating action button + speed-dial (Add expense / Transfer) | `lLJ14` |
| Bottom nav | Bottom-nav component (tab shell) | `Ik6uc` |

**Reactive state watched:**
```
Expense screen state        (computed — derives the active ExpenseScreenState)
Expense Allocated           → hero-card Allocated number
Expense Spent               → hero-card Spent number
Expense Balance             → hero-card Available to Spend figure
Active-piggies total        → piggy section summary
Expense entries             → entry list
Upcoming expense events     → upcoming section (5-day window)
```

Each is a reactive (observable) value that re-emits when its source data in the store changes; the UI re-renders the affected section.

**Data-store reads (via the data-access layer):**
- watch all entries for `bucket_type = expense` — for the entry list
- watch Allocated for `bucket_type = expense` — Allocated
- watch Spent for `bucket_type = expense` — Spent
- watch Remaining/Balance for `bucket_type = expense` — Available to Spend (Remaining = true balance)

**Interactions:**
- FAB "+" tap → speed-dial reveals two options: "Add expense" (→ `wcHGn` Add Manual Expense) and "Transfer" (→ `c7R8RX` New Transfer)
- Entry row tap → `Qsk8N` Detail (View)
- Piggy card tap → Piggy Bank detail screen (doc 11)
- "Start one" CTA in empty piggy section → Create Piggy flow (doc 11)

---

### Screen 3 — Active, Mid-Cycle (`VeH8N`)

**State & data condition:** Income confirmed; spend entries present; piggy banks active; recurring entry pending (Action Required state shown). The reactive *Expense Spent* value is > 0.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell]  [settings]             │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← hero-card (same as Screen 2)
│  │          ₹16,800                     │    │    Remaining = Allocated − Spent
│  │      AVAILABLE TO SPEND              │    │    in $accent color
│  │  ┌──────────────────────────────┐    │    │
│  │  │  ALLOCATED    |   SPENT      │    │    │
│  │  │  ₹42,500      |   ₹25,700    │    │    │
│  │  └──────────────────────────────┘    │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  PIGGY BANKS                                 │  ← piggy-section (ExpensePiggySection)
│  [GOA TRIP ring] [WATCH ring] [LAPTOP ring]  │    72 px ProgressRings, one per active piggy
│                                              │
│  ACTION REQUIRED                             │  ← action-required-section (amber banner)
│  ┌──────────────────────────────────────┐    │    pending recurring entry awaiting confirm
│  │  ! House Rent    Bills · Due 2 days  │    │
│  │    ago · Tap to confirm    ₹15,000   │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  UPCOMING                                    │  ← upcoming-section (5-day window)
│  ┌──────────────────────────────────────┐    │
│  │  [icon]  Electricity   Bills · Due in 2d  │
│  └──────────────────────────────────────┘    │
│                                              │
│  ALL EXPENSE                                 │  ← recent-section
│  [Big Bazaar] [Cafe Coffee Day] [Indian Oil] │    spend entries (red); allocation entries (green)
│                                              │
│  ┌──────────────────────┐  ┌──────────────┐  │  ← Zu8ch speed-dial FAB ref
│  │ Transfer  [swap icon]│  │ Add expense  │  │    two-option speed-dial
│  └──────────────────────┘  └──────────────┘  │
│                              [FAB ×]          │
│  [bottom nav]                                │
└──────────────────────────────────────────────┘
```

**Layout sections:**
- `top-wrap` — `mfqOl` app-bar ref
- `body` — clipped vertical scroll, `$s5` padding, `$s3` gap between sections:
  - `hero-card` (`wBnog`) — raised neumorphic card with Available to Spend, Allocated, Spent
  - `piggy-section` (`R9liL8`) — `ExpensePiggySection` component: 72 px ProgressRings, one per active piggy
  - `action-required-section` (`ObDFm`) — amber banner with the pending recurring entry; shown only when a `bucket_entries` row exists with `bucket_type = 'expense'`, `status = 'pending'`
  - `upcoming-section` (`DM5VZ`) — 5-day window upcoming recurring expenses
  - `recent-section` (`hnd3h`) — all confirmed entries, most recent first
- `nav-wrap` — `Ik6uc` nav ref
- `QoXPG` — `Zu8ch` speed-dial FAB ref at absolute position (x=200, y=750); shows "Transfer" and "Add expense" options with icons `swap_horiz` and `add`

**Component composition:**

| Section | Component (conceptual) | Kit ref |
|---|---|---|
| App bar | App-bar component | `mfqOl` |
| Hero card | Expense hero-card component | `wBnog` node pattern |
| Piggy section | `ExpensePiggySection` — 72 px ProgressRings row | custom; see §11 |
| Action Required banner | Action-required banner component (amber banner variant) | amber banner wrapper |
| Upcoming section | Upcoming-section component (shared); `windowDays = 5` | `windowDays: 5` |
| Entry list | Expense entry-list component | `ezfaq` refs per row |
| Speed-dial FAB | Floating action button with speed-dial | `Zu8ch` |
| Bottom nav | Bottom-nav component (tab shell) | `Ik6uc` |

**Reactive state watched:** Same as Screen 2, plus:
- *Pending expense entries* (reactive value) — detects `status = 'pending'` entries to show Action Required banner

**Action Required banner interaction:**
- Tapping the banner row → opens `VmDPA` Confirm Recurring Popup for that pending entry
- The banner remains visible until the user Confirms or Deletes the pending entry

**Speed-dial FAB (Zu8ch) behavior:**
- Closed state: single "+" circular FAB (accent gradient, raised)
- Open state: expands to show two pill buttons — "Transfer" (left, with `swap_horiz` icon) and "Add expense" (right)
- "Add expense" → pushes `wcHGn`
- "Transfer" → pushes `c7R8RX`
- Tapping "×" on FAB when open → collapses speed-dial

---

### Screen 4 — Active (Single Piggy) (`w82WP`)

**State & data condition:** Same as Screen 3 (income confirmed, spend entries present) but showing the piggy section with exactly one active piggy bank expanded as a card (not just a chip).

**Visual:**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell]  [settings]             │
│                                              │
│  [hero-card — same as Screen 3]              │
│                                              │
│  PIGGY BANKS                    [See all →]  │
│  ┌──────────────────────────────────────┐    │  ← single piggy card (raised neumorphic)
│  │  [piggy icon]  WATCH           30%   │    │    goal name + progress %
│  │  ₹3,000 of ₹10,000                   │    │    balance / goal
│  │  [progress bar — amber, proportional]│    │    linear progress indicator
│  └──────────────────────────────────────┘    │
│                                              │
│  ACTION REQUIRED                             │  ← same as Screen 3
│  [House Rent pending banner]                 │
│                                              │
│  UPCOMING                                    │
│  [Electricity · Due in 2 days]               │
│                                              │
│                         [FAB +]              │  ← lLJ14 FAB ref (no speed-dial in this state)
│  [bottom nav]                                │
└──────────────────────────────────────────────┘
```

**Key difference from Screen 3:** The piggy section always renders as `ExpensePiggySection` — a row of 72 px ProgressRings (one per active piggy). Screen 4 shows the same ring layout with a single piggy. The old "chip row for 2+ piggies / full card for 1 piggy" distinction has been superseded; `ExpensePiggySection` handles all counts with rings. This logic lives in `src/components/ExpensePiggySection.tsx`.

**Piggy card anatomy:**
- Container: raised neumorphic (`$bg-elevated`, `$r-md`, shadow blur=14 offset=±6), `padding: $s4`, `gap: $s2`
- Header row: piggy icon + goal name (overline, `$ls-wide`) + progress percentage (right-aligned, `$accent`)
- Sub-row: balance/goal text (`"₹3,000 of ₹10,000"`, `$text-secondary`)
- Progress bar: linear progress indicator, amber (`$saved-top`), proportional to `balance / goal_amount` (amounts in minor units / paise)

**Note:** For the Piggy Bank detail (Top Up / Withdraw / Redeem flows), refer to doc 11 when it is written. This doc covers only how piggy banks appear within the Expense screen.

---

### Screen 5 — Confirm Recurring Popup (`VmDPA`)

**State & data condition:** A `bucket_entries` row with `bucket_type = 'expense'`, `status = 'pending'`, `is_recurring = true` exists. The popup renders on top of whatever Expense tab state was shown.

For the generic popup anatomy and behavior, see `06 §4.3`. The Expense-specific additions are:

**Expense-specific field — "Paid with" row:**

The Confirm Recurring Popup for expenses includes a payment method selector row (`paid-with`, `h5AUW`) between the amount field and the actions row. This is the only confirm popup type that has a "Paid with" selector — income and investment popups do not.

```
dim-overlay (#000000CC)
└── confirm-modal ($bg-light, $r-lg, raised-xl shadow, width: fill_container(320), x=20, y=142)
    ├── modal-header — entry title + close icon (gap: $s3, justifyContent: space_between)
    ├── payer-group — payer name / label row (gap: $s1)
    ├── jZS05 ref — AMOUNT field
    │     Pre-filled: recurring_templates.default_amount (minor units)
    │     Helper: "Pre-filled with your usual amount · edit if it changed this month"
    │     a8UPb helper row: enabled with the above copy
    ├── paid-with — payment method chip row
    │     "PAID WITH" overline (msd0v ref) + horizontal chip selector
    │     Pre-selected: last-used payment method for this template (stored on the recurring_templates row)
    │     Chips: seed payment methods (GPay / Cash / UPI / Debit Card / Credit Card) + user-added methods
    │     Source: getCategories('payment_method') → Category[] (categories table, taxonomy='payment_method')
    └── actions — [Delete]  [Confirm]
          Delete → ghost danger style; Confirm → u9o94Q primary CTA
```

**On Confirm tap:** See `06 §4.3` for the write sequence. For the Expense bucket specifically:
- Confirm the pending entry: set `status = 'confirmed'` on the pending row, optionally overriding the amount.
- If the user changed the amount, pass the new amount as an override; otherwise leave it (keeps the existing amount).
- The `payment_method` field from the "Paid with" selector is written via an update to the entry, setting only the `payment_method` column.
- The store change re-emits → *Expense Balance* and *Expense Spent* recompute → Expense hero card updates.
- Log a structured event: `recurring_confirmed` with `{ entry_id, bucket: 'expense', amount }`.

**On Delete tap:** See `06 §4.3`. Hard-deletes the pending entry. The recurring template is NOT deleted — future cycles will spawn new pending entries.

---

### Screen 6 — Add Manual Expense (`wcHGn`)

**State & data condition:** User tapped "Add expense" from the speed-dial FAB or from any other entry point. This is a full-screen form.

**For the generic form anatomy, validation, and DB write sequence, see `06 §3`.** The Expense-specific differences are documented below.

**Expense-specific fields (added between amount field and date picker):**

#### Category group (`WLCLD`)

```
EXPENSE CATEGORY                                ← msd0v overline label
[Food & Dining]  [Groceries]  [Shopping]  [+ Add category]
                                                ← horizontal chip row, multi-select with single selection
                                                  chips are HundiChip refs (§23)
                                                  "+ Add category" chip opens S6RjE overlay (06 §10.1)
```

**Category source:** Backed by the `categories` table (taxonomy=`expense`) via `useCategories('expense')` — `getCategories('expense')` (`repository.ts:1450`). Minimal seeds shipped: Food & Dining (restaurant), Groceries (shopping_cart), Bills (receipt_long), Shopping (shopping_bag). Users add more via the "+ Add category" chip which calls `insertCategory({ taxonomy: 'expense', ... })` (`repository.ts:1462`). The hook re-queries on insert so the new category appears immediately.

**Selection rule:** Exactly one category must be selected. The CTA remains disabled until a category is chosen. The chip row wraps — categories that overflow the first row continue on a second row (multiple `layout: "horizontal"` rows in a `layout: "vertical"` parent, per Pencil flex-no-wrap rule in `design/CLAUDE.md §5`).

**Default selection:** No automatic last-used pre-selection. The chip row opens with no category selected; the user picks one.

#### Payment group (`zx0Or`)

```
PAID WITH                                       ← msd0v overline label
[Food & Dining]  [Cash]  [UPI]  [Debit Card]  [+ Add method]
```

**Payment method source:** Backed by the `categories` table (taxonomy=`payment_method`) via `useCategories('payment_method')`. Minimal seeds: GPay (account_balance_wallet), Cash (money), UPI (currency_rupee), Debit Card (credit_card), Credit Card (credit_score). Users add more via "+ Add method" → `insertCategory({ taxonomy: 'payment_method', ... })`.

**Selection rule:** Exactly one payment method must be selected. Tapping the CTA with none selected shows a red "Pick a payment method" (CTA stays tappable — F-52).

**Default selection:** No automatic last-used pre-selection. The chip row opens with no method selected.

**Full field set for Add Manual Expense:**

| Field | Kit ref | Type | Required | Notes |
|---|---|---|---|---|
| Description (optional) | `hTB8b` | string (nullable) | No | `wYoes` — placeholder "Lunch at office cafe". Single field; maps directly to `bucket_entries.description`. No separate note field. |
| Amount | `jZS05` (`W4Gnsm`) | integer (minor units / paise) | Yes | `a8UPb` helper disabled; placeholder "₹ 450" |
| Expense category | chip selector | string | Yes | Backed by `categories` table (taxonomy=`expense`); `useCategories('expense')` |
| Payment method | chip selector | string | Yes | Backed by `categories` table (taxonomy=`payment_method`); `useCategories('payment_method')` |
| Date of expense | `cx8NX` (`sZzM4`) | datetime | Yes (pre-filled today) | "DATE OF EXPENSE" label |
| Mark as recurring | toggle (`JmPol`) | boolean | No | Reveals `scheduled_day` field when enabled |

**CTA:** `u9o94Q` ref (`V5sJQ`) — "Add expense" label; disabled until `amount > 0` AND `expense_category` is set AND `payment_method` is set.

**Data-store write (single entry, no transaction needed — see `06 §12.1`):**

```
// Called when user taps "Add expense" CTA
addEntry(
  bucket_type = expense,
  kind        = spend,
  amount      = -amountInMinorUnits,   // NEGATIVE — money leaving Expense
  date        = selectedDate,
  description = trimmedDescription or null if empty,
  status      = confirmed,             // manual entries are immediately confirmed
  is_recurring = false,
  expense_category = selectedCategory, // required
  payment_method   = selectedPaymentMethod, // required
  created_at  = now,
  updated_at  = now,
)
```

**Amount sign:** Expense spend entries are stored as **negative** minor units (`−amountInMinorUnits`). The hero card's "Spent" figure is the absolute value of the sum of entries where `kind = 'spend'` AND `amount < 0`, so a positive number is displayed. The Remaining balance drops because the negative entry reduces the sum.

**If recurring enabled:** Additionally insert a `recurring_templates` row with `bucket_type = 'expense'`, `scheduled_day`, `default_amount = amountInMinorUnits`, `description`, `is_active = true`. See `06 §3.4` step 4.

**Post-save navigation:** Pop back to the Expense tab screen. The store change re-emits → *Expense entries*, *Expense Spent*, *Expense Balance* recompute → hero card and entry list re-render.

**Dismissal guard:** If `amount > 0` and the user taps the back affordance (back arrow or OS back gesture), show a "Discard changes?" confirmation dialog. Per `06 §3.5`.

---

### Screen 7 — Detail (View) (`Qsk8N`)

**State & data condition:** User tapped an entry row in the Expense entry list. Read-only view of a single `BucketEntry` with `bucket_type = 'expense'`.

For the generic Detail layout, see `06 §6.1`. Expense-specific:

**App bar:** `UCeal` ref (`XULjG`) — "Expense" title, back arrow only; no actions in the bar itself. Overflow menu (three-dot icon) gives access to Edit and Delete.

**Hero section (`r7XXm`):**
- Large amount display centered: `−₹450` (or `+₹42,500` for allocation entries) in semantic color
- Kind badge pill: "spend" → red, "allocation" → green, "transfer" → yellow/purple

**Pill row (`gZZ7s`):**
- Category chip (e.g., "Food & Dining") — `yg8qY` ref on `Z0MfGz`
- Payment method chip (e.g., "GPay")

**Detail list (`GNcUE`):**
- Date, time (if stored), description/note, recurring template reference (if `is_recurring = true`)

**Interactions:**
- Overflow menu "Edit" → `VgDbp` Edit screen
- Overflow menu "Delete" → `K0SI6` Delete Confirm Popup
- Back arrow → pop to Expense tab

**Reactive state:** *Single expense entry*, parameterized by entry id — a reactive value (nullable entry) that re-emits when that entry row changes in the store (watch-by-id in the data-access layer).

---

### Screen 8 — Edit (from View) (`VgDbp`)

**State & data condition:** User tapped "Edit" from the Detail View overflow menu.

For the generic Edit behavior, see `06 §6.2 and §6.3`. Expense-specific:

**App bar:** `oAHEc` ref (`Iystq`) — "Edit expense" title, `eOs4w` Save button enabled with "Save" label. No back-only bar — Save is in the app bar.

**Pre-populated fields:**
- `hTB8b` (`slp5m`) — description: "Shopping at Mall" (existing `bucket_entries.description`)
- `jZS05` (`fJMyD`) — amount: "3,200" (`$text-primary` fill, not muted); `a8UPb` helper enabled
- Category group (`FDB0w`) — current `expense_category` pre-selected
- Payment group (`EYgwX`) — current `payment_method` pre-selected
- `cx8NX` (`xhic9`) — date: "May 28, 2026"
- Recurring row (`k8RW7v`) — toggle shows current `is_recurring` state; if true, shows `scheduled_day`

**CTA area:** `mmDPy` ref (`SEFLu`) — "Delete expense" danger button at the bottom (no primary CTA button — Save is in the app bar).

**Editable fields:** All fields are editable. `bucket_type`, `kind`, `transaction_group_id`, `transfer_id` are structural and not surfaced in the form.

**Recurring entry banner:** If `entry.is_recurring == true`, show an info banner: "This is a recurring entry. Editing affects only this occurrence — your recurring schedule is unchanged."

**Save write:** See `06 §6.3`. Update the entry by id, including only the changed fields in the update (a partial update). For expense-specific fields, only `expense_category`, `payment_method`, and other changed columns are written.

**Paired-entry warning on edit:** If the entry has a non-null `transfer_id` (it is a transfer entry viewed in the Expense list), show a different banner: "This is a transfer entry. To change the amount, delete and create a new transfer." Editing transfer entries is not supported — it would require cascading the change to the paired entry.

---

### Screen 9 — Delete Confirm Popup (`K0SI6`)

For the generic delete confirm dialog structure and DB write, see `06 §7`.

**Expense-specific copy:**
- `rDio8` ref (`n4RV2o`): title "Delete this expense?"
- Body: `"Shopping at Mall (₹3,200) will be permanently removed. Your expense bucket will be recalibrated — ₹3,200 returns to available. This can't be undone."` — dynamically built from `entry.description` and `|entry.amount|` converted from minor units to ₹ (divide by 100).

**Transfer-entry delete warning:** If the entry has a non-null `transfer_id`, the dialog body is different: "This is a transfer entry. Deleting it will leave the paired entry in [destination bucket]. Delete both?" — shows two additional action options: "Delete this only" and "Delete both". "Delete both" deletes both entries sharing the same `transfer_id` (the transfer-pair delete operation in the data-access layer). See `06 §7.3`.

**Piggy-funding entry delete warning:** If the entry has a non-null `transfer_id` AND the paired entry has `bucket_type = 'piggy'`, warn: "This entry funded a Piggy Bank. Deleting it will reduce [PiggyName]'s balance by ₹X. Delete both?" — "Delete both" runs the transfer-pair delete on that `transfer_id`.

---

### Screen 10 — Add Category Overlay (`S6RjE`)

For the generic Add Category bottom-sheet overlay structure, see `06 §10.1`. This is the Expense-specific instance.

**Overlay anatomy (from Pencil `jWhh6` node):**
```
dim-overlay (#000000CC, full screen)
└── bottom-sheet ($bg-light, cornerRadius: [$r-lg, $r-lg, 0, 0], padding: $s5, gap: $s4,
                  absolute at y=244, raised shadow blur=20 offset=±8)
    ├── handle-wrap (E4x8s) — drag handle pill
    ├── header (I4U5lE) — title "Add a category" + subtitle "It will be added to your category list"
    ├── hTB8b ref (m3gyI) — CATEGORY NAME field; placeholder "Subscriptions"
    ├── icon-section (X9hB9x) — "PICK AN ICON" label + Material Symbols Rounded icon grid
    ├── helper-banner (FuGu9) — $tint-accent fill, $r-md, padding: [$s3, $s4]; informational note
    └── actions (cJ362) — [Cancel]  [Add category]
```

**Data model:** New categories are written to the `categories` table via `insertCategory({ taxonomy: 'expense', name, icon, isSeed: false })` (`repository.ts:1462`). The `useCategories('expense')` hook (backed by `useLiveQuery`) re-queries on insert — the new category appears immediately in the chip selector of the parent form without a manual refresh.

**Validation:** Category name must be non-empty after trim. "Add category" button disabled until name is valid.

---

### Screen 11 — Add Payment Method Overlay (`u1KM0`)

For the generic pattern, see `06 §10.2`. This is the Expense-specific instance.

**Overlay anatomy (from Pencil `k5cbuG` node):**
```
dim-overlay (#000000CC)
└── bottom-sheet ($bg-light, cornerRadius: [$r-lg, $r-lg, 0, 0], padding: $s5, gap: $s4, y=244)
    ├── handle-wrap (pQ63W)
    ├── header (sFh7E) — title "Add a payment method" + subtitle
    ├── hTB8b ref (LNowa) — METHOD NAME field; placeholder "Forex card"
    ├── icon-section (mkZW4) — payment/card icon grid
    ├── helper-banner (Rs8Ig) — $tint-accent fill, informational note
    └── actions (g7EBIN) — [Cancel]  [Add method]
```

**Data model:** New methods are written to the `categories` table via `insertCategory({ taxonomy: 'payment_method', name, icon, isSeed: false })` (`repository.ts:1462`). `useCategories('payment_method')` re-queries live — the new method appears immediately in the parent form's chip row.

---

### Screen 12 — New Transfer (`c7R8RX`)

For the generic Transfer anatomy, DB write, and validation, see `06 §8`.

**Expense-specific context:** From the Expense tab, the "New Transfer" screen always has `fromBucket = expense`. The destination can be Savings or Investment (Leftover Redistribute does the same thing but from its own dedicated screen — the New Transfer here is a direct, user-initiated transfer at any time, not only at cycle end).

**Screen anatomy (from Pencil `c7R8RX`):**

```
app-bar (oAHEc ref, GuSf3) — "New transfer" title; Save button disabled (eOs4w, v8kp2 off)
form-body (GDPdL) — vertical, gap: $s4, padding: [$s2, $s5, $s5, $s5]
  ├── from-card (UlPgA) — raised neumorphic ($bg-elevated, $r-md, shadow blur=14 offset=±6)
  │     "FROM" overline + "Expense" + current Expense balance
  ├── jZS05 ref (Vz2a9) — AMOUNT TO TRANSFER; ₹ prefix; helper disabled (a8UPb off)
  │     placeholder: "5,000"
  ├── to-group (ao6cr) — "TO" overline + destination selector (Savings / Investment chips)
  ├── impact-banner (Oy8Jk) — raised neumorphic; live preview of balances after transfer
  │     e.g. "Expense: ₹16,800 → ₹11,800 · Savings: ₹12,000 → ₹17,000"
  └── tZyLt ref (jA8L0) — NOTE (OPTIONAL); height: 120
        placeholder: "Month-end leftover — moving to savings cushion"
cta-wrap (yiwvu) — u9o94Q primary CTA ref
  "Transfer ₹5,000 to Savings" (dynamic label from form state)
  Disabled until amount > 0 AND destination selected
```

**Destination options:** Savings or Investment (chip selector). The Expense → Piggy transfer path is NOT here — that flows through the Piggy Bank detail screen (Top Up action, doc 11).

**Impact banner:** Updates live as user types the amount. Shows `Expense: ₹{current} → ₹{current - amount}` and `{Destination}: ₹{current} → ₹{current + amount}`. Both values read from the reactive *Balance* value for the respective bucket types.

**Allocated shift:** Because this is a main-bucket transfer (Expense → Savings or Investment), both buckets' `Allocated` values update after the write. See `06 §8` and `docs/overview.md §The Bucket Model` — main-bucket transfers shift Allocated, unlike piggy transfers. The impact banner should note this if the user might be confused.

**Balance guard:** If `transferAmount > Expense.balance`, show inline banner in the impact-banner card: "This exceeds your Expense balance of ₹{balance}." The **CTA is disabled** — transfers are blocked when the amount exceeds the source balance. The user must reduce the transfer amount to proceed. (`TransferScreen.tsx:73–76`)

**Data-store write:** Add a transfer (paired ± entries) from `expense` to the selected bucket, with the amount (minor units), a freshly generated `transfer_id`, date, and description. See `06 §8.4`.

---

### Screen 13 — Leftover Redistribute (`DneUi`)

For the generic Leftover Redistribute anatomy, trigger, partial distribution rule, and DB write sequence, see `06 §9`.

**Expense-specific context:** This screen is the structured cycle-end action. It is surfaced as a notification-driven push on the day before `profile.salary_day` (or the last day of the month if salary_day is null), only when `Expense.balance > 0`.

**Screen anatomy (from Pencil `DneUi`):**

```
app-bar (oAHEc ref, W7O2fq) — "Redistribute leftover"; back arrow; no Save button (v8kp2 off)
form-body (yVACD) — vertical, gap: $s4, padding: [$s2, $s5, $s5, $s5]
  ├── UrRl4 ref (Ce0Wn) — hero-saved celebration card
  │     title: "You saved ₹6,800 this cycle" (lwKxz)
  │     large amount: "₹6,800" in $accent (gjPyQ ref)
  │     subtitle: "Underspent your Expense budget. Move it before your May 25 salary
  │                — or keep it for next month." (gMj0L)
  │     cancel icon (F70WGv) — disabled by default (user must use ghost CTA to keep)
  ├── msd0v ref (OQLZG) — "DISTRIBUTE TO" section label
  ├── dest-Savings card (X5kfnW) — raised neumorphic, $r-md
  │     "Savings" label + current Savings balance + amount input field
  ├── dest-Investment card (FESry) — raised neumorphic, $r-md
  │     "Investment" label + current Investment balance + amount input field
  ├── msd0v ref (IjVkK) — "How about some in Piggy?" (shown only if active piggies exist)
  ├── dest-{PiggyName} card (iSnwG) — one per active piggy (raised neumorphic)
  │     Piggy name + current piggy balance + amount input field
  └── summary-card (OXvxF) — raised neumorphic
        Live total: "Moving ₹5,800 · Keeping ₹1,000 in Expense"
cta-wrap (r9Lt69) — gap: $s2
  ├── u9o94Q ref (aVV0e) — "Redistribute ₹5,800" (dynamic from total)
  │     Disabled if totalRedistributed = 0
  └── mO5C5 ref (jmL7I) — "Keep all in Expense" ghost CTA
```

**Validation:** `totalRedistributed ≤ Expense.balance`. If exceeded, summary-card shows warning copy and the **CTA is disabled** — the redistribute action is blocked when the total exceeds the source balance. See `06 §14`.

**"How about some in Piggy?" section:** Shown only when the reactive *active-piggies total* > 0. Each active piggy gets its own destination card. Piggy transfers add a paired transfer from `expense` to that `piggy` bucket, tagging the destination with the piggy's id (`piggy_bank_id`).

**On "Keep all in Expense" tap:** Dismiss screen without any writes. No entries created.

**Write per destination:** One transfer per destination with amount > 0. Each pair gets its own `transfer_id`. See `06 §9.4` for the exact pseudocode.

---

## 4. Expense State Machine

The Expense tab has four visual states. The *Expense screen state* is a computed (reactive) value derived from the bucket Allocated / Spent / Balance values — it re-resolves whenever any of those change.

```
┌─────────────────────────────────────────────────────────────────┐
│                   ExpenseScreenState                            │
│                                                                 │
│  EMPTY ──────────────────────────────────────────────────────►  │
│  (no allocation entries)       income confirmed                 │
│         │                           │                           │
│         │ user logs                 ▼                           │
│         │ expense before     FUNDED_NO_SPEND                    │
│         │ income             (allocation exists,                │
│         │                     no spend entries)                │
│         ▼                           │                           │
│  NEGATIVE ◄──────── user logs       │ user logs first spend     │
│  (balance < 0)      expense         ▼                           │
│         │           when        ACTIVE                          │
│         │           negative    (spend entries present)         │
│         │                           │                           │
│         └──────── income confirmed  │ Expense.balance drops to  │
│                   (adds +allocation)│ or below 0                │
│                                     ▼                           │
│                               NEGATIVE                          │
└─────────────────────────────────────────────────────────────────┘
```

```
ExpenseScreenState — one of:
  EMPTY           // Expense Allocated == 0 AND Expense Balance == 0
  NEGATIVE        // Expense Balance < 0 (can occur before or after income)
  FUNDED_NO_SPEND // allocated > 0 AND Expense Spent == 0
  ACTIVE          // allocated > 0 AND spent > 0 AND balance >= 0

compute ExpenseScreenState (reactive — re-runs when any input changes):
  allocated = Expense Allocated (default 0 while loading)
  spent     = Expense Spent     (default 0 while loading)
  balance   = Expense Balance   (default 0 while loading)

  if balance < 0:                  return NEGATIVE
  if allocated == 0 and balance == 0: return EMPTY
  if allocated > 0 and spent == 0:    return FUNDED_NO_SPEND
  return ACTIVE
```

Evaluation order matters: NEGATIVE is checked first so a negative balance always wins over the other states.

**Negative balance rendering:**

When `balance < 0`:
- Hero card Available to Spend figure: `−₹3,200` (red, the `spent` semantic color token — `$spent-top`)
- Stats row Allocated is unchanged (income still allocated the full split)
- Stats row Spent shows the absolute spend total
- The hero card container gets a subtle red tint: a fill overlay using the spent color token at ~4% opacity
- A danger banner appears above the entry list: "Your Expense bucket is over its balance. You've spent more than your income allocation."
- No spending is blocked — the app allows continued logging

**Salary cycle relationship:** There is no persistent `salary_cycles` table (see `docs/planning/02-data-model.md §Design Decision 6`). The cycle is a computed concept from `profile.salary_day` and the presence of allocation entries. The Leftover Redistribute trigger fires at the day-before-salary boundary or month-end. The underlying data is always cumulative — no monthly reset.

---

## 5. Add Manual Expense Flow (Summary)

The generic mechanics are in `06 §3`. This section summarizes what is Expense-specific:

**Expense-specific required fields:** `expense_category` (required — red "Pick …" on an incomplete submit), `payment_method` (required — red "Pick …" on an incomplete submit). Both are backed by the `categories` table (`useCategories('expense')` and `useCategories('payment_method')`) — see §8.

**Amount sign:** Expense spend entries are stored as **negative** minor units (paise). The UI input is always positive (the user types ₹450, the app stores `−45000`).

**Bucket and kind:**
```
bucket_type = expense                  // 'expense'
kind        = spend                    // 'spend'
amount      = -amountInMinorUnits      // negative
status      = confirmed                // manual = immediately confirmed
```

**Reactive update:** After `addEntry()`, the store re-emits → the reactive *Expense Spent* and *Expense Balance* values (parameterized by bucket type = expense) recompute → hero card Spent and Available to Spend update. See `06 §13.2`.

---

## 6. Recurring Expense Flow

**Template creation:** When the user enables "Mark as recurring" on the Add/Edit form, a `recurring_templates` row is created alongside the entry. This is a separate, non-transactional write — see `06 §3.4` step 4. The template has `bucket_type = 'expense'`.

**Template materialization:** On `scheduled_day` of each subsequent month, the notification-scheduling service creates a pending `bucket_entries` row: `status = 'pending'`, `is_recurring = true`, `recurring_template_id = template.id`, `amount = template.default_amount` (minor units). The same service also fires a local (on-device) notification.

**Confirmation popup:** See Screen 5 (`VmDPA`) above, which is the designed screen for this popup. The flow is `06 §4.3`.

**Idempotency:** The notification-scheduling service must check whether a pending entry for this template + cycle already exists before creating a new one — conceptually: count entries where `recurring_template_id = template.id` AND `status = 'pending'` (e.g., in SQL: `SELECT COUNT(*) FROM bucket_entries WHERE recurring_template_id = ? AND status = 'pending'`). If count > 0, skip creation. This prevents duplicate pending entries if the scheduler fires multiple times in the same cycle.

**Template pause / delete:** On the recurring entry detail or via settings: setting `is_active = false` on the template pauses future materializations. Deleting the template hard-deletes only the template row — existing confirmed entries remain. Pending entries spawned from a deleted template are deleted along with the template via the template delete operation in the data-access layer (which also cleans up any `status = 'pending'` entries for that template via a follow-up delete — a low-level data-store concern, not part of the higher-level repository surface).

---

## 7. Edit & Delete (Expense-Specific Notes)

For the generic Edit/Delete flows, see `06 §6 and §7`.

**Editable fields for Expense entries:** amount, description, `expense_category`, `payment_method`, date, note. `bucket_type`, `kind`, `transaction_group_id`, `transfer_id` are structural and not editable.

**Allocation entry edit — READ-ONLY AMOUNT:** Auto-split allocation entries (`kind = 'allocation'`) appear in the Expense entry list (e.g., "May salary +₹42,500"). The **amount on these entries is READ-ONLY** — the user cannot change it from the Expense Edit screen. This is a product rule: the 4 entries in the `transaction_group_id` group must always satisfy `income = expense + investment + savings`; directly editing one child amount would corrupt that invariant. The ONLY way to change this allocation amount is to edit the source income entry (`07-income.md §8`), which atomically re-splits all 3 sibling entries by the current split percentages. Show an info-variant banner component on the Edit screen: "This amount is set by your income split. To change it, edit the income entry." The amount field is disabled (non-editable). Only date and description are editable for allocation entries.

**Deleting an expense entry that funded a piggy:** If `entry.transferId != null` and the paired entry has `bucket_type = 'piggy'`, show the paired-delete warning dialog (see Screen 9 — Transfer-entry delete warning).

**Deleting a transfer entry (Expense side of Leftover Redistribute or direct transfer):** Same warning — offer "Delete this only" or "Delete both". "Delete both" removes both entries of the `transfer_id` pair via the transfer-pair delete operation in the data-access layer (`deleteTransferPair(transferId)`).

---

## 8. Categories & Payment Methods

For the generic overlay structure, see `06 §10`. Data model details are in `06 §10.1 and §10.2`.

**Storage model:** Categories and payment methods are stored in the `categories` table (migration 0004), not in compile-time constants or key-value preferences. Each row has `taxonomy`, `name`, `icon` (Material Symbols Rounded glyph name), and `isSeed` (bool). The unique index on `(taxonomy, name)` prevents duplicates.

**Taxonomy=`expense` seed rows** (`migrate.ts:36–39`):
```
Food & Dining  (restaurant)
Groceries      (shopping_cart)
Bills          (receipt_long)
Shopping       (shopping_bag)
```

**Taxonomy=`payment_method` seed rows** (`migrate.ts:40–44`):
```
GPay          (account_balance_wallet)
Cash          (money)
UPI           (currency_rupee)
Debit Card    (credit_card)
Credit Card   (credit_score)
```

**How the selector populates:** `useCategories(taxonomy)` calls `getCategories(taxonomy)` (`repository.ts:1450`) which queries `categories` ordered by `desc(isSeed), asc(id)` — seeds first, then user-added. The hook uses `useLiveQuery` so the chip selector reactively updates the moment a new row is inserted.

**Adding a new category/method:** The "+ Add category" / "+ Add method" chip opens the AddCategorySheet overlay (`src/components/AddCategorySheet.tsx`). On submit, `insertCategory({ taxonomy, name, icon, isSeed: false })` (`repository.ts:1462`) runs, the live query re-emits, and the new item appears immediately.

**Display names:** The `name` column is the display label — stored as the human-readable string (e.g., `"Food & Dining"`), not a key. No separate label mapping needed.

---

## 9. Transfer (Expense → Savings/Investment)

For the generic transfer flow, see `06 §8`. This section covers the Expense tab's "New Transfer" screen specifics.

**When used:** User-initiated transfer at any time — NOT limited to cycle-end. This is distinct from Leftover Redistribute (`DneUi`), which is a notification-driven cycle-end action. Both use the same `addTransfer()` operation in the data-access layer under the hood.

**Available destinations from Expense tab:**
- Expense → Savings
- Expense → Investment
- (Expense → Piggy is via the Piggy Bank "Top Up" flow in doc 11, not this screen)

**Allocated shift:** Expense→Savings and Expense→Investment transfers ARE main-bucket transfers. After the write, the reactive *Expense Allocated* value decreases and the destination bucket's *Allocated* increases. The invariant `Σ Allocated = Σ income confirmed` is preserved. See `docs/overview.md §The Bucket Model` — "Inter-bucket transfer math — Savings → Expense" (works identically in reverse).

**Transfer when Expense balance is negative:** Not possible — the CTA is disabled whenever `transferAmount > Expense.balance`. If the balance is already negative, any transfer amount > 0 would exceed it and the CTA stays disabled. `addTransfer()` itself has no balance guard; the block lives entirely in `TransferScreen.tsx`.

---

## 10. Leftover Redistribute

For the generic Leftover Redistribute flow, see `06 §9`. This section covers the Expense-side trigger.

**Trigger:** The notification-scheduling service fires a local notification on the day before `profile.salary_day` (or the last day of the calendar month if `salary_day` is null), only when `Expense.balance > 0`. The app on next open shows the `DneUi` screen.

**Entry point:** The notification deep-links to the Expense tab → the `DneUi` screen is pushed on top. There is no other entry point for `DneUi` in Phase 1 — it is exclusively notification-driven.

**Active piggies in the redistribute screen:** If the reactive *active-piggies total* > 0, the "How about some in Piggy?" section appears in `DneUi`. Each active piggy bank (from the reactive *active piggies* list) gets a destination card. Piggy transfers use `addTransfer(fromBucket = expense, toBucket = piggy, toPiggyBankId = piggy.id)`.

**"Keep all in Expense" tap:** Pop the screen — no writes, no state changes. The Expense balance carries forward naturally into the next cycle.

---

## 11. Piggy Bank Within the Expense Screen

Piggy banks are first-class buckets funded entirely from the Expense bucket. They appear on the Expense tab screens as summarized below.

**Rule:** Piggy transfers do NOT shift Expense's `Allocated`. The Allocated computation excludes transfer entries where any entry in the same `transfer_id` group has a non-null `piggy_bank_id`. This is the `Allocated` subquery condition documented in `02-data-model.md §Allocated computation`.

### Piggy section layouts

| Condition | Piggy section renders as |
|---|---|
| No active piggies | "Save for goals" prompt card with "Start one" CTA; `piggy-section` hidden (Screen 2) |
| 1+ active piggies | `ExpensePiggySection` (`src/components/ExpensePiggySection.tsx`): horizontal row of 72 px ProgressRings, one per active piggy |

**Piggy rings (1+ piggies):** Each ring shows the piggy icon at center + goal name below (truncated), with a circular amber progress indicator at 72 px. Tapping a ring → Piggy Bank detail screen (doc 11). `ExpensePiggySection` handles both single and multiple piggies with the same ring layout.

**Piggy funding from the Expense screen:** The Expense screen does NOT have a direct "Fund piggy" button. Piggy contributions flow through:
- **Direct cut after salary** — automatic, no user action at the Expense screen
- **Custom date trigger** — popup appears on the Expense screen if the user is there when the trigger fires; otherwise handled via notification → app open
- **Manual Top Up** — from the Piggy Bank detail screen (doc 11)

**Impact of piggy on Expense numbers:**
- Expense `Remaining` (Available to Spend): **decreases** when piggy is credited (paired −entry on Expense)
- Expense `Allocated`: **unchanged** (piggy transfers excluded from `watchAllocated()`)
- Expense `Spent`: **unchanged** (piggy transfers are `kind = 'transfer'`, not `kind = 'spend'`)

The piggy footnote shown in `docs/overview.md §Expense Section` ("₹10,000 in piggies") appears below the stats row in the hero card. This is driven by the reactive *active-piggies total* value.

**Full Piggy Bank flow (Top Up / Withdraw / Redeem):** Documented separately in doc 11. This doc stops at the Expense screen boundary.

---

## 12. Module & Reactive-State Map

### Modules introduced by the Expense feature

The Expense feature is a feature-first module. It owns its screens, components, and feature-local reactive state; shared mechanics live in the core/shared layer.

```
expense feature module
├── screens
│   ├── Expense tab root            # Watches the Expense screen state, builds body sections
│   ├── Add Expense  (wcHGn)        # Full-screen Add form
│   ├── Expense Detail  (Qsk8N)     # Read-only Detail view
│   ├── Edit Expense  (VgDbp)       # Edit form (pre-populated)
│   ├── New Transfer  (c7R8RX)      # Expense→Savings/Investment transfer
│   └── Leftover Redistribute (DneUi)  # Cycle-end redistribution
├── components
│   ├── Expense hero card           # uxTad/wBnog pattern
│   ├── Expense entry list          # Scrollable list of expense entries
│   ├── Piggy section (ExpensePiggySection)  # No piggies / 72 px ProgressRings row
│   ├── Action Required banner      # Amber banner for pending recurring entries
│   └── Category chip selector      # Multi-chip selector for categories and payment methods
└── state
    └── Expense feature-level reactive (derived) values (listed below)
```

### Reactive values introduced (feature-local)

Each is a reactive (observable) derived value that re-emits when its underlying store data changes; the UI re-renders the affected section.

```
Expense screen state           — derives the active ExpenseScreenState (state machine, §4)

Expense entries                — all confirmed Expense entries, most recent first
                                 reads watchEntries(bucket = expense) from the data-access layer

Pending expense entries        — recurring entries awaiting confirmation
                                 reads watchPendingEntries(bucket = expense)  // status = 'pending'

Single expense entry (by id)   — parameterized by entry id; nullable entry for Detail/Edit screens
                                 reads watchById(id)

Category list                  — Category[] from categories table (taxonomy='expense')
                                 via useCategories('expense') → getCategories()      [see §8]

Payment method list            — Category[] from categories table (taxonomy='payment_method')
                                 via useCategories('payment_method')                 [see §8]

Upcoming expense events        — 5-day window for the Expense tab Upcoming section
                                 reads watchUpcoming(bucket = expense, windowDays = 5)
                                 // tab-level variant uses windowDays = 5, not 7 (Home uses 7)
```

### Shared (core) values consumed (read, not introduced)

These live in the core/shared layer (data-access + services) and are read by the Expense feature:

```
Expense Allocated (reactive bucket value)   — core data-access layer
Expense Spent     (reactive bucket value)   — core data-access layer
Expense Balance   (reactive bucket value)   — core data-access layer
Active-piggies total (reactive value)       — core (piggy state)
Active piggies list  (reactive value)       — core (piggy state)
Bucket data-access layer (single repository over the store)  — core
Profile (reactive value)                    — core (profile)
```

The bucket values (Allocated/Spent/Balance) are conceptually one reactive value parameterized by bucket type — here read with bucket type = expense.

### Routing

The Expense tab is a tab within the app shell (route key: `expenses`). Screens pushed on top of it:

```
expenses              → Expense tab root        (tab root)
addExpense            → Add Expense screen
expenseDetail         → Expense Detail screen   (takes an entry id)
editExpense           → Edit Expense screen     (takes an entry id)
newTransfer           → New Transfer screen     (fromBucket param = expense)
leftoverRedistribute  → Leftover Redistribute screen
```

---

## 13. Validation & Edge Cases

For the shared validation rules catalog, see `06 §14`. Expense-specific rules are below.

### Expense-specific validation

| Field | Rule | Error copy |
|---|---|---|
| `expense_category` | Required on all expense entries | CTA disabled; no inline error (category chips are always visible) |
| `payment_method` | Required on all expense entries | CTA disabled |
| Category name (Add overlay) | Non-empty after trim; max 64 chars | "Category name is required" |
| Payment method name (Add overlay) | Non-empty after trim; max 64 chars | "Method name is required" |
| Transfer amount | `amount > source balance` → **CTA DISABLED** (blocked) | Inline warning in impact-banner: "This exceeds your Expense balance of ₹{balance}." CTA stays disabled until amount ≤ balance. (`TransferScreen.tsx:73–76`; `addTransfer` comment `repository.ts:1634`: "Balance guards live in the UI — transfers are BLOCKED when amount exceeds source balance") |
| Leftover redistribute total | `totalRedistributed > Expense.balance` → **CTA DISABLED** (blocked) | Warning in summary-card: "You're redistributing more than your Expense balance." CTA stays disabled until total ≤ balance. |

### Edge cases

**1. Negative balance display**
When `Expense.balance < 0`, the Available to Spend figure renders in red (the `spent` semantic color token) prefixed with "−". Stats row Spent is unchanged (absolute value of spend entries). The hero card background gets a subtle red tint. No blocking of further expense logging.

**2. Deleting an expense entry that created a paired piggy transfer**
If the user deletes a spend entry that was the Expense-side of a piggy contribution, offer the paired-delete dialog: "This entry funded [PiggyName]. Deleting it will reduce the piggy balance by ₹X. Delete both?" See Screen 9. "Delete this only" leaves the Piggy's matching entry as an orphan (the piggy balance increases without a paired Expense deduction — financially incorrect). Always prefer "Delete both."

**3. Transfer when Expense bucket is negative**
User can initiate a transfer out of a negative Expense bucket. The impact banner shows the resulting more-negative balance. CTA remains enabled. The write proceeds normally.

**4. Editing an allocation entry's amount**
Auto-split allocation entries have the amount field disabled on the Edit screen. A banner explains why. Only date and description are editable.

**5. Recurring template created, first cycle skipped**
If the user creates a recurring expense with `scheduled_day = 5` on May 20, the notification fires on June 5 (the next occurrence). If the user denies (deletes) the June 5 pending entry, the template survives and will fire again on July 5. This is the correct behavior per `06 §4.3` "On Delete tap."

**6. Leftover Redistribute with zero-amount destinations**
If the user enters ₹0 for all destinations and taps "Redistribute ₹0", the CTA is disabled (totalRedistributed = 0). The CTA only enables when at least one destination has amount > 0.

**7. Category/payment method name not found in categories table**
If `bucket_entries.expense_category` or `bucket_entries.payment_method` holds a name that no longer exists in the `categories` table (possible after the user deletes a custom category or after data restore), display the raw string value as-is. Do not crash — the entry's stored name is the source of truth for display.

**8. Multiple piggies in Leftover Redistribute**
The "DISTRIBUTE TO" section shows one card per active piggy. If there are 3 active piggies, the screen is tall. The form-body scrolls within the screen (the CTA bar stays pinned to the bottom of the screen frame, not inside the scroll view).

**9. App killed during Confirm Recurring Popup**
The pending `bucket_entries` row remains in the store with `status = 'pending'`. On next app open, the reactive *Pending expense entries* value re-detects it and the Action Required banner reappears. No data is lost.

**10. Upcoming section — 5-day window**
The Expense tab Upcoming section uses a 5-day window (not 7 days like Home). The reactive *Upcoming expense events* value passes `windowDays = 5` to the data-access layer. This asymmetry is intentional — documented in `docs/planning/04-home-screen.md §Upcoming Window Note`.

---

## 14. Open Questions

No genuine blockers as of 2026-05-31. The following items are pending decisions or deferred to a later sprint:

**OQ-E1: Allocation entry editability**
Decided above (amount read-only on edit, only date/description editable). Confirm with product owner before implementation — a future design may allow full re-split via a separate "Edit income" flow.

**OQ-E2: "See all" piggies navigation target**
The piggy rings section (ExpensePiggySection) allows tapping individual rings. A "See all" navigation target for a piggy list view is defined in `docs/planning/11-piggy-bank.md`.

**OQ-E3: Category icon storage — RESOLVED**
Icons are stored in the `categories` table `icon` column (Material Symbols Rounded glyph name, e.g., `"restaurant"`). The `AddCategorySheet` overlay includes an icon picker; the selected glyph is passed to `insertCategory`. No separate icon storage layer needed.

**OQ-E4: Notification deep-link for Leftover Redistribute**
The `DneUi` screen is notification-driven. The notification payload must carry enough context for the navigation/routing layer to push the `leftoverRedistribute` route. The deep-link format and route-handling are not yet specified. Resolve with the notification-scheduling service implementation.

---

## 15. Edit Recurring Flow — Screen `rN4Zb`

### Purpose

`rN4Zb` is the Expense tab's form for editing an existing `recurring_templates` row where `bucket_type = 'expense'`. It operates on template rows only — never on `bucket_entries`.

**Entry point:** Row tap on an expense recurring row in Settings → Manage Recurrings (`MdpFU`). Route: `expenseEditRecurring` with a `recurring_template_id`.

### Form fields (from Pencil `rN4Zb`)

| Field | Maps to | Notes |
|---|---|---|
| AMOUNT | `recurring_templates.default_amount` (minor units) | Pre-populated from template |
| Category selector | `recurring_templates.expense_category` | Same chip/selector as Add Expense (`wcHGn`) |
| Paid with selector | `recurring_templates.payment_method` | Same chip/selector as Add Expense |
| REPEATS ON | `recurring_templates.scheduled_day` | Displayed as "Monthly · 5th" etc. |
| Active toggle | `recurring_templates.is_active` | Off = paused |
| Delete recurring button | — | Danger button; triggers `rDio8` delete dialog |

### Save flow

1. User edits one or more fields → Save button enables.
2. Tap Save → show `Q9IXaB` confirm popup ("Update this recurring?").
3. On "Update": update the template by id (template update operation in the data-access layer) → pop to `MdpFU`.

### Delete flow

"Delete recurring" button triggers `rDio8`. On confirm: delete the template by id (template delete operation in the data-access layer). Already-confirmed entries are NOT deleted.

**Full architecture context:** `docs/planning/12-settings.md §9.1`.

---

## Related Docs

| Document | What it covers relative to this doc |
|---|---|
| [`docs/planning/06-entry-and-confirm-flows.md`](06-entry-and-confirm-flows.md) | Shared foundation: Confirmation Principle (§2), Add-Entry Form (§3), Recurring Confirm Popup (§4.3), Edit Flow (§6), Delete Flow (§7), Transfer Flow (§8), Leftover Redistribute (§9), Add-Sub-Entity Overlays (§10), Kit Component Mapping (§11), Data-Store Write Patterns (§12), Reactive Propagation (§13), Validation Rules Catalog (§14) |
| [`docs/overview.md`](../overview.md) | Expense section behavior (§Expense Section), negative balance rule, piggy bank model, leftover redistribute, inter-bucket transfers, key platform rules |
| [`docs/tech-overview.md`](../tech-overview.md) | Reactive state hierarchy, data-access layer (repository) operations, ADR-005 (polymorphic entity), ADR-015 (transaction group) |
| [`docs/planning/01-phase1-architecture.md`](01-phase1-architecture.md) | Reactive-state conventions, routing, async/error patterns, module layout |
| [`docs/planning/02-data-model.md`](02-data-model.md) | `bucket_entries` entity with all fields, `recurring_templates` entity, `piggy_banks` entity, data-access operation signatures, repository interface, data invariants |
| [`docs/planning/04-home-screen.md`](04-home-screen.md) | The reactive bucket Allocated / Spent / Balance values and the active-piggies total — how Home reads these same shared values |
| [`docs/planning/12-settings.md §9.1`](12-settings.md) | Recurring-management architecture decision; `rN4Zb` full spec mirrored in §9.3 of that doc |
| `design/hundi_design.pen` | All 14 Expense screens referenced by Pencil frame IDs throughout this doc |
| `design/CLAUDE.md` | Pencil rendering rules, token vocabulary — required reading before any `.pen` work |
| [`docs/planning/11-piggy-bank.md`](11-piggy-bank.md) | Full Piggy Bank flow: Top Up / Withdraw / Redeem / archived piggies / catch-up flow; `FlEkX` (Active list) and `MXtVf` (Empty list) are the Piggy Banks list view frames |

---

*Created: 2026-05-31*
