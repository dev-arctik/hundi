# Hundi — Project Overview

**Type:** Project Overview
**Version:** v2.1
**Created:** 2026-03-28
**Last Updated:** 2026-06-13
**Status:** Active — Planning Phase

---

**Change Log:**
- v2.1 (2026-05-31) — Home screen hero redesigned: bucket balance card hero replaced by bare bold available-to-spend statement (Expense Remaining, "AVAILABLE TO SPEND" overline, "X days to salary" context). Stat tiles (Daily Budget, Top Category), compact piggy chip, and Recent Activity list documented. Phase 1 Home screen feature table updated to match. Flags added for three Home items from the previous spec not present in the current mockup (per-piggy progress bars, 7-day upcoming events, monthly summary snapshot).
- v2.0 (2026-05-13) — Major reframe to Bucket Model. Every money flow is a signed entry in a typed bucket. Auto-split happens at income event (not as derived budget). Rollover removed; replaced by end-of-month Leftover Redistribute Flow. Retroactive split changes removed. Piggy Banks promoted from Phase 2 to Phase 1 as first-class buckets. See sections: Bucket Model, Percentage Split System, Calendar Month Boundary & Leftover Redistribute Flow, Inter-Bucket Transfers, Piggy Bank, Key Platform Rules. Key Platform Rules #4 and #8 deleted; #2, #9 reframed; new transfer-pairing rule added.
- v1.0 (2026-03-28) — Initial document.

---

## Background

### What Is Hundi?

Hundi is a **manual-first personal finance manager** for Android. The user declares their monthly income, splits it by percentage into three buckets — Expenses, Savings, and Investments — and tracks every money flow as a signed entry against those buckets. There is no bank linking, no UPI integration, no automated transaction detection. The user is in full control of what gets recorded.

**The Problem:** Salaried Indians in their 20s and 30s earn a salary every month but have no reliable system to decide — before spending — how much of that money is for expenses, how much goes to investments, and how much is saved. Finance apps in the market either connect to bank accounts (which many users distrust) or are too complex and feature-heavy to sustain as a daily habit.

**The Solution:** Hundi gives the user one simple decision at the start: how do you want to split your income? Every time income is confirmed, the app atomically divides it into three buckets. The user sees rupee amounts in each bucket — the math runs invisibly. Reminders handle the recurring side. The user confirms everything — nothing is ever auto-logged.

**Goal:** Make the 60-30-10 (or any percentage split) a lifestyle habit that Indians can sustain long-term, with just their phone and no bank credentials.

**Platform:** Mobile app — the reference target is Android; the design is cross-platform-capable, so iOS is possible in future. Android only for initial launch, since India is overwhelmingly Android.

**Play Store Title:** Hundi — Personal Finance Manager

**Origin of the Name:** "Hundi" (હૂંડી) is a financial instrument from Medieval India — a bill of exchange used for trade, credit, and money transfers. The word carries dual meaning: the traditional financial instrument and the temple collection box (hundi), which directly ties into the Piggy Bank feature. Short (5 letters), culturally rooted, easy to spell and remember, and not taken as a standalone personal finance app on the Google Play Store as of March 2026.

---

## Origin Story

Hundi was not designed in a boardroom. It was born from a real system that worked.

From August 2022 to September 2024, the founder (Devansh Raj) managed his personal finances using a hand-built Notion tracker with 5 interconnected databases: Income, Expense, Investment, Savings Used, and a master Finance summary table. Every salary received was entered manually. Every expense was logged with a category tag and payment method. Every SIP and stock purchase was tracked. The percentage split (60-30-10 — Expenses-Investments-Savings) was applied to each income event, and the "Remaining" fields showed how much budget or target was left at any given moment.

The system worked. The discipline held. But the Notion tracker had painful gaps: no reminders for recurring expenses, no income confirmation prompt when salary arrived, no monthly view (only cumulative), and no way to project future wealth. Every entry was fully manual — if you forgot, you backdated it later or lost the record.

**Hundi is the productized version of that exact system** — same philosophy, same mechanics, but with smart notifications, an "Upcoming" confirmation flow, visual monthly/cumulative modes, and (in Phase 2) wealth projections.

---

## What Hundi Is and Is Not

### What Hundi IS
- A manual personal financial record keeper
- A percentage-based budgeting tool that splits each income event before any spending
- A recurring expense/income/investment tracker with confirmation-based notifications
- A future wealth projection tool (Phase 2) that motivates consistent behavior
- An offline-first app that works without internet

### What Hundi IS NOT
- Not a payment app
- Not connected to UPI, bank accounts, or any financial institution
- Not an investment platform (it tracks investments, it doesn't make them)
- Not a conversational or AI-driven app — all interactions are buttons, fields, popups, and toggles
- Not an expense auto-detector (SMS tracking is Phase 2, optional, and user-controlled)

---

## Core Philosophy

Hundi is directly inspired by the **Rich Dad Poor Dad** principle of paying yourself first. The standard approach to budgeting is: earn income, spend what you need, save what's left. That system produces near-zero savings because expenses always expand to fill the available money.

Hundi flips the order:

1. Declare income
2. Immediately allocate Investment % and Savings % off the top
3. Expenses get whatever is left

This is enforced structurally in onboarding: the user sets investment and savings percentages FIRST. Expenses are calculated as the remainder. The user never "decides" how much to spend — they decide how much to invest and save, and the expense budget is what remains.

This philosophy scales elegantly with salary increases: as income grows, the investment bucket grows proportionally, and the user's wealth compounds faster — not just their lifestyle.

---

## The Bucket Model (How Hundi Tracks Money)

This is the core data primitive that everything else is built on. Understanding it makes the rest of the app's mechanics obvious.

### Buckets

Hundi organizes money into **typed buckets**. Every user has:

| Bucket | Type | Purpose |
|--------|------|---------|
| Income | System | Receives all declared income |
| Expense | System | Tracks money available to spend |
| Savings | System | Tracks money set aside for savings |
| Investment | System | Tracks money deployed into investments |
| Piggy Bank (N) | User-created | Goal-based saving, funded from Expense |

Each bucket holds a list of entries. A bucket's **balance** is simply the sum of all its entries. There is no separate "budget" concept — balance IS the budget.

### Signed Entries

Every money flow in Hundi is a **signed entry** on a bucket:

- `+` (positive) — money came into this bucket
- `−` (negative) — money left this bucket

That's the entire data model. There is no "transfer" object, no "budget record", no derived number. Just entries in buckets.

**Example — confirming a ₹40,000 salary with a 60-30-10 split:**

```
Income bucket:     + ₹40,000  (the salary arrived)
Expense bucket:    + ₹24,000  (60% auto-split)
Investment bucket: + ₹12,000  (30% auto-split)
Savings bucket:    + ₹4,000   (10% auto-split)
```

All 4 entries are created **atomically** (same database transaction) and share a `transaction_group_id` so the relationship is always queryable.

**Example — logging an expense:**

```
Expense bucket:  − ₹450  (lunch, Food & Dining, GPay)
```

**Example — transferring month-end surplus to Savings:**

```
Expense bucket:  − ₹3,000  (moved to Savings)
Savings bucket:  + ₹3,000  (from Expense leftover)
```

These two entries share a `transfer_id`. The bucket sums always reconcile — money does not appear or disappear, it only moves.

### Entry Kind

Every entry carries a `kind` value — one of three:

| Kind | Meaning | Examples |
|------|---------|---------|
| `allocation` | Money flowing INTO a bucket from outside the system | Salary auto-split entries (Expense +60k, Investment +30k, Savings +10k); manual income additions |
| `spend` | Money flowing OUT of a bucket as real consumption | Grocery purchase on Expense; hospital emergency on Savings; SIP confirmation on Investment (cash deployed); manual investment buy |
| `transfer` | Paired ±entries moving money between buckets within the system. **Every `transfer` row shifts its bucket's Allocated (signed), with no exceptions** — including piggy funding and redeem. Funding a piggy lowers Expense's Allocated; redeem/withdraw restores it. | Piggy contribution (Expense −1k + Piggy +1k); piggy redeem (Piggy −10k + Expense +10k, paired); planned Savings→Expense move; leftover redistribute (Expense → Savings/Investment) |

The `kind` distinction is what prevents math distortion. All transfer rows shift Allocated the same way — a transfer-out lowers Allocated, a transfer-in raises it. The core invariant holds via the sub-bucket framing: **the Expense section = the Expense bucket + all its piggy sub-buckets. Σ Allocated across (Expense-section, Investment, Savings) always equals total income confirmed.** When Expense funds a piggy, Expense-bucket Allocated falls but the piggy balance rises; Expense-section Allocated is unchanged, so the invariant holds (see Key Platform Rules).

### Why This Model

- **Every event is auditable** — the full history of every rupee is on a timeline, never overwritten
- **Balances never lie** — balance = sum of entries, no cached or derived numbers to fall out of sync
- **Transfers are always paired** — a `transfer_id` links the − and + side of every move; you can always trace where money went
- **Kind prevents math distortion** — Allocated and Spent card totals filter by kind; only the true balance (Remaining) counts everything indiscriminately
- **Negative balances are allowed and meaningful** — if you log an expense before your salary arrives, the Expense bucket goes negative. That's correct — it reflects reality. The balance resolves to positive after the income confirmation fires.

### Universal Allocated / Spent / Remaining Card

Every bucket screen (Expense, Savings, Investment, and each Piggy) shows a top summary card with three numbers:

```
  Allocated   ₹X    (income share + ALL transfer rows, signed — piggy funding included)
  Spent       ₹Y    (sum of − entries where kind = spend, absolute value)
  Remaining   ₹Z    (true bucket balance = signed Σ of ALL confirmed rows)
```

**How each number is calculated:**
- **Allocated** counts income auto-split entries (`kind=allocation`) PLUS every `kind=transfer` row signed. This is the unified transfer rule: every transfer re-plans Allocated, including piggy funding pairs. A transfer-out lowers Allocated; a transfer-in raises it. (Code: `useExpenseData.ts:114–121`, `useInvestmentData.ts:86–94`, `useSavingsData.ts:68–73`.)
- **Spent** counts only real consumption entries (`kind=spend`) — actual purchases, emergency withdrawals from savings, SIP confirmations on Investment (cash deployed to actual investments). Transfers do not count as Spent.
- **Remaining** is the actual bucket balance — every confirmed entry counts (balance = signed Σ of all rows). This is the "what's actually here right now" reading.

These three numbers give the user three readings: what income gave me this bucket (Allocated, net of transfers), how much real consumption (Spent), and what's physically here right now (Remaining).

**Concrete walk-through (Piggy Bank math):**

Setup: Salary ₹100k/month, 60-30-10 split, one active Piggy "WATCH" at ₹1k/month for 10 months.

The **income → 3 bucket invariant** holds via the sub-bucket framing: **Expense-section = Expense bucket + its piggy sub-buckets.** Σ Allocated across (Expense-section, Investment, Savings) = total income confirmed.

```
Month 1 — user spends ₹50k normally + funds WATCH ₹1k:
  Expense card:
    Allocated  ₹ 59,000  (60k allocation − 1k piggy transfer, kind=transfer)
    Spent      ₹ 50,000  (regular purchases, kind=spend)
    Remaining  ₹  9,000  (60k − 50k − 1k = 9k)
  Piggy WATCH balance: ₹1,000
  Expense-section = 59k + 1k = ₹60k = income share ✅

Month 10 cumulative — no spending at all, 10 × ₹1k piggy contributions:
  Expense card:
    Allocated  ₹590,000  (600k income split − 10k piggy transfers)
    Spent      ₹      0
    Remaining  ₹590,000
  Piggy WATCH balance: ₹10,000
  Expense-section = 590k + 10k = ₹600k = 10 × income share ✅

Right after piggy WATCH is redeemed (paired transfer: Piggy −10k + Expense +10k, kind=transfer):
  Expense card:
    Allocated  ₹600,000  ← restored to full income split (redeem is a +transfer, raises Allocated)
    Spent      ₹      0
    Remaining  ₹600,000  (10k net of all piggy round-trips returns)

User then buys the watch (Expense −10k, kind=spend):
  Expense card:
    Allocated  ₹600,000
    Spent      ₹ 10,000
    Remaining  ₹590,000
```

The income-split invariant holds throughout: piggy funding lowers Expense Allocated while the piggy balance rises; redeem restores Expense Allocated when the money returns. At every moment, Expense-section (bucket + piggies) + Investment + Savings = total income confirmed.

**Concrete walk-through (Inter-bucket transfer math — Savings → Expense):**

The unified transfer rule applies to all transfers, including between main buckets (Expense / Savings / Investment). A transfer-out lowers Allocated on the source; a transfer-in raises it on the destination. The sum across buckets is always conserved.

Setup: Salary ₹100k just confirmed (split 60-30-10), no spending yet. User decides to move ₹5k from Savings to Expense to cover an upcoming vacation expense.

```
Before transfer:
  Expense card:
    Allocated  ₹60,000
    Spent      ₹     0
    Remaining  ₹60,000
  Savings card:
    Allocated  ₹10,000
    Spent      ₹     0
    Remaining  ₹10,000

User triggers planned Savings → Expense transfer of ₹5,000
(creates paired ±entries: Savings −₹5,000 + Expense +₹5,000, kind=transfer)

After transfer:
  Expense card:
    Allocated  ₹65,000  ← INCREASED by 5k (transfer row +5k added to Allocated)
    Spent      ₹     0
    Remaining  ₹65,000
  Savings card:
    Allocated  ₹ 5,000  ← DECREASED by 5k (transfer row −5k subtracted from Allocated)
    Spent      ₹     0
    Remaining  ₹ 5,000
```

**Invariant check:** Σ Allocated across buckets = ₹65k (Expense) + ₹5k (Savings) + ₹30k (Investment) = **₹100k** = total income confirmed ✅. The invariant holds before AND after the transfer — the money shifted from one bucket to another, and the + and − exactly cancel at the system level.

### Income Bucket Is Different

The Income bucket is a one-way totalizer, not a balance bucket:

- It only receives `+entries` (kind=allocation): confirmed salary, freelance payments, manual income
- Money "leaves" Income via the auto-split mechanism, but that is recorded as `+entries` on the other buckets — there are no `−entries` on Income itself
- So Income has no meaningful "Spent" or "Remaining" — those concepts don't apply
- The Income screen shows one number: total earned, and a timeline of all income events

Income is a history-of-earnings view, not a balance sheet.

### Color-Coded Entry Lists

Every entry in any bucket's record list is colored by its `kind`. Color is driven purely by kind — not by direction or which buckets are involved:

| Color | Kind | Example entries |
|-------|------|----------------|
| Green (`theme.emerald`) | `allocation` | Salary auto-split → Expense +60k. Investment auto-split +30k. Manual income addition. |
| Red (`theme.red`) | `spend` | Purchases on Expense. Hospital emergency on Savings. SIP confirmation on Investment. |
| Amber (`theme.amber`) | `transfer` — both directions, all bucket pairs | Expense −1k going to piggy (amber). Piggy +1k receiving from Expense (amber). Expense +10k piggy redeem (amber). Piggy −10k redeem debit (amber). Savings −5k → Expense (amber). Expense +5k receiving from Savings (amber). Leftover redistribute (both sides amber). |

**The rule is: `kind='transfer'` → amber, signed both ways (`+` or `−`).** The color is the same regardless of whether money is flowing into or out of a bucket, and regardless of whether the pair involves a piggy or two main buckets. Both sides of every transfer pair are amber. (Source of truth: `src/util/entryVisual.ts:30–33` — `entry.kind === 'transfer'` returns `{ color: theme.amber, label: sign + amount }`.)

Color is the primary signal; an icon (wallet-in, cart, piggy-out, piggy-return) is always paired with the color as a redundant signal for accessibility. Colorblind users rely on the icon, not the color alone. The icon spec lives in `docs/design-overview.md`.

### What Users See

Users never see the underlying entry model directly. They see:

- **Allocated / Spent / Remaining card** on each bucket screen — three numbers that tell the full budget story at a glance
- **Color-coded entry timelines** on each section screen — a dated list of all + and − flows, colored by kind
- **Bucket cards on Home** — a snapshot of all buckets at a glance

The math is invisible. The user just sees how much is in each bucket right now.

---

## The Percentage Split System

When the user first sets up Hundi, they choose how to divide their income into three buckets. This split is applied **at each income confirmation event** — not pooled across the month.

### How the Split Works

Each income event auto-splits individually when confirmed. The split percentages apply to that single income amount.

**Example:** ₹40,000 salary confirmed on Apr 25. With a 60-30-10 split:

| Bucket | % | Amount | Entry created | Kind |
|--------|---|--------|---------------|------|
| Income | — | ₹40,000 | `+₹40,000` (the salary) | `allocation` |
| Expenses | 60% | ₹24,000 | `+₹24,000` (auto-split) | `allocation` |
| Investments | 30% | ₹12,000 | `+₹12,000` (auto-split) | `allocation` |
| Savings | 10% | ₹4,000 | `+₹4,000` (auto-split) | `allocation` |

All 4 entries are `kind=allocation`. This is what makes the Allocated card on each bucket reflect the true income-split total.

If the same user receives a ₹10,000 freelance payment on May 7 (same calendar month), a **separate independent** 4-entry transaction fires:

| Bucket | % | Amount | Entry created | Kind |
|--------|---|--------|---------------|------|
| Income | — | ₹10,000 | `+₹10,000` | `allocation` |
| Expenses | 60% | ₹6,000 | `+₹6,000` | `allocation` |
| Investments | 30% | ₹3,000 | `+₹3,000` | `allocation` |
| Savings | 10% | ₹1,000 | `+₹1,000` | `allocation` |

Incomes are **not pooled**. Each confirmation event triggers its own split. The cumulative bucket balances naturally reflect all events combined.

### Preset Templates (shown during onboarding, fully customizable)

| Template | Expenses | Investments | Savings | Best For |
|----------|----------|-------------|---------|----------|
| 60-30-10 | 60% | 30% | 10% | Default — founder's original system |
| 50-30-20 | 50% | 30% | 20% | Higher savings priority |
| 60-20-20 | 60% | 20% | 20% | Balanced, early career |
| 70-20-10 | 70% | 20% | 10% | High expense phase (e.g., new city) |

The user selects a template and can then freely customize the three percentages. The three values must always sum to 100%.

### Changing the Split Later

If the user changes their split in Settings, the new percentages apply **from the next income confirmation onward**. There is no retroactive option — existing entries in buckets are not recalculated. The app shows: "Your new split will apply from your next income."

---

## Onboarding Flow

1. **Splash screen**
2. **3 onboarding info screens** — introduce the app concept and philosophy
3. **User data collection** — name, age, work profile, how they heard about Hundi. **Salary day** (optional — used to time the end-of-month Leftover Redistribute popup; can be skipped).
4. **Monthly in-hand income** — user enters their actual take-home salary (not CTC). Currency defaults to ₹ but is configurable in settings.
5. **Split setup** — investment and savings percentages are set first (Rich Dad philosophy: plan what you invest and save before spending). Expense percentage is calculated as the remainder. The user sees how each future income event will be divided.
6. **Enter the app** — home screen with the available-to-spend hero statement (Expense bucket Remaining, displayed as a bare bold accent figure)

---

## Navigation Structure

```
Bottom Navigation Bar
├── Home        — Available-to-spend hero + stat tiles + piggy chip + recent activity + quick-add
├── Income      — Confirmed + pending income entries, Upcoming section
├── Expenses    — Expense bucket balance, logged entries, Upcoming section
├── Savings     — Savings bucket balance and entry timeline
└── Investments — Investment ledger, SIP tracking
```

Piggy Bank is accessible from the Home screen (as a compact chip below the hero) and from within the Expenses section. Piggy banks are first-class buckets in Phase 1.

---

## Section Breakdown

### Home Screen

The hero is a single **bare, bold available-to-spend statement** — the Expense bucket's Remaining amount displayed as a giant accent-colored figure, with an "AVAILABLE TO SPEND" overline label above it and an "X days to salary" context line below. It sits directly on the page background with no card, box, or shadow. This is intentional: the Home hero's job is a 3-second "what can I spend?" verdict, distinct from the Expense tab which carries the full Allocated / Spent / Remaining ledger card.

Only the Expense bucket is spent down daily, so fronting its Remaining nudges spending restraint. Savings and Investments are review-not-act buckets reached via their own bottom-nav tabs — they are intentionally not surfaced as hero cards on Home. (A progress-ring or bucket-card hero was considered and dropped: a cumulative spent/allocated ring flatlines over months for a spend-down bucket; a bucket-card layout duplicated the Expense tab.)

Below the hero (as designed in the current mockup):
- **Stat tiles** — two compact tiles: "Daily Budget" (₹/day remaining · days-to-salary) and "Top Category" (the category with highest spend this cycle). The cycle runs from the day the salary was last **confirmed** until the next one is confirmed, so a late salary keeps the old cycle going; without a salary it is the calendar month
- **Piggy chip** — a compact summary row ("₹X parked across N piggies"); tapping opens the Piggy Bank section within Expenses
- **Recent Activity** — a short list of the latest logged entries across all buckets
- **Quick-add FAB** — bottom-right floating button to log a manual expense immediately

> **FLAG — reconcile with doc before finalizing:** The previous spec listed three Home items that do not appear in the current mockup: (1) **Piggy bank goals with progress bars** — the mockup shows a compact piggy chip only (no per-piggy progress bars on Home); confirm if per-piggy progress bars are roadmap or cut. (2) **7-day upcoming events** — not present in the current mockup; the in-tab Upcoming sections on Income/Expenses use a 5-day window; confirm whether a Home-level upcoming events row is still planned. (3) **Monthly summary snapshot** (income received, spent, saved, invested this cycle) — not shown in the current mockup; confirm if this is deferred or removed.

Bucket screens (Expense, Savings, Investments) are reached via the bottom-nav tabs — there are no bucket cards on Home to tap into.

The home screen is the daily touchpoint. Users should be able to see their financial health at a glance in under 3 seconds.

---

### Income Section

The Income section tracks all money the user receives. Unlike Expense, Savings, and Investment buckets, the Income bucket does not show an Allocated / Spent / Remaining card — those concepts don't apply. Income is a one-way totalizer: it only receives `+entries` (kind=allocation) and money "leaves" Income only via the auto-split mechanism, which is recorded as `+entries` on the other buckets (not as −entries on Income). The Income screen shows total earned and a timeline of income events.

**Entry types:**
- **Recurring** — salary, rental income — auto-expected on a set date every month. The app sends a notification on the due date and shows a popup to confirm.
- **Manual** — freelancing, one-off payments — user adds these as they come.

**Income confirmation flow:**
- Bucket balances start at ₹0 until the user confirms income.
- On the day before the expected salary date: a heads-up notification ("Your salary is expected tomorrow").
- On the due date: a confirmation notification fires + an in-app popup appears on next app open.
- The popup has:
  - An **editable amount field** — pre-filled with the expected amount. User can change it (e.g., salary cut due to leaves or deductions).
  - A **Confirm** button — atomically writes 4 entries simultaneously:
    - Income bucket: `+₹X` (the confirmed salary)
    - Expense bucket: `+₹(X × expensesPct/100)` (auto-split)
    - Investment bucket: `+₹(X × investmentsPct/100)` (auto-split)
    - Savings bucket: `+₹(X × savingsPct/100)` (auto-split)
    - All 4 share a `transaction_group_id`.
  - The user sees the rupee breakdown of the split in the popup before confirming — the percentages are invisible; only rupee amounts are shown.
  - A **Deny/Dismiss** button — income did not arrive. Entry is removed or marked accordingly.
- Until the user takes action, the entry is visible in the Income screen marked as **"Pending"**.
- If the user ignores the confirmation, daily reminders fire at a fixed time every day until they respond. No escalation, no timeout, no auto-marking.

**Multi-source income:**
- Each income event is confirmed and split independently. There is no pooling — a salary on Apr 25 and a freelance payment on May 7 each trigger their own 4-entry auto-split transaction.

**Upcoming section:**
- Appears between the top summary card and the logged entries list.
- Visible only when a recurring income entry is within 5 days of its scheduled date.
- Tapping an upcoming item opens the confirmation flow — same editable popup — allowing early confirmation if salary arrives ahead of schedule.
- Once confirmed, the item moves from the Upcoming section into the logged entries list.

**Editing and deletion:** Any income entry can be edited or deleted at any time, with no restrictions.

**Backdating:** Users can log income for any past date across any month, no barriers.

---

### Expense Section

The Expense section tracks all money spent.

**Top summary card** (universal Allocated / Spent / Remaining pattern):

```
  Allocated   ₹X    (allocation entries + ALL transfer rows, signed — piggy transfers shift this)
  Spent       ₹Y    (sum of |entries where kind = spend| — real purchases only)
  Remaining   ₹Z    (true bucket balance — signed Σ of all confirmed entries)
```

Below those three numbers, a **status footnote** shows the total committed to active piggy banks:

```
  Allocated   ₹60,000
  Spent       ₹50,000
  Remaining   ₹ 9,000
  ── ₹10,000 in piggies ──
```

- Shows the **sum of all active piggy bank balances** (e.g., WATCH ₹10k + LAPTOP ₹3k = "₹13,000 in piggies")
- **Hidden automatically** when the user has zero active piggies
- **Excludes archived piggies** — they are history, not active commitments
- **Only appears on the Expense card** — piggies are funded from Expense, so the commitment lives here
- **Tappable** → opens the Piggy Banks list view

This footnote explains a common user question: "I have Remaining ₹9k but I feel like I've only spent ₹50k and got ₹60k — where did the other ₹1k go?" The footnote makes the locked-in piggy amount visible without cluttering the core three numbers.

The Expense bucket balance is the amount currently available to spend (Remaining = sum of all auto-splits received minus all expenses and piggy transfers).

**Entry types:**
- **Recurring** — house rent, phone recharge, water bill, electricity bill. Expected on a set date each month.
- **Manual** — anything the user adds on the spot (food, transport, shopping, etc.)

**Expense confirmation flow (for recurring entries):**
- On the due date, the app shows a notification + popup.
- The popup has:
  - An **editable amount field** — pre-filled with the preset amount. User can change it.
  - A **Confirm** button — a `−entry` is created on the Expense bucket for the confirmed amount.
  - A **Delete/Dismiss** button — expense did not happen this time. Entry removed.
- Nothing is auto-logged. Every expense, including recurring ones, requires the user to explicitly confirm.

**Upcoming section:**
- Same behavior as the Income section's Upcoming section — visible when a recurring expense is within 5 days of its scheduled date.
- Tapping allows early confirmation if the expense arrives ahead of schedule.

**Negative Expense bucket balance:**
- If a recurring expense is confirmed before income has been confirmed for the cycle, the Expense bucket may go negative. The app does not block this — no gating of expenses based on income status.
- The balance will resolve to a correct positive value once income is confirmed and the auto-split fires.

**Expense categories (default set, from real tracker usage):**

| Category | Nature |
|----------|--------|
| Home / Family | Recurring (monthly allowance, rent) |
| Food & Dining | Frequent manual |
| Fun / Discretionary | Manual |
| Hobby / Education | Semi-recurring (classes, bulk payments) |
| Bills & Utilities | Recurring (recharges, subscriptions, electricity) |
| Insurance | Annual recurring |
| Shopping | Manual |
| Gifts | Manual |
| Transport | Semi-recurring (petrol, rides) |
| Credit Card | Recurring (monthly bill) |
| Groceries | Manual |
| Medical / Health | Manual |
| Personal Care | Manual |
| Entertainment | Manual |
| Other | Manual (catch-all) |

**Payment method tracking:** GPay, Cash, Debit Card, Credit Card, UPI (others can be added).

**Editing and deletion:** Any expense entry can be edited or deleted at any time, no restrictions.

**Backdating:** Users can log expenses for any past date across any month, no barriers.

---

### Savings Section

The Savings section is a bucket with its own balance and entry timeline.

**Top summary card** (universal Allocated / Spent / Remaining pattern):

```
  Allocated   ₹X    (allocation entries + ALL transfer rows, signed)
  Spent       ₹Y    (sum of |entries where kind = spend| — emergency uses, etc.)
  Remaining   ₹Z    (signed Σ of all confirmed entries)
```

**How the Savings bucket fills:**
- Every income confirmation atomically adds a `+entry` (kind=allocation) to the Savings bucket (savings % of the confirmed income).
- Manual transfers from Expense (e.g., end-of-month leftover) add `+entries` with kind=transfer.

**Emergency spends from Savings:**
- When the user dips into their savings for an emergency (e.g., hospital ₹15,000), they log a single `−entry` directly on the Savings bucket with a description ("hospital emergency"), kind=spend.
- **No paired entry on the Expense bucket.** Money came from the user's actual savings — it is logged where it actually came from. No double-logging, no inflated aggregates.
- If the user wants to first "convert" savings to spendable money before spending, they do an explicit Savings→Expense transfer (paired ±, kind=transfer) and then spend from Expense. That is a separate deliberate flow, not the default.

**No "Savings Used" mechanic.** Savings is just another bucket — withdrawals are −entries like any other. The current balance is the single authoritative number: positive means savings intact, negative means the user has over-drawn from their savings allocation.

Savings is not a physical account — it's a record of how the money has been tracked and intended. The actual money sits in the user's bank account.

No complex features in Phase 1. Future phases may add savings growth charts in the analytics dashboard.

---

### Investment Section

The Investment section tracks all money deployed into investments — mutual funds, SIPs, stocks, SmallCase, and any other investment instrument the user chooses to record.

**Top summary card** (universal Allocated / Spent / Remaining pattern):

```
  Allocated   ₹X    (allocation entries + ALL transfer rows, signed)
  Spent       ₹Y    (cash actually deployed: SIPs confirmed, manual buys — kind=spend)
  Remaining   ₹Z    (cash earmarked for investing but not yet deployed)
```

"Remaining" here means: cash the user's split has reserved for investing, but hasn't been deployed yet. Once the user confirms a SIP or logs a manual buy, that cash is `kind=spend` and leaves the bucket. The real-world asset value lives in the user's broker — Hundi does not track it.

**Entry types:**
- **Recurring** — SIPs (Systematic Investment Plans) — expected on a set date each month. Same confirmation flow as income and recurring expenses.
- **Manual** — lump sum purchases, one-off investments.

**Cash flow model:**
- **Allocation** — auto-split entry when income is confirmed (kind=allocation). Investment bucket fills.
- **Deploy (buy)** — user confirms a SIP or logs a manual buy: `−entry` on Investment bucket, kind=spend. Cash is deployed; asset lives in the user's broker.

**Sells are not tracked.** Hundi tracks investments as cash flow: allocations from the split land here, and the user logs when they actually invest (SIP or manual buy) as deductions. Sells are not tracked — Hundi is a budgeting app, not a portfolio manager. If the user wants to record cash that returned from selling, they manually log it as Income (which triggers the full auto-split). That is an explicit user choice, not an automatic flow.

**Investment types (default set, from real tracker usage):**

| Type | Nature |
|------|--------|
| Mutual Fund / SIP | Recurring or lump sum |
| Stocks | Lump sum (manual) |
| SmallCase | Lump sum (manual) |
| Other | Custom |

**Editing and deletion:** Any investment entry can be edited or deleted at any time, no restrictions.

---

## The Confirmation Flow (Universal Pattern)

This is Hundi's defining mechanic. It applies to income confirmations, recurring expense confirmations, recurring investment confirmations, and all piggy bank trigger types — including `after_income_split`. There are no exceptions: every entry requires an explicit user tap.

```
Scheduled due date arrives
        |
        v
Notification fires on device
        |
        v
User opens app → Popup appears
        |
   _____|_____
  |           |
Confirm     Deny/Dismiss
  |           |
Entries      Entry removed
written      / not logged
to buckets
```

**Popup contents (always):**
- Description of the entry (e.g., "Salary from Gradscaler — ₹45,000 expected")
- Editable amount field — pre-filled with expected amount, user can change before confirming
- For income confirmations: rupee breakdown of the auto-split shown below the amount field
- Confirm button
- Deny/Dismiss button

**If the user does not act:**
- Entry stays visible on the relevant screen as "Pending"
- Daily reminder notification fires at a fixed time every day
- No auto-marking, no timeout, no escalation. The reminder continues until the user taps Confirm or Deny.

**Upcoming section (early confirmation):**
- Both the Income screen and Expense screen show an "Upcoming" section that becomes visible when a recurring entry is within 5 days of its scheduled date.
- The user can tap the upcoming item and confirm (or deny) early — before the scheduled date — if the payment actually arrived or happened ahead of schedule.
- Outside the 5-day window, the Upcoming section is hidden. No clutter.

---

## Calendar Month Boundary & Leftover Redistribute Flow

Hundi does not have a hard monthly reset. The underlying data is always cumulative — a running sum across all time. However, at the end of each salary cycle, the app prompts the user to do something intentional with any surplus left in their Expense bucket.

### Trigger Timing

| Scenario | When the popup fires |
|----------|---------------------|
| `profile.salary_day` is set | The day BEFORE the next expected salary date (e.g., fires on the 24th if salary day = 25th) |
| `profile.salary_day` is NOT set (skipped during onboarding) | The LAST DAY of the calendar month (e.g., Apr 30, Feb 28) |

The popup only fires if the Expense bucket balance is **positive** at trigger time. If the user has already spent everything (or is negative), no popup fires.

### The Leftover Redistribute Popup

- The app auto-computes the current Expense bucket balance and pre-fills: **"You saved ₹X from expenses this month — redistribute?"**
- The user can distribute any portion of that surplus to their Savings and/or Investment buckets.
- **Partial distribution is allowed** — the destination amounts can sum to any value ≤ the Expense balance. Remaining amount stays in the Expense bucket.
- The user decides how much goes where. The app does not enforce a redistribution amount.

### Entry Creation (Audit Trail)

For each destination the user selects, two paired entries are created (sharing a `transfer_id`, both `kind=transfer`):

```
Expense bucket:       − ₹X  (moved to <destination>, kind=transfer)
<Destination> bucket: + ₹X  (from Expense leftover, kind=transfer)
```

Both sides of a leftover redistribute are `kind=transfer` and therefore amber — the OUT side (Expense −) and the IN side (Destination +) both show amber.

Multiple destinations create multiple pairs. Bucket sums always reconcile — no money appears or disappears.

**Example:** User has ₹8,000 left in Expenses. Redistributes ₹5,000 to Savings and ₹2,000 to Investment. ₹1,000 stays in Expenses.

```
Expense bucket:    − ₹5,000  (moved to Savings, kind=transfer)    [transfer_id: T1]
Savings bucket:    + ₹5,000  (from Expense leftover, kind=transfer) [transfer_id: T1]

Expense bucket:    − ₹2,000  (moved to Investment, kind=transfer)  [transfer_id: T2]
Investment bucket: + ₹2,000  (from Expense leftover, kind=transfer) [transfer_id: T2]
```

After this, Expense bucket balance = ₹1,000. The Savings and Investment Allocated cards DO increase (by +₹5k and +₹2k respectively) because transfer rows shift Allocated under the unified transfer rule. The Expense Allocated falls by −₹7k. The invariant holds: Σ Allocated across all buckets is unchanged — money moved between buckets, not created or destroyed.

### No Rollover Toggle

There is no "Rollover toggle". Surplus in the Expense bucket simply persists into the next cycle — the balance carries forward naturally because Hundi is always cumulative. The Leftover Redistribute popup gives the user a structured moment to do something deliberate with that surplus before the next salary arrives.

---

## Inter-Bucket Transfers

Users can voluntarily move money between buckets. This is not automatic — the user initiates every transfer manually (except auto-piggy-bank triggers, which still require popup confirmation).

Every transfer is implemented as a **paired ±entry pair** sharing a `transfer_id`, with both entries having `kind=transfer`. This ensures bucket sums always reconcile and every transfer is fully traceable.

### Allowed Transfers

| From | To | Use case | Mechanism |
|------|----|---------|-----------|
| Expense | Piggy Bank | Monthly auto-credit (Accept) or manual contribution | Paired ± (Expense −, Piggy +), `kind=transfer` |
| Piggy Bank | Expense | Partial withdrawal OR full redeem | Paired ± (Piggy −, Expense +), `kind=transfer`, shared `transfer_id` — both partial withdrawal and full redeem use this same mechanic. Redeem additionally sets `piggy_banks.status = 'completed'`. See Piggy Bank section for full details. |
| Expense | Savings | End-of-month leftover redistribute | Paired ± (Expense −, Savings +), `kind=transfer` |
| Expense | Investment | End-of-month leftover redistribute | Paired ± (Expense −, Investment +), `kind=transfer` |
| Savings | Expense | Planned move: converting savings to spendable money before spending | Paired ± (Savings −, Expense +), `kind=transfer` |
| Investment | Expense | Rare: moving uninvested cash back to spendable | Paired ± (Investment −, Expense +), `kind=transfer` |

**Note on Savings → Expense:** This is for intentional pre-conversion only. The default emergency path is to log a single −entry on Savings directly (kind=spend). Only use Savings→Expense transfer when the user specifically wants to route the money through the Expense bucket before spending it.

**Note on Investment → Expense:** This covers cash in the Investment bucket that was never deployed (still `kind=allocation` context, just sitting as balance). It does NOT cover investment sells — Hundi does not track sells.

### Not Transfers — Single Entries

These situations do NOT create paired entries:

| Situation | What to log |
|-----------|------------|
| Hospital emergency from Savings | Single `−entry` on Savings bucket, kind=spend. No Expense entry. Money came from Savings — log it there. |
| SIP confirmation / manual investment buy | Single `−entry` on Investment bucket, kind=spend. Cash deployed; asset lives in user's broker. |
| Investment sells | **Not tracked.** If user wants to record returned cash, they manually log it as Income (which triggers auto-split). That is their explicit choice. |

### How It Appears in Each Section

**Expense → Savings example (leftover redistribute):**
- In Expenses: `−₹5,000 moved to Savings` (amber)
- In Savings: `+₹5,000 from Expense leftover` (amber — same paired transfer)

**Piggy redeem example (Expense gets money back):**
- In Expenses: `+₹10,000 credited from WATCH` (amber)
- In Piggy WATCH: `−₹10,000 redeemed` (amber — same paired transfer; piggy balance → ₹0, then archived)

**Piggy partial withdrawal example:**
- In Expenses: `+₹2,000 partial withdrawal from WATCH` (amber)
- In Piggy WATCH: `−₹2,000 partial withdrawal` (amber — same paired transfer)

---

## Piggy Bank

Piggy Bank is a **first-class bucket type** — each piggy bank is its own bucket with its own balance and entry timeline. It is funded entirely from the Expense bucket via paired ± entries. Piggy banks are available in Phase 1.

**Why first-class?** Under the bucket model, a piggy bank IS a bucket — just one with a goal name, target amount, and optional auto-trigger. There is no meaningful difference in the data layer between "an investment bucket" and "a trip fund bucket". The promotion to Phase 1 reflects that the implementation cost is minimal.

**Funding source:** Expense bucket only. Every piggy credit or debit is a paired ±entry between Expense and the Piggy, sharing a `transfer_id`, both `kind=transfer`.

**Name origin:** The "hundi" temple box is itself a piggy bank — the name directly reflects this feature.

### Creating a Piggy Bank

User provides:
- Goal name (e.g., "WATCH")
- Target amount (e.g., ₹10,000)
- Monthly contribution amount (e.g., ₹1,000/month)
- Trigger type — one of three options:
  1. **Direct cut after salary (`after_income_split`)** — when a recurring salary is confirmed, the app spawns a PENDING action-required piggy contribution. The user confirms or denies it explicitly (consistent with Core Rule #1). Consent was given at piggy creation by selecting this trigger, but each contribution still surfaces as a pending action that requires a tap. The paired transfer (Expense − / Piggy +) is only written on confirm.
  2. **Custom date** — user picks any day of the month (1–31) when creating the piggy. The app prompts a confirmation popup on that day each month.
  3. **Manual** — no auto-trigger, no reminders. User initiates contributions on-demand via the Top up button on the piggy detail screen.

Multiple piggy banks can run in parallel (trip fund, gadget fund, emergency fund, etc.).

### Contribution Flow

**Direct cut (trigger 1, `after_income_split`):** When a recurring salary is confirmed, the system spawns a PENDING action-required piggy contribution placeholder. The user sees it on-screen and confirms or denies it — this is NOT a silent auto-deduction. Consent is given at piggy creation (by selecting this trigger type), but each individual contribution still requires a tap to confirm. The paired transfer (Expense − / Piggy +) is only written on confirm. This is consistent with Core Rule #1.

**Custom date and Manual (triggers 2 and 3):** A **confirmation popup** fires before any credit:

> "Add ₹1,000 to WATCH piggy bank?"

| User action | Result |
|-------------|--------|
| **Accept** | Paired entries created: Expense `−₹1,000` (kind=transfer) + Piggy `+₹1,000` (kind=transfer), shared `transfer_id` |
| **Deny** | Skip this cycle. No entries created. |
| **Dismiss (close popup)** | No entries created. Piggy bank shows an **"Action required"** indicator on the card. Subsequent cycle triggers do NOT fire new popups while one is pending — the user must resolve the pending one first. |

**Dismiss timeout / pending count:** If the user dismisses multiple cycles without resolving, the indicator shows a count: "Action required (2 pending)". The user taps the piggy to see a catch-up flow — they resolve each pending month individually (Accept each / Deny each). This prevents popup flooding while keeping the user accountable.

For trigger type 3 (Manual only): user taps "Add contribution" directly from the piggy bank screen whenever they choose.

### Progress Display

- Progress bar showing current balance vs target amount
- Date-stamped entry timeline within the piggy bank (all deposit history)
- Projected completion date based on current contribution cadence

### Partial Withdrawal (Mid-Goal)

The user can withdraw a partial amount at any time — for urgent needs before the goal is complete.

- User selects "Withdraw" from the piggy bank screen and enters an amount (e.g., ₹2,000 from a WATCH with ₹5,000 balance)
- Paired entries created: `Piggy −₹2,000` (kind=transfer) + `Expense +₹2,000` (kind=transfer), shared `transfer_id`
- Piggy remains **active** — it is NOT archived. Progress bar updates to reflect the reduced balance.
- The app shows how the withdrawal affects the projected completion date.
- Same mechanics as a full redeem except: the piggy stays alive, and only the requested amount returns to Expense.

### Full Redeem (Goal Reached or Manual Early Redeem)

**Redeem button visibility depends on goal progress:**

- **When piggy is below 100%:** The Redeem button is NOT shown in the visible action row on the Active Piggy Detail screen. Only **Top up** (primary) and **Withdraw** (secondary, for partial mid-goal withdrawals) are visible. Manual early redeem still exists — it lives in the overflow menu (three-dot icon on the app bar) as a power-user escape hatch. It is discoverable but deliberately excluded from the happy-path eyeline, since giving Redeem equal visual weight at any progress level invites accidental archive.
- **When piggy hits 100%:** A celebration popup fires. Redeem becomes the primary action on the screen.

When the user taps Redeem (either after the goal balance is reached, or via the overflow menu before):

1. **Paired transfer written atomically** — two entries sharing one `transfer_id`:
   - Piggy bucket: `−fullBalance`, `kind=transfer`, `piggy_bank_id` set
   - Expense bucket: `+fullBalance`, `kind=transfer`, description "credited ₹10,000 from WATCH"
2. **Piggy bank archived** — status: `active` → `completed`, `completed_at` timestamped.
3. **Piggy balance becomes ₹0** — the paired redeem entry nets out all historical deposits. Historical deposit entries (+₹1,000 × 10 months) remain intact as an immutable read-only record.
4. The piggy bank entries become **read-only**. No further additions or edits.

When the user later makes the purchase:
- Expense bucket gets `−₹<purchase amount>` as a normal expense entry (kind=spend), with description, category, and payment method
- This is a separate manual step — the user decides when and how to log it

**Net Expense bucket delta after both steps = 0** (redeem +10k, purchase −10k).

### Archived Piggies UI

Completed piggy banks appear in a separate "Completed" section on the Piggy Banks screen:

- Card shows: "WATCH — ₹10,000 redeemed — Oct 2026"
- Tap / "View more" → opens a read-only history: all monthly deposits listed with dates, a timeline, total duration, final balance at redeem
- Cannot edit, delete, or add to archived piggies
- Archived piggies are excluded from the "₹X in piggies" footnote on the Expense card (they are no longer active commitments)

---

## Notifications System

All recurring reminders and confirmation prompts use **local scheduled notifications** — no internet dependency. Server-triggered notifications (from the admin/app owner side) are available for app updates, tips, and announcements.

### Notification Types

| Trigger | Timing | Content |
|---------|--------|---------|
| Upcoming salary | Day before expected salary date | Heads-up: "Your salary is expected tomorrow" |
| Salary due | On the due date | Confirmation prompt: "Did your salary arrive?" |
| Salary ignored | Every day after due date | Daily reminder at fixed time until user responds |
| Recurring expense due | On the due date | Confirmation prompt for the specific expense |
| Recurring investment due | On the due date | Confirmation prompt for the specific investment |
| Piggy bank credit trigger | Custom date trigger (`specific_date`): on the user's chosen day each month. After-salary trigger (`after_income_split`): a PENDING contribution surfaces when salary is confirmed — user confirms or denies. Manual trigger: no notification, user initiates via Top up. | Confirmation popup: "Add ₹X to <piggy bank name>?" (Custom date and after-salary — both require user action. Manual has no trigger.) |
| Piggy bank budget warning | Before contribution date | Warning if Expense bucket may not cover the scheduled amount |
| Expense bucket low balance | When the Expense bucket balance drops below a user-set threshold (configured via the "Budget running low" toggle + "Alert when Expense drops below ₹X" amount field in Notification settings) | Warning: "Your Expense balance is running low." |
| Leftover redistribute | On trigger day (day-before-salary or month-end) | Prompt: "You saved ₹X this month — redistribute?" |
| Piggy bank goal reached | On full balance reached | Celebratory popup prompting redeem |

### Quiet Hours

The user configures a quiet hours window in notification settings. No notifications fire during this window. This is user-controlled — the app does not impose quiet hours by default.

### Server-Triggered Notifications

The app owner (admin) can push notifications from the server for app updates, tips, financial literacy content, or announcements. This exists as a capability even if not actively used frequently, keeping the channel available for user communication.

---

## Analytics and Wealth Projection (Phase 2)

Analytics is the long-term retention hook. Users who see their wealth growing — visually, projected — are far more likely to stay consistent.

### Monthly Tracking
- Full cycle breakdown: income vs expenses vs savings vs investments
- Category-wise expense breakdown with charts
- Cycle-over-cycle comparison

### Wealth Projection Tools

The analytics section provides multiple projection lenses:

| Tool | Description |
|------|-------------|
| **Actual data projection** | Uses the user's real historical data (income, expenses, investments, salary history) to show trends and project forward |
| **Custom calculator** | User inputs custom salary hike % across years. Combined with the current split ratio and a user-chosen expected return rate, it projects total investment corpus over time |
| **Expense projection** | Shows how much the user could spend at different future income levels, based on the current ratio |
| **Inflation-adjusted lifestyle view** | Factors in inflation rate to show how purchasing power and lifestyle look at the current trajectory |

**Actual vs Hypothetical toggle:** A toggle switch in the analytics view lets the user flip between projections based on real tracked data vs manually entered "what-if" numbers.

### Charts

| Chart | Purpose |
|-------|---------|
| Pie chart | Current cycle's split — expenses vs savings vs investments |
| Bar chart | Cycle-over-cycle income, expense, investment trends |
| Line chart | Wealth projection over time |
| Progress bars | Piggy bank goal progress |

---

## Data Strategy

### MVP Data Architecture (Phase 1)

All data is stored **locally on the device**. No account creation, no login, no server, no cloud.

- **Local database** — a local data store on the device (offline-first, fast performance, type-safe access)
- **Backup** — manual export to JSON and CSV formats
- **Restore** — import from exported JSON file
- If the user loses their phone or uninstalls the app without exporting: data is gone.

This keeps Year 1 infrastructure costs at approximately ₹3,100 total (Play Store fee + domain).

### Phase 2 Data Architecture (Growth)

The app will add a backend service (any async web framework) backed by a server database — see tech-overview.md — for optional server sync.

- **Local storage** — continues as primary for speed and offline access
- **Server sync** — when online, data syncs to backend for backup and device recovery
- **Local notifications** — still handled on-device (no internet dependency for reminders)
- **Server-triggered notifications** — admin can push from server for announcements and tips
- **Google Drive backup integration** — optional user-controlled backup

---

## Monetization

**The app is free. Forever.** No ads in the current plan, no mandatory premium tier for Phase 1.

Possible future monetization (if the app grows and the team needs to sustain it):

| Feature | Model |
|---------|-------|
| Cloud sync / backup | Optional paid add-on |
| Premium piggy bank features | Optional paid add-on |
| Advanced analytics / wealth projection | Optional paid add-on |
| Theming / customization packs | Optional paid cosmetic |

The free-forever commitment is a deliberate product and trust decision. Users who manage their money carefully are unlikely to adopt a financial tracking app they feel is trying to monetize them.

---

## Feature Phases

### Phase 1 — MVP

| Feature | Description |
|---------|-------------|
| Income section | Multiple sources, recurring + manual tagging, confirmation flow, Upcoming section |
| Expense section | Recurring + manual, bucket balance tracking, confirmation flow, Upcoming section, 15 default categories |
| Savings section | Bucket with +/- entries; withdrawal = − entry with description; no "Savings Used" mechanic |
| Investment section | Recurring SIPs + manual entries, investment ledger; deploys cash as kind=spend entries. Sells are not tracked. |
| Percentage split | Preset templates + full customization; split applies at each income event; changes always apply from next income |
| Bucket Model | Income, Expense, Savings, Investment buckets; every money flow is a signed entry with a `kind` (allocation / spend / transfer); paired ± entries with `transfer_id` for all transfers; universal Allocated/Spent/Remaining card on every bucket screen |
| Home screen | Available-to-spend hero (Expense Remaining, bare bold accent figure · "X days to salary" context), daily budget + top-category stat tiles, compact piggy chip, recent activity list, quick-add FAB |
| Bottom navigation bar | Home, Income, Expenses, Savings, Investments |
| Piggy Bank | First-class bucket type; funded from Expense only; 3 trigger types: (1) After salary split (`after_income_split`) — salary confirm spawns a PENDING piggy contribution; user confirms/denies each; (2) Custom date (`specific_date`) — confirmation popup on chosen day each month; (3) Manual — on-demand via Top up button. Dismiss-pending counter for missed cycles. Partial withdrawal (mid-goal, Withdraw button). Redeem button hidden until 100% goal reached — early redeem available via overflow menu only. Redeem = real paired Piggy −/Expense + transfer (piggy balance → ₹0), then piggy archived. Completed-piggy cards show goal amount / deposit sum (not live balance). Archived piggies in read-only Completed section. |
| Inter-bucket transfers | Signed entries with `transfer_id`; Leftover Redistribute at cycle end |
| Calendar month boundary | Leftover Redistribute popup (fires day-before-salary or month-end, if Expense balance > 0) |
| Notifications | Salary day-before heads-up, due-date confirmation, daily reminders, Expense bucket low-balance warning (user-configurable threshold in Notification settings), piggy bank credit trigger, leftover redistribute prompt |
| Quiet hours | User-configurable notification quiet window |
| JSON + CSV export/import | Manual backup and restore |
| Currency configuration | Default ₹, configurable in settings |
| Privacy policy page | Hosted on personal subdomain (required by Play Store) |

### Phase 2 — Growth

| Feature | Description |
|---------|-------------|
| Analytics dashboard | Monthly breakdown, category charts, cycle-over-cycle comparison |
| Wealth projection engine | Step-up SIP modeling, salary growth scenarios, inflation-adjusted view, actual vs hypothetical toggle |
| Server sync | Backend data sync for device recovery |
| Google Drive backup | Optional user-controlled cloud backup |
| SMS tracking | Optional, user-enabled. Reads bank SMS on-device to surface detected transactions for user confirmation. No server involvement. (Requires careful Play Store policy compliance.) |

### Phase 3 — Polish

| Feature | Description |
|---------|-------------|
| Theming | Light / dark / custom color themes |
| Yearly financial summary | Annual report export |
| Home screen widget | Budget remaining widget on Android home screen |
| App icon and branding | Final icon design and brand identity |

---

## Key Platform Rules

1. **User confirms everything** — no income, expense, investment, or piggy bank credit is ever auto-logged. Every entry requires an explicit user action (tap Confirm or tap Add). This includes `after_income_split` piggy contributions — when a recurring salary is confirmed, a PENDING piggy action surfaces and the user confirms or denies each one individually. There are no silent deductions.
2. **Income confirms, buckets fill atomically** — Bucket balances start at ₹0. Income confirmation atomically writes `+entries` to the Income bucket and the 3 split-receiving buckets (Expense, Investment, Savings). The Expense bucket can go negative before income arrives — the app allows it and resolves correctly after confirmation.
3. **Percentages always sum to 100%** — the three split values must add up to exactly 100% at all times. This is enforced by the UI.
4. **Each income event triggers its own auto-split — incomes are NOT pooled** — a salary on Apr 25 and a freelance payment on May 7 each trigger independent 4-entry transactions. There is no month-end pooling step.
5. **Every entry has a kind: `allocation`, `spend`, or `transfer`** — the Allocated and Spent numbers on each bucket card filter by kind. Remaining is the true balance and counts every entry regardless of kind. **Unified transfer rule: every `kind=transfer` row shifts its bucket's Allocated (signed), with no exceptions** — including piggy funding and redeem. Funding a piggy lowers Expense's Allocated; redeem/withdraw restores it. (Code: `useExpenseData.ts:114–121`, `useInvestmentData.ts:86–94`, `useSavingsData.ts:68–73`.)
6. **Σ Allocated across the Expense-section + Investment + Savings always equals total income confirmed** — this is the math invariant that protects against drift. The **Expense-section = Expense bucket + its piggy sub-buckets**. When Expense funds a piggy (transfer-out), Expense-bucket Allocated falls and the piggy balance rises; Expense-section Allocated is unchanged, invariant holds. Main-bucket transfers shift Allocated equally between source and destination (one bucket loses what the other gains), invariant holds. If any operation violates this invariant, it's a bug.
7. **Money exits the bucket where it actually came from — no double-logging** — a hospital emergency from savings is a single `−entry` on Savings (kind=spend). There is no paired entry on Expense. The user logs from the bucket the money actually came from.
8. **Entry color encodes kind** — Green (`theme.emerald`) = allocation, Red (`theme.red`) = spend, Amber (`theme.amber`) = transfer (both sides of every pair, both directions). Color is determined solely by `kind`, not by direction or which buckets are involved. Source of truth: `src/util/entryVisual.ts`. Color is the primary signal; an icon is always paired with it for accessibility.
9. **No data is auto-deleted** — entries can be edited or deleted by the user at any time, but the app never automatically removes, expires, or archives data (except piggy banks being archived on redeem, which is user-initiated).
10. **Backdating is unrestricted** — users can log entries for any past date in any past month without warnings or flags.
11. **Pending entries are always visible** — any recurring item that has not been confirmed appears on its respective screen marked "Pending" until the user acts.
12. **Piggy Banks are sub-buckets of Expense** — each piggy bank has its own balance and entry timeline, funded by paired ± `kind=transfer` entries between Expense and the Piggy. Like all transfers, these shift Allocated: funding a piggy lowers Expense Allocated, redeem raises it back. The income-split invariant holds via the Expense-section framing (Expense bucket + all its piggies = total Expense income share). Piggy deposits come from the Expense bucket, not from the income percentage split directly — they are user-initiated (or trigger-initiated, with popup). The income split always goes to exactly 3 buckets (Expense / Investment / Savings), never to a piggy directly. (Code: `addAutoSplit()` at `src/db/repository.ts:194–230`.)
13. **Every transfer is a paired ± entry pair** — every movement of money between buckets creates two entries sharing a `transfer_id`, both `kind=transfer`: a `−entry` on the source bucket and a `+entry` on the destination bucket. Bucket sums always reconcile.
14. **Hundi tracks investments as cash flow, not portfolio** — when cash is deployed (SIP confirmed, manual buy), it leaves the Investment bucket (kind=spend). The real-world asset value lives in the user's broker. Sells are not tracked.
15. **Split changes always apply from the next income** — changing split percentages in Settings never recalculates existing entries. The new split applies from the next income confirmation onward.
16. **Single profile, single device (Phase 1)** — one user profile per device. No multi-profile, no account sharing, no login in Phase 1.

---

## Future Considerations

| Area | Note |
|------|------|
| Multi-profile support | Deferred to post-MVP. Could allow couples or family members to maintain separate profiles on one device. |
| iOS launch | The cross-platform-capable codebase supports it. Skipped Phase 1 due to ₹8,000/year App Store fee and India being overwhelmingly Android. |
| Couple / family mode | Not planned — Hundi is designed for individual finance management. Would need significant product rethinking. |
| Bank linking | Explicitly out of scope. The manual-first philosophy is a feature, not a limitation. |
| Auto-categorization | Not planned for MVP. Category selection is a deliberate manual step to keep the user engaged with their own data. |
| Recurring expense smart detection | Possible Phase 3 enhancement — if a user manually logs the same amount to the same category repeatedly, suggest converting it to a recurring entry. |

---

*Document version: 2.1*
*Created: 2026-03-28*
*Last Updated: 2026-06-13*
*Sources: overview-qa.md (26 Q&A answers), notion-tracker-reference.md (founder's 2022–2024 Notion tracker), Hundi_App_Blueprint.md (v2 app blueprint), bucket-model-qa (7 locked decisions, 2026-05-13), home-hero-redesign (commit 89c7d15, 2026-05-31)*
