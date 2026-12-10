# docs/planning/11-piggy-bank.md
# Piggy Bank feature implementation guide (language/framework-agnostic) — all
# designed screens, the goal/piggy data model, Top Up / Withdraw / Redeem flows,
# state machine, reactive (derived) state tree, data-store reads/writes, and
# edge-case rules for the Piggy Bank sub-bucket system. Describes logic, data
# concepts, and product rules so it can be built in any language/framework.
# References 06-entry-and-confirm-flows.md for shared mechanics and 08-expense.md
# for how piggies surface inside the Expense screen; documents only what is
# Piggy-Bank-specific here.

**Type:** Implementation Guide
**Status:** Approved — Ready for Implementation
**Created:** 2026-05-31
**Author:** Devansh Raj

---

## 1. Overview & Relationship to Docs 06 + 08

### What the Piggy Bank is (and is not)

Piggy Bank is a **first-class bucket type** in Hundi's data model. Each piggy bank is its own bucket (`bucket_type = 'piggy'`) with its own balance (derived as the sum of its entry amounts, like every other bucket), its own entry timeline, a user-defined goal name, a target amount, and an auto-trigger configuration. Multiple piggy banks can be active in parallel.

**Critical domain rules (from `CLAUDE.md §Core Rule 5` and `docs/overview.md §Key Platform Rules #12`):**

| Rule | Consequence |
|---|---|
| Piggy Bank is a **sub-bucket of Expense** | It is funded only from the Expense bucket |
| Funding = paired ± entries (Expense − + Piggy +) | Both entries share a `transfer_id`, both `kind = 'transfer'` |
| Piggy transfers do **NOT** shift Expense's `Allocated` | The Allocated computation excludes transfers where any entry in the pair has a non-null `piggy_bank_id` |
| Piggy is **NOT** a 4th split category | No percentage split flows to piggies; they are funded separately |
| Piggy does **NOT** shift Expense's `Allocated` total | The income-split allocation stays at the original percentage; piggies are "earmarked Expense allocation", not reallocations |

**Name origin:** "Hundi" (the temple collection box) is itself a piggy bank — the feature is the namesake of the app.

### What belongs here vs. doc 06 vs. doc 08

| Topic | Where documented |
|---|---|
| Confirmation principle (nothing auto-logs) | `06 §2` — cite only |
| Generic confirm popup anatomy | `06 §4.3` — cite only; piggy-specific popup copy documented here |
| Paired ± transfer write mechanics | `06 §8` — cite only; piggy-specific operations documented here |
| Shared design-kit component IDs | `06 §11` — primary reference; piggy-specific refs documented in §12 here |
| Data-store write patterns and atomicity | `06 §12` — cite only |
| Reactive state propagation | `06 §13` — cite only |
| Shared validation rules | `06 §14` — cite only; piggy-specific validation in §11 here |
| How piggies appear on the Expense screen (hero footnote, piggy section layout) | `08 §11` — read; this doc covers only the Piggy Bank screens themselves |
| Piggy bank entity, its data-access operations, the "add piggy credit" repository operation | `02-data-model.md §4 (piggy entity) and §Data-Access Layer` — cited throughout |

---

## 2. Screen Inventory

> The `Frame ID` values below are identifiers from the Pencil design file (`design/hundi_design.pen`). They are design references, not code identifiers — use them to locate the corresponding mockup, not as a naming requirement in any implementation.

| # | Frame ID (design ref) | Screen Name | State Represented |
|---|---|---|---|
| 1 | `MXtVf` | Empty | No active piggies exist; first-time or post-archive state |
| 2 | `FlEkX` | Active (with goals) | One or more active piggy banks; also shows Completed section |
| 3 | `ESVnK` | Active — Action Required | Active list where one piggy card carries an amber badge + amber stroke (`action_required = true`) |
| 4 | `grXNu` | Active Detail | Single active piggy expanded; progress ring; entry timeline; action row |
| 5 | `E5FOS` | Active Detail — Action Required | Active Detail with amber badge near the name and a "NEEDS CONFIRMATION" section above the deposit history |
| 6 | `U9BoS` | Contribution Confirm Popup | Lightweight confirm popup for an automatic piggy contribution (`after_income_split` or `specific_date` trigger); includes a GOAL PROGRESS section |
| 7 | `JxPQv` | Create New | Full-screen form to create a new piggy bank |
| 8 | `Izpyz` | Goal Reached (Detail) | Same as Active Detail but balance ≥ goal; Redeem replaces Top up/Withdraw |
| 9 | `ZewoL` | Edit | Form to edit an existing active piggy (name, target, monthly, trigger) |
| 10 | `ag0y0` | Delete Confirmation | Dialog overlay — warns about balance return and permanent loss |
| 11 | `A5i6Fg` | Top Up | Full-screen form to add money from Expense → Piggy (manual, user-initiated) |
| 12 | `Gs9Pq` | Withdraw | Full-screen form to move money Piggy → Expense (partial) |
| 13 | `kdyr8` | Redeem (Celebration) | Full-screen celebration screen after the user taps Redeem on a 100% piggy |

> **Note on `FlEkX` (Active with goals):** The mockup's body content is taller than its 780 px frame height, meaning the lower section (archived piggies) is clipped in the current mockup. The intended full content includes: section label "YOUR GOALS", three `hfrf5` piggy-bank-card refs (Trip to Japan, Emergency Fund, New Laptop), and a collapsed "Archived (2)" toggle row with two archived `ezfaq` rows below it. Implement the full content with a scrollable body — do not clip.

---

## 3. Per-Screen Specifications

---

### Screen 1 — Empty (`MXtVf`)

**State & data condition:** The "active piggies" query returns an empty list. No piggy bank with `status = 'active'` exists.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  Piggy Banks         [←]                     │  ← UCeal app-bar ref; back arrow; no FAB action
│                                              │
│  [savings icon — 80×80, $accent, centered]   │  ← Material Symbols Rounded: savings
│                                              │
│  No piggy banks yet                          │  ← XlceJ ref — H3, centered
│  Set aside money from your Expense budget    │  ← mtYN5 ref — body, centered, $text-secondary
│  for specific goals — a trip, a gadget,      │
│  an emergency fund.                          │
│                                              │
│  [  Create your first piggy  ]               │  ← u9o94Q primary CTA
│                                              │
└──────────────────────────────────────────────┘
```

**Layout sections:**
- `top-wrap` — `UCeal` app-bar ref; title "Piggy Banks"; no right-side icon (tI6oV disabled); back arrow navigates to Expense tab
- `body` — vertical, `justifyContent: center`, `padding: $s5`, `gap: $s5`; contents: `savings-icon` (80×80, Material Symbols Rounded), `text-block` (XlceJ heading + mtYN5 description, centered), `cta` (u9o94Q primary button)

**Component composition** (design refs are Pencil kit identifiers):

| Section | UI component | Kit ref |
|---|---|---|
| App bar | app-bar component | `UCeal` |
| Savings icon | icon, accent color (from the theme token set) | Material Symbols Rounded `savings` |
| Heading | text, H3 / headline-medium style | `XlceJ` |
| Body copy | text, body-medium style, `$text-secondary` | `mtYN5` |
| CTA | primary button component | `u9o94Q` |

**Reactive state watched:**
- A reactive **active-piggies list** — returns an empty list for this state.
- A reactive **piggy-screen-state** value — computes "empty".

**Interactions:**
- "Create your first piggy" CTA → navigate to the Create New screen (`JxPQv`).
- Back arrow → pop → Expense tab.

---

### Screen 2 — Active (with goals) (`FlEkX`)

**State & data condition:** The active-piggies list returns ≥ 1 piggy bank. Also shows completed piggies if any exist.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  Piggy Banks         [←]  [+ add]            │  ← UCeal ref; tI6oV/v0wbZM icon = add
│                                              │
│  YOUR GOALS                                  │  ← oEGUm section label ref
│                                              │
│  ┌──────────────────────────────────────┐    │  ← hfrf5 piggy-bank-card ref (Trip to Japan)
│  │  ✈  Trip to Japan          38%       │    │    see §12 for full hfrf5 anatomy
│  │  ₹45k of ₹120k · ₹5k/mo            │    │
│  │  [====          ] 38%               │    │
│  │  9 months in · ~15 months to go     │    │
│  │  [Top up]  [Withdraw]               │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← hfrf5 ref (Emergency Fund)
│  │  🛡  Emergency Fund        50%       │    │
│  │  ...                                 │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← hfrf5 ref (New Laptop)
│  │  💻  New Laptop             22%       │    │
│  │  ...                                 │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  [Archived (2)  ▼]                           │  ← gf8EX chip-filter-dropdown (collapsed)
│  [WATCH · Redeemed · Oct 2026 · ₹10,000]    │  ← ezfaq entry rows (shown when expanded)
│  [Goa Trip · Redeemed · Mar 2026 · ₹15,000] │
│                                              │
│                              [FAB +]         │  ← lLJ14 FAB ref, absolute at x:280 y:700
└──────────────────────────────────────────────┘
```

**Layout sections:**
- `top-wrap` — `UCeal` ref with back arrow and an `add` icon action; tapping add icon → `JxPQv` Create New
- `body` — vertical, `padding: $s5`, `gap: $s4`, scrollable; contents: `oEGUm` "YOUR GOALS" label, then N × `hfrf5` piggy-bank-card refs, then `archived-wrap`
- `archived-wrap` — vertical, `gap: $s3`, `padding: [$s3, 0, 0, 0]`; contains `gf8EX` toggle chip + `ezfaq` archived rows (shown only when toggle is expanded)
- `lLJ14` FAB — absolute positioned at x:280 y:700; taps → `JxPQv` Create New

**Piggy card section rendering rule (also governs Expense tab — `08 §11`):**

| Condition | Piggy section in Expense tab renders as | Piggy Banks screen |
|---|---|---|
| 0 active piggies | Empty state prompt card | `MXtVf` Empty screen |
| 1 active piggy | Full piggy-progress card (no chip row) | `FlEkX` with 1 `hfrf5` ref |
| 2+ active piggies | Horizontal chip row + "See all →" link | `FlEkX` with N `hfrf5` refs |

**hfrf5 piggy-bank-card ref — descendant overrides per piggy** (design refs):

| Descendant ID | Override field | Example value |
|---|---|---|
| `pOAaP` | Goal name text | "Trip to Japan" |
| `QgG2Y` | Goal text (balance/target/monthly) | "₹45k of ₹120k · ₹5k/mo" |
| `PoDP1` | Percent text | "38%" |
| `nTfMq` | Progress fill frame width (px) | `width: 100` (see §11 for proportional calc) |
| `UaHBx` | Timeline text | "9 months in · ~15 months to go" |
| `HLDLi` | Goal icon | `icon: "flight"` |

**Reactive state watched:**
- A reactive **active-piggies list** — drives the card list.
- A reactive **completed-piggies list** — drives the archived section.
- For each active piggy: a reactive **piggy-balance value parameterized by piggy id** — for live balance display.

**Interactions:**
- Tapping a `hfrf5` card (anywhere except action buttons) → navigate to Active Detail (`grXNu`), passing the piggy id.
- "Top up" button on `hfrf5` → navigate to Top Up (`A5i6Fg`), passing the piggy id.
- "Withdraw" button on `hfrf5` → navigate to Withdraw (`Gs9Pq`), passing the piggy id.
- FAB "+" or top-bar add icon → Create New (`JxPQv`).
- "Archived (N)" toggle chip → expands / collapses the archived section in-place (local toggle state, no navigation).
- Archived `ezfaq` row tap → read-only archived detail (no dedicated screen yet; Phase 1 can show a basic bottom-sheet summary).

---

### Screen 3 — Active Detail (`grXNu`)

**State & data condition:** User tapped a piggy card in the Active list. `piggy.status = 'active'` and `piggyBalance < piggy.goal_amount_paise`.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  [←]    Trip to Japan    [edit]  [delete]    │  ← custom pill appbar (ByVuV) — not UCeal/oAHEc
│                                              │
│  Trip to Japan                               │  ← Hx47w heading ref (centered, bold)
│                                              │
│  [progress ring — 38%, ₹45k of ₹120k,       │  ← XUp9R progress-ring-hero ref
│   ring fill = -136.8° sweep, GOAL label]     │    sweepAngle = -(360 × percent/100)
│                                              │
│  Goal piggy · started Sep 2025              │  ← msd0v caption ref
│                                              │
│  ── divider ──                               │
│                                              │
│  MONTHLY CONTRIBUTION    ₹5,000/mo          │  ← detail-list label/value rows
│  ESTIMATED COMPLETION    ~15 months          │
│  TRIGGER                 After salary        │
│                                              │
│  [    Top up    ]  [ Withdraw ]             │  ← action-row: nnEes (primary) + G9tVM (secondary)
│                                              │
│  DEPOSIT HISTORY                             │  ← oEGUm section label
│  Jan 2026  Monthly contribution  +₹5,000    │  ← ezfaq entry-row refs, $accent color
│  Dec 2025  Monthly contribution  +₹5,000    │    icon: calendar_month (for monthly contributions)
│  Nov 2025  Monthly contribution  +₹5,000    │    icon: savings (for initial deposits)
│  Oct 2025  Monthly contribution  +₹5,000    │
│  Sep 2025  Initial deposit       +₹25,000   │
└──────────────────────────────────────────────┘
```

**Custom app bar (`ByVuV`):** This screen does NOT use `UCeal` or `oAHEc`. It uses a bespoke pill-shaped raised neumorphic app bar (`ByVuV`) with:
- Back icon button (`Kwbqt` ref, `arrow_back` icon)
- Title wrap (piggy name)
- Edit icon button (`Kwbqt` ref, `edit` icon) → `ZewoL` Edit screen
- Delete icon button (`Kwbqt` ref, `delete` icon) → `ag0y0` Delete Confirmation overlay
- Container: `cornerRadius: $r-pill`, raised shadow (blur=14 offset=±6), `fill: $bg-light`, `height: 76`, `padding: [$s4, $s5]`

**Component composition** (design refs are Pencil kit identifiers):

| Section | UI component | Kit ref |
|---|---|---|
| App bar | custom pill app-bar component | `ByVuV` pattern |
| Piggy name heading | text, headline-large style, centered | `Hx47w` |
| Progress ring | progress-ring-hero — maps piggy balance/goal to `sweepAngle` | `XUp9R` |
| Caption | text, label-small style | `msd0v` |
| Divider | divider component | `yg8qY` |
| Detail rows | label + value rows (small `msd0v` label, `mtYN5` value) | — |
| Action row | primary button (Top up) + secondary button (Withdraw) | `nnEes` + `G9tVM` |
| Section label | text, label-small style, `$ls-wide` | `oEGUm` |
| Deposit entries | entry-row component, accent color | `ezfaq` |

**Progress ring (`XUp9R`) configuration:**
- `FHqHv` → percent text: `"38%"`
- `RR5w4` → center label: `"GOAL"` (not "GOAL REACHED")
- `YZZhh` → balance/goal text: `"₹45k of ₹120k"`
- `gnd1V` → sweep angle: `sweepAngle = -(360 × balance / goal_amount_paise)` capped at -360

**Detail-list rows:**

| Label | Value source |
|---|---|
| MONTHLY CONTRIBUTION | `piggy.monthly_amount_paise / 100` formatted |
| ESTIMATED COMPLETION | Computed: `ceil((goal - balance) / monthly_amount)` months; shown as "~N months" |
| TRIGGER | Human-readable trigger: "After salary" / "Custom date – {day}" / "Manual" |

**Reactive state watched:**
- A reactive **single-piggy value, parameterized by piggy id** — from the data-access layer's "watch piggy by id" (or a one-shot "get by id").
- A reactive **piggy-balance value, parameterized by piggy id** — from the data-access "watch balance for bucket='piggy', piggy id = id".
- A reactive **piggy-entries list, parameterized by piggy id** — from the data-access "watch entries for bucket='piggy', piggy id = id".

**Data-store reads:**
- Watch balance for `bucket = piggy, piggyBankId = id` — live balance.
- Watch entries for `bucket = piggy, piggyBankId = id` — deposit timeline.

**Interactions:**
- Back arrow → pop.
- Edit icon → navigate to Edit (`ZewoL`), passing the piggy id.
- Delete icon → shows `ag0y0` Delete Confirmation as an overlay (modal dialog).
- "Top up" → navigate to Top Up (`A5i6Fg`), passing the piggy id.
- "Withdraw" → navigate to Withdraw (`Gs9Pq`), passing the piggy id.

**Overflow menu (three-dot):** The custom app bar does not show a three-dot overflow. Early Redeem (before 100%) is discoverable via the Edit screen or a dedicated "Redeem early" overflow option — see §7.

**State transition trigger:** This screen transitions to `Izpyz` (Goal Reached Detail) when `piggyBalance >= piggy.goal_amount_paise`. The reactive piggy-detail-state for this piggy detects this and the screen re-renders — or the user is navigated here from the celebration popup.

---

### Screen 4 — Create New (`JxPQv`)

**State & data condition:** User tapped the "Create your first piggy" CTA on Empty, the "+" FAB on Active, or the add icon on the Active app bar.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  New Piggy Bank      [←]                     │  ← UCeal ref; title "New Piggy Bank"
│                                              │
│  GOAL NAME                                   │  ← hTB8b textfield ref
│  [ e.g. Trip to Japan ___________________ ]  │
│                                              │
│  TARGET AMOUNT                               │  ← jZS05 textfield-prefix ref
│  ₹ [ 120,000 _____________________________ ] │
│                                              │
│  MONTHLY CONTRIBUTION                        │  ← jZS05 textfield-prefix ref
│  ₹ [ 5,000 ______________________________ ]  │
│    Funded from your Expense budget           │  ← a8UPb helper row (enabled)
│                                              │
│  TRIGGER TYPE                                │  ← field-trigger section (see below)
│  [●] After salary  [ ] Custom date  [ ] Manual│
│                                              │
│  ┌────────────────────────────────────┐      │  ← K1n91 banner-info ref
│  │  Funded from your Expense budget  │      │
│  │  Each contribution reduces this   │      │
│  │  month's Expense allocation...    │      │
│  └────────────────────────────────────┘      │
│                                              │
│  [       Create piggy bank       ]           │  ← u9o94Q primary CTA
└──────────────────────────────────────────────┘
```

**Trigger field layout (`eOkHp` frame, vertical, gap: $s3):** Three radio-style options rendered as a radio group / segmented selection:
- "After salary" (`trigger_type = after_income_split`) — the `U9BoS` contribution confirm popup fires after each income confirmation (`06 §4.2` step 6). The one exception is if the user has set up a "Direct cut" expectation (`overview.md §Confirmation Flow`), in which case the contribution is deducted automatically with no popup.
- "Custom date" (`trigger_type = specific_date`) — reveals a day-of-month picker (1–28) below the radio row when selected; the `U9BoS` popup fires on `trigger_day` each month
- "Manual" (`trigger_type = manual`) — no auto-trigger; user contributes via "Top up" button; no popup fires automatically

**Full field set:**

| Field | Kit ref | Type | Required | Validation |
|---|---|---|---|---|
| Goal name | `hTB8b` | string | Yes | Non-empty after trim; max 64 chars |
| Target amount | `jZS05` | integer (minor units / paise) | Yes | > 0; must be > 0 |
| Monthly contribution | `jZS05` | integer (minor units / paise) | Yes | > 0; must be ≤ target (see §11 OQ-P1) |
| Trigger type | radio group | trigger-type enum | Yes | One of three options |
| Trigger day | day picker | integer (1–28) | Only if trigger = specific_date | 1–28 |

**Expense disclosure banner (`K1n91`):**
- Title: "Funded from your Expense budget"
- Body: "Each contribution reduces this month's Expense allocation. You'll confirm based on the trigger above."
- Icon: `account_balance_wallet` (visible in Withdraw screen; not overridden here — uses K1n91 default)

**CTA label:** "Create piggy bank" — disabled until all required fields are valid.

**Data-store write (single piggy-bank insert — no transaction needed):**

```
ON "Create piggy bank":
  id = insertPiggyBank(
    name              = trim(goalName),
    goal_amount_paise = targetAmountPaise,
    monthly_amount_paise = monthlyAmountPaise,
    trigger_type      = selectedTriggerType,   // 'after_income_split' | 'specific_date' | 'manual'
    trigger_day       = (selectedTriggerType == specific_date) ? triggerDay : null,
    status            = 'active',
    action_required   = false,
    pending_action_count = 0,
    created_at        = now,
  )

  // No entries written here — the piggy starts at ₹0 balance.
  // The first contribution comes from the trigger (after income confirmation,
  // on trigger_day, or manual Top up).
  log('piggy_created', { id, name, target: targetAmountPaise })
```

**Post-save navigation:** Pop → back to Piggy Banks list. The active-piggies reactive stream re-emits → list re-renders with the new piggy.

**Dismissal guard:** If name or amount > 0 and user taps back, show an "Discard piggy?" confirmation dialog before popping.

**"After salary" trigger — automatic contribution integration:**

When `trigger_type = after_income_split`, the income-confirmation handler (or notification service) must check for active piggies with this trigger type AFTER the income auto-split completes (see `06 §4.2` step 6). For each such piggy:
- Fire a confirmation popup: "Add ₹{monthlyAmount} to {piggyName}?" (unless the user previously set up a "Direct cut" expectation — see `06 §2` one documented exception and `overview.md §Confirmation Flow`).
- On Accept: perform the "add piggy credit" operation (piggyBankId, amountPaise, a fresh transferId, date).

---

### Screen 5 — Active Detail — Goal Reached (`Izpyz`)

**State & data condition:** Same as `grXNu` (Active Detail) but `piggyBalance >= piggy.goal_amount_paise`. The progress ring shows 100%.

**Visual differences from `grXNu`:**
- `JYRRP` badge ref (`HFpVf`) appears above the name: "● GOAL REACHED" in `$success` color
- Progress ring (`XUp9R`):
  - `FHqHv` → `"100%"` in `$success`
  - `RR5w4` → `"GOAL REACHED"` in `$success`
  - `gnd1V` sweep → `sweepAngle: -360` (full ring); ring fill = `$success` gradient
- Action row shows only **"Redeem"** (`nnEes` primary button, label "Redeem") — the Withdraw button is gone on this screen
- Deposit timeline entries use `$success` fill on the final row (final contribution, `celebration` icon)

**Goal Reached detection:** The single-piggy reactive value watches the piggy's live balance. When `balance >= goal_amount_paise`, the screen transitions from "Active Detail" render to "Goal Reached Detail" render — no navigation needed. The same screen handles both states via a computed piggy-detail-state:

```
PiggyDetailState = { active, goalReached }

piggyDetailState(id) =      // reactive; re-emits when balance or piggy changes
  balance = piggyBalance(id) or 0
  piggy   = singlePiggy(id)
  if piggy is null: return active
  return (balance >= piggy.goal_amount_paise) ? goalReached : active
```

**Notification:** When goal is first reached (balance crosses the threshold), the notification service fires a celebratory local notification: "Goal reached! {piggyName} is fully funded." Tapping the notification deep-links to `Izpyz`.

**Tapping "Redeem" on `Izpyz`:** Navigates to `kdyr8` Redeem (Celebration) screen.

**Interactions:**
- "Redeem" button → navigate to Redeem (`kdyr8`), passing the piggy id.
- Edit icon (still visible in app bar) → `ZewoL` Edit (editing is allowed even at 100%; target can be increased).
- Delete icon → `ag0y0` Delete Confirmation.

---

### Screen 6 — Edit (`ZewoL`)

**State & data condition:** User tapped the edit icon from Active Detail or Goal Reached Detail. Piggy must be `status = 'active'` — completed piggies are read-only.

**Visual:** Identical structure to `JxPQv` Create New but:
- App bar title: "Edit Piggy Bank" (`UCeal` ref)
- All fields pre-populated with current piggy values
- Target amount field (`cXxlm`): helper row shows `"Current balance: ₹45k — target can't be lower than this"` when `a8UPb` enabled
- CTA label: "Save changes"

**Edit validation — target amount floor:** `newTargetAmountPaise >= currentPiggyBalance`. If the user attempts to set a target lower than the current balance, the CTA stays disabled and an inline error appears: "Target must be at least ₹{currentBalance} (current balance)."

**Data-store write (single update — no transaction):**

```
updatePiggyBank(
  id                = piggyId,
  name              = trim(name),
  goal_amount_paise = newTargetPaise,
  monthly_amount_paise = newMonthlyPaise,
  trigger_type      = selectedTrigger,
  trigger_day       = newTriggerDay,   // null if not specific_date
)
log('piggy_updated', { id: piggyId })
```

**Post-save navigation:** Pop → back to `grXNu` / `Izpyz`. The single-piggy reactive value re-emits → screen re-renders with updated values.

**Fields NOT editable on an active piggy:** `status`, `action_required`, `pending_action_count`, `created_at`, `completed_at`. The trigger type CAN be changed — a user who switches from "After salary" to "Manual" is explicitly withdrawing the automatic trigger.

**Trigger type change mid-goal:** If the user changes from `specific_date` to `after_income_split`, no recurring-template cleanup is needed: piggy auto-credits are NOT managed via recurring templates (see `02-data-model.md §5` — "Piggy bank auto-credits are NOT templates"). Piggy scheduling lives directly on the piggy entity's `trigger_type` and `trigger_day` fields. The notification scheduler reads piggy data directly on boot.

---

### Screen 7 — Delete Confirmation (`ag0y0`)

**State & data condition:** User tapped the delete icon from the Active Detail or Goal Reached app bar. The piggy has a non-zero balance (otherwise the dialog copy changes).

**Visual:** Full-screen overlay with `#000000B3` backdrop rectangle and a `rDio8` dialog-confirm-delete ref at x:20 y:240.

**Dialog copy (`rDio8` descendants):**
- Title: "Delete Trip to Japan?"
- Body: "This piggy has ₹45k. Deleting will return the balance to your Expense bucket. Unlike Redeem, this won't be saved to your archive — it's gone for good."

**Body copy when piggy balance = 0:**
- "Deleting this empty piggy removes it permanently. No balance to return."

**Data-store write on "Delete":**

This is the ONE case where deleting a piggy bank requires a transaction — because a non-zero balance must be returned to Expense before the piggy row is deleted. Sequence:

```
deletePiggyBank(piggyBankId):
  balance = current balance of (bucket='piggy', piggyBankId)

  TRANSACTION (atomic):
    if balance > 0:
      // Return balance to Expense: paired transfer (Piggy − + Expense +), kind=transfer.
      // Same mechanic as a partial withdrawal. Unlike Redeem, we do NOT archive —
      // the piggy is hard-deleted after the transfer.
      addTransfer(
        fromBucket    = Piggy,
        toBucket      = Expense,
        amountPaise   = balance,
        transferId    = newId(),
        date          = now,
        description   = 'Balance returned — piggy deleted',
        fromPiggyBankId = piggyBankId,
      )

    // Hard-delete all entries with piggy_bank_id = piggyBankId.
    deleteEntriesForPiggy(piggyBankId)
    // Hard-delete the piggy row.
    deletePiggy(piggyBankId)

  // Note: deleteEntriesForPiggy() is a new data-access operation needed here.
  // See §12 Open Questions OQ-P2.
```

**Navigation after delete:** Pop back to the Active list (or Empty if no piggies remain). Reactive streams re-emit → list re-renders.

---

### Screen 8 — Top Up (`A5i6Fg`)

**State & data condition:** User tapped "Top up" from a piggy card or the Active Detail action row. The piggy is `status = 'active'` and `balance < goal_amount_paise`.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  Top up            [←]                       │  ← oAHEc ref; Save disabled (eOs4w off)
│                                              │
│  ┌──────────────────────────────────────┐    │  ← piggy-context card (raised neu, $r-md)
│  │  [✈ icon]  Trip to Japan   38%       │    │    NQkNm container; same progress bar as hfrf5
│  │  [progress bar — proportional]       │    │
│  │  ₹45,000 saved · ₹75,000 to go      │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  AMOUNT TO ADD                               │  ← jZS05 textfield-prefix ref (F8iCB)
│  ₹ [ 5,000 _______]                         │    helper: "Comes out of your Expense budget"
│                                              │
│  QUICK AMOUNTS                               │  ← quick-amount-group (Y2W4Lj)
│  [₹1k]  [₹2k]  [₹5k]  [₹10k]              │    chip row — tap pre-fills amount
│                                              │
│  ┌────────────────────────────────────┐      │  ← K1n91 banner-info ref (q2C4cw)
│  │  Comes out of your Expense budget  │      │
│  │  ₹35,000 available now. After this │      │
│  │  top-up: new balance ₹50,000 · 42%│      │
│  └────────────────────────────────────┘      │
│                                              │
│  [     Top up ₹5,000     ]                  │  ← u9o94Q CTA (X8xooZ); label built from amount
└──────────────────────────────────────────────┘
```

**Piggy context card (`NQkNm`):** Raised neumorphic, `$r-md`, `padding: $s4`, `gap: $s3`. Contents:
- `ctx-head` (row): icon + piggy name + percent — mirrors the `hfrf5` header row structure
- Progress bar (`Y23Ymm` ref) — `M7GBT5` fill width set proportionally (see §11 for calc)
- `ctx-stats` (row): "₹{balance} saved · ₹{goal - balance} to go"

**Impact banner (`K1n91`, `q2C4cw`):** Updates live as the user types the amount:
- Shows current Expense balance, post-top-up piggy balance, and new percent
- If `topUpAmount > Expense.balance`: banner switches to warning variant (`B0U8yp`) — "This exceeds your Expense balance of ₹{balance}. Proceeding will put Expense in the negative." CTA stays enabled.

**Quick amount chips:** Tapping pre-fills the amount field. Chips: ₹1,000 / ₹2,000 / ₹5,000 / ₹10,000. These are static suggestions — the user can still type any amount.

**CTA label:** Dynamic — "Top up ₹{typedAmount}" (e.g. "Top up ₹5,000"). Disabled when amount ≤ 0.

**Data-store write — the "add piggy credit" operation:**

```
// From 02-data-model.md §Data-Access Layer — the "add piggy credit" operation
addPiggyCredit(
  piggyBankId = piggyId,
  amountPaise = topUpAmountPaise,   // positive value
  transferId  = newId(),
  date        = now,
)
// Writes 2 entries in one atomic transaction:
//   Expense bucket: −topUpAmountPaise, kind=transfer, transfer_id=T
//   Piggy bucket:   +topUpAmountPaise, kind=transfer, transfer_id=T, piggy_bank_id=piggyId
log('piggy_topped_up', { id: piggyId, amount: topUpAmountPaise })
```

**Expense Allocated after Top Up:** Unchanged — piggy transfers excluded from the Allocated computation. Expense `Remaining` decreases by the top-up amount. See `overview.md §Universal Allocated / Spent / Remaining Card`.

**Goal reached after Top Up:** After the credit resolves, the piggy-balance reactive value recomputes. If `newBalance >= goal_amount_paise`, the piggy-detail-state transitions to `goalReached` and a celebration notification is scheduled for this piggy. The user is then navigated to `Izpyz` Goal Reached Detail (or the celebration popup fires on next app open).

**Post-save navigation:** Pop → back to `grXNu` / `Izpyz`. Reactive streams re-emit → balance and progress ring update.

---

### Screen 9 — Withdraw (`Gs9Pq`)

**State & data condition:** User tapped "Withdraw" from a piggy card or Active Detail action row. Partial withdrawal — piggy stays alive after this.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  Withdraw          [←]                       │  ← oAHEc ref; Save disabled
│                                              │
│  [piggy-context card — same as Top Up]       │
│                                              │
│  AMOUNT TO WITHDRAW                          │  ← jZS05 ref (WDLDf); helper: "Goes back to
│  ₹ [ 10,000 ______]                         │    your Expense budget"
│                                              │
│  QUICK AMOUNTS (multiple rows)               │  ← quick-amount-group (bK9M9); two chip rows
│  [₹5k]  [₹10k]  [₹20k]  [₹25k]            │    covering half / full balance options
│  [₹45k — full balance]                      │
│                                              │
│  ┌────────────────────────────────────┐      │  ← B0U8yp banner-warn ref (XTAm9)
│  │  ⏱  This sets your goal back       │      │
│  │  ₹10,000 returns to Expense budget.│      │
│  │  New balance ₹35,000 · 29% — goal  │      │
│  │  pushed back ~2 months.            │      │
│  └────────────────────────────────────┘      │
│                                              │
│  [    Withdraw ₹10,000    ]                 │  ← GIvWX secondary CTA (xAoof)
└──────────────────────────────────────────────┘
```

**Key difference from Top Up:** The CTA uses `GIvWX` (secondary/outlined button), not `u9o94Q` (primary). This signals a potentially regressive action visually.

**Impact banner:** Always the warning variant (`B0U8yp`) — withdrawing always sets the goal back. Live update:
- `LUWEF` icon: `schedule`
- `zz9rC` body: "₹{amount} returns to your Expense budget. New balance ₹{newBalance} · {newPct}% — goal pushed back ~{monthsBack} months."

**Withdrawal amount ≤ 0 or > balance:** CTA disabled. Inline error under field: "Amount must be between ₹1 and ₹{currentBalance}."

**Piggy stays active after withdraw:** No `status` change. `piggyBalance` decreases. Progress bar and percent update reactively.

**Data-store write — the "add piggy partial withdrawal" operation:**

```
// From 02-data-model.md §Data-Access Layer — the "add piggy partial withdrawal" operation
addPiggyPartialWithdrawal(
  piggyBankId = piggyId,
  amountPaise = withdrawAmountPaise,
  transferId  = newId(),
  date        = now,
)
// Writes 2 entries in one atomic transaction:
//   Piggy bucket:   −withdrawAmountPaise, kind=transfer, transfer_id=T, piggy_bank_id=piggyId
//   Expense bucket: +withdrawAmountPaise, kind=transfer, transfer_id=T
log('piggy_withdrawn', { id: piggyId, amount: withdrawAmountPaise })
```

**Post-save navigation:** Pop → back to `grXNu`. Reactive streams re-emit → balance, progress, and ETA update.

---

### Screen 10 — Redeem (Celebration) (`kdyr8`)

**State & data condition:** User tapped "Redeem" from `Izpyz` Goal Reached Detail. Piggy `balance >= goal_amount_paise`.

**Visual (full-screen accent gradient):**
```
┌──────────────────────────────────────────────┐
│  (full-screen $accent → $accent-soft         │  ← kdyr8 fill: linear gradient, rotation: 160
│   gradient background)                       │
│                                              │
│  [celebration icon — 48×48, $white]          │  ← Material Symbols Rounded: celebration
│                                              │
│  Goal reached!                               │  ← F7fMA H2 ref, $white, centered
│  Trip to Japan                               │  ← P4W8W body-lg ref, $white-soft, centered
│                                              │
│  ₹120,000                                   │  ← U0F1ZR Number ref, $white, centered
│  Saved over 13 months · ₹5,000/mo           │  ← mtYN5 body ref, $white-soft, centered
│                                              │
│  ┌────────────────────────────────────┐      │  ← redeem-note card (uWk0K)
│  │  ₹120,000 will be added back in    │      │    $invested-bottom fill, $r-md
│  │  your Expense budget.              │      │
│  │  When you make the purchase, add   │      │
│  │  it as an expense yourself — this  │      │
│  │  only returns the money.           │      │
│  └────────────────────────────────────┘      │
│                                              │
│  [redeem icon]  Redeem ₹120,000             │  ← btn-redeem-pill (L2eLXs)
│                                              │    white pill, $accent text + icon
│                                              │
│  Maybe later                                │  ← btn-later-link (rtQ6C) — ghost link
└──────────────────────────────────────────────┘
```

**This screen does NOT use `UrRl4` (celebration-card).** `UrRl4` is the Leftover Redistribute hero card used in `DneUi` (`08 §13`). The Redeem Celebration screen (`kdyr8`) has its own bespoke full-screen layout directly on `kdyr8` itself.

**Redeem note card (`uWk0K`):** `$invested-bottom` fill, `$r-md`, `gap: $s1`, `padding: [$s4, $s4, $s3, $s4]`. Two `msd0v` text refs:
- Line 1 (`vZLM5`): "₹{goalAmount} will be added back in your Expense budget." — bold
- Line 2 (`OSAhf`): "When you make the purchase, add it as an expense yourself — this only returns the money." — `$white-soft`

**Redeem button (`L2eLXs`):** White pill, `$r-pill`, `padding: [$s4, $s5]`, `gap: $s2`, `justifyContent: center`. Contains:
- `redeem` icon (Material Symbols Rounded, 20×20, `$accent`)
- "Redeem ₹{goalAmount}" label text

**"Maybe later" link (`rtQ6C`):** Ghost link — dismisses the celebration screen and returns to `Izpyz` Goal Reached Detail WITHOUT performing the redeem. The piggy stays at 100% and the Redeem button remains on `Izpyz`.

**Data-store write on "Redeem ₹{amount}" tap — the "redeem piggy" operation:**

```
// From 02-data-model.md §Data-Access Layer — the "redeem piggy" operation
redeemPiggy(
  piggyBankId      = piggyId,
  fullBalancePaise = currentPiggyBalance,
  transferId       = newId(),
  description      = 'credited ₹{currentPiggyBalance/100} from {piggy.name}',
  date             = now,
)
// Atomically in one transaction:
//   1. Paired ± entries:
//        Piggy   −fullBalancePaise, kind=transfer, transfer_id=transferId, piggy_bank_id=piggyId
//        Expense +fullBalancePaise, kind=transfer, transfer_id=transferId, description=above
//   2. piggy row: status='completed', completed_at=now
log('piggy_redeemed', { id: piggyId, amount: fullBalancePaise })
```

**Why redeem is a real paired transfer:** Redeem is symmetric with partial withdrawal — money flows back Piggy → Expense as a paired ± transfer sharing a `transfer_id`. This satisfies the `CHECK (kind != 'transfer' OR transfer_id IS NOT NULL)` constraint. The Allocated computation sees the piggy-side entry (which has `piggy_bank_id` set) and automatically excludes the Expense +entry from Allocated. No special-casing needed. After redeem the piggy's `sum(amount_paise) = 0`; historical deposit entries remain as an immutable read-only record.

**Post-redeem navigation:**
1. The redeem operation resolves.
2. Pop back to `FlEkX` Active list.
3. The active-piggies reactive stream re-emits (redeemed piggy is gone from active list).
4. The completed-piggies reactive stream re-emits (appears in Archived section).

**Expense Allocated after Redeem:** Unchanged — redeem is `kind = 'transfer'` and the Expense +entry has a piggy-side partner with `piggy_bank_id` set, so the Allocated computation's exclusion subquery excludes it. See `overview.md §Universal Allocated / Spent / Remaining Card` walk-through.

**Net Expense bucket delta after redeem + purchase:**
- Redeem: Expense `+goalAmount` (kind=transfer) — Remaining increases
- User later logs the purchase: Expense `−purchaseAmount` (kind=spend) — Remaining decreases
- Net change = 0 when purchase = goalAmount (as expected)

---

## 4. Data Model — Piggy Goals & Paired ± Entries

### 4.1 How Piggies Are Stored

The data model uses **two existing Phase 1 entities** — no new entities or columns are needed. See `docs/planning/02-data-model.md §4 (piggy_banks)` and `§3 (bucket_entries)`.

**`piggy_banks` entity** — one row per piggy goal:

```
id                   integer    PK autoincrement
name                 text       goal name ("WATCH", "Trip to Japan")
goal_amount_paise    integer    target balance (must be > 0)
monthly_amount_paise integer    default monthly contribution (must be > 0)
trigger_type         text       'after_income_split' | 'specific_date' | 'manual'
trigger_day          integer?   1–28; only set when trigger_type = 'specific_date'
action_required      boolean    true when user dismissed contribution popup without acting
pending_action_count integer    count of dismissed cycles awaiting resolution
status               text       'active' | 'completed'
created_at           datetime
completed_at         datetime?  set when status → 'completed'
```

> **Money storage note:** Amounts are stored as integer **minor units** (paise = 1/100 ₹). A small formatting helper converts minor units → display strings. Integer money avoids float rounding errors.

**Derived balance:** There is no stored balance column on `piggy_banks`. The piggy's balance is always computed as the sum of its confirmed entry amounts:

> balance = sum of `amount_paise` over entries where `bucket_type = 'piggy'` AND `piggy_bank_id = :piggyId` AND `status = 'confirmed'`.

e.g., in SQL:
```sql
SELECT SUM(amount_paise)
FROM bucket_entries
WHERE bucket_type = 'piggy'
  AND piggy_bank_id = :piggyId
  AND status = 'confirmed'
```

This is the data-access "watch balance for bucket='piggy', piggyBankId = id" operation.

**`bucket_entries` rows for a piggy:**

| Operation | Entry type | Entry on Expense | Entry on Piggy |
|---|---|---|---|
| Top Up / contribution (Accept) | paired transfer | `bucket_type='expense'`, `kind='transfer'`, `amount_paise=−X`, `transfer_id=T` | `bucket_type='piggy'`, `kind='transfer'`, `amount_paise=+X`, `transfer_id=T`, `piggy_bank_id=id` |
| Partial Withdraw | paired transfer | `bucket_type='expense'`, `kind='transfer'`, `amount_paise=+X`, `transfer_id=T` | `bucket_type='piggy'`, `kind='transfer'`, `amount_paise=−X`, `transfer_id=T`, `piggy_bank_id=id` |
| Full Redeem | paired transfer | `bucket_type='expense'`, `kind='transfer'`, `amount_paise=+balance`, `transfer_id=T` | `bucket_type='piggy'`, `kind='transfer'`, `amount_paise=−balance`, `transfer_id=T`, `piggy_bank_id=id`. Then `piggy_banks.status='completed'`. |

**`transfer_id` for redeem entries:** Redeem uses a real paired transfer — both the Expense +entry and the Piggy −entry share the same `transfer_id`. This satisfies `CHECK (kind != 'transfer' OR transfer_id IS NOT NULL)` on both rows. The Allocated computation sees the piggy-side entry (`piggy_bank_id IS NOT NULL`) and correctly excludes the Expense +side from Allocated — the same mechanism that handles contributions and withdrawals. No special-casing is needed. (See `02-data-model.md §Query Patterns §2` for the SQL.)

### 4.2 Schema Adequacy Assessment

The existing Phase 1 schema (schema version 2) fully supports the Piggy Bank feature with **no additive migrations required**. All five operations (create piggy, top up, partial withdraw, full redeem, delete piggy) are expressible using the existing `piggy_banks` entity and the existing shared `bucket_entries` entity (one entity holds entries for every bucket type) with `bucket_type = 'piggy'` and `piggy_bank_id` foreign key.

The data-access layer (the repository over the store) already exposes all needed operations:
- "add piggy credit" — Top Up path
- "add piggy partial withdrawal" — Withdraw path
- "redeem piggy" — Redeem path
- "insert piggy bank" — Create path
- "update piggy bank" — Edit path
- "archive piggy" — called internally by "redeem piggy"
- "dismiss popup" / "resolve pending" — catch-up flow

**One operation gap identified:** "delete entries for piggy (piggyBankId)" is not listed in `02-data-model.md §Entries Data-Access Layer`. This is needed for the Delete Piggy flow (§7 above). See OQ-P2 in §12.

### 4.3 Dismiss / Catch-Up Flow (Custom Date and After-Salary Triggers)

When the user dismisses a contribution popup without Accept or Deny:

1. The "dismiss popup (piggyId)" operation is called:
   - Increments `pending_action_count`
   - Sets `action_required = true`
2. **`ESVnK` — Piggy Bank — Active (Action Required):** The Active piggy list (`FlEkX`) where the flagged piggy card ("Trip to Japan") carries an amber `HFpVf` "● Action required (2)" badge and a subtle amber stroke. Other piggy cards remain normal. This surface reflects `piggy_banks.action_required = true` and `pending_action_count`.
3. Subsequent trigger cycles do NOT fire new popups while `action_required = true` — the scheduler checks and skips.
4. User taps the flagged piggy card → **`E5FOS` — Piggy Bank — Detail (Action Required):** The Active Detail (`grXNu`) variant with:
   - An amber "Action required (2)" badge near the piggy name
   - A **"NEEDS CONFIRMATION"** section above the normal "DEPOSIT HISTORY" — contains N amber `priority_high` pending rows: `"Mar 2026 · Monthly contribution · Tap to confirm · ₹5,000"`, `"Feb 2026 · …"` etc. (the unconfirmed months NOT yet in the balance)
   - There is intentionally NO separate "Resolve" banner or button — the pending rows are directly tappable
   - Tapping a pending row opens the `U9BoS` contribution confirm popup for that cycle
5. The catch-up loop — one `U9BoS` popup per pending cycle, in order oldest-first: "Add ₹{monthly} for [Month]?"
   - Confirm → "add piggy credit" for that cycle (dated to the cycle's scheduled month, not today); decrements `pending_action_count`
   - Skip → skips that cycle; decrements `pending_action_count`
   - When `pending_action_count = 0`: `action_required = false` via "resolve pending"
6. The badge on `ESVnK` and the "NEEDS CONFIRMATION" section on `E5FOS` clear when `action_required = false`.

**Manual trigger piggies never have pending counts** — they have no scheduler; the user controls all contributions.

---

## 5. Create / Edit / Delete Goal Flows

### Create

- Entry points: "Create your first piggy" CTA on Empty, FAB on Active, add icon on Active app bar
- Screen: `JxPQv` — full spec in §3 Screen 4
- Store write: "insert piggy bank" — single row insert
- Post-create: the active-piggies reactive stream re-emits → list re-renders
- See `06 §3` for generic form mechanics (form anatomy, validation, dismissal guard)

### Edit

- Entry point: Edit icon on `grXNu` or `Izpyz` app bar
- Screen: `ZewoL` — full spec in §3 Screen 6
- Store write: "update piggy bank" — single row update
- Allowed on `status = 'active'` piggies only; completed piggies are read-only
- Target amount floor: `newTarget >= currentBalance`
- See `06 §6` for the generic Detail → Edit → Save pattern

### Delete

- Entry point: Delete icon on `grXNu` or `Izpyz` app bar → `ag0y0` overlay
- Store write sequence: balance return to Expense (if > 0) + "delete entries for piggy" + "delete piggy" — all in one transaction
- Does NOT appear in the archived (Completed) section — hard delete, no record
- See `06 §7` for the generic delete confirm dialog pattern; piggy delete copy documented in §3 Screen 7

---

## 6. Top Up Flow (Expense → Piggy)

**Trigger conditions:**

| Trigger | Mechanism |
|---|---|
| Direct cut after salary (`after_income_split`) | Fires automatically after the income auto-split completes in the income confirmation handler (`06 §4.2` step 6). A confirmation popup appears: "Add ₹{monthly} to {name}?" — per `overview.md §Confirmation Flow`, this is the "one documented exception" where the popup is NOT a full dedicated screen; it appears inline after the income split popup. |
| Custom date (`specific_date`) | The local notification scheduler fires an on-device notification on `trigger_day` of each month. On app open, a pending piggy contribution entry surfaces via `action_required` or a direct popup. |
| Manual | User taps "Top up" on the piggy card or Active Detail action row → `A5i6Fg` Top Up screen |

**The shared mechanics of all three trigger paths converge at the "add piggy credit" operation.**

**Critical rule:** The Top Up does NOT change Expense's `Allocated`. It only changes Expense's `Remaining`. The math:
- Before: Expense Remaining = R, Expense Allocated = A
- After top-up of ₹X: Expense Remaining = R − X, Expense Allocated = A (unchanged)
- Piggy balance increases by X

This is enforced by the Allocated computation, which excludes piggy transfer entries via the subquery on `piggy_bank_id`. No additional logic needed — the data model handles it automatically.

**Contribution confirm popup — design frame `U9BoS`** (for `after_income_split` and `specific_date` triggers):

`U9BoS` is the contribution confirm popup for automatic piggy contributions. It is cloned from `CxqiZ` (the Investment SIP confirm popup) and extends it with a GOAL PROGRESS section. It is NOT the same as the manual Top Up form (`A5i6Fg`).

```
dim-overlay (#000000CC)
└── confirm-modal ($bg-light, $r-lg, raised-xl shadow, width: fill_container(320))
    ├── modal-header
    │     title: "Confirm contribution"
    │     overline: "PIGGY CONTRIBUTION"
    ├── name-row — "Trip to Japan" (piggy goal name)
    │     chip: savings icon + "Goal piggy"
    ├── context-row — amber: "From your Expense bucket · confirm to add it"
    ├── jZS05 ref — AMOUNT field
    │     Pre-filled: piggy_banks.monthly_amount_paise (₹5,000)
    │     a8UPb helper: enabled
    ├── GOAL PROGRESS section
    │     Y23Ymm progress bar — updated to new total % (e.g., 42% after this contribution)
    │     delta label — "₹45,000 → ₹50,000" (before → after this contribution)
    │     caption — "of ₹1,20,000 · 42%"
    └── actions row
          [Skip]   [Confirm]
```

**Progress bar data:** The GOAL PROGRESS section reads from the piggy-balance reactive value + `piggy.goal_amount_paise`. The delta label shows the balance before and after the contribution; the percent reflects the post-contribution total. Numbers in the example are drawn from `grXNu` (Trip to Japan · ₹5,000/mo · ₹45k of ₹1,20,000).

On "Confirm": "add piggy credit".
On "Skip": skip this cycle. No entries created. (For `specific_date` trigger: increment `pending_action_count` on Skip — user chose to defer. For `after_income_split` trigger: no pending count; a skip is final for this cycle.)
On Dismiss (close without acting): "dismiss popup (piggyId)" — increments `pending_action_count`, sets `action_required = true`.

**Store write — atomic in one transaction:**

```
bucket_entries row 1 (Expense):
  bucket_type = 'expense'
  kind        = 'transfer'
  amount_paise = −contributionPaise   ← negative (Expense loses money)
  transfer_id = T (unique id)
  piggy_bank_id = null
  status      = 'confirmed'

bucket_entries row 2 (Piggy):
  bucket_type = 'piggy'
  kind        = 'transfer'
  amount_paise = +contributionPaise   ← positive (Piggy gains money)
  transfer_id = T (same id)
  piggy_bank_id = piggyId
  status      = 'confirmed'
```

Reactive chain: "add piggy credit" writes to `bucket_entries` → the store's reactive streams re-emit → the piggy-balance value recomputes → the active-piggies-total value recomputes → Expense hero footnote updates → Active list progress bars update. See `06 §13`.

---

## 7. Withdraw Flow (Piggy → Expense)

**Entry point:** "Withdraw" button on `hfrf5` piggy card or `grXNu` Active Detail action row. Available only when `status = 'active'` and `balance > 0`.

**This is a partial withdrawal — the piggy stays alive.** The piggy's `status` does not change. Only the balance decreases.

**Amount constraints:**
- Must be > 0
- Must be ≤ current piggy balance (entering more shows inline error, CTA disabled)

**Impact on Expense:** Expense `Remaining` increases by the withdrawal amount. Expense `Allocated` unchanged (piggy transfer, subquery prevents it from counting).

**Early Redeem (pre-100%) — overflow menu escape hatch:**

Per `overview.md §Piggy Bank §Redeem button visibility`: "When piggy is below 100%: the Redeem button is NOT shown in the visible action row. It lives in the overflow menu (three-dot icon on the app bar) as a power-user escape hatch."

The `grXNu` app bar currently shows back / edit / delete icon buttons. An overflow (three-dot) menu must be added to the `ByVuV` custom app bar with a "Redeem early" option. Tapping it:
1. Shows a confirmation dialog: "Redeem early? Your piggy has ₹{balance} — {pct}% of the goal. The money will return to your Expense budget. This will close the piggy."
2. On confirm: navigates to `kdyr8` Redeem (Celebration) screen, which performs the "redeem piggy" operation.

**Store write — "add piggy partial withdrawal" — atomic in one transaction:**

```
bucket_entries row 1 (Piggy):
  bucket_type  = 'piggy'
  kind         = 'transfer'
  amount_paise = −withdrawPaise    ← negative (Piggy loses money)
  transfer_id  = T (unique id)
  piggy_bank_id = piggyId
  status       = 'confirmed'

bucket_entries row 2 (Expense):
  bucket_type  = 'expense'
  kind         = 'transfer'
  amount_paise = +withdrawPaise    ← positive (Expense gains money)
  transfer_id  = T (same id)
  piggy_bank_id = null
  status       = 'confirmed'
```

Entry color (per `overview.md §Color-Coded Entry Lists`): both sides are **purple** (money flowing TOWARD Expense).

---

## 8. Goal Reached + Redeem Flow

### 8.1 Detection

Goal is reached when `piggyBalance >= piggy.goal_amount_paise`. This is detected reactively:

```
piggyDetailState(id) =      // reactive; re-emits when balance or piggy changes
  balance = piggyBalance(id) or 0
  piggy   = singlePiggy(id)
  if piggy is null: return active
  return (balance >= piggy.goal_amount_paise) ? goalReached : active
```

On first detection (balance crosses threshold after a top-up), two things fire:
1. The `grXNu` screen re-renders as `Izpyz` (same screen, different render path).
2. The notification scheduler fires a celebratory local notification: "🎉 Goal reached! {piggyName} is fully funded. Tap to celebrate."

### 8.2 Goal Reached Detail (`Izpyz`)

Full spec in §3 Screen 5. Key differences from Active Detail:
- "GOAL REACHED" badge above the name
- Progress ring = full circle in `$success` green, 100% label
- Action row = only "Redeem" button (Withdraw hidden)
- Deposit timeline: final entry row uses `$success` fill and `celebration` icon

### 8.3 Redeem Celebration (`kdyr8`)

Full spec in §3 Screen 10. The full-screen accent gradient celebration:
- Shows goal amount, piggy name, timeline summary
- Explains the money mechanics in the redeem-note card
- "Redeem ₹{amount}" white pill button triggers the "redeem piggy" operation
- "Maybe later" returns to `Izpyz` without redeeming

### 8.4 What Happens on Redeem

"redeem piggy" — atomic transaction:

1. Writes paired ± entries:
   - Piggy bucket: `bucket_type = 'piggy'`, `kind = 'transfer'`, `amount_paise = −fullBalancePaise`, `transfer_id = T`, `piggy_bank_id = piggyBankId`, `status = 'confirmed'`
   - Expense bucket: `bucket_type = 'expense'`, `kind = 'transfer'`, `amount_paise = +fullBalancePaise`, `transfer_id = T`, `description = "credited ₹{amount} from {piggyName}"`, `status = 'confirmed'`

2. Updates `piggy_banks` row:
   - `status = 'completed'`, `completed_at = now`

**The piggy's historical deposit entries are NOT deleted.** They remain in `bucket_entries` with `piggy_bank_id = id` and `status = 'confirmed'` — read-only audit trail. After redeem, `sum(amount_paise) WHERE piggy_bank_id = id = 0` (deposits + redeem −entry cancel out). Completed-piggy cards show `goal_amount_paise` / deposit sum — NOT the live balance (₹0).

**After redeem:**
- The active-piggies value re-emits → piggy removed from active list
- The completed-piggies value re-emits → piggy appears in Archived section of `FlEkX`
- The active-piggies-total value re-emits → Expense card footnote updates (archived piggies excluded)
- The Expense bucket-balance value re-emits → Expense Remaining increases by `fullBalancePaise`
- The Expense bucket-allocated value — unchanged (paired redeem excluded by the Allocated exclusion subquery)

**Archived piggies (Completed section in `FlEkX`):**
- Shows in an "Archived (N)" collapsible section
- Each archived piggy renders as an `ezfaq` entry row: `{piggyName} · Redeemed · {month year} · ₹{goalAmountPaise}`, icon = `check_circle` in `$saved-top` (amber)
  - Use `piggy.goal_amount_paise` (or sum of deposit entries) as the displayed amount — NOT the live balance. The live balance is ₹0 after redeem (paired transfer fully nets out); showing it would display "₹0 redeemed" which is misleading.
- Tap → basic bottom-sheet or read-only detail (Phase 1 can defer a full archived detail screen; show a simple sheet with the deposit history timeline)
- Completed piggies do NOT appear in the active-piggies-total value or the Expense card footnote

---

## 9. Relationship to the Expense Screen

Piggies surface on the Expense tab as documented in `08 §11`. Cross-reference:

| Expense screen element | Source | Piggy Bank connection |
|---|---|---|
| "₹X in piggies" footnote on hero card | active-piggies-total value → "watch active piggies total balance" | Sum of all active piggy balances |
| Piggy section (empty / 1-card / chip-row) | active-piggies value | Directly consumes the active list |
| "See all →" link | Navigation | Navigates to `FlEkX` Active (Piggy Banks) list |
| Piggy chip/card taps | Navigation | Navigate to `grXNu` Active Detail for that piggy |
| "Start one" CTA | Navigation | Navigates to `JxPQv` Create New |
| Leftover Redistribute (`DneUi`) piggy destinations | active-piggies value | User can top-up any active piggy from the Leftover Redistribute screen |
| Expense Allocated computation | the exclusion subquery in the data-access layer | Piggy contributions excluded from Expense Allocated |

**Expense Remaining vs Allocated — the numbers users see:**

After confirming salary (₹60,000) and topping up a WATCH piggy (₹5,000):
```
Expense Allocated  ₹60,000  ← unchanged; piggy transfer excluded
Expense Spent      ₹0       ← no spend entries yet
Expense Remaining  ₹55,000  ← true balance: 60k − 5k contribution
─── ₹5,000 in piggies ───
```

This is the correct display per `overview.md §Expense Section`. The footnote explains the gap between `Allocated − Spent` and `Remaining`.

---

## 10. State & Module Map

### Conceptual module organization

The Piggy Bank feature is a feature-first module. It owns its screens, components, feature-local state, and feature-local data wiring. Shared code (the data-access repository, the core balance/state values, the notification scheduler, design tokens, shared UI components) lives in the core/shared layer and is consumed — not redefined — here.

**Piggy Bank feature module — conceptual contents:**

```
piggy-bank (feature module)
├── screens
│   ├── piggy list            # Piggy Banks root — Empty (MXtVf) + Active (FlEkX)
│   ├── piggy detail          # grXNu + Izpyz — one screen, both states
│   ├── create piggy          # JxPQv — new goal form
│   ├── edit piggy            # ZewoL — edit form
│   ├── top up                # A5i6Fg — Expense → Piggy
│   ├── withdraw              # Gs9Pq — Piggy → Expense (partial)
│   └── redeem                # kdyr8 — full-screen celebration + redeem
├── components
│   ├── piggy bank card       # wraps the hfrf5 kit ref (shared domain component)
│   ├── piggy context card    # NQkNm context card shown in Top Up / Withdraw
│   ├── piggy chip row        # horizontal chip row for 2+ piggies (Expense tab); mirrors 08-expense.md §12
│   ├── piggy progress card   # single piggy card with progress bar (Expense tab); mirrors 08-expense.md §12
│   └── piggy detail app bar  # custom pill app bar (ByVuV pattern)
└── state
    └── piggy feature-level reactive values
```

### Reactive values introduced by this feature

All of these are observable/derived values that re-emit when their underlying data changes:

```
// List of active piggies — drives FlEkX Active list and Expense tab section
activePiggies = watch( dataAccess.watchActive() )

// List of completed (archived) piggies
completedPiggies = watch( dataAccess.watchCompleted() )

// Single piggy for Detail / Edit screens — parameterized by piggy id
singlePiggy(id) = watch( dataAccess.watchById(id) )

// Balance for a specific piggy — parameterized by piggy id
piggyBalance(piggyId) = watch( repository.watchBalance(bucket=Piggy, piggyBankId=piggyId) )

// Entry timeline for a specific piggy — for deposit history in Detail
piggyEntries(piggyId) = watch( repository.watchEntries(bucket=Piggy, piggyBankId=piggyId) )

// Detail state — active or goalReached — drives grXNu vs Izpyz rendering
PiggyDetailState = { active, goalReached }
piggyDetailState(id) =
  balance = piggyBalance(id) or 0
  piggy   = singlePiggy(id)
  if piggy is null: return active
  return (balance >= piggy.goal_amount_paise) ? goalReached : active

// Screen state for the list — empty or active
PiggyScreenState = { empty, active }
piggyScreenState =
  piggies = activePiggies or []
  return piggies.isEmpty ? empty : active
```

### Values consumed from core (not introduced here)

```
activePiggiesTotal            core piggy state — sum of all active piggy balances
bucketBalance(piggy)          core bucket state
repository                    the data-access layer over the store
dataAccess (piggy)            piggy data-access operations
preferences                   app preferences
```

### Routing

```
piggyList     → piggy list screen        (pushed from Expense tab)
piggyDetail   → piggy detail screen       (takes :piggyId)
createPiggy   → create piggy screen
editPiggy     → edit piggy screen         (takes :piggyId)
piggyTopUp    → top up screen             (takes :piggyId)
piggyWithdraw → withdraw screen           (takes :piggyId)
piggyRedeem   → redeem screen             (takes :piggyId)
```

The Piggy Banks screens are pushed from the Expense tab — they are NOT a standalone bottom-nav tab. The Expense tab shell route is the parent; Piggy screens push on top of it.

### Design ↔ component parity

| Pencil kit ref (design) | Component | Notes |
|---|---|---|
| `hfrf5` (piggy-bank-card) | piggy bank card | shared domain component — source of truth for `hfrf5` kit parity |
| `UrRl4` (celebration-card) | leftover-redistribute card | Used only in `DneUi` (Leftover Redistribute) — NOT the Redeem screen |
| `XUp9R` (progress-ring-hero) | progress-ring-hero | to be built (or a charting-backed ring) |
| `Y23Ymm` (progress-bar) | progress bar | existing shared component |
| `hfrf5` progress fill `nTfMq` width | proportional calc | `(containerWidth - 4) * (balance / goal)` — computed when the card renders |

---

## 11. Validation & Edge Cases

### Validation (Piggy-specific — supplement `06 §14`)

| Field | Rule | Error copy |
|---|---|---|
| Goal name | Non-empty after trim; max 64 chars | "Goal name is required" |
| Target amount | Must be > 0 | "Goal amount must be greater than ₹0" |
| Target amount (Edit) | `newTarget >= currentBalance` | "Target must be at least ₹{currentBalance} (current balance)" |
| Monthly contribution | Must be > 0 | "Monthly contribution must be greater than ₹0" |
| Trigger day | If `trigger_type = specific_date`: must be 1–28 | "Please choose a day between 1 and 28" |
| Top Up amount | Must be > 0 | "Amount must be greater than ₹0" |
| Top Up amount vs Expense balance | Warn if exceeds Expense.balance — allowed | "This exceeds your Expense balance of ₹{balance}. Expense will go negative." |
| Withdraw amount | Must be > 0 AND ≤ piggyBalance | "Amount must be between ₹1 and ₹{piggyBalance}" |
| Leftover Redistribute piggy destination | ≤ Expense.balance total across all destinations | Same as `06 §14` rule |

### Edge Cases

**1. Multiple piggies, one goes to 100%**
Only the piggy that crossed the threshold fires the celebration notification. Other piggies continue unaffected. The piggy-detail-state is keyed by `piggyId`, so each piggy's state is independent.

**2. Top-up that exactly hits the goal**
"add piggy credit" resolves. The piggy-balance value emits exactly `goal_amount_paise`. The piggy-detail-state transitions to `goalReached`. Celebration notification fires. User is on `A5i6Fg` (Top Up screen) — after pop they land on `grXNu`, which immediately renders as `Izpyz`. Correct UX.

**3. Top-up that overshoots the goal**
Allowed — no cap. `piggyBalance > goal_amount_paise` is valid. The progress ring clamps at 100% visually (`sweepAngle = min(-360, -(360 × balance / goal))`). The percent label can show >100% or be capped — design decision for implementation sprint. See OQ-P4.

**4. Piggy with ₹0 balance deleted**
Delete confirmation dialog shows the "no balance to return" copy. No transfer is created. Only "delete entries for piggy" + "delete piggy" (both no-ops since no entries exist). Clean.

**5. Dismiss contribution popup multiple times (pending_action_count > 1)**
Badge shows "Action required (N pending)". On catch-up flow, each pending cycle is presented sequentially. The user can Accept or Deny each individually. Accepting one cycle writes "add piggy credit" for that cycle (with the cycle's date, not today's date — use the scheduled date for the pending cycle). Denying skips without a store write.

**6. User changes trigger type from `specific_date` to `manual` mid-goal**
"update piggy bank" sets `trigger_type = 'manual'` and clears `trigger_day`. The notification scheduler reads piggy data on next boot and will no longer schedule notifications for this piggy. Any existing `action_required` state should be cleared: `action_required = false`, `pending_action_count = 0` — because the pending count was for the old trigger; the new manual trigger has no pending cycles.

**7. Income confirmed while `action_required = true` on an `after_income_split` piggy**
The `after_income_split` trigger fires after each income confirmation (`06 §4.2` step 6). If `action_required = true`, the scheduler SKIPS firing the popup and increments `pending_action_count`. The "Action required" badge count increases. The user must resolve via the catch-up flow.

**8. Redeem when Expense bucket is deeply negative**
"redeem piggy" writes a `+entry` on Expense regardless of balance. This is correct — it returns the money that was previously taken out. The Expense balance improves by exactly `fullBalancePaise`. No blocking.

**9. Archived piggy read-only**
"add piggy credit" checks piggy status before writing: `if (piggy.status == completed) throw PiggyAlreadyCompletedError`. This is the invariant in `02-data-model.md §Invariants`: "Completed piggies receive no new entries."

**10. Progress fill width calculation for `hfrf5` and `piggy-context-card`**

The `hfrf5` progress bar uses a fixed-width fill frame (`nTfMq`) inside a clipping container. Width is set as a direct pixel override — Pencil has no flex-grow weighting. The proportional width when rendered:

```
// A shared progress-bar component handles this internally:
progressBar(value = balance / goal_amount_paise)   // clamps to 1.0 max

// In the Pencil kit, nTfMq.width is a raw design value (e.g. 805 for ~68% on a 360px card).
// The runtime fill is computed proportionally against the actual container width:
//   innerWidth = containerWidth (hfrf5 is fill_container, ≈ 360 − 2×$s5 = 312 inner)
//   fillWidth  = innerWidth × (balance / goal)
// The component measures its own container width at render time and computes the fill.
```

---

## 12. Open Questions

### OQ-P1: Monthly contribution vs target amount constraint

**Observation:** `02-data-model.md` has `CHECK (monthly_amount_paise > 0)` but no constraint that `monthly_amount_paise ≤ goal_amount_paise`. A user could enter a monthly contribution larger than the goal (e.g. goal ₹1,000, monthly ₹5,000). The first contribution would overshoot the target.

**Decision needed:** Should the validation enforce `monthly ≤ goal`? Or is it fine to allow overshoot (goal is reached in one contribution, excess stays in the piggy)?

**Tentative default for implementation:** Allow overshoot. The piggy will hit 100% after the first contribution. The user can then Redeem immediately. Show a UX hint in the Create form when `monthly > goal`: "Your first contribution will fully fund this piggy." Do NOT block — it is a valid configuration.

### OQ-P2: "delete entries for piggy" operation missing from schema doc — RESOLVED

**Resolution:** "delete entries for piggy (piggyBankId)" added to the entries data-access layer in `docs/planning/02-data-model.md §Data-Access Layer (entries operations)`. Conceptually: delete all entries where `piggy_bank_id = :piggyId` (e.g., in SQL: `DELETE FROM bucket_entries WHERE piggy_bank_id = ?`). No transaction needed for the bulk delete itself; the enclosing Delete Piggy transaction in the repository provides the atomicity boundary.

### OQ-P3: Redeem Expense entry and Allocated correctness — RESOLVED (superseded by design change)

**Original resolution:** Added a `transfer_id IS NOT NULL` guard to the Allocated computation to exclude the old one-sided redeem entry (which had `transfer_id = NULL`).

**Superseded:** Redeem is now a real paired transfer — Piggy −fullBalance + Expense +fullBalance, sharing a `transfer_id`. The Expense +entry has a piggy-side partner with `piggy_bank_id` set, so the Allocated computation's existing exclusion subquery already excludes it from Allocated. The `transfer_id IS NOT NULL` guard is kept as a defensive check, but is no longer the load-bearing fix. The original OQ-P3 edge case (NULL-transfer_id orphan entry inflating Allocated) cannot occur under the paired-redeem model.

### OQ-P4: Progress ring and percent when balance overshoots goal

**Observation:** If a top-up brings `balance > goal_amount_paise`, what does the progress ring show? Options:
1. Cap at 100% / −360° sweep, label shows "100%" — cleanest UX
2. Show actual percent (e.g. 112%) — confusing since the goal is exceeded

**Tentative default:** Cap at 100% in the UI. The piggy-detail-state treats any `balance >= goal` as `goalReached`. The ring always shows −360° and "100%" once the goal is met.

---

## Related Docs

| Document | What it covers relative to this doc |
|---|---|
| [`docs/overview.md §Piggy Bank`](../overview.md) | Product rules — trigger types, dismiss/catch-up flow, partial withdrawal, full redeem (paired Piggy −/Expense + transfer, then archive), contribution confirmation exceptions |
| [`docs/overview.md §The Bucket Model`](../overview.md) | Signed entries, `kind` values, Allocated/Spent/Remaining definitions, why piggy transfers don't shift Expense Allocated, color coding (yellow/purple for transfers) |
| [`docs/overview.md §Inter-Bucket Transfers`](../overview.md) | All allowed transfer directions and the paired ± mechanic |
| [`docs/planning/06-entry-and-confirm-flows.md`](06-entry-and-confirm-flows.md) | Confirmation principle (`§2`), confirm popup anatomy (`§4`), income auto-split — piggy trigger fires after step 6 (`§4.2`), paired ± transfer flow (`§8`), kit component table (`§11`), atomicity rules (`§12`), reactive propagation (`§13`), validation catalog (`§14`) |
| [`docs/planning/08-expense.md §11`](08-expense.md) | How piggies surface on the Expense screen — footnote, piggy section layouts, chip row vs full card rule, piggy impact on Expense numbers |
| [`docs/planning/02-data-model.md §4`](02-data-model.md) | `piggy_banks` entity — full column spec, constraints, example row |
| [`docs/planning/02-data-model.md §Data-Access Layer (repository)`](02-data-model.md) | "add piggy credit", "add piggy partial withdrawal", "redeem piggy" — operation signatures and atomicity guarantees |
| [`docs/planning/02-data-model.md §Data-Access Layer (piggy operations)`](02-data-model.md) | "watch active", "watch completed", "get by id", "insert piggy bank", "update piggy bank", "archive piggy", "dismiss popup", "resolve pending" |
| [`docs/planning/01-phase1-architecture.md`](01-phase1-architecture.md) | State conventions, routing, async/error patterns, module layout |
| `design/hundi_design.pen` | All 10 Piggy Bank screens referenced by Pencil frame IDs throughout this doc (design references) |
| `design/CLAUDE.md` | Pencil rendering rules and token vocabulary — required reading before any `.pen` work |

---

*Created: 2026-05-31*
