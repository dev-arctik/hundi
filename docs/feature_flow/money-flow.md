<!-- docs/feature_flow/money-flow.md -->
<!-- Master "Money Flow Logic" reference — how every paise moves through Hundi. -->
<!-- Color + sign legend, atomic income split, spending, transfers, Piggy Bank, -->
<!-- and recurring templates — all with verified file:line citations. -->

---

**Type:** End-to-End Flow
**Status:** Living — update whenever a money-write path is added or changed
**Last updated:** 2026-06-13
**Codebase root:** `hundi-reactnative/`

---

## Related docs

- `docs/overview.md` — business rules and philosophy (Core Rules #1–#7)
- `docs/tech-overview.md` — database schema rationale and ADRs
- `docs/planning/02-data-model.md` — schema spec and field contracts
- `docs/feature_flow/income-flow.md` — income-tab UI flow (complements §3 below)
- `docs/feature_flow/piggy-bank-flow.md` — Piggy Bank UI flow (complements §4 below)

---

## §1 — The Color + Sign Legend

Every confirmed ledger entry is rendered with **two independent axes**: a **color** (driven by `kind`) and a **sign prefix** (driven by `amountPaise`). These are resolved in one place:

**Source of truth:** `src/util/entryVisual.ts:24–43`

| `kind` | `bucketType` | Color token | Sign prefix | Example label |
|--------|-------------|-------------|-------------|---------------|
| `allocation` | `income` | `theme.emerald` | none (plain) | `₹1,00,000` |
| `allocation` | `expense` / `investment` / `savings` | `theme.emerald` | `+ ` | `+ ₹60,000` |
| `spend` | any | `theme.red` | `− ` | `− ₹3,500` |
| `transfer` | any, `amountPaise > 0` | `theme.amber` | `+ ` | `+ ₹10,000` |
| `transfer` | any, `amountPaise < 0` | `theme.amber` | `− ` | `− ₹10,000` |

**Color is independent of sign.** A transfer row that debits a bucket is amber with `−`; the matching credit row is also amber but with `+`. The color tells you *what happened* (transfer / income split / spend); the sign tells you *which direction*.

**Sign formatting:** Real Unicode minus glyph `−` (not ASCII hyphen), produced by `formatSignedRupees()` at `src/util/money.ts:39–41`. The absolute rupee amount is formatted by `formatRupees()` (`src/util/money.ts:32–35`), which rounds to whole rupees with Indian grouping (`en-IN` locale) and prepends the configured currency symbol (default `₹`).

**Why hue-named tokens?** Colors are `theme.emerald`, `theme.red`, `theme.amber` — NOT `theme.income`, `theme.spend`, etc. The theme system is hue-named, not use-case-named (CLAUDE.md §Theme). The tokens flip value between light and dark mode while preserving the correct hue identity.

**Pending entries do NOT use `entryVisual`.** Pending/upcoming confirmation rows use their own accent styling (`src/util/entryVisual.ts:14–15`).

---

## §2 — The Core Bucket Model

### 2.1 The single ledger table

All money in Hundi lives in one table: `bucket_entries` (`src/db/schema.ts:81–130`).

Every row has:

| Column | Meaning |
|--------|---------|
| `bucketType` | Which bucket: `income` \| `expense` \| `savings` \| `investment` \| `piggy` |
| `kind` | What happened: `allocation` \| `spend` \| `transfer` |
| `amountPaise` | Signed integer minor units (₹1 = 100 paise). Never zero (CHECK at line 115). |
| `status` | `confirmed` \| `pending` \| `skipped`. **Only `confirmed` rows affect balances.** |
| `transactionGroupId` | UUID shared by all rows in one atomic income split (2–4 rows). |
| `transferId` | UUID shared by the two rows of a paired ±transfer. Required when `kind='transfer'` (CHECK at line 122). |
| `piggyBankId` | Scopes a row to a specific Piggy Bank goal. |
| `recurringTemplateId` | Links a row to the template that spawned it (for cycle dedup). |

**A bucket's balance = `Σ amountPaise` of all `confirmed` rows for that `bucketType`.** There is no stored running total. The expense balance can go negative — this is allowed by design (Core Rule #2: Expense receives its split allocation before income arrives, and the allocation resolves on income confirm).

**Schema constraints of note:**
- `entry_income_positive_allocation` (line 117–119): income entries must be `kind='allocation'` with positive paise.
- `entry_transfer_has_id` (line 121–122): every transfer row must carry a `transferId`.
- `entry_amount_nonzero` (line 115): zero-amount rows are forbidden.

### 2.2 The split percentages

Split percentages live in `app_settings` (`src/db/schema.ts:37–78`), a singleton row (id=1):
- `expensesPct`, `investmentsPct`, `savingsPct` — must sum to 100 (CHECK at line 71).
- Set during onboarding; editable later via Settings → Income Split → `/edit-split`.
- Written by `saveSplit()` at `src/db/repository.ts:95–107`.

### 2.3 Pending and skipped rows

`status='pending'` rows are placeholders in the action-needed queue — they exist in the DB but are excluded from all balance computations. `status='skipped'` rows are denied-this-cycle items; they also exclude from balances and prevent re-spawning until the next cycle (their date acts as a cycle-dedup key). Neither pending nor skipped rows affect any bucket balance.

---

## §3 — The Core Money Flows (no Piggy, no Recurring)

### 3.1 Entering salary — the atomic income split

**Trigger:** User confirms an income entry (manually or from a pending recurring prompt).

**Implementation:** `addAutoSplit()` at `src/db/repository.ts:194–230`.

**What it writes (all in one SQLite transaction, all `status='confirmed'`):**

```
Income row      bucketType='income',     kind='allocation',  amountPaise=+income     [green, no sign]
Expense row     bucketType='expense',    kind='allocation',  amountPaise=+expense    [green, + ]
Investment row  bucketType='investment', kind='allocation',  amountPaise=+investment [green, + ]
Savings row     bucketType='savings',    kind='allocation',  amountPaise=+savings    [green, + ]
```

All four rows share a `transactionGroupId` (UUID).

**Rounding rule** (line 196–198):
```
expense    = floor(income × expensesPct / 100)
investment = floor(income × investmentsPct / 100)
savings    = income − expense − investment          ← absorbs remainder
```

Savings absorbs any rounding leftover so the four rows sum to exactly the income amount. Zero shares are filtered out before insert (line 227) — a 0% bucket receives no row (which would violate the `amount_nonzero` CHECK).

**Concrete example — ₹1,00,000 salary at 60 / 20 / 20 split:**

```
income     = ₹1,00,000                              = 10,000,000 paise
expense    = floor(10,000,000 × 60 / 100)           =  6,000,000 paise = ₹60,000
investment = floor(10,000,000 × 20 / 100)           =  2,000,000 paise = ₹20,000
savings    = 10,000,000 − 6,000,000 − 2,000,000     =  2,000,000 paise = ₹20,000
```

The user sees four rows appear simultaneously:

| Row | bucketType | amountPaise | Visual |
|-----|-----------|-------------|--------|
| Salary | income | +1,00,00,000 | `₹1,00,000` (emerald, no sign) |
| Expense share | expense | +60,00,000 | `+ ₹60,000` (emerald) |
| Investment share | investment | +20,00,000 | `+ ₹20,000` (emerald) |
| Savings share | savings | +20,00,000 | `+ ₹20,000` (emerald) |

**Rounding edge case — income = 99,999 paise (₹999.99) at 60/20/20:**
The rounding happens at the paise level (the code's `income` variable is paise), so an income whose paise value doesn't divide cleanly shows the remainder absorption:

```
expense    = floor(99,999 × 60 / 100) = floor(59,999.4) = 59,999 paise
investment = floor(99,999 × 20 / 100) = floor(19,999.8) = 19,999 paise
savings    = 99,999 − 59,999 − 19,999                   = 20,001 paise
```

Savings absorbs the +1 paise rounding surplus. The four rows still sum to exactly 99,999 paise — money is never created or lost by the split.

**Note on Expense going negative before income:** If the user records expenses before confirming their salary, the Expense bucket balance will be negative. The app permits this (Core Rule #2). Once the salary is confirmed, the `+expense` allocation entry brings the balance up. This is not an error state; it is by design.

### 3.2 Manual income entry

**Implementation:** `addManualIncome()` at `src/db/repository.ts:1473–1512`.

Calls `addAutoSplit()` internally — the split happens identically whether income is entered manually or via a recurring template confirmation. The only difference: the manual income row carries `recurringTemplateId=null`. If `recurring=true` is checked, an income recurring template is also created in the same transaction (line 1496–1507), but the template governs *future* cycles — this entry is the manual one.

**Important:** Manual/freelance income does **not** trigger `after_income_split` piggy contributions (line 1508–1510). Only a recurring SALARY confirmation does (see §4.3 and §5.4).

### 3.3 Spending from a bucket

**Expense spend** — `addManualExpense()` at `src/db/repository.ts:2032–2067`:
- Inserts one row: `bucketType='expense'`, `kind='spend'`, `amountPaise=-amount` (UI input is positive; ledger stores negative).
- Visual: red, `− ₹X`.

**Investment "deploy"** — `addManualInvestment()` at `src/db/repository.ts:2073–2115`:
- Same sign convention: `kind='spend'`, `amountPaise=-amount`.
- The investment bucket is a **one-way totalizer** (`src/db/repository.ts:341–359`, `useInvestmentData.ts:86–94`):
  - `allocatedPaise` = Σ confirmed `kind='allocation'` rows + signed `kind='transfer'` rows (unified transfer rule — transfers re-plan Allocated).
  - `investedPaise` = Σ |`kind='spend'` rows| (cash deployed; stored negative, presented as positive magnitude).
  - `readyPaise` = `allocatedPaise − investedPaise` (the hero figure — cash available to invest).
  - Sells are **not tracked** (intentional design decision).
- Visual: red, `− ₹X` (a deploy is a spend).

**Savings withdrawal** — `addSavingsWithdrawal()` at `src/db/repository.ts:2227–2252`:
- `kind='spend'`, `amountPaise=-amount`, `bucketType='savings'`.
- `spendReason` stored in `expenseCategory` column (repurposed for savings).
- No recurring option — savings spends are always one-time (line 2223–2225).
- Visual: red, `− ₹X`.

### 3.4 Main-bucket transfers

**Implementation:** `addTransfer()` at `src/db/repository.ts:2176–2221`.

A main-bucket transfer moves money between `expense`, `savings`, and `investment`. It writes a **paired ±transfer** in one transaction:

```
ASCII flow:
  fromBucket (−amount)  ──── transferId ────  toBucket (+amount)
   kind='transfer'                              kind='transfer'
   amountPaise=-amount                          amountPaise=+amount
   description="Transfer from <src>"           description="Transfer to <dest>"
```

Both rows share `transferId` (UUID). Neither carries `piggyBankId`.

**Visual (both rows — amber):**
- Source row: `− ₹X` (amber) — "money left this bucket"
- Destination row: `+ ₹X` (amber) — "money arrived in this bucket"

**Effect on `Allocated`:** All transfers — including main-bucket transfers — shift Allocated (signed). This is the unified transfer rule: `useExpenseData.ts:114–121` branches on `kind`: `allocation` → `allocatedPaise += e.amountPaise`; `spend` → `spentPaise += Math.abs(e.amountPaise)`; `transfer` → `allocatedPaise += e.amountPaise`. No piggy exclusion. The same logic applies in all three selectors (see §8). The Transfer SCREEN (`addTransfer()`) only moves between Expense / Savings / Investment (`TransferBucket = 'expense' | 'savings' | 'investment'` at `repository.ts:2166`) — piggy funding does not go through this screen; it uses Top Up or the recurring contribution flow (§4).

**Balance guard:** Transfers are blocked when `amount > sourceBalance` (product decision locked 2026-06-10, build-tracker §0 item 4). The UI enforces this at `TransferScreen.tsx:73–76`.

**Cascade delete** — `deleteTransferPair()` at `src/db/repository.ts:2156–2160`: deletes both rows by `transferId` in one transaction (the "Delete both" path from the detail screen).

### 3.5 The Leftover Redistribute flow

**Implementation:** `redistributeLeftover()` at `src/db/repository.ts:2262–2292`.

At cycle-end, surplus Expense balance can be redistributed to Savings, Investment, or a Piggy Bank. One transaction writes one pair per destination with `amount > 0`:

- **Savings/Investment destinations:** main-bucket transfer pair (Expense `−`, destination `+`), `kind='transfer'`, shared `transferId`. Shifts Allocated on both buckets (unified transfer rule).
- **Piggy Bank destination:** calls `writePiggyCreditRows()` (line 2271), the same helper as a manual Top Up. The Piggy side carries `piggyBankId`; the Expense side is a `kind=transfer` row that **does** lower Expense's Allocated (unified transfer rule — no exclusion).

**Surface trigger** (`useExpenseData.ts:163–164`): `redistributeDue=true` when `balancePaise > 0` AND the cycle ends within 1 day.

---

## §4 — The Piggy Bank (Expense Extension)

The Piggy Bank is an **extension of the Expense bucket** — a ring-fenced sub-space for goal savings. Every paise in a piggy came from Expense; every paise returned from a piggy goes back to Expense. It is NOT a fourth split category — the income split always goes to exactly 3 buckets (Expense / Investment / Savings) via `addAutoSplit()` (`repository.ts:194–230`).

Funding a piggy **does** lower Expense's Allocated (it is a `kind=transfer` row, and all transfers shift Allocated under the unified transfer rule). Redeem/withdraw raises Expense's Allocated back. The income-split invariant holds via the sub-bucket framing: **Expense-section = Expense bucket + all its piggy sub-buckets**. Σ Allocated across (Expense-section, Investment, Savings) = total income confirmed.

### 4.1 Piggy balance — derived, never stored

**Source:** `getPiggyBalance()` at `src/db/repository.ts:977–990`.

```
piggyBalance = Σ amountPaise
  WHERE bucketType='piggy'
    AND piggyBankId=<this goal>
    AND status='confirmed'
```

The `piggy_banks` table (`src/db/schema.ts:177–203`) stores goal config (name, icon, target, trigger) but never a balance. The balance is always recomputed from the ledger. Before any contribution the balance is 0.

### 4.2 Funding a piggy — the paired ±transfer

**Implementation:** `writePiggyCreditRows()` at `src/db/repository.ts:1223–1273`. This is the shared helper used by: manual Top Up, recurring contribution confirm, and leftover redistribute to a piggy.

```
ASCII flow (funding):
  Expense (−amount)  ──── transferId ────  Piggy (+ amount)
  bucketType='expense'                      bucketType='piggy'
  kind='transfer'                           kind='transfer'
  no piggyBankId                            piggyBankId=<goal id>
  amountPaise=-amount                       amountPaise=+amount
```

Both rows are `status='confirmed'` and share one `transferId`.

**Visual:**
- Expense row: amber, `− ₹X` — "money left Expense"
- Piggy row: amber, `+ ₹X` — "money arrived in this goal"

**Piggy funding shifts Expense's Allocated — unified transfer rule:**
`useExpenseData.ts:114–121` applies one rule to all entries: `allocation` → adds to `allocatedPaise`; `spend` → adds to `spentPaise`; `transfer` → adds to `allocatedPaise` (signed). There is no piggy exclusion. Funding a piggy writes an Expense `kind=transfer, amountPaise=−amount` row, which subtracts from Expense's Allocated. Redeem writes an Expense `kind=transfer, amountPaise=+amount` row, which adds it back.

The income-split invariant still holds because the piggy balance is counted as part of the **Expense-section**: Expense-bucket Allocated + Σ(piggy balances) = total Expense income share. At every moment, Expense-section + Investment + Savings = total income confirmed. The Expense *card* shows only the general (non-piggy) Allocated; the piggy section holds the rest.

**Manual Top Up** — `addPiggyCredit()` at `src/db/repository.ts:1377–1385`:
- Calls `writePiggyCreditRows(db, ...)` (direct, not inside a larger transaction).
- No balance ceiling — Expense may go negative; the UI warns but allows it.

**Concrete example — Top Up ₹5,000 to "Trip to Japan" piggy:**

```
Before: Expense balance = ₹55,000 | Piggy balance = ₹0
Transaction writes:
  bucketEntries row A: bucketType='expense', kind='transfer', amountPaise=-500000, transferId='uuid-1'
  bucketEntries row B: bucketType='piggy',   kind='transfer', amountPaise=+500000, piggyBankId=42, transferId='uuid-1'
After: Expense balance = ₹50,000 | Piggy balance = ₹5,000
Total money in system: unchanged (conservation holds).
```

### 4.3 Redeeming a piggy (goal reached → money back to Expense)

**Implementation:** `redeemPiggy()` at `src/db/repository.ts:1116–1181`.

When the user reaches their goal and confirms the redemption, the full balance returns to Expense as a **reverse paired ±transfer**:

```
ASCII flow (redeem):
  Piggy (−balance)  ──── transferId ────  Expense (+balance)
  bucketType='piggy'                       bucketType='expense'
  kind='transfer'                          kind='transfer'
  piggyBankId=<goal>                       no piggyBankId
  amountPaise=-balance                     amountPaise=+balance
  description="Redeemed → Expense"         description="Credited ₹X from <name>"
```

The piggy row status is then set to `'completed'` with `completedAt` stamped. The deposit history rows are **kept** — they become the read-only audit trail on the Archived screen. After redeem, `Σ piggy entries = 0` (the `−balance` transfer cancels the deposits), and the money is back in Expense for the actual purchase.

**Visual (both rows — amber):**
- Piggy row: amber, `− ₹X`
- Expense row: amber, `+ ₹X`

### 4.4 Deleting a piggy (hard delete, not archive)

**Implementation:** `deletePiggyBank()` at `src/db/repository.ts:1041–1101`.

Same return-to-Expense pattern as Redeem, but harder: after writing the reverse transfer (if `balance > 0`), all `bucket_entries` rows with `piggyBankId=<id>` are hard-deleted, then the `piggy_banks` row is hard-deleted. Unlike Redeem, no history is kept.

The `description` on the return transfer is `'Balance returned — piggy deleted'` (line 1063).

### 4.5 Partial withdrawal

**Implementation:** `addPiggyPartialWithdrawal()` at `src/db/repository.ts:1391–1438`.

Writes a reverse pair (Piggy `−amount`, Expense `+amount`), but bounded: `amount ≤ current balance`. Distinct from Redeem (which always returns the full balance and completes the goal).

### 4.6 The three trigger types — overview

Piggy Bank contributions can be triggered in three ways:

| Trigger type | `triggerType` value | How contributions are initiated |
|---|---|---|
| After salary split | `after_income_split` | A confirmed recurring SALARY spawns a PENDING action-required placeholder per active after-split piggy. User confirms/denies each. See §5.4. |
| Specific date (custom day) | `specific_date` | An active `recurring_templates` row (bucketType='piggy') is created; `materializePendingRecurring()` surfaces a pending placeholder near the due day. User confirms. See §5.2–§5.3. |
| Manual | `manual` | No automatic spawning. User taps "Top Up" manually whenever. Calls `addPiggyCredit()` directly. |

For the UI-level creation and confirmation flows, see `docs/feature_flow/piggy-bank-flow.md`.

---

## §5 — Recurring Templates

### 5.1 The template table

**Schema:** `recurring_templates` at `src/db/schema.ts:138–165`.

A template is a **definition** — it does not write any entry by itself. It carries:

| Field | Purpose |
|-------|---------|
| `bucketType` | `income` \| `expense` \| `investment` \| `piggy` |
| `defaultAmountPaise` | Expected amount (positive, integer paise) |
| `scheduledDay` | Day of month (1–31) when the item is due |
| `piggyBankId` | Non-null only for `bucketType='piggy'` templates |
| `isActive` | Whether the materializer should surface it |
| `defaultCategory`, `defaultPaymentMethod`, `note` | Optional pre-fill defaults for the confirm popup |

Templates for `income`, `expense`, `investment` are managed via Settings → Manage Recurrings. Templates for `piggy` are managed implicitly by `insertPiggyBank`/`updatePiggyBank` via `syncPiggyTemplate()`.

### 5.2 Materialization — lazily spawning pending rows

**Implementation:** `materializePendingRecurring()` at `src/db/repository.ts:506–606`.

Called on every Home render (via `usePendingConfirmations.ts:46–50`) and on every Piggy Detail mount (via `usePiggyDetail.ts:102–106`). Idempotent — safe to call repeatedly.

**Surface window:** a template's pending row becomes visible 2 days before its `scheduledDay` (`SURFACE_LEAD_DAYS=2`, line 470). The window stays open until the occurrence is acted on (confirmed or skipped).

**Per-template logic (simplified):**
1. Compute `currentOccurrence(scheduledDay, today)` — the due date of the currently-live cycle (line 481–490).
2. Skip if `occ < template.createdAt` — a brand-new template never back-dates (line 523).
3. Skip if today is not yet within the 2-day lead window (line 525–526).
4. Skip if any row with `recurringTemplateId=<id>` already exists for this cycle (lines 533–550) — any status (confirmed/pending/skipped) blocks re-spawn.
5. Insert the pending placeholder (lines 585–605).

**Pending row shapes by bucket type:**

| bucketType | kind | amountPaise | Notes |
|-----------|------|------------|-------|
| `income` | `allocation` | `+defaultAmount` | Positive; confirm will run the full split |
| `expense` | `spend` | `−defaultAmount` | Negative; matches confirmed sign |
| `investment` | `spend` | `+defaultAmount` | Positive — **stays** positive on confirm (sign is preserved, not flipped); see FLAG 1 (§7) |
| `piggy` | `allocation` (NOT `transfer`) | `+defaultAmount` | Positive placeholder; transfer pair created at confirm |

**Why `piggy` pending rows use `kind='allocation'` not `kind='transfer'`** (lines 558–567): The `entry_transfer_has_id` CHECK forbids a transfer row without a `transferId`. A pending piggy placeholder is one half of a future pair — no `transferId` exists yet. So it uses `allocation` to pass the CHECK. The real transfer pair is created at confirm time.

### 5.3 Confirming a pending recurring entry

**Implementation:** `confirmRecurringEntry()` at `src/db/repository.ts:629–719`.

> **DATE RULE (2026-07, migration `0012`):** the confirmed ledger `date` is **TODAY** — the day the user confirmed — on every branch (early or overdue). Which scheduled occurrence the row settles lives in the new `occurrence_date` column (stamped on placeholders by the shared `placeholderValuesForTemplate` builder; preserved/backfilled at confirm). ALL per-cycle logic — the materializer dedup (step 4 above), the UPCOMING-hide filters in `useIncomeData`/`useExpenseData`, and the after-split piggy dedup (`salaryCycleWindow`, inclusive `[start, end)`) — keys on `coalesce(occurrence_date, date)`. Keying on `date` alone breaks overdue confirms (duplicate pending this cycle + next cycle blocked). Legacy rows were dated at the occurrence, so the fallback is exact.
>
> **Early skip (2026-07):** `skipUpcomingRecurringEarly(templateId)` — Skip/Deny on an UPCOMING item's popup writes a `status='skipped'` placeholder at the clamped next occurrence (same shared row builder), so the due-day pending never spawns and the UPCOMING row hides reactively. The popup's ✕ stays dismiss-only. Known gap: the OS scheduled reminder still fires for a skipped cycle (F-39).

Three branches based on `bucketType`:

**Piggy branch (lines 643–671):**
1. Calls `writePiggyCreditRows()` — writes the real confirmed Expense `−` / Piggy `+` paired transfer.
2. Hard-deletes the pending placeholder.
3. The confirmed piggy-side row carries `recurringTemplateId` so the materializer's cycle-window dedup remains accurate (line 664–665).

**Income branch (lines 674–706):**
1. Calls `addAutoSplit()` — writes the full 4-row confirmed split.
2. Hard-deletes the pending placeholder.
3. Calls `spawnAfterIncomeSplitPendings()` (line 704) — spawns PENDING action-required piggy contributions for each active `after_income_split` piggy. See §5.4.

**Expense / Investment branch (lines 709–718):**
1. Flips `status` from `'pending'` to `'confirmed'` in place.
2. Optionally applies an amount override (preserving sign — line 712–713).
3. For expense: optionally stamps `paymentMethod`.

### 5.4 After-income-split piggy contributions (F-03)

**Implementation:** `spawnAfterIncomeSplitPendings()` at `src/db/repository.ts:1316–1372`.

Called from:
- `confirmRecurringEntry()` income branch at line 704 (pending salary confirm)
- `confirmUpcomingIncomeEarly()` at line 1667 (early salary confirm from the UPCOMING row)
- NOT from `addManualIncome()` — manual/freelance income never triggers piggy contributions (line 1508).

**What it does:** For each active `after_income_split` piggy with a non-null `monthlyAmountPaise`:
1. Computes the current cycle's start anchor (`cycleStartExclusive()`, line 1298–1310).
2. Checks if any piggy entry already exists for this piggy within the cycle window (lines 1338–1351). Any status blocks re-spawn.
3. If not yet represented: inserts a PENDING piggy-side placeholder row (lines 1356–1371).

**The placeholder shape:**
```
bucketType='piggy'
kind='allocation'        ← NOT 'transfer' (same reason as §5.2 — no transferId yet)
amountPaise=+monthlyAmount
piggyBankId=<goal>
status='pending'
recurringTemplateId=NULL   ← after_income_split piggies have no template
isRecurring=true
```

**Why `recurringTemplateId=NULL`:** `after_income_split` piggies have no recurring template (`syncPiggyTemplate()` deactivates any existing template when `triggerType ≠ 'specific_date'`, line 815–821). The `getPendingConfirmations()` LEFT JOIN (`repository.ts:615`) accommodates this: it returns template-less pending rows as `{ entry: ..., template: null }`.

**How confirmation works:** The user confirms the pending placeholder via `confirmRecurringEntry()` (its `bucketType='piggy'` branch). That branch calls `writePiggyCreditRows()` which writes the real Expense `−` / Piggy `+` pair. See §5.3 above.

### 5.5 The salary at onboarding — no auto-log

**Implementation:** `runOnboardingTransaction()` at `src/db/repository.ts:250–302`.

Core Rule #1: nothing is auto-logged at onboarding. The salary wizard registers an **active income recurring template** (lines 272–285), not an income entry. The materializer surfaces it as a pending confirmation near the salary day. The user confirms it, which runs `addAutoSplit()` for the first time.

**Home stays empty** until the first salary confirmation. This is intentional: the user must act explicitly before any money appears in their buckets.

### 5.6 The piggy ↔ template sync invariant

**Implementation:** `syncPiggyTemplate()` at `src/db/repository.ts:769–822`.

Called by both `insertPiggyBank()` and `updatePiggyBank()`. Maintains the invariant:

- `specific_date` piggy → exactly one **active** `recurring_templates` row (bucketType='piggy', piggyBankId=<id>). Create or retune as needed.
- `manual` or `after_income_split` piggy → any existing template is **deactivated** (`isActive=false`). The materializer stops spawning for it.

When a piggy is edited from `specific_date` to another trigger, `updatePiggyBank()` also cancels any still-PENDING contribution rows (marks `'skipped'`, line 933–944) so stale pending tiles don't linger.

### 5.7 Early salary confirm

**Implementation:** `confirmUpcomingIncomeEarly()` at `src/db/repository.ts:1623–1668`.

Opened from the UPCOMING row on the Income tab before a pending placeholder exists. Key behavior: the confirmed income is **dated today** (not the scheduled day) — "confirmation date is the receipt date" — and since 2026-07 this rule applies to **pending confirms too** (see §5.3 DATE RULE). The income row carries `recurringTemplateId` + `occurrence_date` (the clamped next occurrence) so the materializer's cycle-window dedup blocks a duplicate pending on the scheduled day.

Also calls `spawnAfterIncomeSplitPendings()` at line 1667 (early confirm still triggers after-split piggy contributions).

### 5.8 Early expense confirm

**Implementation:** `confirmUpcomingExpenseEarly()` at `src/db/repository.ts:2299–2339`.

Mirror of the income early-confirm for expenses. Dated today, carries `recurringTemplateId`, removes any pending placeholder. Writes a confirmed `kind='spend'` row directly (no split involved).

---

## §6 — Full Money Flow Diagrams

### 6.1 Income split fan-out

```
User confirms salary ₹1,00,000 (60/20/20)
         │
         ▼
   addAutoSplit() ─── one SQLite transaction ───────────────────────────────────┐
         │                                                                        │
         ├──► INSERT income    | kind=allocation | +1,00,00,000 | emerald no-sign │
         ├──► INSERT expense   | kind=allocation | +60,00,000   | emerald +        │
         ├──► INSERT investment| kind=allocation | +20,00,000   | emerald +        │
         └──► INSERT savings   | kind=allocation | +20,00,000   | emerald +        │
                         all share transactionGroupId='<uuid>'                   │
                                                                                  └── COMMIT
         │
         ▼ (if recurring salary confirm)
   spawnAfterIncomeSplitPendings()
         │
         └──► INSERT piggy pending (one per active after_income_split piggy)
                     bucketType='piggy' | kind=allocation | status=pending
```

### 6.2 Piggy Bank paired transfer (Top Up / contribution confirm)

```
Expense bucket                    Piggy goal
     ─────────                    ─────────────
     balance: ₹50,000             balance: ₹0

     writePiggyCreditRows(amount=₹5,000)
           │
           ├──► INSERT expense row  | kind=transfer | amountPaise=−500000 | transferId='t1'
           │                                                  ↑
           │                          amber − sign on Expense  │
           └──► INSERT piggy row   | kind=transfer | amountPaise=+500000 | transferId='t1'
                                                        piggyBankId=42   │
                                          amber + sign on Piggy ─────────┘

     balance: ₹45,000             balance: ₹5,000
     (conservation: total unchanged)
```

### 6.3 Piggy redeem (reverse flow)

```
Expense bucket                    Piggy goal
     ─────────                    ──────────────────────
     balance: ₹45,000             balance: ₹5,000

     redeemPiggy(piggyBankId=42)
           │
           ├──► INSERT piggy row   | kind=transfer | amountPaise=−500000 | piggyBankId=42 | status=confirmed
           └──► INSERT expense row | kind=transfer | amountPaise=+500000 | status=confirmed

     piggy_banks.status → 'completed'  (deposit history KEPT as audit trail)
     Σ piggy entries = 0 (the redeem row cancels the deposits)

     balance: ₹50,000             balance: ₹0 (completed, archived)
```

### 6.4 Recurring template lifecycle

```
   recurring_templates row (isActive=true, scheduledDay=5, bucketType='income')
           │
           │ materializePendingRecurring() runs (Home render / Piggy Detail mount)
           │ ── 2 days before scheduled day ──►
           ▼
   bucket_entries row (status='pending', recurringTemplateId=<tpl.id>, ...)
           │
           ├── User confirms ──► confirmRecurringEntry()
           │       │
           │       ├── income  ──► addAutoSplit() writes 4 confirmed rows + DELETE placeholder
           │       │                then spawnAfterIncomeSplitPendings() spawns piggy pendings
           │       ├── expense ──► UPDATE placeholder → status='confirmed'
           │       ├── investment ──► UPDATE placeholder → status='confirmed'
           │       └── piggy   ──► writePiggyCreditRows() writes ±transfer + DELETE placeholder
           │
           └── User skips ──► skipRecurringEntry()
                   │
                   └──► UPDATE status='skipped'
                         (blocks re-spawn until next cycle's occurrence date)
```

---

## §7 — Key Invariants and Discrepancy Flags

### Invariants verified against code

1. **Money conservation:** every paise that enters a piggy leaves Expense (via the `−/+` transfer pair in `writePiggyCreditRows()`). Every paise that leaves via redeem/delete returns to Expense. The ledger is always balanced.

2. **No orphaned transfer rows:** the `entry_transfer_has_id` CHECK (`schema.ts:122`) guarantees every `kind='transfer'` row has a `transferId`. `deleteTransferPair()` always deletes by `transferId`, so both sides go together.

3. **No double-spawn:** `materializePendingRecurring()` and `spawnAfterIncomeSplitPendings()` both have cycle-dedup guards. Any existing row (any status) in the current cycle window blocks a new spawn.

4. **Piggy pending rows use `kind='allocation'` not `kind='transfer'`** (confirmed in `materializePendingRecurring()` line 570–577 and `spawnAfterIncomeSplitPendings()` line 1358–1359). This is deliberate to satisfy the `entry_transfer_has_id` CHECK while the placeholder is unconfirmed.

5. **`income` entries are always positive allocations** (CHECK at `schema.ts:117–119`). An income entry can never be negative and never `kind='spend'` or `kind='transfer'`.

6. **Split percentages must sum to 100** (CHECK at `schema.ts:71`). The UI enforces this; `saveSplit()` asserts it before the DB write.

7. **Savings absorbs rounding:** Σ(expense + investment + savings) = income exactly, always. Verified in `addAutoSplit()` at lines 196–198.

8. **Unified transfer rule — every `kind=transfer` row shifts Allocated (signed):** `useExpenseData.ts:120`, `useInvestmentData.ts:93`, `useSavingsData.ts:72` all apply the same branch: `else if (e.kind === 'transfer') allocatedPaise += e.amountPaise`. No bucket has a piggy-exclusion or any other carve-out.

9. **Income-split sub-bucket invariant:** Σ Allocated across (Expense-section, Investment, Savings) = total income confirmed, where Expense-section = Expense-bucket Allocated + Σ(its piggy balances). Verified by combining the Expense selector and piggy balance queries. At every moment the system is internally consistent — funding a piggy moves Allocated from the Expense card into the piggy balance; redeem moves it back. The invariant holds before and after every transfer.

### Discrepancy flags

**FLAG 1 — `investment` pending placeholder sign (minor, behavioral):**
In `materializePendingRecurring()` (line 572), the `signedAmount` for `investment` is `+defaultAmountPaise` (positive). But a confirmed investment deploy is stored negative (`kind='spend'`, `amountPaise=-amount`). The confirm branch (`confirmRecurringEntry()` line 712–713) preserves the entry's sign: `entry.amountPaise < 0 ? -Math.abs(override) : Math.abs(override)`. Since the placeholder is positive, an override without explicitly providing a negative amount will be stored as positive. However, the confirm branch for expense/investment flips it at line 712 only if the original entry was negative. Since investment placeholders are written as positive (not negative like expense), an overridden confirmed investment entry will be stored **positive** — which is correct for an allocation, NOT a spend. This means investment recurring entries, when confirmed, end up as positive `kind='spend'` rows — an unusual combination, as spend rows are normally negative.

> **Impact:** `useInvestmentData.ts:83–85` handles this correctly: it sums `Math.abs(e.amountPaise)` for deploy rows regardless of sign. So balances are accurate. But the entry visual (`entryVisual.ts:34–36`) will render a positive `kind='spend'` as `− ₹X` (red, minus), which is still correct visually. The stored value being positive rather than negative is an inconsistency against the "spends are stored negative" convention, but it is not a balance bug.

**FLAG 2 — `recurringTemplates` missing `bucketType='piggy'` CHECK:**
The schema's `recurring_templates` table has no constraint that `bucketType` must be one of the four valid values. The `RecurringBucketType` at `repository.ts:364` defines `'income' | 'expense' | 'investment' | 'piggy'` in TypeScript, but the SQLite `CHECK` constraint only validates `amount > 0` and `scheduledDay BETWEEN 1 AND 31` (`schema.ts:161–162`). This is a minor schema hardening gap — TypeScript enforces it at compile time; there is no runtime protection.

---

## §8 — State Selectors and Their Derived Values

| Selector | File | What it derives from `bucket_entries` |
|---------|------|--------------------------------------|
| `useHomeData()` | `src/state/useHomeData.ts` | `expenseBalancePaise` = Σ confirmed expense; `hasIncome` = any confirmed income exists; `recentEntries` = last 5 confirmed (any bucket), newest first by `createdAt` |
| `useExpenseData()` | `src/state/useExpenseData.ts:114–121` | `allocatedPaise` = Σ expense `allocation` rows + ALL `transfer` rows (signed, no piggy exclusion); `spentPaise` = Σ \|`spend`\|; `balancePaise` = Σ all confirmed expense (signed) |
| `useInvestmentData()` | `src/state/useInvestmentData.ts:86–94` | `allocatedPaise` = Σ investment `allocation` rows + ALL `transfer` rows (signed); `investedPaise` = Σ \|`spend`\|; `readyPaise` = allocated − invested |
| `useSavingsData()` | `src/state/useSavingsData.ts:68–73` | `allocatedPaise` = Σ savings `allocation` rows + ALL `transfer` rows (signed); `spentPaise` = Σ \|`spend`\|; `balancePaise` = Σ all confirmed savings (signed) |
| `usePiggyData()` | `src/state/usePiggyData.ts` | per-piggy `balance` = Σ confirmed piggy entries for that `piggyBankId`; summed across piggies for `PiggySummary` on Home |
| `usePiggyDetail()` | `src/state/usePiggyDetail.ts` | `balance` = Σ history entries; `percent` = `min(100, round(balance/goal×100))`; `isGoalReached` = `balance >= goal` |
| `usePendingConfirmations()` | `src/state/usePendingConfirmations.ts` | All `status='pending'` entries, LEFT-joined to templates, newest occurrence first |

**Reactive chain:** All selectors use `useLiveQuery` (Drizzle expo-sqlite). Any write to `bucket_entries` (via any repository function) triggers Drizzle's change listener, which re-emits all live queries, which re-renders every screen observing them. There is no manual cache invalidation.

---

## §9 — Quick Reference: Which Function Writes What

| User action | Repository function | Rows written |
|-------------|-------------------|-------------|
| Confirm salary / manual income | `addAutoSplit()` | 2–4 `allocation` rows (income + up to 3 buckets) |
| Add manual income | `addManualIncome()` | calls `addAutoSplit()` + optional template |
| Add manual expense | `addManualExpense()` | 1 `spend` row (negative) |
| Add investment buy | `addManualInvestment()` | 1 `spend` row (negative) |
| Add savings withdrawal | `addSavingsWithdrawal()` | 1 `spend` row (negative) |
| Transfer between main buckets | `addTransfer()` | 2 `transfer` rows (±, no `piggyBankId`) |
| Top Up piggy | `addPiggyCredit()` | 2 `transfer` rows via `writePiggyCreditRows()` |
| Withdraw from piggy | `addPiggyPartialWithdrawal()` | 2 `transfer` rows (Piggy −, Expense +) |
| Redeem piggy | `redeemPiggy()` | 2 `transfer` rows + piggy status → completed |
| Delete piggy | `deletePiggyBank()` | 2 `transfer` rows (if balance > 0) + hard-delete all rows + goal |
| Confirm recurring income | `confirmRecurringEntry()` income branch | `addAutoSplit()` (4 rows) + DELETE placeholder |
| Confirm recurring expense | `confirmRecurringEntry()` expense branch | UPDATE placeholder → confirmed |
| Confirm recurring investment | `confirmRecurringEntry()` investment branch | UPDATE placeholder → confirmed |
| Confirm recurring piggy | `confirmRecurringEntry()` piggy branch | `writePiggyCreditRows()` (2 rows) + DELETE placeholder |
| Skip recurring | `skipRecurringEntry()` | UPDATE placeholder → skipped |
| Redistribute leftover to main bucket | `redistributeLeftover()` | 2 `transfer` rows per destination |
| Redistribute leftover to piggy | `redistributeLeftover()` | `writePiggyCreditRows()` per destination |
| Early income confirm | `confirmUpcomingIncomeEarly()` | `addAutoSplit()` + DELETE any pending + spawn piggy pendings |
| Early expense confirm | `confirmUpcomingExpenseEarly()` | 1 confirmed `spend` row + DELETE any pending |
| After-split piggy spawn | `spawnAfterIncomeSplitPendings()` | 1 `pending` placeholder per active after-split piggy |
| Materialize due templates | `materializePendingRecurring()` | 1 `pending` placeholder per due, un-represented template |
