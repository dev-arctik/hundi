# docs/planning/07-income.md
# Income tab implementation guide (stack-agnostic) — all 13 screens (9 existing + 3 designed + 1 recurring),
# state machine, salary-cycle logic, 4-entry atomic write, Edit/Delete parity, reactive state tree,
# and data-store reads/writes. References 06-entry-and-confirm-flows.md for shared mechanics;
# documents only what is Income-specific. Describes logic/rules/data concepts, not any one framework.

**Type:** Implementation Guide
**Status:** Approved — Ready for Implementation
**Created:** 2026-05-31
**Author:** Devansh Raj

---

## 1. Overview & Relationship to Doc 06

The Income tab is Hundi's source event — every money flow in the app originates here. Confirming income is what atomically fills the three bucket balances (Expense, Investment, Savings). Unlike every other tab, the Income tab does NOT show an Allocated / Spent / Remaining triple — those concepts don't apply. Income is a one-way totalizer: it only receives `+entries` (kind=allocation) and the auto-split is recorded as `+entries` on the other three buckets. The Income screen shows total earned and a chronological entry list.

### What belongs in this doc vs. doc 06

| Topic | Where documented |
|---|---|
| Confirmation principle (nothing auto-logs) | `06 §2` — cite only |
| Add-entry form anatomy (amount field, date picker, note field) | `06 §3.2` — cite only; Income-specific fields documented in §6 here |
| Salary confirm popup component composition | `06 §4.2` — cite only; Income-specific copy/fields here |
| Income → Buckets atomic write (addAutoSplit) | `06 §5` — cite only; edit-resplit behavior NEW here (§8) |
| Edit flow sequence (Detail → Edit → Save) | `06 §6` — cite only; Income diverges on atomic group rewrite — see §8 |
| Delete flow (confirm dialog → hard delete) | `06 §7` — cite only; Income diverges on cascade-delete — see §9 |
| Add-sub-entity overlays (category creation inline) | `06 §10` — cite only; Income-specific instance in §11 |
| Kit component IDs | `06 §11` — primary reference; additions listed in §12 below |
| Data-store write patterns and atomicity rules | `06 §12` — cite only |
| Reactive propagation chain | `06 §13` — cite only |
| Shared validation rules catalog | `06 §14` — cite only |
| Income bucket state machine | **This doc — §4** |
| Salary-cycle / salary_day detection logic | **This doc — §5** |
| Confirm Salary Popup (Income-specific) | **This doc — §5.2** |
| Add Manual Income (Income-specific fields) | **This doc — §6** |
| Edit Split screen | **This doc — §7** |
| Edit Income (NEW — atomic group rewrite) | **This doc — §8** |
| Delete Income (NEW — cascade-delete group) | **This doc — §9** |
| Income Detail screen (NEW) | **This doc — §10** |
| Income categories (source types) | **This doc — §11** |
| State & module map | **This doc — §12** |
| Validation & edge cases | **This doc — §13** |
| Open questions | **This doc — §14** |
| Edit Recurring form (`se1D6`) | **This doc — §15** |

### Core rules that apply to the Income tab

All from `docs/overview.md §Key Platform Rules` and `CLAUDE.md §Core Rules`:

1. **Income fills buckets atomically** — confirming income (salary or manual) writes 4 linked entries sharing a `transaction_group_id` via the data-access layer's `addAutoSplit()` operation. See `06 §5`.
2. **Nothing auto-logs** — every income event (recurring or manual) requires explicit user action. See `06 §2`.
3. **Expense bucket can go negative before income** — the Income tab never blocks or gates expense logging. Income arriving simply resolves the negative balance.
4. **Income is a totalizer, not a balance sheet** — there are no Allocated / Spent / Remaining card numbers on this screen. The hero shows total earned and current-month earned.
5. **Edit amount = re-split all 4 linked rows** (LOCKED DECISION) — editing the income amount atomically rewrites the 3 split-receiving entries by the current split percentages. See §8.
6. **Delete income = remove all 4 rows** (LOCKED DECISION) — deleting an income entry cascades to remove all 4 entries sharing the same `transaction_group_id` atomically. See §9.
7. **income_source_type is required** on every income entry — an incomplete submit shows a red "Pick …" reason under the group (the CTA stays tappable — F-52).

---

## 2. Screen Inventory

| # | Frame ID | Screen Name | State Represented | New? |
|---|---|---|---|---|
| 1 | `NEueh` | Empty Screen | No income ever confirmed; no entries | Existing |
| 2 | `DhA8r` | Empty Screen: Salary Pending | No income confirmed yet; salary expected in N days (recurring template exists) | Existing |
| 3 | `kkjwX` | Active (with entries) | At least one confirmed income entry exists; no pending action | Existing |
| 4 | `Grbzm` | Edit Split | User is adjusting the three bucket percentages | Existing |
| 5 | `WaUoq` | Action Needed (Salary Due Today) | Salary is due today; existing confirmed entries shown; bell badge = 1 | Existing |
| 6 | `yoglO` | Action Needed (Day 1, Salary Due Today) | Salary is due today but no prior entries yet (day 1 of app with salary day set) | Existing |
| 7 | `Sg5xn` | Confirm Salary Popup | Modal overlay — pending salary entry awaiting confirmation | Existing |
| 8 | `dADrZ` | Add Manual Income | Full-screen form for adding a non-salary income entry | Existing |
| 9 | `ApSaa` | Add Category (overlay state) | Bottom-sheet overlay for creating a new income source category | Existing |
| 10 | `sfcTj` | Income — Detail (View) | Read-only view of a single confirmed income entry | Designed |
| 11 | `XWCYC` | Income — Edit (from View) | Editable form for an existing income entry (amount edit re-splits group) | Designed |
| 12 | `eePLx` | Income — Delete Confirm Popup | Delete-confirmation overlay (cascade-deletes all 4 group entries) | Designed |
| 13 | `se1D6` | Income — Edit Recurring | Edit form for an existing `recurring_templates` row (income type) | Designed |

---

## 3. Per-Screen Specifications

---

### Screen 1 — Empty Screen (`NEueh`)

**State & data condition:** No confirmed `bucket_entries` row exists with `bucket_type = 'income'`. The reactive income-bucket-balance value returns 0. No recurring salary template exists (or it exists but no pending entry yet). This is the first-time state for a user who skipped salary during onboarding.

**Visual (from Pencil `NEueh`):**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell icon]   [settings icon]  │  ← mfqOl app-bar ref (j5NVr7)
│                                              │
│  INCOME                                      │  ← msd0v overline (EcLf6), $accent color
│  Add your first income                       │  ← Hx47w heading ref (oWrKk)
│                                              │
│  [stacks icon — large, $accent]              │  ← icon, w/h 40, material: stacks (lFYkL)
│  When you add income, hundi will             │  ← mtYN5 body text ref (XLIX0), $text-secondary
│  automatically split it in different         │    centered, textGrowth: fixed-width
│  buckets based on your split.                │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← split-card (ThjsH): raised neumorphic
│  │ [epDV5 split-bar-legend ref]         │    │    $bg-elevated, $r-md, shadow blur=14 ±6
│  │ 50% Expenses · 40% Investments       │    │    shows current split from app_settings
│  │ 10% Savings                          │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  [   Add income   ]                          │  ← u9o94Q primary CTA ref (coeKB)
│                                              │
│  [bottom nav]                                │  ← ocDX8 nav ref (G9Icqo)
└──────────────────────────────────────────────┘
```

**Layout sections:**
- `top-wrap` (j9KB1) — `mfqOl` app-bar ref; `padding: [$s4, $s4, $s2, $s4]`; no back arrow (tab root)
- `body` (AXn9N) — vertical, `gap: $s5`, `justifyContent: space_between`, `height: fill_container`; children: `heading` (ahBtb), `auto-split-caption` (a4Jxlh), `split-card` (ThjsH), `cta` (OgSKQ)
- `nav-wrap` (ShI1J) — `ocDX8` nav ref; `padding: [$s2, $s4, $s4, $s4]`

**Component composition:**

| Section | UI element | Kit ref |
|---|---|---|
| App bar | `HundiAppBar` | `mfqOl` |
| Section overline | overline text style, accent color, wide letter-spacing | `msd0v` |
| Heading | large headline text style | `Hx47w` |
| Icon | `stacks` icon, 40×40, accent color | `icon_font` node |
| Caption body | body text style, secondary text color, centered | `mtYN5` |
| Split card | `SplitBarLegendCard` — reads app-settings state, renders `epDV5` split bar + legend | `epDV5` |
| Primary CTA | `HundiPrimaryButton` label "Add income" | `u9o94Q` |
| Bottom nav | `HundiBottomNav` | `ocDX8` |

**Reactive state watched:**
- income screen state → computes `IncomeScreenState.empty`
- app-settings state → to render the split bar legend in the split-card

**Data-store reads:** None specific. State derives from the income-bucket-balance value returning 0.

**Interactions:**
- "Add income" CTA → navigates to `dADrZ` Add Manual Income screen
- Bell icon → notification center (no-op Phase 1)
- Settings icon → navigates to the Settings route
- Bottom nav → standard tab switch

---

### Screen 2 — Empty Screen: Salary Pending (`DhA8r`)

**State & data condition:** No confirmed income entries yet, but a `recurring_templates` row exists for income (salary template) with a `scheduled_day` that is within 12 days. The user set up salary during onboarding but has not yet confirmed the first occurrence. The income-bucket-balance value returns 0.

**Visual (from Pencil `DhA8r`):**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell]   [settings]            │  ← mfqOl app-bar (NfYWm)
│                                              │
│  INCOME                                      │  ← msd0v $accent (tT2zK)
│  Salary in 12 days                           │  ← Hx47w heading (f7RTiF) — days computed at runtime
│                                              │
│  ┌──────────────────────────────────────┐    │  ← salary stat card (oAFiv): raised neumorphic
│  │  [calendar icon]  ₹85,000  ·  May 31│    │    $bg-elevated, $r-md, padding: [$s3, $s5]
│  └──────────────────────────────────────┘    │    icon: calendar_today, XlceJ amount ref, mtYN5 date
│                                              │
│  When your income comes, hundi will          │  ← mtYN5 body text (qZgKF), $text-secondary, centered
│  automatically split it in different         │
│  buckets based on your split.                │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← split-card (HZkgS)
│  │ [epDV5 split-bar-legend ref]         │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  [   Add other income   ]                    │  ← u9o94Q CTA (FFP8y) — "Add other income"
│                                              │
│  [bottom nav]                                │
└──────────────────────────────────────────────┘
```

**State detection:** The income-screen-state value reads the profile state for `salary_day` and the upcoming salary template via the upcoming-income-events value. When the next salary date is > 0 days and ≤ ∞ days away (but no pending entry yet), this state shows.

**Salary stat card:** Shows `profile.monthly_expected_income` (converted from minor units to display rupees) as the amount and the next calculated salary date. The next salary date is computed as: if today's day-of-month < `profile.salary_day` → this month's `salary_day`; else → next month's `salary_day`.

**Heading text:** "Salary in N days" — N = days until next `salary_day`. Computed at render time, not stored.

**Interactions:**
- "Add other income" CTA → navigates to `dADrZ` Add Manual Income (pre-selects `freelance` source type if possible)
- Salary stat card tap → could show the Confirm Salary Popup early; OR show a tooltip "Your salary confirmation will appear on May 31". Default: no-op tap in Phase 1.

**Component composition:**

| Section | UI element | Kit ref |
|---|---|---|
| Salary stat card | `SalaryStatCard` — income feature component | Inline neumorphic card, `oAFiv` pattern |
| Days-until text | Computed: `daysUntilSalary` from profile state's `salaryDay` | `Hx47w` heading |
| Amount | `profile.monthly_expected_income` formatted to display string | `XlceJ` ref |

**Reactive state watched:**
- income screen state → computes `IncomeScreenState.salaryPending`
- profile state → for `salary_day` + `monthly_expected_income`
- app-settings state → for split bar

---

### Screen 3 — Active (with entries) (`kkjwX`)

**State & data condition:** At least one confirmed income entry exists. The income-bucket-balance value > 0. No pending salary action today.

**Visual (from Pencil `kkjwX`):**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell]   [settings]            │  ← mfqOl app-bar (rgHss)
│                                              │
│  ┌──────────────────────────────────────┐    │  ← total-earned-card (EqyOe): raised neumorphic
│  │           ₹2,67,000                  │    │    U0F1ZR large figure ref, $success color
│  │        ALL-TIME EARNED               │    │    msd0v overline ref, $text-secondary
│  │  [trending_up icon]  ₹85,000 this   │    │    NTQlj context-chip ref (woSgU)
│  │                      month           │    │    $accent color on chip content
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← split-card (oV7Be): raised neumorphic
│  │ [epDV5 split-bar-legend]             │    │    shows current app_settings split
│  └──────────────────────────────────────┘    │
│                                              │
│  UPCOMING                                    │  ← upcoming-section (HQs5c)
│  ┌──────────────────────────────────────┐    │    msd0v "UPCOMING" label, $text-secondary
│  │ [calendar icon]  Salary · Gradscaler │    │    ezfaq entry-row ref (l5Tgc)
│  │   ₹85,000         May 30 · in 7 days │    │    $accent fill on icon + amount
│  └──────────────────────────────────────┘    │
│                                              │
│  RECENT                                      │  ← entries-section (LkIoo)
│  [Gradscaler · +₹85,000  Salary·May 25]     │    msd0v "RECENT" label
│  [Project   · +₹12,000   Freelance·May12]   │    ezfaq entry-row refs, $success icon+amount
│  [Gradscaler · +₹85,000  Salary·Apr 25]     │
│                                              │
│                         [FAB +]              │  ← lLJ14 FAB ref (RHEmA): absolute x=280 y=620
│  [bottom nav]                                │  ← ocDX8 nav ref (VAKy6)
└──────────────────────────────────────────────┘
```

**Hero card — total-earned-card (EqyOe):**
- Container: raised neumorphic (`$bg-elevated`, `$r-md`, shadow blur=14 offset=±6), `padding: $s3`, `gap: $s2`, `layout: vertical`
- **Large figure:** `U0F1ZR` ref — cumulative income-bucket-balance value in `$success` color, centered
- **Overline:** `msd0v` ref — "ALL-TIME EARNED", `$text-secondary`, centered
- **Context chip:** `NTQlj` ref (woSgU) — shows current-cycle income (sum of entries since last `salary_day`), `$accent` color, `trending_up` icon

**Current-cycle income:** Computed by the income-current-cycle value — conceptually: sum of `amount` over income entries where `status = confirmed` AND `date >= cycleStartDate`. (e.g., in SQL: `SELECT SUM(amount_paise) FROM bucket_entries WHERE bucket_type = 'income' AND status = 'confirmed' AND date >= cycleStartDate`.) The cycle start date = the day the salary was last confirmed (F-98): a late salary keeps the previous cycle going, and bonuses never start one. A salary that has never been confirmed uses its scheduled day; with no salary template it is the start of the month.

**Upcoming section:** Shown only when a recurring salary template exists and the next occurrence is within 5 days. Uses the upcoming-income-events value. Hidden if no upcoming events.

**Entry list:** All confirmed Income entries ordered newest-first. Entry rows colored green (`$success`) — these are `kind=allocation` entries.

**FAB:** `lLJ14` ref at absolute position x=280, y=620. Single "+" — opens Add Manual Income form.

**Component composition:**

| Section | UI element | Kit ref |
|---|---|---|
| App bar | `HundiAppBar` | `mfqOl` |
| Total earned card | `IncomeTotalCard` — income feature component | `EqyOe` pattern |
| Large figure | display text style, green/saved color | `U0F1ZR` |
| Context chip | `HundiContextChip` | `NTQlj` |
| Split card | `SplitBarLegendCard` | `epDV5` |
| Upcoming section | `UpcomingSection` (shared component) | `windowDays: 5` |
| Entry list | `IncomeEntryList` — income feature component | `ezfaq` refs per row |
| FAB | `HundiFab` | `lLJ14` |
| Bottom nav | `HundiBottomNav` | `ocDX8` |

**Reactive state watched:**
```
income screen state                  → IncomeScreenState.active
income-bucket-balance value          → total earned figure
income-current-cycle value           → "₹X since last salary" chip ("since Dec 28" before the first confirm, "this month" without a salary)
app-settings state                   → split bar legend
income-entries value                 → entry list
upcoming-income-events value         → upcoming section (5-day window)
```

**Data-store reads:**
- Watch the income bucket balance — all-time earned
- Watch the income bucket entries — entry list
- Cycle-scoped query for the income-current-cycle value — entries since cycle start date

**Interactions:**
- Entry row tap → navigates to Income — Detail (View) (Screen 10)
- FAB "+" → navigates to `dADrZ` Add Manual Income
- Upcoming entry row tap → opens `Sg5xn` Confirm Salary Popup (early confirmation)

---

### Screen 4 — Edit Split (`Grbzm`)

**State & data condition:** User tapped "Edit split" from the Income screen app bar (or from the split card). Shows the three-bucket split setter. The split-card and split-bar on the main Income screens have a visible "Edit split" action that navigates here.

**Visual (from Pencil `Grbzm`):**
```
┌──────────────────────────────────────────────┐
│  [← back]   Edit split              [Save]   │  ← oAHEc app-bar ref (s5s3Sx); Save disabled initially
│                                              │
│  Drag the sliders to adjust how each         │  ← P4W8W instruction text ref (xgy95)
│  income event splits across your buckets.   │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← VIaFc split-setter ref (JIhvd)
│  │  EXPENSES (50,000)  ────────────●   │    │    50% — slider handle (mXwUV group)
│  │  INVESTMENTS (40,000) ───────●       │    │    40% — slider handle (main group)
│  │  SAVINGS (10,000)  ──●              │    │    10% — slider handle (bY31d group)
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← K1n91 info card ref (Dgvqu): applies-next-income-banner
│  │  Applies from your next income       │    │    "Existing entries in your buckets won't be
│  │  Existing entries in your buckets    │    │     recalculated."
│  │  won't be recalculated...            │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  [   Save split   ]                          │  ← u9o94Q primary CTA ref (JsvEb)
└──────────────────────────────────────────────┘
```

**Purpose:** Post-onboarding equivalent of the onboarding Split step. Changes the active split percentages in `app_settings`. The new split applies from the NEXT income confirmation onward — existing bucket entries are NOT recalculated. This is consistent with `docs/overview.md §Changing the Split Later` and `docs/planning/03-onboarding-flow.md §Split Step`.

**Difference from Onboarding Split step:** Onboarding writes `app_settings` for the first time; this screen upserts it. Both write via the app-settings data-access layer's upsert operation. The info banner (K1n91 ref) is the visual reminder that the change is forward-only.

**Difference from Settings → Income Split (doc 12):** This screen is accessed directly from the Income tab and uses the same `VIaFc` split-setter ref. Settings may expose the same functionality. Both ultimately call the same app-settings upsert operation. No divergence in behavior — only in entry point.

**Split retroactivity — split changes do NOT re-allocate existing entries.** The override key (`transaction_group_id`) links the 4 existing entries — they are immutable historical records. Only future `addAutoSplit()` calls use the new percentages. This is explicit in the `K1n91` info banner copy ("Existing entries in your buckets won't be recalculated") and matches `docs/overview.md §Key Platform Rules #15`.

**Validation:** Three sliders, each 0–100. Sum must equal 100 at all times. The split-setter component (`VIaFc` slider trio) enforces this by adjusting the third value automatically when the other two change. See `06 §14` for the shared validation rule. `Save split` CTA remains disabled until sum = 100 AND at least one value changed from the current persisted split.

**Save write (pseudocode):**
```
upsertAppSettings(
  expensesPct    = newExpensesPct,
  investmentsPct = newInvestmentsPct,
  savingsPct     = newSavingsPct,
  updatedAt      = now()
)
// App-settings state emits the new value → split-bar-legend on all screens re-renders.
log('split_changed', {
  expenses:    newExpensesPct,
  investments: newInvestmentsPct,
  savings:     newSavingsPct,
})
```

**Navigation:** Pop back to the Income tab after save. No secondary navigation.

**Reactive state watched:**
- app-settings state — to pre-fill current split values into the sliders

**Data-store reads:** Watch the app-settings singleton via the app-settings state.

---

### Screen 5 — Action Needed (Salary Due Today) (`WaUoq`)

**State & data condition:** The current date equals `profile.salary_day`. At least one confirmed income entry exists (prior salary). A pending `bucket_entries` row exists with `bucket_type = 'income'`, `status = 'pending'`, `is_recurring = true`. Bell badge shows "1". Height: 870px (taller than standard 780px — additional content).

**Visual (from Pencil `WaUoq`):**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell+badge=1]   [settings]    │  ← mfqOl app-bar (ITAbC); bell has l9NiT badge ref
│                                              │
│  [total-earned-card — same as Screen 3]      │  ← k0cagR: ₹2,67,000 all-time, NTQlj chip
│                                              │
│  [split-card — epDV5 ref]                    │  ← lGDBV
│                                              │
│  ACTION NEEDED                               │  ← msd0v label (Oj3AS), $saved-top amber color
│  ┌──────────────────────────────────────┐    │  ← ezfaq entry-row ref (W8WbU)
│  │ [!]  Salary · Gradscaler    ₹85,000  │    │    $saved-top stroke on row (strokeWidth: $bw-2)
│  │      Due May 25 · Tap to confirm     │    │    icon: priority_high, $saved-top
│  └──────────────────────────────────────┘    │
│                                              │
│  RECENT                                      │  ← entries-section (X0ylk)
│  [Gradscaler  +₹85,000  Salary·May 25]      │    msd0v "RECENT" label (i4gbOt)
│  [Project     +₹12,000  Freelance·May 12]   │
│  [Gradscaler  +₹85,000  Salary·Apr 25]      │
│                                              │
│                              [FAB +]         │  ← lLJ14 ref (R5Jje): absolute x=280 y=710
│  [bottom nav]                                │
└──────────────────────────────────────────────┘
```

**Action Needed section:** The amber-bordered `ezfaq` row (W8WbU) represents the pending salary entry. It uses `stroke: $saved-top` (amber), `strokeWidth: $bw-2` for the visual urgency border. The `priority_high` icon in amber signals action required.

**Interactions:**
- Tapping the Action Needed row → opens `Sg5xn` Confirm Salary Popup for the pending entry
- FAB → Add Manual Income

**Bell badge:** Shows "1" via the `l9NiT` badge ref layered over the bell icon. Driven by the count from the pending-income-entries value.

**Reactive state watched:**
```
income screen state             → IncomeScreenState.actionNeeded
income-bucket-balance value     → all-time earned
income-current-cycle value      → this-month chip
pending-income-entries value    → badge count + action-needed row
income-entries value            → recent entries list
app-settings state              → split bar
```

---

### Screen 6 — Action Needed (Day 1, Salary Due Today) (`yoglO`)

**State & data condition:** The current date equals `profile.salary_day`, but NO confirmed income entries exist yet. This is the day-1 state — the user set up a salary during onboarding but today is their first salary confirmation day. No "RECENT" entries to show.

**Visual (from Pencil `yoglO`):**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell+badge=1]   [settings]    │  ← mfqOl app-bar (q59Qyi)
│                                              │
│  INCOME                                      │  ← msd0v overline (B2w0NB), $accent, enabled:false quirk
│  Salary day is here                          │  ← Hx47w heading (r3BDj)
│                                              │
│  ┌──────────────────────────────────────┐    │  ← split-card (uB6zt)
│  │ [epDV5 split-bar-legend]             │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ACTION NEEDED                               │  ← msd0v label (e0Knt), $saved-top amber
│  ┌──────────────────────────────────────┐    │  ← ezfaq entry-row (FqwYl), $saved-top stroke
│  │ [!]  Salary · Gradscaler    ₹85,000  │    │    "Due today · Tap to confirm"
│  │      Due today · Tap to confirm      │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  [   Add other income   ]                    │  ← u9o94Q CTA (Okvyt)
│                                              │
│  [bottom nav]                                │  ← ocDX8 (i4B4A)
└──────────────────────────────────────────────┘
```

**Difference from Screen 5:** No total-earned-card (no prior entries), no entry list. Shows heading instead of hero card. The Action Needed row copy says "Due today" (not "Due May 25 · Tap to confirm"). A "Add other income" secondary CTA is shown below the Action Needed row.

**Interactions:**
- Action Needed row tap → opens `Sg5xn` Confirm Salary Popup
- "Add other income" CTA → `dADrZ` Add Manual Income

**Note on Pencil quirk:** The `B2w0NB` msd0v ref in yoglO has `enabled: false` set on it — this is a Pencil rendering artifact, not an intended state. The app implementation should always show the overline as enabled.

---

### Screen 7 — Confirm Salary Popup (`Sg5xn`)

**State & data condition:** A pending income entry exists (`status = 'pending'`, `is_recurring = true`, `bucket_type = 'income'`) OR the user tapped an upcoming salary entry early. The popup renders on top of whatever Income screen state was shown.

For the generic salary confirm popup anatomy and the `On Confirm / On Deny` behavior, see `06 §4.2`. Income-specific details below.

**Visual (from Pencil `Sg5xn`):**
```
dim-overlay (T1FdFb): #000000CC, 360×780
└── confirm-modal (o27YI): $bg-light, $r-lg, raised-xl shadow (blur=28 offset=±12),
                           width=320, x=20, y=135, padding: $s5, gap: $s5, layout: vertical
    ├── modal-header (edpV0): row, justifyContent: space_between
    │     "Confirm income" (zcFeX — XlceJ ref, fontWeight:700)
    │     [close icon] (FIohQ — Kwbqt ref, icon: close)
    ├── payer-group (Kp1NK): vertical, gap: $s1
    │     "SALARY FROM" overline (MrMjm — W9BpFE ref, $text-secondary, $ls-wide)
    │       ⚠ SUPERSEDED in code (2026-07): overline is "RECURRING INCOME" — the popup
    │       fires for ANY recurring income template (multi-job), so it must not assert
    │       "salary". The title row was also dropped (overline + ✕ is the header) and
    │       the amount digits render in h2. See build-tracker F-48 + .pen sync F-27.
    │     "Gradscaler" name (eOVgH — XlceJ ref, fontWeight:600)
    ├── jZS05 ref (Cn53T): AMOUNT RECEIVED field
    │     iyEMv label: "AMOUNT RECEIVED"
    │     o49HUX prefix: "₹"
    │     xqSIR value: "85,000" ($text-primary)
    │     goAEc helper: "Expected ₹85,000 · edit if different (leave deductions, bonuses)"
    │     Note: a8UPb helper row disabled — helper shown as static copy above
    ├── K1n91 ref (leJLZ): split breakdown info card
    │     XEN6M header: "Your income will auto split"
    │     fP3C8 body: "Whatever amount is added in the income will be automatically
    │                  split and you will see it in the other buckets"
    │     j6v80p icon: stacked_bar_chart
    └── actions (D5ta5): row, justifyContent: end, gap: $s3
          [Deny] (YYYC4 — y4vrzF ghost ref)
          [Confirm] (MIgf6 — nnEes primary ref)
```

**Editable amount:** The AMOUNT RECEIVED field is a real, editable amount field pre-filled with the expected salary. The user can change it before confirming (to account for deductions, bonuses, or a different take-home than expected). Whatever amount the user confirms is what gets auto-split — not the expected template amount.

**On Confirm tap — full sequence (see `06 §4.2` for the canonical version):**
1. Read the app-settings state for current `expensesPct`, `investmentsPct`, `savingsPct`.
2. Generate a unique identifier for `transactionGroupId`.
3. Call the `addAutoSplit()` operation — writes 4 entries atomically. See `06 §5` for the exact field values and rounding rule.
4. If the popup was spawned from a pending entry: delete the pending row.
5. Dismiss popup. All four bucket-balance values recompute. See `06 §5.2` for the reactive fan-out chain.
6. If any active piggy has `trigger_type = after_income_split`, fire piggy contribution popups sequentially (in `created_at` order).
7. Log `income_confirmed` with `{amount, transaction_group_id}`.

**Idempotency guard:** Before writing, check whether a confirmed recurring salary entry already exists for this cycle (conceptually: count income entries where `recurring_template_id = thisTemplate` AND `status = 'confirmed'` AND `date >= cycleStart`). If count > 0, the salary was already confirmed for this cycle — do NOT write again. Show a transient notice (toast/snackbar equivalent): "Salary already confirmed for this cycle." This is the double-confirm guard. See §13 edge cases.

**On Deny tap:**
- If spawned from a pending entry: delete the pending entry.
- If early-confirmation (no pending entry): dismiss only, no data-store write.
- Log `income_denied`.

---

### Screen 8 — Add Manual Income (`dADrZ`)

**State & data condition:** User tapped "Add income" FAB or CTA. Full-screen form for adding a non-salary income entry.

For the generic form anatomy, validation, and write sequence, see `06 §3`. Income-specific differences are documented below.

**Visual (from Pencil `dADrZ`):**
```
┌──────────────────────────────────────────────┐
│  [← back]   New income              [Save✗]  │  ← oAHEc app-bar ref (jyugR)
│                                              │    eOs4w (Save) disabled; v8kp2 actions disabled
│                                              │
│  TITLE                                       │  ← hTB8b ref (Zdtl5)
│  [May salary credit         ]                │    WMTPD label: "TITLE"
│                                              │    bnY7X placeholder: "May salary credit" ($dark-text-muted)
│                                              │
│  AMOUNT                                      │  ← jZS05 ref (OE4dr)
│  ₹  [12,000               ]                 │    iyEMv: "AMOUNT"
│     Take-home amount received                │    goAEc helper: "Take-home amount received"
│                                              │    a8UPb: disabled (helper shown inline above)
│                                              │
│  INCOME SOURCE / CATEGORY                    │  ← category-group (y7bOUS): vertical, gap: $s2
│  [Salary] [Freelance] [Rental] [+ Add]       │    label-wrap (m2i8Sh) + chip rows (xATn7, uw2Pf)
│                                              │    horizontal chip rows; single selection
│                                              │
│  DATE RECEIVED                               │  ← cx8NX date-field ref (iRBJH)
│  [24 / 05 / 2026          [calendar]]        │    dgPVU: "DATE RECEIVED"
│                                              │
│  [ ] Mark as recurring                       │  ← recurring-row (buzHl): toggle switch (f32eQ9)
│                                              │    text-col (D3pd2L): "Mark as recurring" label
│                                              │
│  NOTE (OPTIONAL)                             │  ← tZyLt ref (P8PmDe): height 160
│  [Take-home after TDS deduction      ]       │    bIUpi: "NOTE (OPTIONAL)"
│  [                                   ]       │    B2lvhv placeholder: "Take-home after TDS deduction"
│                                              │
│  [   Add income   ]                          │  ← u9o94Q primary CTA ref (npgXA), cta-wrap (cLTgJ)
└──────────────────────────────────────────────┘
```

**Backdating:** The DATE RECEIVED field is pre-filled with today but the user can pick an earlier date — income can be backdated to when it was actually received. The cycle and entry ordering respect the chosen date.

**Income-specific fields:**

#### Income Source / Category group (`y7bOUS`)

```
INCOME SOURCE                             ← msd0v overline label
[Salary] [Freelance] [Rental] [Other] [+ Add category]
                                          ← horizontal chip rows; single selection
                                            backed by IncomeSourceType constants
                                            "+ Add category" chip opens ApSaa overlay (§11)
```

**Preset income source types** (from `docs/planning/02-data-model.md §Constants`, backed by an income-source-types constants module):

| String value | Display name |
|---|---|
| `salary` | Salary |
| `freelance` | Freelance |
| `rental` | Rental |
| `other` | Other |

**Selection rule:** Exactly one source type must be selected. Tapping the CTA with none selected shows a red "Pick a category" under the group (CTA stays tappable — F-52). Default: `salary` is pre-selected when the form opens (the most common income type).

**Full field set for Add Manual Income:**

| Field | Kit ref (Pencil node) | Type | Required | Notes |
|---|---|---|---|---|
| Title / description | `hTB8b` (Zdtl5) | string (optional) | No | Placeholder: "May salary credit" |
| Amount | `jZS05` (OE4dr) | integer (minor units / paise) | Yes | `a8UPb` disabled; helper: "Take-home amount received" |
| Income source type | chip selector (y7bOUS) | string | Yes | Backed by `IncomeSourceType` constants; default `salary` |
| Date received | `cx8NX` (iRBJH) | datetime | Yes (pre-filled today) | "DATE RECEIVED" label; backdating allowed |
| Mark as recurring | toggle switch (f32eQ9) | boolean | No | Reveals `scheduled_day` field when enabled |
| Note (optional) | `tZyLt` (P8PmDe) | string (optional) | No | height: 160; placeholder: "Take-home after TDS deduction" |

**CTA:** `u9o94Q` ref — "Add income"; disabled until `amount > 0` AND `incomeSourceType != null`.

**Manual income ALSO auto-splits via `addAutoSplit()`:** Every confirmed income entry — salary or manual — triggers the 4-entry atomic write. This is the `06 §5` behavior. There is no "manual income only adds to Income bucket" path. The amount splits atomically the moment the user taps "Add income".

**Write sequence (see `06 §3.4` for generic version; Income-specific pseudocode below):**

```
// Called when user taps "Add income" CTA
tgId = newUniqueId()
addAutoSplit(
  incomeAmount        = amountInMinorUnits,   // positive — income always positive
  transactionGroupId  = tgId,
  date                = selectedDate,
  description         = trimmedTitle or null,
  incomeSourceType    = selectedSourceType,   // required — 'salary' | 'freelance' | 'rental' | 'other'
  expensesPct         = appSettings.expensesPct,    // from app-settings state
  investmentsPct      = appSettings.investmentsPct,
  savingsPct          = appSettings.savingsPct,
  recurringTemplateId = null,                 // non-null only for salary-template-spawned entries
)
// If recurring enabled: also insert a recurring template — see 06 §3.4 step 4.
```

**Post-save navigation:** Pop back. The data store emits → income-entries value and all 4 bucket-balance values recompute → Income screen and all other tabs re-render.

**Dismissal guard:** If `amount > 0` and user taps back, show a "Discard changes?" alert dialog. Per `06 §3.5`.

---

### Screen 9 — Add Category (overlay state) (`ApSaa`)

**State & data condition:** User tapped "+ Add category" in the income source chip selector while on the Add Manual Income form. Bottom sheet slides up.

For the generic Add Category bottom-sheet overlay structure, see `06 §10`. The Income-specific instance is documented here.

**Visual (from Pencil `ApSaa`):**
```
dim-overlay (VzyJQ): #000000CC, full screen
└── Income — Add Category Bottom Sheet (eB2dL):
    $bg-light, cornerRadius: [$r-lg, $r-lg, 0, 0], padding: $s5, gap: $s4
    layoutPosition: absolute, x=0, y=244, width=360
    shadow blur=20, offset=±8
    ├── handle-wrap (D1Yat): drag handle pill (4×40 $divider-strong, cornerRadius: 2)
    ├── header (k3AeG): vertical, gap: $s1
    │     "Add income category" (VfH02 — XlceJ ref, fontWeight:600)
    │     "Create a custom source for tracking income" (DDM8G — msd0v ref, $text-secondary)
    ├── hTB8b ref (I2XWD8): CATEGORY NAME field
    │     WMTPD: "CATEGORY NAME"
    │     bnY7X placeholder: "Royalties" ($dark-text-muted)
    ├── icon-section (A7vhu): vertical, gap: $s3
    │     label-wrap (CiwxC): "PICK AN ICON" label + justifyContent: space_between
    │     icon-scroll-viewport (CDh0z): $inset-fill, $r-md, Material Symbols Rounded icon grid
    ├── helper-banner (DXft6): $tint-accent fill, $r-md, padding: [$s3, $s4]
    │     info icon (Z6luvL): $accent, 18×18
    │     "This category will be saved to your income list, you can edit the list from settings"
    │     (YT8ye — msd0v ref, $text-secondary)
    └── actions (vK4kd): row, gap: $s2
          [Cancel] (B8hDI — y4vrzF ghost ref)
          [Save category] (coBVY — nnEes primary ref, width: fill_container)
```

**Data model:** User-added income source categories are stored in the `categories` table (taxonomy=`income`, `is_seed=false`). Written on "Save category" tap via `insertCategory(...)` (`repository.ts:1462`); immediately available via the `useCategories('income')` live query in the parent form. The old kv-prefs (`user_income_sources`) pattern is superseded — see §11.

**Validation:** Category name must be non-empty after trim. "Save category" disabled until name is valid.

**Note difference from Expense's `S6RjE`:** The title is "Add income category" (not "Add a category"). The placeholder is "Royalties". The helper copy references "income list" specifically.

---

### Screen 10 — Income — Detail (View) (`sfcTj`)

**State & data condition:** User tapped an entry row in the Income entry list. Read-only view of a single income entry with `bucket_type = 'income'`, `status = 'confirmed'`.

**Design reference:** Frame `sfcTj` in `design/hundi_design.pen`. Modeled on `Qsk8N` (Expense — Detail (View)). The same `UCeal` back-only app bar, centered hero, pill-row, detail divider, and detail list pattern.

**Layout:**
```
app-bar (UCeal ref) — "Income" title, back arrow only; no actions in bar
                      overflow menu (three-dot) → Edit / Delete
body (vertical, fill_container, gap: $s5, padding: $s5)
  ├── hero section
  │     title: entry.description (e.g., "Salary from Gradscaler")
  │     amount: "+ ₹85,000" in $success color (U0F1ZR ref)
  │     subtext: "allocation on May 25, 2026" (msd0v ref, $text-secondary)
  ├── pill-row (NTQlj chip)
  │     income source type chip (e.g., "Salary") — icon: payments
  ├── yg8qY divider ref (date, description)
  ├── split breakdown card (raised neumorphic, $bg-elevated, $r-md)
  │     "THIS ENTRY SPLIT INTO" overline (msd0v)
  │     3 navigable rows: Expenses +₹X · Investments +₹X · Savings +₹X
  │     each row shows a trailing chevron (›) and is tappable
  │     (read from getAutoSplitGroup(entry.transactionGroupId) — 3 sibling entries)
  │     tapping a row navigates to that sibling bucket entry's Detail screen (VIEW ONLY)
  │     the sibling Detail screen shows the amount as READ-ONLY with a banner explaining
  │     amounts can only be changed by editing the source income entry (see §8)
  └── detail-list
        Date row, recurring badge (if is_recurring), note (if description)
```

**Split breakdown card — navigable list:** The Income detail screen uniquely shows the 3 sibling split entries from the same `transaction_group_id`. Each row (Expenses / Investments / Savings) is tappable with a trailing chevron — tapping navigates to that sibling bucket entry's Detail screen for viewing. The sibling Detail screens show the entry read-only: the amount field is locked and a banner reads "This amount is set by your income split. To change it, edit the income entry." The amounts are never editable from the sibling bucket's side. Read via the data-access layer's `getAutoSplitGroup(entry.transactionGroupId)` — always returns 4 rows; filter out the income row itself (`bucket_type = 'income'`), show the other 3.

**Interactions:**
- Overflow menu "Edit" → Screen 11 (Income — Edit)
- Overflow menu "Delete" → Screen 12 (Income — Delete Confirm Popup)
- Back arrow → pop to Income tab

**Reactive state:** A single-income-entry value parameterized by entry id — a reactive entry (or null), delegating to a watch-by-id read on the data-access layer. Also reads the auto-split-group value (parameterized by transaction group id) for the split breakdown card.

**Data-store reads:**
- Watch the income entry by id — the income entry itself
- `getAutoSplitGroup(transactionGroupId)` — all 4 linked entries for the split breakdown

---

### Screen 11 — Income — Edit (from View) (`XWCYC`)

**State & data condition:** User tapped "Edit" from the Detail View overflow menu.

**Design reference:** Model on `VgDbp` (Expense — Edit (from View)). Same `oAHEc` app bar with enabled Save, same field layout, same `mmDPy` danger delete button at bottom. Pencil frame must be added.

**LOCKED BEHAVIOR — Edit amount re-splits all 4 linked rows:**

This is the key Income-specific divergence from the generic Edit flow in `06 §6`. When the user saves an edited income amount, Hundi does NOT just update the Income bucket entry. It atomically rewrites all 4 entries in the transaction group using the CURRENT split percentages from `app_settings`.

**What changes on edit-amount save:**

| Entry (bucket_type) | What changes |
|---|---|
| `income` | `amount` updated to new amount; `updated_at` set |
| `expense` | `amount` recomputed as `newAmount × expensesPct / 100`; `updated_at` set |
| `investment` | `amount` recomputed as `newAmount × investmentsPct / 100`; `updated_at` set |
| `savings` | `amount` = `newAmount − expenseAmount − investmentAmount` (absorbs rounding); `updated_at` set |

All 4 updates happen in a single atomic transaction. No partial update is possible.

**Note on retroactive effect:** Editing an income amount retroactively shifts the bucket allocations for that specific income event. The user is intentionally changing the historical record. The implication:
- Expense, Investment, and Savings bucket balances all change immediately.
- All four bucket-balance values recompute via the data-store's change emission.
- The split breakdown card on the Detail screen will show the NEW amounts on next open.
- This is correct behavior — the buckets always reflect the true split of what was confirmed.

**Edit uses CURRENT split percentages, NOT the split that was active at the time of the original entry.** This is a simplification: we don't store the historical split, and the `transaction_group_id` group's relative amounts don't drive the recompute (they are overwritten). If the user changed their split since the original confirmation, the re-split applies their new percentages. This is flagged in §14 Open Questions.

**Fields editable (all income entries):**
- `amount` — editable via `jZS05`; triggers re-split on save
- `description` / title — editable via `hTB8b`
- `income_source_type` — editable via chip selector
- `date` — editable via `cx8NX`
- `note` — editable via `tZyLt`

**Fields NOT editable:** `bucket_type`, `kind`, `transaction_group_id`, `status`. These are structural.

**Proposed layout:**
```
app-bar (oAHEc ref) — "Edit income" title; eOs4w Save button ENABLED, labeled "Save"
form-body (vertical, gap: $s4, padding: [$s2, $s5, $s5, $s5])
  ├── hTB8b ref — TITLE field (pre-populated with entry.description)
  ├── jZS05 ref — AMOUNT field (pre-populated; a8UPb helper enabled)
  │     helper text: "Editing the amount will re-split this entry across your buckets"
  │     (This is unique to Income Edit — the helper warns about the re-split)
  ├── income-source-group — chip selector (pre-selected source type)
  ├── cx8NX ref — DATE RECEIVED (pre-populated)
  ├── recurring-row — toggle switch (pre-populated)
  └── tZyLt ref — NOTE (pre-populated; height: fit_content when long)
cta-wrap (vertical, padding: [$s2, $s5, $s5, $s5])
  └── mmDPy danger ref — "Delete income" danger button
```

**Info banner for recurring entries:** If `entry.isRecurring == true`, show an info-variant banner component: "This is a recurring entry. Editing affects only this occurrence — your recurring schedule is unchanged."

**Amount re-split helper:** The `jZS05` amount field's helper row (`a8UPb`) should be enabled with copy: "Editing the amount will re-split this income across Expense, Savings, and Investments." This is the only place in the app where editing a single field cascades to 3 other entries — the user must see this notice before saving.

**Save write sequence (atomic group rewrite, pseudocode):**
```
// 1. Validate all fields (06 §14).
// 2. Read current split from app-settings state.
settings = appSettings    // current confirmed value

// 3. Compute new split amounts using the CURRENT split (same rounding as addAutoSplit).
//    integer division (floor) for expense + investment; savings absorbs the remainder.
expAmount = floor(newAmount * settings.expensesPct    / 100)
invAmount = floor(newAmount * settings.investmentsPct / 100)
savAmount = newAmount - expAmount - invAmount   // absorbs rounding

// 4. Atomic transaction updating all 4 rows by transaction_group_id.
TRANSACTION (atomic):
    updateEntry(id = incomeEntry.id,
                amount = newAmount,
                description = newDescription,
                incomeSourceType = newSourceType,
                date = newDate,
                updatedAt = now())
    updateEntry(id = expenseEntry.id,    amount = expAmount, updatedAt = now())
    updateEntry(id = investmentEntry.id, amount = invAmount, updatedAt = now())
    updateEntry(id = savingsEntry.id,    amount = savAmount, updatedAt = now())

// 5. Pop edit screen. Data store emits → all 4 bucket-balance values recompute.
log('income_edited', {
  id:                   incomeEntry.id,
  transaction_group_id: incomeEntry.transactionGroupId,
  old_amount:           incomeEntry.amount,
  new_amount:           newAmount,
})
```

**How to fetch the 3 sibling entries before the transaction (pseudocode):**
```
// Called when the Edit screen / its state initializes.
group = getAutoSplitGroup(entry.transactionGroupId)
// group always returns 4 entries. Filter by bucket_type to get the 3 sibling rows.
expenseEntry    = group.first(e => e.bucketType == 'expense')
investmentEntry = group.first(e => e.bucketType == 'investment')
savingsEntry    = group.first(e => e.bucketType == 'savings')
```

**If `transactionGroupId` is null** (old manual income entry added before this feature was spec'd, or edge case): fall back to single-entry update only. Show a banner on the Edit screen: "This income entry has no linked split entries — only the income record will be updated." Log a warning.

**Reactive update after save:** The data store emits for all 4 rows simultaneously → all four bucket-balance values recompute → Home screen hero, Expense tab hero, Income tab total, Savings tab, Investments tab all re-render. See `06 §13.2`.

---

### Screen 12 — Income — Delete Confirm Popup (`eePLx`)

**State & data condition:** User tapped "Delete income" danger button from the Edit screen OR tapped "Delete" from the Detail View overflow menu.

**Design reference:** Model on `K0SI6` (Expense — Delete Confirm Popup). Same dim overlay, same `rDio8` dialog-confirm-delete component ref. Pencil frame must be added.

**LOCKED BEHAVIOR — Delete cascades to all 4 linked rows:**

Income deletion removes all 4 entries sharing the same `transaction_group_id` in a single atomic transaction. The user is deleting the entire income event — not just the Income bucket entry.

**Proposed layout:**
```
dim-overlay: #000000B3 rectangle (same as K0SI6)
└── rDio8 ref — dialog-confirm-delete component (width: 320, x: 20)
      title: "Delete this income?"
      body (dynamic):
        "{entry.description} (₹{amount}) will be permanently removed.
         Expense (₹{expAmount}), Savings (₹{savAmount}), and Investments (₹{invAmount})
         will be recalibrated — the split amounts return to your bucket balances.
         This can't be undone."
      actions:
        [Cancel]   [Delete]   (danger button)
```

**Body copy construction:** The dialog body is dynamically built to show all 3 affected sibling amounts. This is more informative than the Expense version because the user needs to understand that 3 other buckets will change. The sibling amounts are read from `getAutoSplitGroup(transactionGroupId)` before opening the dialog.

**Delete sequence (atomic cascade, pseudocode):**
```
// 1. User taps Delete in the confirm dialog.
// 2. Fetch all 4 entries in the group.
group = getAutoSplitGroup(entry.transactionGroupId)
// 3. Delete all 4 atomically.
TRANSACTION (atomic):
    for each e in group:
        deleteEntry(e.id)
// 4. Pop the confirm dialog. Pop the Detail or Edit screen.
// 5. Data store emits → all 4 bucket-balance values recompute.
log('income_deleted', {
  id:                   entry.id,
  transaction_group_id: entry.transactionGroupId,
  amount:               entry.amount,
  group_size:           group.length,
})
```

**This is a NEW data-access operation:** The generic `deleteEntry(id)` only deletes one row. A new operation `deleteAutoSplitGroup(transactionGroupId)` should be added to the data-access layer that wraps the atomic 4-row delete. This keeps the cascade logic inside the data layer, not the UI.

```
// New operation on the data-access layer (income/bucket repository)
deleteAutoSplitGroup(transactionGroupId):
    TRANSACTION (atomic):
        group = getAutoSplitGroup(transactionGroupId)
        for each e in group:
            deleteEntry(e.id)
```

**Edge case — deleting a salary entry mid-cycle:** If the user deletes a confirmed salary entry that was the only income confirmation in the current cycle, the Income tab reverts to Empty or Salary Pending state. The three bucket balances drop by the split amounts. The Expense bucket may go negative if expenses were already logged. This is correct behavior — the app allows negative balances. No special handling needed. See §13 for the salary-cycle edge case discussion.

**If `transactionGroupId` is null** (edge case — pre-spec manual income): fall back to single-entry delete. Show a modified dialog: "Delete this income?" body without the split-recalibration copy. Use the single-row `deleteEntry(id)` operation.

---

## 4. Income Bucket State Machine

The Income tab has five visual states. The income-screen-state value computes the active state from the underlying reactive values.

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         IncomeScreenState                                       │
│                                                                                 │
│  EMPTY ────────────────────────────────────────────────────────────────────►   │
│  (no income ever; no salary day)         salary_day set during onboarding       │
│         │                                      │                               │
│         │ user adds               ─────────────┘                               │
│         │ manual income           ▼                                             │
│         │                   SALARY_PENDING                                      │
│         │                   (no entries yet;   salary_day set; still N days    │
│         │                    ahead)                                             │
│         │                        │                                              │
│         │                        │ today == salary_day → pending entry created  │
│         │ addAutoSplit()          ▼                                             │
│         │ ←───────────     ACTION_NEEDED_DAY1                                  │
│         │                   (no prior entries;  salary due today)               │
│         │                        │                                              │
│         │                        │ user Confirms (addAutoSplit)                 │
│         ▼                        ▼                                              │
│      ACTIVE ───────────────────────────────────────────────────────────────►  │
│  (entries present;           salary_day arrives again                           │
│   no pending action)               │                                            │
│                                    ▼                                            │
│                            ACTION_NEEDED                                        │
│                        (prior entries exist; pending entry; today == salary_day)│
│                                    │                                            │
│                                    │ user Confirms or Denies                    │
│                                    ▼                                            │
│                               ACTIVE (resumes)                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

**State definitions:**

```
IncomeScreenState:
  empty              // income balance == 0 AND no salary template
  salaryPending      // income balance == 0 AND salary template exists AND today < salary_day
  actionNeededDay1   // income balance == 0 AND today == salary_day (pending entry exists)
  actionNeeded       // income balance > 0 AND pending income entries exist
  active             // income balance > 0 AND no pending income entries
```

**Derivation logic (computed reactive value):**

```
incomeScreenState = derived from:
    balance     = income bucket balance (default 0)
    pending     = list of pending income entries (default empty)
    profile     = profile state
    hasTemplate = (active income salary template != null)

  if balance > 0 AND pending not empty  → actionNeeded
  if balance > 0                        → active
  if pending not empty                  → actionNeededDay1
  if hasTemplate                        → salaryPending
  otherwise                             → empty
```

The income-screen-state value re-emits whenever any of its source values (balance, pending entries, profile, template) changes.

---

## 5. Salary-Cycle Detection & Action-Needed State Logic

Hundi has no `salary_cycles` table (removed in Bucket Model v2.0 — see `docs/planning/02-data-model.md §Design Decision 6`). The cycle is a computed concept from `profile.salary_day` and entry dates.

### 5.1 salary_day and Upcoming-Salary Detection

`profile.salary_day` is an integer 1–28 (set during onboarding; can be null if the user skipped salary setup). The notification scheduler and the Income tab use this to:
- Show "Salary in N days" in the `DhA8r` Empty Pending state
- Show the salary stat card with the expected amount and date
- Fire a day-before heads-up notification
- Fire the due-date confirmation notification (creates a pending `bucket_entries` row)

**Days-until calculation (pseudocode):**
```
daysUntilSalary(salaryDay):
    now             = today
    thisMonthTarget = date(now.year, now.month,     salaryDay)
    nextMonthTarget = date(now.year, now.month + 1,  salaryDay)
    // If salary day has passed this month, use next month's occurrence.
    if now.day <= salaryDay:
        return days between (now, thisMonthTarget)
    else:
        return days between (start-of-today, nextMonthTarget)
```

### 5.2 Action-Needed Trigger: What "Day 1" Means

"Day 1" in Pencil frame `yoglO` means: this is the user's first salary confirmation in the app — income bucket balance == 0 AND pending income entries exist AND today is `salary_day`. The visual shows the heading "Salary day is here" instead of the all-time earned hero card (because there are no prior entries).

### 5.3 Idempotency — One Confirmation Per Cycle

After confirming salary, the `addAutoSplit()` call must not be callable again for the same cycle. Guard (pseudocode):

```
// In the data-access layer or the Confirm Salary popup's state:
// Check if salary has already been confirmed for this cycle.
cycleStart = getCycleStart(profile.salaryDay)   // most recent salary_day that passed
confirmedSalaryEntries = income entries where date >= cycleStart
alreadyConfirmed = any(e in confirmedSalaryEntries where
                       e.isRecurring AND e.status == 'confirmed')
if alreadyConfirmed:
    // Show transient notice (toast/snackbar equivalent): "Salary already confirmed for this cycle."
    return
```

This prevents the user from accidentally double-confirming the same salary month — e.g., by tapping Confirm twice before the first completes, or by re-opening the popup via the Upcoming section after the pending entry was deleted.

---

## 6. Add Manual Income Flow (Summary)

The generic mechanics are in `06 §3`. This section summarizes what is Income-specific:

**Income-specific required fields:** `income_source_type` (required — an incomplete submit shows a red "Pick …" reason under the group (the CTA stays tappable — F-52)). Backed by the `categories` table (taxonomy=`income`) via `useCategories('income')` — see §11.

**Every manual income write uses `addAutoSplit()`:** There is no single-entry path for income. The single-row `addEntry()` operation is NOT used for income. Every income confirmation — salary popup or manual Add form — uses `addAutoSplit()` to write all 4 linked entries. This is Core Rule #2.

**Amount sign:** Income entries are always stored as **positive** minor units (paise). The data-store CHECK constraint on `bucket_entries` enforces `kind = 'allocation' AND amount > 0` for `bucket_type = 'income'`.

**Bucket and kind (income row):**
```
bucketType  = 'income'
kind        = 'allocation'
amount      = +amountInMinorUnits   // POSITIVE — income is always a +entry
status      = 'confirmed'           // manual entries are immediately confirmed
```

**Reactive update:** After `addAutoSplit()`, the data store emits → all 4 bucket-balance values recompute simultaneously. See `06 §5.2` for the full fan-out chain.

**Multi-source non-pooling:** Income from different sources (salary, freelance, rental, …) is recorded as separate income entries, each with its own `income_source_type`. They are NOT merged into a single "income pool" — every income event is an independent entry that auto-splits on its own. The all-time earned figure and current-cycle figure are sums across these independent entries.

---

## 7. Edit Split Flow (Screen 4 — `Grbzm`)

See Screen 4 spec in §3 above for the full layout, interactions, and write.

**Key behavioral rules:**
- Split change is forward-only: applies from next income confirmation, NOT retroactively
- Info banner (`K1n91` Dgvqu ref) is mandatory — makes the forward-only rule explicit to the user
- Validation: percentages must sum to 100 (cite `06 §14`)
- Write target: app-settings upsert — overwrites the singleton `app_settings` row (id=1)
- The `VIaFc` split-setter ref enforces the sum=100 constraint interactively via the slider trio

---

## 8. Edit Income Flow

Full specification is in Screen 11 (§3 above). Summary of the key points.

**LOCKED DECISION — split-received amounts are READ-ONLY:**
The 3 split-received `allocation` entries written by `addAutoSplit()` (Expense, Investment, Savings) have amounts that the user CANNOT edit from those buckets' Detail or Edit screens. The 4 entries form an atomic group (`transaction_group_id`) whose amounts must always satisfy `income = expense + investment + savings`. Directly editing one child amount would break that invariant. The ONLY way to change a split-received amount is to edit the source income entry here — which atomically re-splits all 3 sibling amounts by the current split percentages (see re-split behavior below).

**What makes Income Edit different from the generic Edit flow in `06 §6`:**

| Dimension | Generic Edit (`06 §6`) | Income Edit (this doc §8) |
|---|---|---|
| Rows affected | 1 entry | 4 entries (all in the `transaction_group_id` group) |
| Transaction needed? | No (single row) | YES — always (atomic group update) |
| Re-split logic | None | Re-computes 3 sibling amounts by CURRENT split |
| Cascades to other buckets? | No | YES — Expense, Investment, Savings balances all change |
| Data-access operation | `updateEntry(id, fields)` | NEW atomic group update (transaction wrapping 4 updateEntry calls) |

**The 4 rows that change on edit:**
1. `bucket_entries` where `transaction_group_id = tgId AND bucket_type = 'income'` → `amount = newAmount`
2. `bucket_entries` where `transaction_group_id = tgId AND bucket_type = 'expense'` → `amount = newAmount × expensesPct / 100`
3. `bucket_entries` where `transaction_group_id = tgId AND bucket_type = 'investment'` → `amount = newAmount × investmentsPct / 100`
4. `bucket_entries` where `transaction_group_id = tgId AND bucket_type = 'savings'` → `amount = newAmount − expAmount − invAmount`

**Reactive update after save:** All four bucket-balance values recompute simultaneously. Since all 4 entries are written in the same atomic transaction, the data store emits once and all four watching values update in the same frame.

```
editAutoSplitGroup() writes 4 rows atomically
    │
    ▼ (data store emits)
    ├── bucket balance (income)     recomputes (+/- income delta)
    ├── bucket balance (expense)    recomputes (+/- expense delta)
    ├── bucket balance (investment) recomputes (+/- investment delta)
    └── bucket balance (savings)    recomputes (+/- savings delta)
            │
            ▼ (reactive layer notifies watchers)
    home screen state             re-renders (hero available-to-spend may change)
    home dashboard                re-renders
    income entries                re-render (income entry shows new amount)
    expense entries               re-render (expense allocation row shows new amount)
    investment entries            re-render
    savings entries               re-render
```

---

## 9. Delete Income Flow (NEW)

Full specification is in Screen 12 (§3 above). Summary:

**What makes Income Delete different from the generic Delete flow in `06 §7`:**

| Dimension | Generic Delete (`06 §7`) | Income Delete (this doc §9) |
|---|---|---|
| Rows deleted | 1 entry | 4 entries (all in the `transaction_group_id` group) |
| Transaction needed? | No (single row) | YES — always (atomic cascade) |
| Affects other buckets? | No | YES — Expense, Investment, Savings balances all change |
| Data-access operation | `deleteEntry(id)` | NEW `deleteAutoSplitGroup(transactionGroupId)` |
| Delete confirm copy | mentions 1 bucket | mentions all 3 affected sibling buckets with amounts |

**The 4 rows deleted on income delete:**
All entries where `transaction_group_id = entry.transactionGroupId` — always exactly 4 rows. This is guaranteed by the invariant that `addAutoSplit()` always writes exactly 4 rows atomically (see `06 §12.2`).

**Salary-cycle state after deletion:** If the user deletes the only confirmed salary entry for the current cycle, the Income tab may revert to `salaryPending` or `empty` state. If a pending entry was already created for the NEXT cycle by the scheduler, it remains intact — only the confirmed entry from the CURRENT cycle is deleted. The user will be prompted to confirm the next salary arrival independently.

---

## 10. Detail (View) Flow (NEW)

Full specification is in Screen 10 (§3 above). Key points:

**Entry points:** Tapping any `ezfaq` entry row in the Income tab's entry list (Screens 3, 5). Both confirmed and the income row of auto-split groups are navigable.

**What the Detail screen shows:**
1. The income entry itself (amount, source type, date, description, note)
2. The split breakdown card — the 3 sibling entries from the same `transaction_group_id`, showing how the income was distributed
3. Overflow menu → Edit / Delete

**Note on allocation entries in the Expense tab:** The Expense tab also shows the `bucket_type = 'expense'` allocation entry from the same `transaction_group_id` in its entry list. Tapping that entry in the Expense tab opens the Expense Detail screen (which shows it as an allocation entry with the banner about editing amounts being read-only — per `08-expense.md §7`). The Expense allocation entry does NOT link back to the Income Detail screen. The Income tab owns the canonical view of the income event.

---

## 11. Categories (Income Source Types)

> **⚠️ Product decision locked 2026-06-10:** Income source types are backed by the `categories` DB table (taxonomy=`income`), NOT kv-prefs or compile-time constants. The old `IncomeSourceType` enum module and `user_income_sources` preferences key are superseded. All reads go through `getCategories('income')`; all writes (user-added) go through `insertCategory(...)`. The reassign-on-delete rule is locked: entries can never be orphaned — deleting a category requires migrating its entries to another category first (`reassignEntriesAndDeleteCategory` op — deferred to the Categories & Tags RN build, F-23).

For the generic overlay structure, see `06 §10`.

**Seed categories** (seeded at boot via `src/db/migrate.ts:34–35`, idempotent):

| Display name | Icon | taxonomy |
|---|---|---|
| Salary | `payments` | `income` |
| Freelance | `work` | `income` |

Users add the rest via the `ApSaa` Add Category sheet. The old full preset list (`salary`, `freelance`, `rental`, `other` as compile-time constants) is superseded.

**How the source selector populates:** `useCategories('income')` hook (live Drizzle query, `src/state/useCategories.ts`) — returns seed rows first (isSeed desc), then user-added, each in insertion order. No merging with preferences required.

**Default selection:** `salary` is pre-selected when the Add Manual Income form opens (match by name).

**Add Category overlay:** `ApSaa` bottom sheet (Screen 9). Opened via "+ Add category" chip in the source selector. Calls `insertCategory({ taxonomy: 'income', name, icon })`. New row immediately available via the live query.

**Reassign-on-delete rule (locked):** Entries that reference a category name can never be orphaned. When the user deletes a category from the Categories & Tags manage screen, a reassign step is required first (`VMIhJ` bottom sheet). The `reassignEntriesAndDeleteCategory(taxonomy, oldName, newName)` atomic op is not yet written (F-23 — deferred to Categories & Tags build).

---

## 12. State & Module Map

### Conceptual organization of the Income feature

Hundi follows a feature-first organization: shared code used by 2+ features lives in a core layer; each feature owns its screens, components, feature-local state, and data wiring. The Income feature module owns the following:

```
income feature module
├── screens
│   ├── income screen               # Root Income tab screen
│   │                               # Watches income screen state; builds body sections
│   ├── add income screen           # dADrZ — full-screen Add form
│   ├── income detail screen        # Screen 10 (NEW) — read-only Detail view
│   ├── edit income screen          # Screen 11 (NEW) — Edit form (pre-populated; atomic re-split)
│   └── edit split screen           # Grbzm — Edit Split screen
├── components
│   ├── income total card           # All-time earned hero card (EqyOe pattern)
│   ├── salary stat card            # Salary stat card for DhA8r state (oAFiv pattern)
│   ├── income entry list           # Scrollable list of income entries
│   ├── income source chip selector # Chip selector for income source types
│   ├── income split breakdown card # Split breakdown card on Detail screen
│   └── action needed banner        # Amber ACTION NEEDED banner row (reuse from expense or new)
└── feature state
    └── income feature reactive values (described below)
```

The split-engine logic, the data-access layer (single repository over the store), the notification scheduler, and shared UI components live in the core/shared layer and are consumed by this feature.

### Reactive values introduced by the Income feature

```
// State machine — which Income screen state to render
incomeScreenState  → IncomeScreenState (computed from balance, pending, profile, template)

// All confirmed Income entries, most recent first
incomeEntries      → reactive list of income entries (watches the data-access layer)

// Pending income entries (recurring salary awaiting confirmation)
pendingIncomeEntries → reactive list of income entries where status = 'pending'

// Active salary recurring template (if one exists)
incomeSalaryTemplate → reactive template (or null): first active income-type template

// Income total for the current salary cycle
// Cycle start = most recent salary_day that has passed (or start of month)
incomeCurrentCycle → reactive integer:
    cycleStart = getCycleStart(profile.salaryDay)
    = sum of amount over income entries with date >= cycleStart

// Single income entry for Detail/Edit screens (parameterized by entry id)
singleIncomeEntry(id) → reactive entry (or null): watch-by-id on the data-access layer

// Auto-split group (4 entries) for a given transactionGroupId
// Used by Detail screen to show split breakdown
autoSplitGroup(tgId) → list of entries: getAutoSplitGroup(tgId)

// Live income source category list (from categories table, taxonomy='income')
incomeSourceList → Category[] (via useCategories('income'))

// Upcoming recurring income events (5-day window)
upcomingIncomeEvents → reactive list of upcoming events
                       (bucketType = income, windowDays = 5)
```

### Reactive values consumed from core (read, not introduced)

```
income bucket balance              core data layer (parameterized by bucket type)
app-settings state                 core preferences layer
profile state                      core profile layer
preferences state                  core preferences layer
data-access layer (bucket repo)    core data layer
recurring-template data-access     core data layer
```

### New data-access operations (add to the bucket/income repository)

```
// Atomic update of all 4 entries in an income auto-split group.
// Re-computes split amounts using provided percentages.
// Wraps everything in a single atomic transaction internally.
updateAutoSplitGroup(
  transactionGroupId,
  newIncomeAmount,
  expensesPct,
  investmentsPct,
  savingsPct,
  newDescription?,
  newIncomeSourceType?,
  newDate?,
)

// Atomic delete of all 4 entries in an income auto-split group.
// Wraps everything in a single atomic transaction internally.
deleteAutoSplitGroup(transactionGroupId)
```

### Routing (conceptual routes)

```
income           → income screen          (tab root)
addIncome        → add income screen
incomeDetail     → income detail screen   (takes :entryId)
editIncome       → edit income screen     (takes :entryId)
editSplit        → edit split screen
```

---

## 13. Validation & Edge Cases

For the shared validation rules catalog, see `06 §14`. Income-specific rules and edge cases are below.

### Income-specific validation

| Field | Rule | Error copy |
|---|---|---|
| `income_source_type` | Required on all income entries | CTA disabled; source chips always visible |
| `amount` | Must be > 0 | See `06 §14` — "Amount must be greater than ₹0." |
| Split percentages | `expenses_pct + investments_pct + savings_pct = 100` | Under split setter: "Percentages must add up to 100%" |
| Each split percentage | Must be ≥ 0 | No bucket can have a negative percentage |
| `income_source_type` (Add Category) | Non-empty after trim; max 64 chars | "Category name is required" |
| Re-split rounding (edit) | `savAmount = newAmount − expAmount − invAmount` — absorbs remainder | Automatically handled; no user-visible rounding error |

### Edge cases

**1. Double-confirm guard (salary same cycle)**
If the user opens the Confirm Salary Popup and taps Confirm, then somehow re-opens it before the write completes (unlikely on a single device but possible via rapid navigation), the second tap must be blocked. Guard at the UI level: disable the Confirm button immediately on first tap (a loading flag). At the data layer: check for an existing confirmed salary entry in the current cycle before writing (see §5.3).

**2. Re-split rounding on edit**
When editing income from ₹85,000 to ₹84,999 with a 60-30-10 split:
- Expense: 84,999 × 60 / 100 = 50,999 (integer division, rounds down)
- Investment: 84,999 × 30 / 100 = 25,499 (rounds down)
- Savings: 84,999 − 50,999 − 25,499 = 8,501 (absorbs remainder)
- Sum: 50,999 + 25,499 + 8,501 = 84,999 ✅

Savings always absorbs the remainder. This is the same rounding rule as `addAutoSplit()`. No paise is ever lost.

**3. Deleting a salary entry mid-cycle**
If the user deletes a confirmed salary that was the only income for the current cycle: all three bucket balances drop by the split amounts. The Expense bucket may go negative (if expenses were logged). This is correct behavior — Hundi allows negative balances. The Income tab reverts to `salaryPending` or `empty` state. No special handling beyond the standard data-store change emission + reactive recompute.

**4. Edit income when split has changed since original confirmation**
The user confirmed salary at 60-30-10, then changed split to 70-20-10, then edits the income amount. The re-split uses the CURRENT 70-20-10 split (from the app-settings state), NOT the original 60-30-10. This is a deliberate simplification — historical split percentages are not stored per-entry. The user may be surprised if they notice the sibling amounts changed differently than expected. A note in the Edit screen's split-aware helper copy is the only mitigation. Flag this as OQ-I3 in §14.

**5. Manual income without a transactionGroupId**
Manual income added before this feature was spec'd (pre-implementation) would have `transactionGroupId = null` if the single-row `addEntry()` was incorrectly used instead of `addAutoSplit()`. In the Edit screen: fallback to single-entry update, show banner. In the Delete screen: fallback to single-entry delete, show modified dialog copy. These are defensive branches — standard implementation always uses `addAutoSplit()` which guarantees a non-null group ID.

**6. `incomeSourceType` display for unknown values**
If `bucket_entries.income_source_type` holds a value not present in the current `categories` rows (possible after import/restore of old data), display it as-is without crashing. The `categories` table stores display names directly — no separate mapping needed. Same tolerance pattern as Expense categories (see `08-expense.md §13 edge case 7`).

**7. Salary day 29/30/31 edge case**
`profile.salary_day` accepts 1–31 (the CHECK constraint is `BETWEEN 1 AND 31` — see `src/db/schema.ts:32`). Days 29–31 are clamped to the last valid day of the target month at runtime by `clampDayToMonth` (`src/core/date.ts`). February salary days will fire on Feb 28/29; April/June/November will fire on the 30th. A TODO comment in `onboarding/salary.tsx:21` tracks the pending UX fix for the salary-day picker (F-15).

**8. App killed during Confirm Salary Popup**
The pending `bucket_entries` row remains `status = 'pending'`. On next app open, the pending-income-entries value re-detects it and the Action Needed state re-surfaces. No data is lost.

---

## 14. Open Questions

**OQ-I1: Income Detail for allocation entries in the Expense tab list — RESOLVED**
The Expense tab entry list includes auto-split allocation entries (`kind = 'allocation'`, `bucket_type = 'expense'`). These entries are navigable for VIEWING. From the Income Detail screen (`sfcTj`), the split breakdown card is a navigable list: each of the 3 sibling rows (Expenses / Investments / Savings) shows a trailing chevron and links to that sibling bucket entry's Detail screen. The destination shows the entry read-only — the amount field is locked and a banner reads "This amount is set by your income split. To change it, edit the income entry." There is no reverse cross-link from the sibling Detail back to Income Detail; the Income tab owns the canonical income event view. No "View income source" link is added to the sibling Detail screens.

**OQ-I2: Entry point to Edit Split — RESOLVED**
The "Edit" affordance on the split card present on the Active Income screens (`kkjwX`, `WaUoq`) is the confirmed entry point to `Grbzm` (Edit Split). Tapping the split card or its "Edit split" label navigates to `Grbzm`. This entry point exists in the designed Pencil screens.

**OQ-I3: Edit income re-split uses current split, not historical**
As noted in §13 edge case 4: editing income applies the CURRENT split percentages, not the original split at time of confirmation. This is a simplification. A stricter implementation would store the split snapshot per income entry (e.g., as structured data on the income `bucket_entries` row, or by reading the relative amounts from the existing sibling entries to reverse-compute the original split). Current default: use current split. This may produce unexpected results if the user changed their split since the original confirmation. Product owner should sign off before implementation.

**OQ-I4: Salary cycle state after group delete**
If the user deletes the only confirmed salary entry for the current cycle, should the notification scheduler re-schedule the salary confirmation notification for that cycle? Or does deletion mean "I didn't receive salary this cycle — no reminder needed"? Current default: no re-scheduling. The existing pending entry (if still present) continues to surface the Action Needed UI. If the pending entry was also deleted as part of the group, no further prompting occurs until the next cycle. Flag for confirmation.

---

## 15. Edit Recurring Flow — Screen `se1D6`

### Purpose

`se1D6` is the Income tab's form for editing an existing `recurring_templates` row where `bucket_type = 'income'`. It operates on template rows only — it never reads or writes `bucket_entries`.

**Entry point:** Row tap on an income recurring row in Settings → Manage Recurrings (`MdpFU`). Route: the income-edit-recurring route with `recurring_template_id` as a parameter.

### Form fields (from Pencil `se1D6`)

| Field | Maps to | Notes |
|---|---|---|
| AMOUNT | `recurring_templates.default_amount` (minor units) | Helper text: "Default amount added each month" (not "Amount of income") |
| Income source chips | `recurring_templates.income_source_type` | Same chip row as Add Income (`dADrZ`) |
| REPEATS ON | `recurring_templates.scheduled_day` | Displayed as "Monthly · 25th" |
| Active toggle | `recurring_templates.is_active` | Off = paused; affects list display in `MdpFU` |
| NOTE | `recurring_templates.description` | Optional |
| Delete recurring button | — | Danger button at form bottom; triggers `rDio8` delete dialog |

### Save flow

1. User edits one or more fields → Save button enables.
2. Tap Save → show `Q9IXaB` confirm popup ("Update this recurring?" / "Your changes apply from the next occurrence. Already-confirmed entries stay unchanged.").
3. On "Update": call the recurring-template update operation → pop back to `MdpFU`.
4. On "Cancel": dismiss popup, return to edit form with changes preserved.

### Delete flow

Tapping "Delete recurring" triggers `rDio8` (the shared delete-confirm dialog from `06 §7`). On confirm: call the recurring-template delete operation. Already-confirmed entries from this template are NOT deleted.

### Reactive state

- Read: a single recurring-template value parameterized by `recurring_template_id` — watches the single template row.
- Write: the recurring-template update or delete operation.

**Full architecture context:** `docs/planning/12-settings.md §9.1` (recurring-management architecture decision).

---

## Related Docs

| Document | What it covers relative to this doc |
|---|---|
| [`docs/planning/06-entry-and-confirm-flows.md`](06-entry-and-confirm-flows.md) | Shared foundation: Confirmation Principle (§2), Add-Entry Form (§3), Salary Confirm Popup anatomy (§4.2), Income Auto-Split `addAutoSplit()` (§5), Edit Flow (§6), Delete Flow (§7), Add-Sub-Entity Overlays (§10), Kit Component Mapping (§11), Data-Store Write Patterns (§12), Reactive Propagation (§13), Validation Rules Catalog (§14) |
| [`docs/planning/08-expense.md`](08-expense.md) | Sibling doc — same structure; Expense Detail/Edit/Delete screens `Qsk8N`/`VgDbp`/`K0SI6` are the direct design models for the 3 new Income screens |
| [`docs/planning/12-settings.md §9.1`](12-settings.md) | Recurring-management architecture decision — per-tab edit rationale, dual create paths, shared confirm popup `Q9IXaB`, active/paused status |
| [`docs/overview.md §Income Section`](../overview.md) | Income entry types, confirmation flow, editing/deletion rules, multi-source income, Upcoming section behavior |
| [`docs/overview.md §The Bucket Model`](../overview.md) | Income as one-way totalizer; auto-split mechanics; `transaction_group_id` linking |
| [`docs/overview.md §Key Platform Rules`](../overview.md) | Rules 1, 2, 4, 15 — confirmation, atomicity, per-event splits, forward-only split changes |
| [`docs/tech-overview.md`](../tech-overview.md) | Reactive value hierarchy, bucket-repository interface, ADR-005 (polymorphic table), ADR-015 (transaction_group_id) |
| [`docs/planning/01-phase1-architecture.md`](01-phase1-architecture.md) | Reactive-value conventions, routing constants, async/error patterns, module layout |
| [`docs/planning/02-data-model.md`](02-data-model.md) | `bucket_entries` table with all columns and constraints, `app_settings` table, `profile` table (`salary_day`), `recurring_templates` table, data-access method signatures (esp. `getAutoSplitGroup`), bucket-repository interface, data invariants |
| [`docs/planning/03-onboarding-flow.md`](03-onboarding-flow.md) | Onboarding Split step — same `VIaFc` split setter as `Grbzm`; `addAutoSplit()` called at onboarding completion |
| `design/hundi_design.pen` | All 13 Income screens (9 existing + `sfcTj`/`XWCYC`/`eePLx` detail-edit-delete + `se1D6` edit recurring) referenced by Pencil frame IDs throughout this doc |
| `design/CLAUDE.md` | Pencil rendering rules, token vocabulary — required reading before any `.pen` work |

---

*Created: 2026-05-31*
