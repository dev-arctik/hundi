# docs/planning/06-entry-and-confirm-flows.md
# Shared CRUD & Confirm Flows — the cross-cutting foundation document that every
# per-tab planning doc (Income, Expense, Savings, Investment, Piggy Bank) references
# instead of repeating these mechanics. Stack-agnostic: describes the logic, data
# concepts, and product rules; per-tab docs cite this doc for the generic patterns
# and document only tab-specific divergences.

**Type:** Implementation Guide
**Status:** Approved — Ready for Implementation
**Created:** 2026-05-31
**Author:** Devansh Raj

---

## 1. Purpose & How to Use This Doc

This document is the **shared foundation** for all money-tab planning docs (07-income-flow.md, 08-expense-flow.md, 09-savings-flow.md, 10-investment-flow.md, 11-piggy-bank-flow.md and any future tab).

It captures every cross-cutting pattern that all buckets share:

- The Confirmation Principle (nothing auto-logs)
- The Add-Entry Form (generic anatomy)
- Income → Buckets Atomic Write (the 4-entry auto-split)
- Confirm Popup Flow (salary and recurring variants)
- Edit Flow (Detail → Edit → Save)
- Delete Flow (delete-confirm dialog → hard-delete from the store)
- Transfer Flow (paired ± entries between buckets)
- Leftover Redistribute (cycle-end Expense surplus redistribution)
- Add-Sub-Entity Overlays (category / payment method creation inline)

**How per-tab docs use this doc:**

Each per-tab doc references the section names here directly (e.g., "Add-Entry Flow — see `06-entry-and-confirm-flows.md §3`") and then documents only what differs for that tab: which fields appear, which data-access method is called, which `bucket_type` is written, which design components are used, and any tab-specific validation or edge cases.

**What belongs here vs in a tab doc:**

| Belongs here | Belongs in tab doc |
|---|---|
| Generic form anatomy (amount field, date picker, note field) | Tab-specific fields (category for Expense, investment_type for Investment) |
| Confirm popup composition | Which recurring_template spawns the popup |
| Atomic-write boundary rules | Exact entry fields written for that bucket_type |
| Reactive propagation chain | Tab-specific reactive-state locations |
| Validation catalog | Tab-specific validation (e.g., Piggy target > monthly contribution) |
| Transfer flow and allowed directions | Which transfer directions are available on that tab |

---

## 2. The Confirmation Principle

**Core Rule #1 from `docs/overview.md §Key Platform Rules`:** Nothing in Hundi auto-logs. Every income event, recurring expense, recurring investment, and piggy bank credit requires an explicit user action — tap **Confirm** or tap **Add**.

One documented exception: Piggy Bank "Direct cut after salary" trigger. When a piggy is created with `trigger_type = after_income_split`, the contribution fires automatically as part of the income confirmation event, without a separate popup. Consent was given once, intentionally, at piggy creation when the user selected this trigger. The contribution amount appears in the income split breakdown popup so the user sees it — no invisible deduction.

### The Confirmation Rule Applied

| Flow | How confirmation works |
|---|---|
| Recurring income (salary) | Popup on due date — user taps Confirm / Deny |
| Manual income addition | User fills form and taps "Add income" — single explicit action |
| Recurring expense | Popup on due date — user taps Confirm / Delete |
| Manual expense | User fills form and taps "Add expense" |
| Recurring investment (SIP) | Popup on due date — user taps Confirm / Delete |
| Manual investment | User fills form and taps "Add investment" |
| Piggy contribution (Custom date trigger) | Popup on trigger_day — user taps Accept / Deny |
| Piggy contribution (Direct cut) | Auto-fires with income confirmation — no separate popup. Shown in income popup breakdown. |
| Piggy contribution (Manual trigger) | User taps "Top up" on the piggy detail screen |

### Component

Confirmation popups use the shared confirm-card component. All confirm popups render on top of a `#000000CC` dim overlay covering the full screen behind the modal card.

---

## 3. Add-Entry Flow (Generic)

This flow covers adding a new manual entry to any bucket. It is the same structure across Income, Expense, Savings, and Investment — with tab-specific fields documented in each tab's own planning doc.

### 3.1 Entry Points

| Tab | Primary entry point |
|---|---|
| All tabs | Floating action button on Home → quick-add overlay |
| Expense tab | Action button on Expenses screen → full Add Expense form |
| Income tab | "+" button on Income screen app bar → Add Manual Income form |
| Savings tab | "+" or "New entry" → Add Savings form |
| Investment tab | "+" → Add Investment form |

All entry points open the same full-screen Add Entry form for their respective bucket type.

**Design reference:** the Income (Add Manual Income) and Expense (Add Manual Expense) screens. Both use the same structural pattern: app-bar component at top, then a vertical `form-body` frame, then a `cta-wrap` at bottom.

### 3.2 Form Anatomy (Generic)

Every Add Entry screen follows this layout:

```
┌────────────────────────────────────────┐
│  [← back]   New {bucket}        [Save] │  ← app-bar (back + title + optional save)
│                                        │    In Add flows: save button disabled
├────────────────────────────────────────┤
│                                        │
│  DESCRIPTION (optional)                │  ← single description text field
│  [____________________________]        │    Stores as `description` in bucket_entries.
│                                        │    Label varies by tab (e.g., "What did you spend?").
│                                        │    TITLE + NOTE are merged into this one field —
│                                        │    there is no separate persisted note field.
│                                        │
│  AMOUNT                                │  ← canonical amount field (prefixed text field)
│  ₹  [_________________________]        │    MUST be the real amount field — never an ad-hoc inset pill
│     [helper text — e.g., "What did    │    helper row enabled by default; disable
│      you spend?"]                      │    only when the helper copy would be redundant
│                                        │
│  [Tab-specific fields — see tab doc]  │  ← category selector, payment method, source type,
│                                        │    investment type, piggy goal name, etc.
│                                        │
│  DATE OF {ENTRY_TYPE}                  │  ← date-field component
│  [24 / 05 / 2026         [calendar]]  │
│                                        │
│  [ ] Mark as recurring                 │  ← recurring-row toggle (switch)
│                                        │
├────────────────────────────────────────┤
│  [    Add {bucket entry}    ]          │  ← primary CTA button
└────────────────────────────────────────┘
```

**Amount field — critical rule:** Editable amounts MUST use the real, full-width, labeled amount field (prefixed text field with helper row). Never use an ad-hoc inset pill that merely looks like a field. The helper row should be enabled with contextual hint copy; disable only when the hint would be redundant (e.g., in edit mode where the value is already populated).

**Recurring toggle row:** When the user enables "Mark as recurring", the form reveals additional fields:
- `scheduled_day` — day of month (1–28) this should recur
- The entry will create a `recurring_templates` row on save; future occurrences spawn confirmation popups

### 3.3 Client-Side Validation Rules

Validated before the primary CTA button becomes active. See also §14 — Validation Rules Catalog.

| Rule | Behavior |
|---|---|
| `amount > 0` | CTA disabled. Inline error under amount field: "Amount must be greater than ₹0." |
| Amount is numeric | CTA disabled. Keyboard is numeric; non-numeric input rejected at field level. |
| Date is not null | Date field pre-filled with today. User cannot clear it entirely. |
| `scheduled_day` range 1–28 | If recurring enabled: day must be 1–28. Show inline error if outside range. |
| Tab-specific required fields | e.g., Expense requires category — CTA disabled if not selected. See tab docs. |

### 3.4 Confirm Action & Write Sequence

When the user taps "Add {entry}":

1. **Validate** all fields client-side (§3.3). If invalid, surface errors and halt.
2. **Build the entry record:** Construct an entry object with all form fields. Key fields:
   - `bucketType`: enum value for this tab (e.g., `expense`)
   - `kind`: `spend` for expenses/investments/savings withdrawals; `allocation` for manual income
   - `amountPaise`: form amount × 100 (minor-units conversion)
   - `date`: user-selected date
   - `status`: `confirmed` (manual entries are immediately confirmed — no pending state)
   - `isRecurring`: false (manual entry; recurring toggle sets this + creates a template separately)
   - `description`: content of the single description field (nullable). There is no separate persisted note — the form's description input maps directly to this column.
   - Per-type nullable fields: `expenseCategory`, `paymentMethod`, `incomeSourceType`, `investmentType` — set only for matching bucket type
3. **Write to the store:** Call the data-access layer's "add entry" operation (a single-row insert).
4. **If recurring enabled:** Also create a `recurring_templates` row with `scheduledDay`, `defaultAmountPaise`, `description`, `bucketType`, `isActive = true`. These two writes are NOT in the same atomic transaction — template creation is a separate non-critical write. If the template insert fails, show a snackbar warning but do NOT roll back the entry.
5. **Dismiss form:** Pop the screen on success. No explicit refresh needed.
6. **Reactive update:** The store's change stream emits → the reactive bucket-balance value (parameterized by bucket type) recomputes → UI rebuilds the entry list and balance card automatically.
7. **Log:** structured log `entry_added` with `{bucket, amount}`.

**No transaction needed for single-entry writes.** The "add entry" operation is a single-row insert. The 4-entry atomic transaction is only needed for income auto-split (§5).

### 3.5 Form Dismissal & Navigation

- Back arrow or system back gesture: pop without saving. No "Discard changes?" confirm unless a non-empty amount was entered (to avoid accidental data loss). If amount > 0, show a "Discard?" alert dialog before popping.
- After successful save: pop. The tab screen's entry list rebuilds reactively via the store's change stream.

---

## 4. Confirm Popup Flow

This section covers the two modal popup patterns — Salary Confirm (income auto-split) and Recurring Confirm (single-entry). Both are triggered by the notification scheduler or by the user tapping a Pending entry in the Upcoming section.

### 4.1 Trigger Conditions

A confirm popup fires in two ways:

| Trigger | Mechanism |
|---|---|
| On due date | The notification scheduler fires a local notification at the scheduled time. When the user opens the app, it checks for `bucket_entries WHERE status = 'pending'` and shows the popup for each pending entry. |
| User taps Upcoming entry | The Upcoming section renders entries within 5 days of due date. Tapping opens the same confirm popup — allowing early confirmation before the due date. |
| On app open (any pending entry) | After bootstrap, if any `bucket_entries.status = 'pending'` exist, the confirm popup surfaces on the relevant screen's next visit. |

**Pending entries ARE the queue** (from `docs/planning/02-data-model.md §Design Decision 7`). There is no separate notification state table. The existence of a `status = 'pending'` row IS the pending state.

### 4.2 Salary Confirm Popup (Income — Auto-Split)

**Design reference:** the Income — Confirm Salary Popup screen.

Structure:
```
dim-overlay (#000000CC rectangle)
└── confirm-modal (raised card, cornerRadius: $r-lg, padding: $s5, gap: $s5, width: 320)
    ├── modal-header (row: title text + close/X icon)
    ├── payer-group (vertical stack: source label + payer name, gap: $s1)
    ├── amount field
    │     AMOUNT RECEIVED / ₹ prefix / editable amount
    │     Pre-filled with profile.monthly_expected_income (from recurring template)
    │     Helper: "Expected ₹85,000 · edit if different (leave deductions, bonuses)"
    │     helper row: disabled in confirm popup context (helper shown above as static copy)
    ├── split breakdown info card
    │     "Your income will auto split" + split amount preview per bucket
    └── actions row (justify: end, gap: $s3)
          [Deny]     [Confirm salary]
```

**On Confirm tap:**
1. Read `app_settings` for current split percentages (`expensesPct`, `investmentsPct`, `savingsPct`).
2. Generate a UUID for `transactionGroupId`.
3. Call the data-access "add auto-split" operation — writes 4 entries atomically (§5).
4. Delete the pending income entry (the `status = 'pending'` row that triggered this popup, if it was scheduler-spawned). Hard-delete via the "delete pending entry" operation.
5. Dismiss popup. The reactive chain updates all four bucket balance values simultaneously.
6. If any active piggy has `trigger_type = after_income_split`, fire piggy contribution popups sequentially (one per piggy, in `created_at` order).
7. Log `income_confirmed` with `{amount, transaction_group_id}`.

**On Deny tap:**
- If spawned from a recurring template (pending entry exists): hard-delete the pending entry via the "delete pending entry" operation.
- If opening early via Upcoming (no pending entry yet): simply dismiss popup — no write needed.
- Log `income_denied`.

### 4.3 Recurring Confirm Popup (Expense / Investment single-entry)

**Design reference:** the Expense — Confirm Recurring Popup screen.

Structure:
```
dim-overlay (#000000CC rectangle)
└── confirm-modal (raised card, cornerRadius: $r-lg, width: fill_container(320))
    ├── modal-header (row: entry title + close icon)
    ├── payer-group (payer name / label row)
    ├── amount field
    │     AMOUNT / ₹ prefix / editable
    │     Pre-filled with recurring_templates.default_amount_paise
    │     Helper: "Pre-filled with your usual amount · edit if it changed this month"
    ├── paid-with row (payment method selector — Expense only)
    └── actions row (justify: end, gap: $s3)
          [Delete]   [Confirm]
```

**On Confirm tap:**
1. Resolve the final amount (user may have edited the pre-filled value).
2. Call the "confirm pending entry" operation with the entry id and an optional amount override — sets `status = 'confirmed'` on the pending entry, optionally overriding the amount.
3. Dismiss popup.
4. The store's change stream emits → bucket balance value recomputes → entry list rebuilds.
5. Log `recurring_confirmed` with `{entry_id, bucket}`.

**On Delete tap (Deny):**
- Hard-delete the pending entry via the "delete pending entry" operation.
- The recurring template is NOT deleted — only this cycle's pending entry is removed. The template will spawn a new pending entry next cycle.
- Log `recurring_denied` with `{entry_id}`.

### 4.4 Pending State Visibility

Until the user acts:
- The pending entry appears on the relevant tab screen marked with a "Pending" status badge.
- If the user closes the popup without acting (taps outside), the popup dismisses but the pending entry stays visible in the list.
- Daily reminder notifications fire at a fixed time until the user acts. No auto-marking, no timeout.

---

## 5. Income → Buckets Atomic Write

**Core Rule #2 from `docs/overview.md §Key Platform Rules`:** Confirming income atomically writes 4 `bucket_entries` rows in a single transaction. The Expense bucket can go negative before income arrives — allowed and resolves correctly after confirmation.

### 5.1 The 4-Entry Auto-Split

**Operation:** the data-access layer's "add auto-split" operation (defined in `docs/planning/02-data-model.md §BucketRepository`, line 963).

**Inputs:**
```
addAutoSplit(
  incomeAmountPaise:     integer (minor units),
  transactionGroupId:    UUID generated before calling,
  date:                  datetime,
  description:           text | null,
  incomeSourceType:      'salary' | 'freelance' | 'rental' | 'other',
  expensesPct:           integer  (from app_settings.expenses_pct),
  investmentsPct:        integer  (from app_settings.investments_pct),
  savingsPct:            integer  (from app_settings.savings_pct),
  recurringTemplateId:   integer | null  (non-null if spawned from a salary template),
)
```

**Rounding rule:**
- `expensePaise = incomeAmountPaise × expensesPct ÷ 100` (integer division, rounds down)
- `investmentPaise = incomeAmountPaise × investmentsPct ÷ 100` (integer division, rounds down)
- `savingsPaise = incomeAmountPaise − expensePaise − investmentPaise` (absorbs the rounding remainder — always the last bucket calculated)

This guarantees the 4 entries always sum to exactly `incomeAmountPaise` with no paise lost to rounding.

**The 4 rows written atomically in one transaction:**

```
bucket_entries row 1 (Income bucket):
  bucket_type = 'income'
  kind        = 'allocation'
  amount_paise = +incomeAmountPaise     ← always positive
  transaction_group_id = tgId
  status      = 'confirmed'
  is_recurring = true (if from template) | false (if manual)
  recurring_template_id = templateId (nullable)
  income_source_type = sourceType
  description = e.g., "Salary from Gradscaler"

bucket_entries row 2 (Expense bucket):
  bucket_type = 'expense'
  kind        = 'allocation'
  amount_paise = +expensePaise
  transaction_group_id = tgId
  status      = 'confirmed'
  is_recurring = same as income row

bucket_entries row 3 (Investment bucket):
  bucket_type = 'investment'
  kind        = 'allocation'
  amount_paise = +investmentPaise
  transaction_group_id = tgId
  status      = 'confirmed'

bucket_entries row 4 (Savings bucket):
  bucket_type = 'savings'
  kind        = 'allocation'
  amount_paise = +savingsPaise
  transaction_group_id = tgId
  status      = 'confirmed'
```

All 4 rows share the same `transaction_group_id`. Any query on `WHERE transaction_group_id = tgId` always returns exactly 4 rows.

**Atomicity guarantee:** A single atomic transaction wraps all 4 inserts. If any insert fails (e.g., a store constraint violation), all 4 are rolled back. The UI never sees a partial auto-split.

**Negative Expense bucket:** If the user logged expenses before confirming income, the Expense bucket balance is negative. This is expected and correct. After the auto-split writes the `+expensePaise` allocation entry, the balance resolves correctly. The app NEVER blocks expense logging due to a negative balance.

### 5.2 Reactive State Chain After Income Confirmation

The auto-split writes to `bucket_entries`. This triggers one store-change emission, which fans out to four reactive recomputes simultaneously:

```
addAutoSplit() writes 4 rows to bucket_entries
    │
    ▼ (store change stream emits)
    ├── bucket-balance value (income)     recomputes
    ├── bucket-balance value (expense)    recomputes
    ├── bucket-balance value (investment) recomputes
    └── bucket-balance value (savings)    recomputes
            │
            ▼ (reactive layer notifies watchers)
    home screen state         rebuilds (hero available-to-spend updates)
    home dashboard            rebuilds (all bucket summaries)
    expense entries list      rebuilds (entry list now has allocation row)
    income entries list       rebuilds
    investment entries list   rebuilds
    savings entries list      rebuilds
    active-piggies total      rebuilds (piggy footnote on Expense card)
```

No explicit refresh calls anywhere. Screens rebuild reactively by observing these derived values.

---

## 6. Edit Flow (Generic)

The Edit flow applies to Expense, Savings, and Investment entries (and manually-added Income — see §15 Resolved Questions). It follows a Detail → Edit → Save sequence.

### 6.1 Detail View (Read-Only)

**Design reference:** the Expense — Detail (View) · Centered Minimal screen.

Structure:
```
app-bar ("Expense" title, back arrow only — no actions)
body (vertical, fill_container, gap: $s5, padding: $s5)
  ├── hero section (amount large, centered)
  │     amount display (large text, semantic color)
  │     kind badge (allocation / spend / transfer pill)
  ├── pill-row (category + payment method chips)
  ├── detail divider row (date, description)
  └── detail-list (label-value rows for all entry fields)
```

**Edit entry point:** The Detail screen shows an "Edit" action — either a top-right icon button on the app bar or an "Edit" option in an overflow menu. Tapping opens the Edit screen for this entry.

### 6.2 Edit Screen

**Design reference:** the Expense — Edit (from View) screen.

The Edit screen is identical in structure to the Add screen (same app-bar component, same amount field, same field set) with two differences:
- App-bar title: "Edit {bucket}" (not "New {bucket}")
- App-bar Save button is ENABLED and labeled "Save" — the primary commit action
- All fields are pre-populated with the existing entry values
- The "Add {entry}" CTA at the bottom is replaced by a "Delete {entry}" ghost (danger) button for in-form destructive access

**Fields editable (manual spend/buy/withdrawal entries):** amount, description/title, category, payment method, date, note.

**Exception — allocation (split-received) entries:** Entries with `kind = 'allocation'` written by the income auto-split have a **READ-ONLY amount**. The user cannot edit the amount from the Expense, Investment, or Savings Edit screens. The 4 entries in the `transaction_group_id` group must always satisfy `income = expense + investment + savings`; editing one child amount directly would corrupt that invariant. The ONLY way to change a split-received amount is to edit the source income entry (see `07-income.md §8`), which atomically re-computes all 3 sibling amounts. On the Edit screen for an allocation entry, show an info banner: "This amount is set by your income split. To change it, edit the income entry." The amount field is disabled. Only date and description remain editable on allocation entries.

**Fields NOT editable (structural):** `bucket_type`, `kind`, `transaction_group_id`, `transfer_id`. These are structural — editing them would corrupt the invariant chain.

**Recurring entries on Edit:** If the entry was spawned from a recurring template (`is_recurring = true`), show an informational inline banner: "This is a recurring entry. Editing affects only this occurrence — your recurring schedule is unchanged." The template's `default_amount_paise` is NOT updated when the user edits a spawned entry.

### 6.3 Save — Write Sequence

1. Validate all fields (same rules as Add — see §3.3 and §14).
2. Build an updated entry record with only the changed fields (the data-access layer should support partial updates — apply only present fields, leave absent fields unchanged).
3. Call the "update entry" operation with the entry id and the updated fields.
4. Pop the Edit screen. The store's change stream emits → entry list rebuilds.
5. Log `entry_updated` with `{id, bucket}`.

**No multi-entry cascade on edit.** Editing a single entry does not update paired entries (e.g., editing one side of a transfer pair does NOT update the other side). If the user needs to edit a transfer, they delete and re-create. This is a deliberate simplification to avoid complex cascade logic in Phase 1.

---

## 7. Delete Flow (Generic)

### 7.1 Delete Entry Points

- From Detail View: overflow menu or "Delete" danger button
- From Edit screen: "Delete {bucket entry}" danger button at bottom of form

### 7.2 Delete Confirm Dialog

**Design reference:** the Expense — Delete Confirm Popup, using the shared confirm-delete dialog component.

Structure:
```
dim-overlay (#000000B3 rectangle — slightly lighter than add/confirm overlay)
└── confirm-delete dialog (width: 320, x: 20)
      title: "Delete this {bucket entry}?"
      body:  "{entry label} (₹{amount}) will be permanently removed.
              Your {bucket} bucket will be recalibrated — ₹{amount} returns
              to available. This can't be undone."
      actions:
        [Cancel]   [Delete]   (danger button)
```

The body copy is dynamic — constructed with the entry's label and amount. The recalibration copy only applies to expense/savings/investment entries where the balance will change. For income entries, the copy notes that all 4 group entries will be removed (see §7.3 Income exception below).

### 7.3 Delete Sequence

1. User taps **Delete** in the confirm dialog.
2. Call the "delete entry" operation with the entry id. Hard-delete (no soft-delete — see `docs/planning/02-data-model.md §Design Decision 4`).
3. Pop the confirm dialog. Pop the Detail or Edit screen.
4. The store's change stream emits → bucket balance recomputes → entry list rebuilds (entry is gone).
5. Log `entry_deleted` with `{id, bucket, amount}`.

**Income delete — cascade exception:** Deleting an income entry uses the "delete auto-split group" operation (by `transaction_group_id`) instead of the single "delete entry" operation. This atomically removes all 4 entries sharing that `transaction_group_id` in a single transaction. This is a deliberate divergence from the "no cascading deletes" store invariant: the 4 entries form an atomic unit, and removing only the income row would leave orphaned allocation entries that no longer have a matching income event. See `07-income.md §9` for the full delete sequence and the Income — Delete Confirm Popup spec.

**No cascade delete for non-income entries.** Deleting an Expense, Investment, or Savings allocation entry (split-received `kind=allocation`) from those tabs' entry lists removes only that single entry — the other 3 entries in the `transaction_group_id` group remain. The bucket balances recompute correctly. The user may see an imbalance in the remaining group if they delete individual sibling entries — the confirmation dialog for sibling allocation deletes should note: "This entry is part of a salary auto-split. Deleting it affects only the {bucket} bucket — your Income, Expense, and Investment records are unchanged." This is the `docs/planning/02-data-model.md §DB Invariants` "No cascading deletes" rule applied to non-income entries.

**Transfer pair deletes:** If the user deletes one side of a paired transfer (identified by `transfer_id`), the orphaned other-side entry remains in the store. The app layer should warn the user if deleting a transfer entry will leave an orphan: "This is a transfer entry. Deleting it will leave the paired entry in {destination bucket}. Delete both?" Show a two-option dialog. Implementation detail per tab doc.

---

## 8. Transfer Flow (Generic)

Transfers move money between buckets using paired ± entries sharing a `transfer_id`. Every transfer is user-initiated (except the piggy "Direct cut" trigger, which is automatic but still an explicit user intent established at piggy creation).

### 8.1 Allowed Transfer Directions

From `docs/overview.md §Inter-Bucket Transfers`:

| From | To | Use case |
|---|---|---|
| Expense | Piggy Bank | Monthly auto-credit or manual top-up |
| Piggy Bank | Expense | Partial withdrawal or full redeem |
| Expense | Savings | Leftover Redistribute at cycle end |
| Expense | Investment | Leftover Redistribute at cycle end |
| Savings | Expense | Planned move — converting savings to spendable money |
| Investment | Expense | Rare — moving uninvested cash back to spendable |

Transfers between non-Expense main buckets (e.g., Savings ↔ Investment directly) are not supported in the designed screens and not documented in `overview.md`. Treat as out of scope for Phase 1.

### 8.2 New Transfer Screen Anatomy

**Design references:** the Expense — New Transfer (Expense → Savings example, "Transfer ₹5,000 to Savings"), Savings — New Transfer (Savings → Expense), and Investment — New Transfer (Investment → Expense) screens.

All three share the same structural pattern:

```
app-bar ("New transfer" title, back arrow, no save button)
form-body (vertical, gap: $s4, padding: [$s2, $s5, $s5, $s5])
  ├── from-card (raised, $r-md, $bg-elevated, padding: $s4, gap: $s3)
  │     "FROM" label + bucket name + current balance
  ├── amount field (AMOUNT TO TRANSFER / ₹ prefix)
  │     helper row disabled (context is clear from from-card)
  ├── to-group (vertical, gap: $s2)
  │     "TO" label + destination bucket selector (dropdown or pre-selected chips)
  ├── impact-banner (raised, $r-md, $bg-elevated, padding: $s4, gap: $s3)
  │     Live preview of balances after the transfer
  │     e.g., "Expense: ₹24,000 → ₹19,000 · Savings: ₹4,000 → ₹9,000"
  └── note field (NOTE (OPTIONAL), height: 120)
        placeholder: contextual (e.g., "Month-end leftover — moving to savings cushion")
cta-wrap (vertical, padding: [$s2, $s5, $s5, $s5])
  └── primary CTA — "Transfer ₹{amount} to {destination}"
        CTA label is dynamically built from the form state
        Disabled until amount > 0 and destination is selected
```

### 8.3 Transfer Validation

| Rule | Behavior |
|---|---|
| `amount > 0` | CTA disabled |
| `amount ≤ source bucket balance` | Warn with inline banner: "Transfer exceeds your {bucket} balance of ₹{balance}. Proceeding will put {bucket} in the negative." Allow user to proceed — negative balances are valid in Hundi. |
| Destination selected | CTA disabled if no destination chosen |

### 8.4 Write Sequence (Atomic Paired ± Entries)

1. Validate (see §8.3).
2. Generate a UUID for `transferId`.
3. Call the "add transfer" operation:
   ```
   addTransfer(
     fromBucket:      bucket type,
     toBucket:        bucket type,
     amountPaise:     integer (minor units),
     transferId:      UUID,
     date:            datetime,
     description:     text | null,
     fromPiggyBankId: integer | null,  (non-null if fromBucket = piggy)
     toPiggyBankId:   integer | null,  (non-null if toBucket = piggy)
   )
   ```
   This writes 2 entries atomically in one transaction:
   - `−amountPaise` on `fromBucket` (kind=transfer, transfer_id=tId)
   - `+amountPaise` on `toBucket` (kind=transfer, transfer_id=tId)
4. Pop the New Transfer screen.
5. The store's change stream emits → both affected bucket balance values recompute → all watching screens rebuild.
6. Log `transfer_created` with `{from, to, amount}`.

**Allocated shift on main-bucket transfers:** The "watch allocated" query on each bucket includes main-bucket transfer entries in the Allocated sum (see `docs/planning/02-data-model.md §BucketEntriesDao`, `watchAllocated()` query, line 793). So after a Savings→Expense transfer: Expense Allocated increases, Savings Allocated decreases. The invariant `Σ Allocated = Σ confirmed income` is preserved.

**Piggy transfers do NOT shift Allocated.** The "watch allocated" query excludes transfer entries where any entry in the same `transfer_id` group has a non-null `piggy_bank_id`. This is a subquery condition in the allocated query.

---

## 9. Leftover Redistribute (Cycle-End)

From `docs/overview.md §Calendar Month Boundary & Leftover Redistribute Flow`.

### 9.1 Trigger

| Scenario | Popup fires |
|---|---|
| `profile.salary_day` is set | Day BEFORE the next expected salary date |
| `profile.salary_day` is null | Last day of the calendar month |

The popup fires **only if** the Expense bucket balance is positive at trigger time. If Expense balance ≤ 0, no popup.

Triggered by the notification scheduler scheduling a local notification. On app open, the presence of the trigger condition shows the Leftover Redistribute screen.

### 9.2 Leftover Redistribute Screen Anatomy

**Design reference:** the Expense — Leftover Redistribute (Cycle-End Action) screen.

```
app-bar ("Redistribute leftover", back arrow disabled)
form-body (vertical, gap: $s4, padding: [$s2, $s5, $s5, $s5])
  ├── hero-saved
  │     "You saved ₹{balance} this cycle"
  │     ₹{balance} displayed large
  │     subtitle: "Underspent your Expense budget. Move it before your {salary_day}
  │                salary — or keep it for next month."
  │     cancel icon (disabled in default state)
  ├── "DISTRIBUTE TO" label
  ├── dest-Savings card (raised)
  │     "Savings" label + current balance + amount input field
  │     Amount defaults to 0. User types how much to move.
  ├── dest-Investment card (raised)
  │     Same structure as dest-Savings
  ├── "How about some in Piggy?" label (shown only if active piggies exist)
  ├── dest-{PiggyName} card(s) — one per active piggy bank (raised)
  │     Piggy goal name + current balance + amount input
  └── summary-card (raised)
        Live total: "Moving ₹{totalRedistributed} · Keeping ₹{balanceMinusTotal} in Expense"
cta-wrap (vertical, gap: $s2, padding: [$s2, $s5, $s5, $s5])
  ├── primary CTA — "Redistribute ₹{totalRedistributed}"
  │     Disabled if totalRedistributed = 0
  └── ghost button — "Keep all in Expense"
```

### 9.3 Partial Distribution Rule

The user does not have to redistribute the full balance. Each destination input can be any value ≥ 0. The amounts across all destinations must collectively not exceed the Expense balance:

```
totalRedistributed = savingsAmount + investmentAmount + sum(piggyAmounts)
totalRedistributed ≤ Expense.balance  (validation — CTA shows warning if exceeded)
remaining = Expense.balance − totalRedistributed  (stays in Expense naturally)
```

### 9.4 Write Sequence

For each destination where the user entered an amount > 0, call the "add transfer" operation once. Each destination is its own transfer pair:

```
// For Savings destination (example):
addTransfer(
  fromBucket   = expense,
  toBucket     = savings,
  amountPaise  = savingsAmountPaise,
  transferId   = newUuid(),
  date         = now,
  description  = 'Leftover redistribute — Month-end',
)

// For Investment destination:
addTransfer(
  fromBucket   = expense,
  toBucket     = investment,
  amountPaise  = investmentAmountPaise,
  transferId   = newUuid(),
  date         = now,
  description  = 'Leftover redistribute — Month-end',
)

// For each Piggy destination:
addTransfer(
  fromBucket    = expense,
  toBucket      = piggy,
  amountPaise   = piggyAmountPaise,
  transferId    = newUuid(),
  date          = now,
  toPiggyBankId = piggy.id,
  description   = 'Leftover redistribute → {piggy.name}',
)
```

Each destination pair is its own `transferId`. Multiple destinations create multiple pairs.

**Note on Allocated:** Transfer entries are `kind=transfer`. On Savings and Investment, they do NOT increment `Allocated` (they are not `kind=allocation`). They increment `Remaining` only. So: after a leftover redistribute of ₹5k to Savings, the Savings card shows `Allocated ₹X (unchanged), Remaining ₹X+5k`. This is correct — the money came from Expense's surplus, not from a new income split event.

**On "Keep all in Expense" tap:** Dismiss the screen without any writes.

---

## 10. Add-Sub-Entity Overlays

When the user needs a category, payment method, or similar sub-entity that does not yet exist, they can create it inline without leaving the entry form.

### 10.1 Add Category Overlay

**Design reference:** the Expense — Add Category (overlay state) screen.

Trigger: User taps "+ New category" inside the category selector on the Add/Edit Expense form. A bottom sheet slides up over the form.

```
dim-overlay (#000000CC — same parent frame, overlay state)
Add Category Bottom Sheet (cornerRadius: [$r-lg, $r-lg, 0, 0], absolute positioned at y: 244)
  ├── handle-wrap (drag handle — pill-shaped divider)
  ├── header (vertical, gap: $s1)
  │     title: "Add a category"
  │     subtitle: "It will be added to your category list"
  ├── name field (CATEGORY NAME, placeholder: "Subscriptions")
  ├── icon-section (vertical, gap: $s3)
  │     "PICK AN ICON" label + Material Symbols Rounded icon grid
  ├── helper-banner ($tint-accent fill, $r-md, padding: [$s3, $s4])
  │     Informational note about the category being reusable
  └── actions row (gap: $s2)
        [Cancel]   [Add category]
```

**Data model:** Custom categories are stored as plain string values in `bucket_entries.expense_category`. There is no `custom_categories` table in Phase 1 (see `docs/planning/02-data-model.md §Design Decision 8`). The new category string is held in on-device key-value preferences as a serialized list of user-added category strings, merged with the preset list (the categories constant) when the category selector populates.

If a `custom_categories` table is needed (Phase 2), it is added via a numbered store migration.

### 10.2 Add Payment Method Overlay

**Design reference:** the Expense — Add Payment Method (overlay state) screen.

Structure is identical to Add Category, with label differences:
- Title: "Add a payment method"
- Name field label: "METHOD NAME", placeholder: "Forex card"
- Icon section: payment/card icon grid

**Data model:** Same pattern as categories — user-added payment methods stored in on-device key-value preferences as a serialized list merged with the payment-methods preset constant.

### 10.3 Similar Overlays in Other Tabs

By convention, any "Add new {sub-entity}" flow follows the same bottom-sheet overlay pattern (dim + slide-up sheet, name field, icon picker, helper banner, Cancel/Add actions). Specific sub-entities per tab:

| Tab | Sub-entity | Overlay pattern |
|---|---|---|
| Expense | Category | Add Category overlay |
| Expense | Payment method | Add Payment Method overlay |
| Investment | Investment type | Add Buy Type overlay |
| Income | Income source | Add Category overlay variant |

---

## 11. Shared Components Reference

All component IDs reference the design file `design/hundi_design.pen`. The conceptual component roles below are mirrored 1:1 by the implementation's shared component layer (per the approved Phase 1 module layout in `docs/planning/01-phase1-architecture.md §7`).

| Purpose | Shared component (conceptual role) | Design component ID |
|---|---|---|
| Full-screen app bar (back + title + optional action) | App-bar component | `oAHEc` (app-bar with back + title + save/actions) |
| Simple back-only app bar (Detail view) | App-bar component (back-only mode) | `UCeal` (back arrow + title label) |
| Editable amount field with ₹ prefix and helper | Amount field (wraps the base text field) | `jZS05` (textfield-prefix — full-width, labeled) |
| Text input field with label (description/name/etc.) | Base labeled text field | `hTB8b` (textfield with LABEL / placeholder) |
| Date picker row with calendar icon | Date picker | `cx8NX` (DATE OF {TYPE} row) |
| Primary CTA button (full-width) | Primary button | `u9o94Q` (primary CTA ref) |
| Ghost / secondary button | Ghost button | `mO5C5` (ghost button ref) |
| Danger delete button | Danger button | `mmDPy` (delete danger ref) |
| Delete confirm dialog | Confirmation dialog (delete variant) | `rDio8` (dialog-confirm-delete) |
| Split breakdown info card (income popup) | Confirmation popup inner card | `K1n91` (income auto-split info card) |
| Leftover hero saved card | Celebration / hero-saved card | `UrRl4` (leftover hero-saved ref) |
| Overline / section label text | Section-label text style | `msd0v` (section label ref) |
| Entry row in list | Entry row | `ezfaq` (entry-row-default) |
| Pending status badge | Status badge | (inline chip — see tab docs) |

---

## 12. Write Patterns & Atomicity

**Rule:** Any operation that writes more than one `bucket_entries` row MUST use a single atomic transaction. Single-entry writes do not require a transaction.

### 12.1 When to Use Transactions

| Operation | Transaction? | Operation name |
|---|---|---|
| Single manual entry add | No | `addEntry()` |
| Single entry update | No | `updateEntry()` |
| Single entry delete | No | `deleteEntry()` |
| Confirm pending entry (status → confirmed) | No | `confirmPendingEntry()` |
| Income auto-split (4 entries) | YES — always | `addAutoSplit()` |
| Inter-bucket transfer (2 entries) | YES — always | `addTransfer()` |
| Piggy credit (2 entries: Expense − + Piggy +) | YES — always | `addPiggyCredit()` |
| Piggy partial withdrawal (2 entries: Piggy − + Expense +) | YES — always | `addPiggyPartialWithdrawal()` |
| Piggy redeem (1 entry: Expense + AND piggy archive) | YES — Expense + entry + piggy_banks status update | `redeemPiggy()` |
| Leftover Redistribute (N×2 entries per destination) | Each transfer pair is its own transaction — called sequentially | `addTransfer()` per pair |

### 12.2 Cycle-ID / Transaction-Group-ID Invariants

`transaction_group_id` (from `docs/planning/02-data-model.md §bucket_entries` column spec, line 303):
- Set on all 4 entries of an income auto-split group — shared UUID
- NULL on all other entries (manual, recurring confirmations, transfers)
- Query: `SELECT * FROM bucket_entries WHERE transaction_group_id = ?` always returns exactly 4 rows for any non-null tgId

`transfer_id`:
- Set on BOTH entries of every inter-bucket transfer pair — shared UUID
- NULL on all non-transfer entries
- Query: `SELECT * FROM bucket_entries WHERE transfer_id = ?` always returns exactly 2 rows for any non-null tId

### 12.3 Amount Storage

All amounts stored as integer **minor units** (paise; ₹1 = 100 paise). `amount_paise` is a 64-bit integer column (no overflow risk for lifetime totals). Display layer: `amountPaise / 100` for rupees display, via a small formatting helper that converts minor units → display strings. Integer money avoids float rounding errors — never store decimal rupees. See `docs/planning/02-data-model.md §Design Decision 1`.

### 12.4 Idempotency

Hundi does not implement idempotency keys for writes. In Phase 1 (offline-only), network retries are not a concern. If the user somehow triggers a double-tap on a CTA:
- For Add: two identical entries will be created. Guard at the UI level by disabling the CTA button immediately on first tap (set an `isLoading` flag via local UI state).
- For Delete: a second delete on a non-existent id will throw a store error — caught in the state layer and shown as a snackbar. Not a user-visible problem since the entry is already gone.

---

## 13. Reactive State Propagation

From `docs/tech-overview.md §Reactive State Chain`.

### 13.1 Derived-State Hierarchy

Every write to `bucket_entries` propagates up through this chain automatically. Each level is a set of reactive (observable) derived values that re-emit when their source changes:

```
Level 0 — Platform primitives
  database handle          core/database
  key-value preferences    core/preferences

Level 1 — Bootstrap / Settings
  profile                  core/profile
  app settings             core/preferences

Level 2 — Bucket balance engine (one reactive value per BucketType, parameterized by bucket type)
  bucket-balance value(BucketType)    — SUM(amount_paise) WHERE bucket_type=? AND status='confirmed'
  bucket-allocated value(BucketType)  — allocation + main-bucket transfer entries only
  bucket-spent value(BucketType)      — ABS(SUM) WHERE kind='spend' AND amount_paise < 0
  active-piggies-total value           — SUM across all active piggy buckets

Level 3 — Feature/composite derived values (computed from Level 2)
  home dashboard      — composes all 4 bucket balance + allocated + spent values
  income entries      — watchEntries(income)
  expense entries     — watchEntries(expense)
  savings entries     — watchEntries(savings)
  investment entries  — watchEntries(investment)
  upcoming events     — derived from recurring_templates stream
  home screen state   — derived from bucket-allocated + bucket-balance
```

### 13.2 How One Write Updates Every Screen

A single "add entry" call on the data-access layer:

1. The store inserts one row into `bucket_entries`.
2. The store's "watch all / watch entries" change stream emits (it watches the entire `bucket_entries` table).
3. The bucket-balance value (for that type) recomputes (it observes a balance stream filtered by `bucket_type`).
4. The reactive layer propagates: every derived value that observes the bucket-balance value recomputes too.
5. UI elements observe these derived values — only the elements whose observed value actually changed re-render.

No explicit invalidate calls, no explicit refreshes. The reactive chain (store change streams → derived observable values) is the entire architecture rationale.

### 13.3 Derived-Value Locations

| Derived value | Conceptual location |
|---|---|
| bucket-balance value | shared data-access layer (bucket state) |
| bucket-allocated value | shared data-access layer (bucket state) |
| bucket-spent value | shared data-access layer (bucket state) |
| active-piggies-total value | shared piggy state |
| Feature values (income, expense, etc.) | each feature module's state (income, expense, …) |
| home screen state | home feature module's state |

---

## 14. Validation Rules Catalog

All validation enforced client-side before any write. Store-level constraints are a safety net, not the primary enforcement layer.

| Field | Rule | Error copy |
|---|---|---|
| `amount_paise` | Must be > 0 | "Amount must be greater than ₹0." |
| `amount_paise` | Must be a valid number (no non-numeric characters) | Keyboard is numeric; field rejects non-numeric at input |
| Split percentages | `expenses_pct + investments_pct + savings_pct = 100` | Shown under split setter: "Percentages must add up to 100%" |
| All percentages | Each ≥ 0 | No bucket can have a negative percentage |
| `date` | Cannot be null | Date field pre-fills with today; cannot be cleared |
| `date` (backdating) | Any past date allowed — no lower bound | No validation error for past dates |
| `scheduled_day` (recurring) | Must be 1–28 | "Day must be between 1 and 28 (no 29/30/31 — avoids February ambiguity)." |
| `expense_category` | Required for expense entries | Tap with none → red "Pick …" under the group; CTA stays tappable (F-52) |
| `payment_method` | Required for expense entries | Tap with none → red "Pick …" under the group; CTA stays tappable (F-52) |
| `income_source_type` | Required for income entries | Tap with none → red "Pick …" under the group; CTA stays tappable (F-52) |
| `investment_type` | Required for investment entries | Tap with none → red "Pick …" under the group; CTA stays tappable (F-52) |
| Transfer amount | Must be > 0 | Same as amount rule |
| Transfer amount vs balance | Warn if `amount > source balance` (allowed, not blocked) | Inline warning banner: "This exceeds your {bucket} balance of ₹{balance}." |
| Piggy `goal_amount_paise` | Must be > 0 | "Goal amount must be greater than ₹0." |
| Piggy `monthly_amount_paise` | Must be > 0 | "Monthly contribution must be greater than ₹0." |
| Piggy `trigger_day` | If `trigger_type = specific_date`: must be 1–28 | "Please choose a day between 1 and 28." |
| Leftover redistribute total | `totalRedistributed ≤ Expense.balance` | Warning in summary-card: "You're redistributing more than your Expense balance." CTA warns but does not block (negative balance is valid). |

---

## 15. Resolved Questions

### Income Detail / Edit / Delete Asymmetry — RESOLVED

**Resolution:** Income now has a complete trio of designed screens in `design/hundi_design.pen`:
- Income — Detail (View)
- Income — Edit (from View)
- Income — Delete Confirm Popup

All three are fully specified in `07-income.md §3 (Screens 10–12)`, `§8`, and `§9`. The key product decisions that resolved the open questions:

1. **Income entries are editable and deletable.** Full trio of screens designed and documented.

2. **Editing the income amount re-splits all 4 linked entries atomically** (LOCKED DECISION). The 3 split-received `allocation` entries in Expense, Investment, and Savings are recomputed by the CURRENT split percentages and updated in a single atomic transaction. Only the income entry's amount drives the recompute — see `07-income.md §8`.

3. **Deleting an income entry cascades to all 4 group entries** (LOCKED DECISION). The "delete auto-split group" operation (by `transaction_group_id`) removes all 4 entries atomically. This is an intentional exception to the "no cascading deletes" store invariant because orphaned allocation entries with no matching income event are not useful. See §7.3 above and `07-income.md §9`.

4. **Split-received amounts (Expense / Investment / Savings allocation entries) are READ-ONLY.** The user cannot edit these amounts from those buckets' Edit screens. The only change path is editing the source income entry. See `06 §6.2 (allocation exception)`, `07-income.md §8`, `08-expense.md §7`, `09-savings.md §6`, `10-investment.md §7`.

---

## Related Docs

| Document | What it covers relative to this doc |
|---|---|
| [`docs/overview.md`](../overview.md) | Product rules — Confirmation Principle (§Key Platform Rules), Bucket Model, Allowed Transfers, Piggy Bank flows, Leftover Redistribute |
| [`docs/tech-overview.md`](../tech-overview.md) | Reactive state chain (§Reactive State Chain), data-access method signatures (§Database Design), ADR-005 (polymorphic table) |
| [`docs/planning/01-phase1-architecture.md`](01-phase1-architecture.md) | State conventions, async/error patterns, component naming, module layout |
| [`docs/planning/02-data-model.md`](02-data-model.md) | All 5 entities with column specs, data-access method signatures (BucketEntriesDao, PiggyBankDao, RecurringTemplateDao), repository interface, store invariants, canonical query patterns |
| [`docs/planning/03-onboarding-flow.md`](03-onboarding-flow.md) | addAutoSplit() called at onboarding completion (§Summary) |
| [`docs/planning/04-home-screen.md`](04-home-screen.md) | bucket-balance / bucket-allocated / bucket-spent values — how Home reads these shared derived values |
| `design/hundi_design.pen` | All designed screens referenced throughout this doc by design frame IDs |

---

*Created: 2026-05-31*
