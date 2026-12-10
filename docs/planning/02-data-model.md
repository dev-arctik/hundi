# Hundi — Data Model & Schema

**Type:** Implementation Guide
**Status:** Approved — Ready for Implementation
**Created:** 2026-04-20
**Last Updated:** 2026-04-20
**Change Log:** v1.1 — made cycle_id NOT NULL on entry tables (orphan-prevention); added DB CHECK on profile.salary_day (consistency with recurring_templates); dropped confirmed_income_total cache column on salary_cycles (compute on demand via indexed SUM — see decision 17).
**Author:** Devansh Raj

---

## Summary

This document is the single source of truth for Hundi's Phase 1 data model (Bucket Model, v2.0 / v3 additive). It is stack-agnostic: it describes the data **concepts, entities, fields, constraints, queries, and invariants** so a developer in any language/framework can implement it on top of a local relational store. It defines all 6 entities, their fields and types, all 6 data-access contracts (method name · return shape · purpose), the `BucketRepository` service-layer interface, the data-store assembly, seed data, the migration strategy, index rationale, canonical query patterns, and all data invariants with their enforcement layer.

A developer should be able to open this doc, implement exactly what is written, run the codegen / build step (if their data-access layer uses one), and have a working local store with no guesswork.

**Scope:** Phase 1 only. The schema is designed so Phase 2 additions are additive (new columns, new tables via numbered migrations) — no Phase 1 table will need structural changes.

**The fundamental shift from v1.x:** The old schema had 13 tables, including 4 specialized entry tables (`income_entries`, `expense_entries`, `savings_entries`, `investment_entries`), a `salary_cycles` table, a `split_configurations` table, a `notification_state` table, and 4 lookup tables. These are all replaced by 5 tables centered on the Bucket Model primitive: every money flow is a signed entry in a typed bucket. See §Design Decisions for the full rationale.

---

## Design Decisions

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Amounts stored as **integer minor units** (paise; ₹1 = 100 paise) | Integer money eliminates float rounding errors in financial math. The display layer divides by 100. A 64-bit integer safely handles lifetime totals without overflow — pick a 64-bit integer type in your store. |
| 2 | Dates stored as native datetime values | Store as ISO 8601 internally to avoid epoch-int conversion bugs. The `date` column on `bucket_entries` is the user-provided date (can be backdated). `created_at` / `updated_at` are insert-time metadata. |
| 3 | All PKs are auto-incrementing integers | Simpler than UUIDs; single-device Phase 1 needs no globally unique IDs. `transaction_group_id` and `transfer_id` use short UUIDs because they link entries across rows. Per-row `uid` columns (added in migration v4) give each row a globally-unique fingerprint for backup/restore de-duplication — the PK stays auto-increment for local FK efficiency. |
| 4 | Hard-delete everywhere | No `deleted_at` column. A row removed from UI is gone from the store. YAGNI — soft-delete adds complexity with no Phase 1 benefit. |
| 5 | One polymorphic `bucket_entries` table replaces 4 specialized entry tables | The v1.x schema duplicated 90% of columns across `income_entries`, `expense_entries`, `savings_entries`, `investment_entries`. One table with a `bucket_type` enum discriminator gives one data-access contract, one repository, one reactive stream. Balance query is a simple `SUM(amount_paise) WHERE bucket_type = ?`. See ADR-005 in `tech-overview.md`. |
| 6 | `salary_cycles` and `split_configurations` removed | Cycle math (start/end boundary) is computed from `profile.salary_day` + date context when needed for the Leftover Redistribute popup — no table needed. Current split lives in `app_settings`. Historical splits are implicit in auto-split transaction groups (the relative amounts of the 3 receiving entries encode the ratio). See ADR-005. |
| 7 | `notification_state` table removed | Pending confirmation queue is now identified by `bucket_entries.status = 'pending'`. Pending entries ARE the queue. This eliminates a join between notification rows and entry rows. |
| 8 | Lookup tables removed (`categories`, `payment_methods`, `income_source_types`, `investment_types`) | All per-type fields are inline text columns on `bucket_entries`, backed by compile-time constants in the shared/core layer. No user-editable lookup tables in Phase 1. If needed in Phase 2, add via a numbered migration. **ADDENDUM (migration 0004):** A `categories` table was re-introduced to replace compile-time constants and kv-prefs for 4 polymorphic taxonomies: `expense`, `payment_method`, `spend_reason`, and `investment_type`. See "Tables Re-added" note below and §Table Definitions §`categories`. |
| 9 | `app_settings` promoted from lightweight key-value preferences to a store table | Split percentages must participate in JSON backup/restore. `theme_mode` and `currency_symbol` remain in lightweight key-value preferences — they are display-only with no financial meaning. |
| 10 | Piggy banks are first-class Phase 1 tables | Under the Bucket Model, a piggy bank IS a bucket with a goal name and optional auto-trigger. The data-layer cost is near-zero — just a `piggy_banks` table and a `piggy_bank_id` FK column on `bucket_entries`. Promoted from Phase 2 to Phase 1. |
| 11 | Transfer subtype (piggy vs main-bucket) derived at query time, not stored | A `transfer` entry is a piggy transfer if ANY entry in the same `transfer_id` group has a non-null `piggy_bank_id`. Storing a `transfer_subtype` column would risk it drifting out of sync with the actual data. The derivation is a cheap subquery. This applies to redeem too — redeem is a real paired Piggy −/Expense + transfer, so both sides have a partner with `piggy_bank_id` set and are correctly classified as piggy transfers. |
| 12 | `kind` column distinguishes allocation / spend / transfer | This is what makes Allocated/Spent/Remaining filterable without separate tables or cached fields. `allocation` = income auto-split entries. `spend` = real consumption. `transfer` = paired ± moves between buckets. |
| 13 | Rollover is gone — not a stored concept | Surplus in the Expense bucket persists naturally because the data model is always cumulative. The Leftover Redistribute popup gives the user a structured moment to act on surplus before the next salary cycle. No column or flag needed. See ADR-009 in `tech-overview.md`. |
| 14 | `is_recurring` + `recurring_template_id` on `bucket_entries` | Preserved from v1.x convention. `is_recurring = true` + non-null `recurring_template_id` identifies entries spawned from a template. Useful for Upcoming section queries and notification scheduler. |
| 15 | One data-access contract per table | Each table gets its own data-access object (a thin per-entity query interface). `BucketRepository` composes the bucket-entries and piggy-bank access objects and exposes typed service-level methods. |
| 16 | Streams for lists, one-shot reads for lookups | Naming convention: `watchAll...` / `watchForBucket(...)` return a **reactive stream** (re-emits when the underlying data changes); `getById(...)` returns a **one-shot value**. Mutations return nothing (void) or the new row id. |

---

## ER Diagram

```
┌─────────────────────────────────────┐
│              profile                │  Singleton (id=1)
│  id (PK, CHECK id=1)                │  Gates routing via the reactive profile value.
│  name, age                          │  monthly_expected_income is a hint for
│  work_profile (nullable)            │  the upcoming-salary notification — NOT
│  how_heard (nullable)               │  a cached balance.
│  currency_code (default 'INR')      │
│  monthly_expected_income (paise)    │
│  salary_day (nullable, 1-31)        │  Used to time Leftover Redistribute popup.
│  onboarding_completed               │
│  created_at, updated_at             │
└─────────────────────────────────────┘

┌─────────────────────────────────────┐
│            app_settings             │  Singleton (id=1)
│  id (PK, CHECK id=1)                │  Current active split percentages.
│  expenses_pct                       │  CHECK: sum of all 3 pcts = 100.
│  investments_pct                    │  quiet_hours in HH:MM format (nullable).
│  savings_pct                        │  theme_mode + currency_symbol stay in
│  quiet_hours_start (nullable HH:MM) │  lightweight key-value prefs — display-only.
│  quiet_hours_end (nullable HH:MM)   │
│  notify_salary_reminders BOOL       │  ← added v3 (migration): notification toggles
│  notify_recurring_reminders BOOL    │    and expense-low threshold.
│  notify_piggy_reminders BOOL        │    See §6 (notification_records) and
│  notify_budget_alerts BOOL          │    §Migration Plan for v3 details.
│  expense_alert_threshold_paise INT  │
│  notify_cycle_nudges BOOL           │
│  notify_app_updates BOOL            │
│  updated_at                         │
└─────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│                            bucket_entries                                │
│                     (the heart of the Bucket Model)                     │
│                                                                          │
│  id (PK autoincrement)                                                   │
│  uid          TEXT  NOT NULL  UNIQUE  (UUID, auto-minted on insert — v4)│
│  bucket_type  TEXT  NOT NULL (income|expense|savings|investment|piggy)   │
│  kind         TEXT  NOT NULL (allocation|spend|transfer)                 │
│    CHECK: bucket_type='income' → kind='allocation' AND amount_paise > 0 │
│  piggy_bank_id  INT  nullable  FK → piggy_banks.id                       │
│    CHECK: bucket_type='piggy' XOR piggy_bank_id IS NULL                  │
│  amount_paise  INT  NOT NULL  CHECK(amount_paise != 0)                   │
│  date          DATETIME  NOT NULL  (user-provided, can be backdated)     │
│  description   TEXT  nullable                                            │
│  transaction_group_id  TEXT  nullable  (UUID — auto-split group, 2–4 rows) │
│  transfer_id   TEXT  nullable  (UUID — paired ± transfer pair)          │
│  status        TEXT  NOT NULL  (confirmed|pending)                       │
│  is_recurring  BOOL  NOT NULL                                            │
│  recurring_template_id  INT  nullable  FK → recurring_templates.id      │
│  income_source_type  TEXT  nullable  (income entries only)              │
│  expense_category    TEXT  nullable  (expense/savings entries)          │
│  payment_method      TEXT  nullable  (expense/savings entries)          │
│  investment_type     TEXT  nullable  (investment entries only)          │
│  note                TEXT  nullable  (any bucket — migration 0005)      │
│  created_at  DATETIME  NOT NULL                                          │
│  updated_at  DATETIME  NOT NULL                                          │
└──────┬──────────────────────────────────────────────┬────────────────────┘
       │ FK piggy_bank_id                             │ FK recurring_template_id
       ▼                                              ▼
┌──────────────────────────────┐   ┌────────────────────────────────────────┐
│         piggy_banks          │   │           recurring_templates          │
│                              │   │                                        │
│  id (PK autoincrement)       │   │  id (PK autoincrement)                 │
│  uid TEXT NOT NULL UNIQUE    │   │  uid TEXT NOT NULL UNIQUE              │
│    (UUID, auto-minted — v4)  │   │    (UUID, auto-minted — v4)            │
│  name  TEXT  NOT NULL        │   │  bucket_type  TEXT  NOT NULL           │
│  goal_amount_paise  INT > 0  │   │    (income|expense|investment)         │
│  monthly_amount_paise INT null│   │  piggy_bank_id  INT  nullable          │
│  trigger_type  TEXT NOT NULL │   │    FK → piggy_banks.id                 │
│    (after_income_split|      │   │  default_amount_paise  INT  > 0        │
│     specific_date|manual)    │   │  description  TEXT  NOT NULL           │
│  trigger_day  INT nullable   │   │  scheduled_day  INT  1-31              │
│    (1-31; only if            │   │  investment_type  TEXT  nullable        │
│     trigger_type=specific)   │   │    (v3: only for investment templates)  │
│  status  TEXT  NOT NULL      │   │  is_active  BOOL  NOT NULL             │
│    (active|completed)        │   │  created_at, updated_at                │
│  action_required  BOOL       │   └────────────────────────────────────────┘
│  pending_action_count  INT   │
│  created_at  DATETIME        │
│  completed_at  DATETIME null │
└──────────────────────────────┘
```

**Amount storage:** All amounts are stored as **integer minor units** (paise; ₹1 = 100 paise) to eliminate float rounding errors. Display layer divides by 100.

**Auto-split example (₹40,000 salary, 60-30-10 — all three receivers non-zero → 4 rows):**

```
bucket_entries: +4000000  bucket_type=income,      kind=allocation, transaction_group_id=TG1
bucket_entries: +2400000  bucket_type=expense,     kind=allocation, transaction_group_id=TG1
bucket_entries: +1200000  bucket_type=investment,  kind=allocation, transaction_group_id=TG1
bucket_entries: +400000   bucket_type=savings,     kind=allocation, transaction_group_id=TG1
```

Note: if a receiver's computed share is 0 (0% split, or a sub-paise amount that floors to 0), that row is skipped — `CHECK (amount_paise != 0)` forbids zero-amount entries. A group can be 2–4 rows (income entry always written; up to 3 receiver entries). The non-skipped receivers still sum to exactly `incomeAmountPaise`.

**Inter-bucket transfer example (₹3,000 from Expense → Savings):**

```
bucket_entries: -300000  bucket_type=expense,   kind=transfer, transfer_id=T1
bucket_entries: +300000  bucket_type=savings,   kind=transfer, transfer_id=T1
```

**Piggy bank contribution example (₹1,500 from Expense → "Trip to Goa"):**

```
bucket_entries: -150000  bucket_type=expense,  kind=transfer, transfer_id=T2
bucket_entries: +150000  bucket_type=piggy,    kind=transfer, transfer_id=T2, piggy_bank_id=3
```

---

## Tables Removed from v1.x (and Why)

| Removed Table | v1.x Role | v2.0 Replacement |
|---------------|-----------|-----------------|
| `income_entries` | Stored income records | Rows in `bucket_entries` with `bucket_type = 'income'` |
| `expense_entries` | Stored expense records | Rows in `bucket_entries` with `bucket_type = 'expense'` |
| `savings_entries` | Stored savings withdrawals ("Savings Used") | Rows in `bucket_entries` with `bucket_type = 'savings'` and `kind = 'spend'` |
| `investment_entries` | Stored investment records | Rows in `bucket_entries` with `bucket_type = 'investment'` |
| `salary_cycles` | Materialized salary period boundaries | Removed. Calendar-month cycle math is computed from `profile.salary_day` + date context when needed (e.g., for the Leftover Redistribute popup trigger). No persistent cycle row. |
| `split_configurations` | Versioned split history with `effective_from_date` + FK on each cycle | Removed. Current split lives in `app_settings`. Historical split ratios are implicit in auto-split transaction groups — the relative amounts of the 3 receiving entries for a given `transaction_group_id` encode exactly what split was applied. |
| `notification_state` | Pending confirmation queue tracker | Replaced by `bucket_entries.status = 'pending'`. Pending entries ARE the queue. |
| `categories` | Expense category lookup | Originally replaced by inline text + constants (Design Decision #8). **Re-added in migration 0004** as a polymorphic DB table covering `expense`, `payment_method`, `spend_reason`, and `investment_type` taxonomies. See §Table Definitions §`categories`. |
| `payment_methods` | Payment method lookup | Replaced by `categories` table (taxonomy=`payment_method`) in migration 0004. |
| `income_source_types` | Income source type lookup | Inline in `bucket_entries.income_source_type` as text; backed by `categories` table (taxonomy=`income`) via `useCategories('income')`. |
| `investment_types` | Investment type lookup | Replaced by `categories` table (taxonomy=`investment_type`) in migration 0004. |

---

## Table Definitions

All tables live in the local data store. Every table uses an auto-incrementing integer `id` as its primary key. Foreign-key enforcement must be enabled on every connection (in some stores, e.g. SQLite, this is off by default and must be turned on explicitly — see §Database Class) so all FK references are enforced at runtime.

Each entity is defined below as a field table: **field name · type · nullable · constraints · notes**. Types are generic (integer / text / boolean / datetime). Enum-valued columns store the enum's string name (see §Enums).

### 1. `profile`

**Purpose:** Single-row singleton. Written when onboarding completes. Gates all routing via the reactive profile value.

The singleton constraint is enforced at the store level: `CHECK (id = 1)` rejects any INSERT with `id != 1`. Auto-increment starts at 1, so the first INSERT succeeds; a second INSERT would try `id = 2`, which the CHECK rejects.

| Field | Type | Nullable | Constraints / Default | Notes |
|---|---|---|---|---|
| `id` | integer | no | PK, auto-increment, `CHECK (id = 1)` | Singleton row. |
| `name` | text | no | | User's name. |
| `age` | integer | yes | validated 12–99 at app layer | Required to complete onboarding. The onboarding `submit()` guard asserts age is non-null and in range before running the transaction. Stored as nullable at the store level so the pre-seeded empty profile row (inserted at first-install) can hold a null age until onboarding completes. |
| `work_profile` | text (enum) | yes | | Enum stored as string: `salaried` / `freelancer` / `business` / `student` / `other`. |
| `how_heard` | text | yes | | How the user discovered the app. |
| `currency_code` | text | no | default `'INR'` | ISO 4217 currency code. |
| `monthly_expected_income` | integer (paise) | no | default `0` | Pre-fills the income confirmation popup for the upcoming-salary notification. `0` means salary was skipped during onboarding. NOT a cached bucket balance. |
| `salary_day` | integer | yes | `CHECK (salary_day IS NULL OR BETWEEN 1 AND 31)` | Day 1–31 salary is expected each month. Used to time the Leftover Redistribute popup (day before salary) and upcoming-salary notifications. Null if the user skipped salary-day setup → popup fires on last calendar day. Days 29–31 are allowed; at runtime the notification scheduler and cycle math clamp them to the last valid day of the target month using a day-clamp helper in the core date-utilities layer (e.g. day 31 fires on Feb 28/29, Apr 30). |
| `onboarding_completed` | boolean | no | default `false` | |
| `created_at` | datetime | no | | |
| `updated_at` | datetime | no | | |

**Example row:**
`(1, 'Devansh Raj', 26, 'salaried', 'Friend', 'INR', 4800000, 25, true, 2026-04-20T10:00:00, 2026-04-20T10:00:00)`

---

### 2. `app_settings`

**Purpose:** Singleton settings row. Stores the current active split percentages and quiet-hours window. Promoted from lightweight key-value preferences to a store table so these values participate in JSON backup/restore. `theme_mode` and `currency_symbol` remain in lightweight key-value preferences — they are display-only and have no financial meaning.

Singleton constraint: only `id = 1` can ever exist. If the user changes their split, this row is updated (upsert on `id = 1`) — no history table needed. History is implicit: each auto-split transaction group's amounts encode the split that was active at that moment (see Design Decision #6).

| Field | Type | Nullable | Constraints / Default | Notes |
|---|---|---|---|---|
| `id` | integer | no | PK, auto-increment, `CHECK (id = 1)` | Singleton row. |
| `expenses_pct` | integer | no | `>= 0`; sum-of-three `= 100` | Current active split. `expenses_pct = 100 − investments_pct − savings_pct`. |
| `investments_pct` | integer | no | `>= 0` | |
| `savings_pct` | integer | no | `>= 0` | |
| `quiet_hours_start` | text | yes | | HH:MM string (e.g., `'22:30'`). Null = no quiet hours. No notifications fire in this window. |
| `quiet_hours_end` | text | yes | | HH:MM string. |
| `notify_salary_reminders` | boolean | no | default `true` | ← added v3. Notification-category toggle. |
| `notify_recurring_reminders` | boolean | no | default `true` | ← added v3. |
| `notify_piggy_reminders` | boolean | no | default `true` | ← added v3. |
| `notify_budget_alerts` | boolean | no | default `true` | ← added v3. |
| `notify_cycle_nudges` | boolean | no | default `true` | ← added v3. |
| `notify_app_updates` | boolean | no | default `true` | ← added v3. Phase 2: controls admin-push notifications. Present in Phase 1 so the Settings UI can render the toggle as a placeholder — dispatch not implemented yet. |
| `expense_alert_threshold_paise` | integer (paise) | no | default `500000`; `CHECK (>= 0)` | ← added v3. Paise value below which the expense-low-balance alert fires (type 8). Default `500000` = ₹5,000 — sensible for a ₹40k–₹85k/month salary with a 60% expense split. Settings UI enforces a minimum ₹100 (`10000` paise) to prevent accidental zero. |
| `updated_at` | datetime | no | | |

The notification scheduler reads the toggle columns before scheduling any alarm — `false` = no-op. Each toggle controls one notification category; default = `true` (all on at install).

**Constraints:** `CHECK (id = 1)`; `CHECK (expenses_pct + investments_pct + savings_pct = 100)`; `CHECK (expenses_pct >= 0 AND investments_pct >= 0 AND savings_pct >= 0)`; `CHECK (expense_alert_threshold_paise >= 0)`.

**Example row (v2 / pre-v3):**
`(1, 60, 30, 10, null, null, 2026-04-20T10:00:00)`

**Example row (v3+):**
`(1, 60, 30, 10, null, null, true, true, true, true, true, true, 500000, 2026-04-20T10:00:00)`

---

### 3. `bucket_entries`

**Purpose:** The single source of truth for every money flow in the app. One row per entry across all buckets — Income, Expense, Savings, Investment, and all Piggy Banks. The `bucket_type` column is the polymorphic discriminator. The `kind` column enables Allocated / Spent / Remaining sub-totals without separate tables or cached aggregates. A bucket's balance is always computed as `SUM(amount_paise) WHERE bucket_type = ? AND status = 'confirmed'`.

This one table replaces the four specialized entry tables from v1.x (`income_entries`, `expense_entries`, `savings_entries`, `investment_entries`).

| Field | Type | Nullable | Constraints / Default | Notes |
|---|---|---|---|---|
| `id` | integer | no | PK, auto-increment | |
| `uid` | text | no | UNIQUE; auto-minted UUID on insert | Stable per-row fingerprint (added v4). UNIQUE so backup/restore can de-duplicate on merge-import. Distinct from `transaction_group_id` / `transfer_id`, which link rows within a group/pair. |
| `bucket_type` | text (enum) | no | one of `income/expense/savings/investment/piggy` | Polymorphic discriminator. Determines which per-type nullable fields are relevant. See §Enums. |
| `kind` | text (enum) | no | one of `allocation/spend/transfer` | What this entry represents. Determines how it appears in Allocated/Spent/Remaining. `allocation` = income auto-split entries (Income +X, Expense +X×pct, …); `spend` = real consumption (purchases, emergency withdrawals, SIP confirmations); `transfer` = paired ± entries moving money between buckets (inter-bucket or piggy). See §Enums. |
| `piggy_bank_id` | integer | yes | FK → `piggy_banks.id` | Set only when `bucket_type = 'piggy'`; NULL for all other bucket types. Checked at the service layer before every insert — not a store constraint (cross-column XOR is not expressible as a portable CHECK in all stores). |
| `amount_paise` | integer (paise) | no | `CHECK (amount_paise != 0)` | Signed minor-unit amount. Positive = inflow, negative = outflow. Income entries are always positive (enforced by CHECK below). |
| `date` | datetime | no | | User-provided date. Can be backdated to any past date — no restriction. |
| `description` | text | yes | | Free text. E.g., "Lunch at Swiggy", "Moved to Savings", "SIP — HDFC". |
| `transaction_group_id` | text (UUID) | yes | | Shared UUID across the entries of one income auto-split event (2–4 rows). Set IFF this entry is part of an auto-split; NULL otherwise. Querying by it returns the 2–4 rows (income + non-zero receivers). |
| `transfer_id` | text (UUID) | yes | | Shared UUID across a paired ± transfer pair. Set IFF `kind = 'transfer'`; NULL otherwise. |
| `status` | text (enum) | no | one of `confirmed/pending` | `pending` = awaiting user confirmation (recurring entry created by the notification scheduler). Only confirmed entries affect bucket-balance display. |
| `is_recurring` | boolean | no | default `false` | True if this entry was spawned from a `recurring_templates` row. |
| `recurring_template_id` | integer | yes | FK → `recurring_templates.id` | Set IFF `is_recurring = true`. |
| `income_source_type` | text | yes | | For `bucket_type = 'income'` only. Stores the human-readable category name (e.g., `"Salary"`, `"Freelance"`). Backed by `categories` table (taxonomy=`income`) via `useCategories('income')`. |
| `expense_category` | text | yes | | Polymorphic: for `expense` entries = expense category name; for `savings` spend entries = savings reason name; for both: stored as the human-readable `categories.name` string. Backed by `categories` table (taxonomy=`expense` or `spend_reason`). |
| `payment_method` | text | yes | | For `expense` and `savings` spend entries. Stores the human-readable method name (e.g., `"GPay"`, `"Cash"`). Backed by `categories` table (taxonomy=`payment_method`). |
| `investment_type` | text | yes | | For `bucket_type = 'investment'` only. E.g., `"Stocks"`, `"Mutual Fund"`, `"ETF"`. Free text — the stored value is the human-readable `categories.name` string. Backed by `categories` table (taxonomy=`investment_type`). Adding a new type requires only an `insertCategory` call; no schema migration. |
| `note` | text | yes | | Optional free-text note field. Added in migration 0005 (`ALTER TABLE bucket_entries ADD note text`). Available on all bucket types; surfaced on Add/Edit forms as an optional note field. |
| `created_at` | datetime | no | | |
| `updated_at` | datetime | no | | |

The per-type fields are nullable for all non-matching bucket types (only one set is relevant per `bucket_type`). Validation happens at the service layer before insert.

**Constraints:**
- `CHECK (amount_paise != 0)` — no zero-amount entries.
- `CHECK (bucket_type != 'income' OR (kind = 'allocation' AND amount_paise > 0))` — income bucket entries are always positive allocations; income is a one-way totalizer and never has outflow entries.
- `CHECK (kind != 'transfer' OR transfer_id IS NOT NULL)` — transfer entries must always have a `transfer_id` so the pair is traceable.

**Indexes (see §Indices for full rationale):** `(bucket_type, date)`, `(bucket_type, status)`, `(transaction_group_id)`, `(transfer_id)`, `(piggy_bank_id)`, `(recurring_template_id)`, and UNIQUE `(uid)` (added v4).

**Example rows:**

Income confirmation (₹40,000 salary, 60-30-10 split):
```
(1, 'income',     'allocation', null, +4000000, 2026-04-25, 'Salary from Gradscaler', 'TG-abc', null, 'confirmed', true, 1, 'salary', null, null, null, ...)
(2, 'expense',    'allocation', null, +2400000, 2026-04-25, null, 'TG-abc', null, 'confirmed', true, 1, null, null, null, null, ...)
(3, 'investment', 'allocation', null, +1200000, 2026-04-25, null, 'TG-abc', null, 'confirmed', true, 1, null, null, null, null, ...)
(4, 'savings',    'allocation', null, +400000,  2026-04-25, null, 'TG-abc', null, 'confirmed', true, 1, null, null, null, null, ...)
```

Manual expense log:
```
(5, 'expense', 'spend', null, -45000, 2026-04-26, 'Lunch at Swiggy', null, null, 'confirmed', false, null, null, 'food_dining', 'gpay', null, ...)
```

---

### 4. `piggy_banks`

**Purpose:** First-class bucket type. Each row defines a goal-based saving bucket funded by paired ± entries with the Expense bucket. Piggy banks are Phase 1 — promoted from Phase 2 because under the Bucket Model, a piggy IS a bucket, and the implementation cost is near-zero.

The `action_required` + `pending_action_count` pattern handles the case where a user dismisses contribution popups across multiple cycles — see `overview.md §Piggy Bank` for the full dismiss/catch-up flow.

| Field | Type | Nullable | Constraints / Default | Notes |
|---|---|---|---|---|
| `id` | integer | no | PK, auto-increment | |
| `uid` | text | no | UNIQUE; auto-minted UUID on insert | Stable per-row fingerprint (added v4) for backup/restore de-duplication. See `bucket_entries.uid`. |
| `name` | text | no | | User-defined goal name. E.g., "WATCH", "GOA TRIP", "Emergency Fund". |
| `goal_amount_paise` | integer (paise) | no | `CHECK (> 0)` | Target total the user is saving toward. |
| `monthly_amount_paise` | integer (paise) | **yes** | `CHECK (monthly_amount_paise IS NULL OR monthly_amount_paise > 0)` | Default monthly contribution per trigger. Nullable — when `trigger_type = 'manual'`, no default amount is required. User can edit on the confirmation popup. |
| `trigger_type` | text (enum) | no | one of `after_income_split/specific_date/manual` | When the contribution popup fires. `after_income_split` = after each income auto-split confirmation; `specific_date` = on `trigger_day` each month; `manual` = no auto-trigger, user contributes manually from the piggy screen. See §Enums. |
| `trigger_day` | integer | yes | `CHECK (trigger_day IS NULL OR BETWEEN 1 AND 31)`; required when `trigger_type='specific_date'` | Day 1–31 (clamped to actual month length at runtime via `clampDayToMonth`). Only set when `trigger_type = 'specific_date'`; null otherwise. |
| `action_required` | boolean | no | default `false` | True = user dismissed the contribution popup without accepting or denying. Shows "Action required" on the piggy card. Cleared to false when the user resolves all pending cycles via the catch-up flow. |
| `pending_action_count` | integer | no | default `0`; `CHECK (>= 0)`; `CHECK (= 0 OR action_required = true)` | Counts consecutive dismissed cycles. Displayed as "Action required (N pending)" when > 1. Subsequent trigger cycles do NOT fire new popups while `action_required = true`. Decremented as the user resolves each cycle individually. |
| `status` | text (enum) | no | one of `active/completed` | `active` = goal in progress; `completed` = archived after full redeem. See §Enums. |
| `created_at` | datetime | no | | |
| `completed_at` | datetime | yes | required when `status='completed'` | Set when status transitions to `completed` (user taps Redeem and confirms). Null while still active. |

**Constraints:** `CHECK (goal_amount_paise > 0)`; `CHECK (monthly_amount_paise IS NULL OR monthly_amount_paise > 0)`; `CHECK (pending_action_count >= 0)`; `CHECK (pending_action_count = 0 OR action_required = true)`; `CHECK (trigger_type != 'specific_date' OR trigger_day IS NOT NULL)`; `CHECK (trigger_day IS NULL OR (trigger_day BETWEEN 1 AND 31))`; `CHECK (status != 'completed' OR completed_at IS NOT NULL)`.

**Index:** UNIQUE `(uid)` (added v4).

**Example row:**
`(3, 'WATCH', 1000000, 100000, 'after_income_split', null, false, 0, 'active', 2026-04-20T10:00:00, null)`

---

### 5. `recurring_templates`

**Purpose:** Definitions for recurring income, expense, and investment entries. The notification scheduler reads active templates to schedule confirmation popups and reminder notifications. When the user confirms, the scheduler creates a `bucket_entries` row (initially `status = 'pending'`, immediately confirmed when the user taps Confirm).

Piggy bank auto-credits are NOT templates — their scheduling parameters live directly on `piggy_banks` (`trigger_type`, `trigger_day`). This keeps the template concept clean: a template spawns a `bucket_entries` row. A piggy contribution is a transfer between two buckets, handled by `BucketRepository.addPiggyCredit()`.

| Field | Type | Nullable | Constraints / Default | Notes |
|---|---|---|---|---|
| `id` | integer | no | PK, auto-increment | |
| `uid` | text | no | UNIQUE; auto-minted UUID on insert | Stable per-row fingerprint (added v4) for backup/restore de-duplication. See `bucket_entries.uid`. |
| `bucket_type` | text (enum) | no | one of `income/expense/investment` | Which bucket type this template spawns entries for. `piggy` is NOT valid — piggy auto-credits are managed via `piggy_banks.trigger_type` directly. |
| `piggy_bank_id` | integer | yes | FK → `piggy_banks.id` | Reserved for future use — not used in Phase 1. |
| `default_amount_paise` | integer (paise) | no | `CHECK (> 0)` | Pre-fills the amount field on the confirmation popup. User can change before confirming. |
| `description` | text | no | | E.g., "Salary from Gradscaler", "Monthly rent", "HDFC SIP". Defaults to the description on the spawned entry. |
| `scheduled_day` | integer | no | `CHECK (BETWEEN 1 AND 31)` | Day this template fires each month. 1–31 allowed, same as `profile.salary_day`. At runtime the notification scheduler clamps days 29–31 to the last valid day of the target month using the core date-utilities layer before scheduling (e.g. a template set to the 31st fires on Feb 28/29 or Apr 30). |
| `investment_type` | text | yes | | For `bucket_type = 'investment'` templates only (added v3). E.g., `mutual_fund`, `stocks`, `etf`. NULL for income/expense templates. The scheduler copies this value onto the spawned pending `bucket_entries` row (`bucket_entries.investment_type`) so the user's SIP confirmation popup shows the correct category without re-selection. |
| `is_active` | boolean | no | default `true` | False = user paused this template. Notification scheduler skips inactive templates. |
| `created_at` | datetime | no | | |
| `updated_at` | datetime | no | | |

**Constraints:** `CHECK (default_amount_paise > 0)`; `CHECK (scheduled_day BETWEEN 1 AND 31)`.

**Index:** `(is_active, scheduled_day)`; UNIQUE `(uid)` (added v4).

**Example rows:**
`(1, 'income', null, 4800000, 'Salary from Gradscaler', 25, null, true, 2026-04-20T10:00:00, 2026-04-20T10:00:00)`
`(2, 'investment', null, 1000000, 'Axis Bluechip SIP', 5, 'mutual_fund', true, 2026-04-20T10:00:00, 2026-04-20T10:00:00)`

---

### 6. `notification_records`

**Purpose:** Persistent log of every notification Hundi has dispatched — salary reminders, recurring alerts, piggy triggers, low-balance warnings, and goal-reached celebrations. Powers the in-app Notification Center screen (`iydGo` from `docs/planning/13-notifications.md §2`). Provides the unread count for the bell badge. A dedicated table is needed because many notification events (low-balance alerts, upcoming heads-up, goal celebrations) do not have a 1:1 mapping to `bucket_entries` rows — they are system events that are not money flows.

Added via **migration v3** — see §Migration Plan.

| Field | Type | Nullable | Constraints / Default | Notes |
|---|---|---|---|---|
| `id` | integer | no | PK, auto-increment | |
| `notification_type` | text | no | | Notification-category key — one of the type strings from `13-notifications.md §3`. E.g., `salary_due`, `recurring_expense_due`, `piggy_goal_reached`, `expense_low_balance`. Plain text; backed by core-layer notification-type constants. |
| `title` | text | no | | Pre-rendered at dispatch time and stored as-is — avoids recomputation when the user opens the Notification Center after the related data may have changed (e.g. piggy name edited after a goal-reached notification). |
| `body` | text | no | | Pre-rendered at dispatch time, stored as-is. |
| `is_read` | boolean | no | default `false` | `false` = unread → appears in TODAY or NEEDS ATTENTION sections. `true` = read → appears in EARLIER (dimmed). |
| `created_at` | datetime | no | | |
| `related_entry_id` | integer | yes | FK → `bucket_entries.id` | The pending entry this notification acts on. Null for informational notifications (low-balance, goal-reached, heads-up). |
| `related_template_id` | integer | yes | FK → `recurring_templates.id` | The recurring template that fired this notification. |
| `related_piggy_id` | integer | yes | FK → `piggy_banks.id` | The piggy bank involved in a piggy notification. |
| `payload_json` | text | yes | | Raw JSON payload for deep-link reconstruction on notification tap. E.g., `{"type":"salary_due","pendingEntryId":42}`. |

**Indexes:** `(created_at)`, `(is_read)`.

**Example rows:**

```
(1, 'salary_due',          'Salary day is here', 'Gradscaler · ₹45,000 — tap to confirm.', false, 2026-05-25T09:00:00, 42, 1, null, '{"type":"salary_due","pendingEntryId":42}')
(2, 'piggy_goal_reached',  'Trip to Japan is full! 🎉', '₹120,000 saved. Tap Redeem when ready.', true, 2026-05-20T14:32:00, null, null, 3, '{"type":"piggy_goal_reached","piggyId":3}')
```

---

### `NotificationRecords` data-access contract

Each method below is **name · returns · purpose**. `watch*` returns a reactive stream that re-emits when the underlying data changes; the rest return one-shot values.

| Method | Returns | Purpose |
|---|---|---|
| `watchAll()` | stream of record list (newest first) | Powers the Notification Center reactive list. |
| `watchUnreadCount()` | stream of integer | Powers the bell badge on all tab app bars. `e.g., in SQL: SELECT COUNT(*) FROM notification_records WHERE is_read = false`. |
| `insertRecord(record)` | new row id | Insert a new record when a notification is dispatched. Called by the notification service immediately after scheduling/dispatching. |
| `markRead(id)` | void | Mark one record read (user tapped Confirm/Deny/Dismiss on the card). |
| `markAllRead()` | void | Mark all records read (user tapped done-all in the app bar). |
| `deleteAcknowledged()` | void | Hard-delete all records with `is_read = true`. Called by "Clear all" in the EARLIER section. |
| `deleteAll()` | void | Hard-delete everything. Called during full data wipe or store import. |

---

### 7. `categories` (migration 0004)

**Purpose:** Polymorphic lookup table for user-visible category/method/reason/type labels across 4 taxonomies: `income`, `expense`, `payment_method`, `spend_reason`, and `investment_type`. Re-introduced in migration 0004 to replace compile-time constants + kv-prefs (see Design Decision #8 addendum). Seed rows are inserted on app bootstrap via `migrate.ts`; user-added rows have `isSeed = false`.

| Field | Type | Nullable | Constraints / Default | Notes |
|---|---|---|---|---|
| `id` | integer | no | PK, auto-increment | |
| `taxonomy` | text | no | | One of `income`, `expense`, `payment_method`, `spend_reason`, `investment_type`. |
| `name` | text | no | | Human-readable label — this is the stored value written to `bucket_entries` fields (e.g., `"Food & Dining"`, `"GPay"`). |
| `icon` | text | no | | Material Symbols Rounded glyph name (e.g., `"restaurant"`, `"account_balance_wallet"`). |
| `is_seed` | boolean | no | default `false` | `true` = shipped with the app; `false` = user-added. |
| `created_at` | datetime | no | | |

**Indexes:**
- UNIQUE `(taxonomy, name)` — prevents duplicate names within the same taxonomy. This is also the `onConflictDoNothing` key for idempotent seed insertion.
- `(taxonomy)` — fast lookup by taxonomy (most queries).

**Data-access methods:**
- `getCategories(taxonomy)` (`repository.ts:1450`) — returns `Category[]` ordered `desc(isSeed), asc(id)` (seeds first, then user-added by insertion order).
- `insertCategory({ taxonomy, name, icon, isSeed })` (`repository.ts:1462`) — inserts a new row; `onConflictDoNothing` for idempotency.

**Seed counts per taxonomy** (`migrate.ts:33–58`):
- `income`: 2 rows (Salary, Freelance)
- `expense`: 4 rows (Food & Dining, Groceries, Bills, Shopping)
- `payment_method`: 5 rows (GPay, Cash, UPI, Debit Card, Credit Card)
- `spend_reason`: 5 rows (Medical, Car repair, Family help, Home repair, Education)
- `investment_type`: 6 rows (Stocks, Mutual Fund, SmallCase, ETF, Bonds, Other)

---

## Enums

Define all enums in the core layer. **Store each enum as its string name** (not as an ordinal integer). String storage is preferred because:
1. Values are human-readable in store-debugging sessions.
2. New enum values can be inserted in any order without migration — ordinal stability is not a concern.
3. Ordinal-integer storage breaks silently if enum values are ever reordered or inserted mid-list.

**`BucketType`** — which bucket an entry belongs to (stored in `bucket_entries.bucket_type`):
`income`, `expense`, `savings`, `investment`, `piggy`

**`EntryKind`** — what kind of entry this is; determines how it counts toward Allocated / Spent / Remaining:
- `allocation` — money arriving from outside the system (income auto-split, manual income)
- `spend` — real consumption (purchases, SIPs confirmed, emergency savings withdrawal)
- `transfer` — paired ± entries moving money between buckets within the system

**`EntryStatus`** — confirmation lifecycle for an entry:
- `pending` — created by the notification scheduler; user has not yet acted
- `confirmed` — user tapped Confirm; entry counts in all balance computations

Note: there is no `denied` status for non-income entries. Deny/Dismiss removes the pending entry from the table entirely (hard delete). For income, the auto-split (2–4 entries) is written only on Confirm — Deny means the entries are removed or never written.

**`PiggyStatus`** — piggy bank lifecycle:
- `active` — goal in progress
- `completed` — archived after full redeem

**`TriggerType`** — what triggers the piggy bank's monthly contribution popup:
- `afterIncomeSplit` — fires after each income auto-split confirmation
- `specificDate` — fires on `piggy_banks.trigger_day` of each month
- `manual` — no auto-trigger; user contributes manually

**Enum storage convention:** Whatever serialization the data-access layer uses, persist each enum value as its **string name**, and decode by matching the stored string back to the enum value on read.

---

## Category & Lookup Data (migration 0004 onwards)

**Design Decision #8 addendum:** The original plan (Design Decision #8) was to use compile-time constant modules in place of lookup tables. That plan was revised when building the Income, Expense, Savings, and Investment features — compile-time constants cannot support user-added categories without an additional kv-prefs layer. The `categories` table (§Table Definitions §7) replaces both the constants and the kv-prefs pattern.

**What changed:**

| Taxonomy | Old approach | New approach |
|---|---|---|
| `expense` | 15-item `EXPENSE_CATEGORY_PRESETS` constants + kv-prefs `user_categories` | `categories` table, 4 seed rows |
| `payment_method` | 5-item constants + kv-prefs `user_payment_methods` | `categories` table, 5 seed rows |
| `income` | `IncomeSourceType` constants + kv-prefs `user_income_sources` | `categories` table, 2 seed rows |
| `spend_reason` | `SavingsReason` constants + kv-prefs `user_savings_reasons` | `categories` table, 5 seed rows |
| `investment_type` | `InvestmentType` constants + kv-prefs `user_investment_types` | `categories` table, 6 seed rows |

**No compile-time constant modules.** All preset values are seeded as `isSeed=true` rows via `migrate.ts`. The constants modules described in earlier versions of this doc (`core/constants/categories`, `payment_methods`, etc.) were never created and should not be.

**Stored values:** The `categories.name` string (e.g., `"Food & Dining"`, `"GPay"`) is what gets written into `bucket_entries.expense_category`, `bucket_entries.payment_method`, etc. — not a key code. This means display and stored value are the same string. If a category name is edited in a future settings screen, existing entries retain the old string.

**Adding user presets:** Call `insertCategory({ taxonomy, name, icon, isSeed: false })`. The UNIQUE `(taxonomy, name)` index prevents duplicates. No schema migration needed.

---

## Database Class

The local data store is assembled from the 6 tables and their 6 data-access contracts. Whatever data-access layer you use:

- If it relies on **generated build artifacts** (code generated from the schema/table declarations), run the codegen / build step after any schema or data-access change, and never hand-edit generated output.
- **Schema version** is currently **4** (see below). It is the value the migration runner compares against the on-disk store version to decide which migrations to apply.
- **First-install path (`onCreate`):** create all 6 tables in one step, then insert the singleton defaults for `profile` and `app_settings` (see §Seed Data).
- **Upgrade path (`onUpgrade`):** receives the from/to versions and applies each numbered migration whose target is newer than the on-disk version. There is no `from < 2` block — v1.x users simply reinstall.
- **Connection setup (`beforeOpen` / equivalent):** if your store disables foreign-key enforcement by default (e.g. SQLite), turn it on on every connection.

```
SCHEMA VERSION = 4
  v2 = the Bucket Model (5 tables — see §Migration Plan §No v1.x → v2.0 Migration).
  v3 = adds investment_type on recurring_templates, the notification_records table,
       and 7 notification-settings columns on app_settings. See §Migration Plan §v3.
  v4 = adds uid (text, unique) + a unique index to bucket_entries, piggy_banks,
       and recurring_templates. See §Migration Plan §v4.

ON CREATE (first install only):
  createAllTables()
  seedDefaults()          // see §Seed Data

ON UPGRADE (from, to):
  if from < 3: migrateV2ToV3()
  if from < 4: migrateV3ToV4()

ON CONNECTION OPEN:
  enableForeignKeyEnforcement()   // if the store defaults it off

seedDefaults():
  // profile and app_settings each require exactly one row with id = 1.
  insert profile      (name = '', created_at = now, updated_at = now)   // onboarding fills the rest
  insert app_settings (expenses_pct = 60, investments_pct = 30,
                       savings_pct = 10, updated_at = now)              // default 60-30-10 split
```

The store should be opened against a stable application-data directory and given a fixed database name (e.g. `hundi_db`). Pick the equivalent path/options API in your stack.

---

## Data-Access Contracts

Each table has its own data-access object — a thin per-entity query interface. The signatures below are **name · returns · purpose**. `watch*` methods return a **reactive stream** (re-emits when the underlying data changes); `get*` methods return a **one-shot value**; mutations return void or the new row id. Bodies are written during implementation.

### `Profile` access

| Method | Returns | Purpose |
|---|---|---|
| `watchProfile()` | stream of profile-or-null | Emits null before onboarding completes. The reactive profile value watches this and drives the onboarding route guard. |
| `upsertProfile(profile)` | void | Upsert the profile singleton (always id=1). Called on onboarding completion. |
| `getProfile()` | profile-or-null (one-shot) | Bootstrap read used when the stream hasn't emitted yet. |

---

### `AppSettings` access

| Method | Returns | Purpose |
|---|---|---|
| `watchSettings()` | stream of settings-or-null | Emits whenever the split percentages or quiet hours change. |
| `upsertSettings(settings)` | void | Upsert the singleton. Changing the split takes effect from the next income confirmation onward — existing `bucket_entries` rows are never retroactively modified. |
| `getSettings()` | settings-or-null (one-shot) | Initial load before the stream emits. |

---

### `BucketEntries` access

The central data-access contract. One contract for all entry types — replaces the four per-type access objects from v1.x.

| Method | Returns | Purpose |
|---|---|---|
| `watchEntries(bucketType, {piggyBankId?, from?, to?})` | stream of entry list | All confirmed entries for a bucket, newest first. For piggy buckets, pass `piggyBankId` to filter to one specific piggy; optional `from`/`to` date range. |
| `watchPending({bucketType?})` | stream of entry list | All pending entries for a bucket (confirmation queue). Omit `bucketType` for a cross-bucket view (dashboard pending-count badge). |
| `watchBalance(bucketType, {piggyBankId?})` | stream of integer | True bucket balance: `SUM(amount_paise) WHERE bucket_type=? AND status='confirmed'`. Pass `piggyBankId` for piggy buckets. |
| `watchAllocated(bucketType)` | stream of integer | Allocated sub-total (see logic below). |
| `watchSpent(bucketType, {piggyBankId?})` | stream of integer | Spent sub-total: `ABS(SUM(amount_paise)) WHERE kind='spend' AND amount_paise < 0`. |
| `watchActivePiggiesTotalBalance()` | stream of integer | Sum of balances across ALL active piggy banks (see logic below). |
| `insertEntry(entry)` | new row id | Single-entry insert. |
| `insertEntries(entries)` | void | Bulk insert for the auto-split group (2–4 entries). Must run inside a store transaction — use `BucketRepository.addAutoSplit()`, which owns the transaction boundary. Never call directly for auto-splits. |
| `updateEntry(entry)` | void | Update a single entry field (amount, description, date). |
| `deleteEntry(id)` | void | Hard-delete. No cascade. Bucket balance recomputes on next stream emission. |
| `deleteEntriesForPiggy(piggyBankId)` | void | Bulk hard-delete all `bucket_entries` rows for a piggy bank. First step of the Delete Piggy flow (§7 in `11-piggy-bank.md`) before the `piggy_banks` row is hard-deleted. `e.g., in SQL: DELETE FROM bucket_entries WHERE piggy_bank_id = ?`. |
| `confirmEntry(entryId, {amountOverridePaise?})` | void | Set `status = 'confirmed'` and optionally override the amount. Called by `BucketRepository.confirmPendingEntry()`. |
| `deletePendingEntry(entryId)` | void | Hard-delete a pending entry (user tapped Deny or Dismiss-and-remove). |
| `getAutoSplitGroup(transactionGroupId)` | entry list (one-shot) | All entries sharing a `transaction_group_id` (2–4 rows; income + non-zero receivers). |
| `getTransferPair(transferId)` | entry list (one-shot) | Both entries sharing a `transfer_id` (always 2 rows). |

**`watchAllocated` logic — KEEP exactly.** The Allocated sub-total counts: `kind = 'allocation'` entries **plus** main-bucket transfer entries (NOT piggy transfers). A transfer is a piggy transfer if any entry in the same `transfer_id` group has a non-null `piggy_bank_id` — those are excluded here.

Redeem is a REAL paired transfer (Piggy −fullBalance + Expense +fullBalance, both sharing a `transfer_id`). The Expense +entry has a piggy-side partner with `piggy_bank_id` set, so the `NOT EXISTS` subquery correctly excludes it from Allocated. The `transfer_id IS NOT NULL` guard is kept as a defensive belt-and-suspenders check (no orphan entries should exist, but the guard prevents accidental inflation if they do).

```
e.g., in SQL:
  SUM(amount_paise) WHERE bucket_type = ? AND status = 'confirmed'
  AND (
    kind = 'allocation'
    OR (
      kind = 'transfer'
      AND transfer_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM bucket_entries e2
        WHERE e2.transfer_id = bucket_entries.transfer_id
          AND e2.piggy_bank_id IS NOT NULL
      )
    )
  )
```

**`watchActivePiggiesTotalBalance` logic.** Sum of confirmed entry amounts across all *active* piggy banks. Powers the "₹X in piggies" footnote on the Expense card.

```
e.g., in SQL:
  SELECT SUM(be.amount_paise)
  FROM bucket_entries be
  JOIN piggy_banks pb ON be.piggy_bank_id = pb.id
  WHERE pb.status = 'active' AND be.status = 'confirmed'
```

---

### `PiggyBank` access

| Method | Returns | Purpose |
|---|---|---|
| `watchActive()` | stream of piggy list (created_at DESC) | Powers the piggy list view. |
| `watchCompleted()` | stream of piggy list | Powers the Completed (archived) section. |
| `getById(id)` | piggy-or-null (one-shot) | Goal name, monthly_amount, trigger_type lookups. |
| `insertPiggyBank(piggy)` | new row id | Insert a new piggy bank. |
| `updatePiggyBank(piggy)` | void | Update editable fields (name, goal_amount_paise, monthly_amount_paise, trigger_type, trigger_day). |
| `archivePiggy(id)` | void | Set `status = 'completed'`, `completed_at = now`. Called by `BucketRepository.redeemPiggy()` after writing the paired Piggy −/Expense + entries. |
| `dismissPopup(id)` | void | Increment `pending_action_count` and set `action_required = true`. Called when the user dismisses the contribution popup without Accept or Deny. |
| `resolvePending(id, {resolvedCount})` | void | Decrement `pending_action_count` by `resolvedCount`; clear `action_required` when it reaches 0. Called by the catch-up flow after the user resolves N pending cycles. |

---

### `RecurringTemplate` access

| Method | Returns | Purpose |
|---|---|---|
| `watchAllActive()` | stream of template list | Notification scheduler reads this on boot to schedule all recurring notifications. |
| `watchAll()` | stream of template list (active + inactive) | Used by Settings → Recurring screen. |
| `watchActiveForBucketType(bucketType)` | stream of template list | Active templates for one bucket type — used by each section's Upcoming panel. |
| `getById(id)` | template-or-null (one-shot) | |
| `insertTemplate(template)` | new row id | |
| `updateTemplate(template)` | void | |
| `deleteTemplate(id)` | void | |
| `deactivateTemplate(id)` | void | Pause without deleting — `is_active = false`. |
| `activateTemplate(id)` | void | Re-enable a previously paused template — `is_active = true`. |

---

## BucketRepository (Service-Layer Interface)

The data-access layer handles raw queries. `BucketRepository` is the service-layer interface consumed by the reactive state layer and feature controllers. It composes the `BucketEntries` and `PiggyBank` access objects and encapsulates the multi-step atomic operations that the access objects alone cannot guarantee.

**Key responsibility:** Every method that writes more than one row (auto-split, transfer, piggy operations) must run inside a single store transaction to guarantee atomicity.

```
BucketRepository

  // ── Balance streams (delegated to BucketEntries access) ──────────────────
  watchBalance(type, {piggyBankId?})            -> stream<int>
  watchAllocated(type)                          -> stream<int>
  watchSpent(type, {piggyBankId?})              -> stream<int>
  watchActivePiggiesTotalBalance()              -> stream<int>
  watchEntries(type, {piggyBankId?})            -> stream<entry list>
  watchPending({bucketType?})                   -> stream<entry list>

  // ── Single-entry writes ──────────────────────────────────────────────────
  // Manual entry — expense spend, savings withdrawal, manual income.
  // For income, use addAutoSplit() instead.
  addEntry(entry)                               -> new row id
  updateEntry(id, updates)                      -> void
  deleteEntry(id)                               -> void

  // ── Income auto-split (atomic 2–4 entry transaction) ─────────────────────
  // Writes the income entry + one entry per non-zero receiver atomically in one transaction.
  // Rounding:
  //   expense    = income × expensesPct / 100   (rounded down)
  //   investment = income × investmentsPct / 100 (rounded down)
  //   savings    = income − expense − investment (absorbs the rounding remainder)
  // Zero-skip rule: any receiver whose computed share is 0 (0% bucket, or a sub-paise
  //   amount that floors to 0) is omitted — CHECK (amount_paise != 0) forbids zero rows.
  // The income entry is always written. Non-skipped entries sum to exactly incomeAmountPaise.
  // All written entries share one transactionGroupId UUID.
  addAutoSplit({
    incomeAmountPaise, transactionGroupId, date, description, incomeSourceType,
    expensesPct, investmentsPct, savingsPct, recurringTemplateId?
  })                                            -> void

  // ── Inter-bucket transfers (paired ± atomic transaction) ─────────────────
  // Write a paired ± transfer. Either fromBucket or toBucket (or both) can be Piggy —
  // set fromPiggyBankId / toPiggyBankId accordingly. Main-bucket transfers: both piggy IDs null.
  // This is the single write path for ALL inter-bucket moves.
  addTransfer({
    fromBucket, toBucket, amountPaise, transferId, date,
    description?, fromPiggyBankId?, toPiggyBankId?
  })                                            -> void

  // Piggy contribution convenience — Expense − + Piggy +, kind=transfer.
  // Called after user taps Accept on the contribution popup.
  addPiggyCredit({piggyBankId, amountPaise, transferId, date})   -> void

  // Piggy partial withdrawal — Piggy − + Expense +, kind=transfer.
  // Piggy stays active after this call (no status change).
  addPiggyPartialWithdrawal({piggyBankId, amountPaise, transferId, date}) -> void

  // Full piggy redeem — paired transfer back + archive:
  //   1. Atomically write the paired ± entries in one transaction:
  //        Piggy   −fullBalancePaise, kind=transfer, transfer_id=T, piggy_bank_id=piggyBankId
  //        Expense +fullBalancePaise, kind=transfer, transfer_id=T,
  //                description = "credited ₹X from <name>"
  //   2. Set piggy_banks.status = 'completed', completed_at = now.
  // Both entries share a transfer_id — the CHECK (kind != 'transfer' OR transfer_id IS NOT NULL)
  // is satisfied for both. The Expense +entry has a piggy-side partner with piggy_bank_id set,
  // so watchAllocated()'s NOT EXISTS subquery automatically excludes the Expense side from Allocated.
  // After redeem the piggy's SUM(amount_paise) = 0 (deposits + redeem cancel out). Completed-piggy
  // cards show goal_amount_paise / deposit sum — NOT the live balance (which is ₹0). Historical
  // deposit entries remain intact as an immutable read-only record.
  redeemPiggy({piggyBankId, fullBalancePaise, transferId, description, date}) -> void

  // ── Pending entry lifecycle ──────────────────────────────────────────────
  // Set status = 'confirmed'. Optionally override amount (user edited in popup).
  // For income confirmations, call addAutoSplit() instead — this is for single-entry
  // confirmations (recurring expense, recurring investment, manual income additions).
  confirmPendingEntry(entryId, {amountOverridePaise?})  -> void

  // Remove a pending entry — user tapped Deny or Dismiss-and-remove.
  deletePendingEntry(entryId)                   -> void
```

---

## Seed Data

On first install (`onCreate`):

1. **`profile` (id=1)** — inserted with `name = ''` and all optional fields null. `onboarding_completed = false`. Onboarding fills all fields and sets `onboarding_completed = true` on completion.

2. **`app_settings` (id=1)** — inserted with the default 60-30-10 split. No quiet hours. From v3 onward, all 6 notification toggles default to `true` and `expense_alert_threshold_paise = 500000` (₹5,000). These values are supplied by the column defaults in the table definition — the seed step does not need to set them explicitly for fresh installs; the migration backfills them for existing users.

No `bucket_entries`, `piggy_banks`, `recurring_templates`, or `notification_records` are seeded — those are entirely user-created during and after onboarding.

**`categories` table seeding (migration 0004 onwards):** 22 seed rows are inserted via `migrate.ts:33–58` using `onConflictDoNothing` (idempotent on the UNIQUE `(taxonomy, name)` index). Seeded taxonomies: `income` (2), `expense` (4), `payment_method` (5), `spend_reason` (5), `investment_type` (6). The old compile-time constants modules were never created — seeds are the only preset mechanism.

---

## Migration Plan

**Pre-launch strategy: wipe + recreate.** Before the app ships, schema changes do not require migrations — just wipe the local store and re-onboard. **Post-launch strategy: numbered migrations.** Once real user data exists, every schema change is a numbered, version-incrementing migration with a test.

### No v1.x → v2.0 Migration

The v2.0 Bucket Model schema is a fundamental restructure:

- 13 tables → 5 tables
- 4 specialized entry tables → 1 polymorphic `bucket_entries` table
- `salary_cycles` removed entirely
- `split_configurations` removed entirely
- `notification_state` removed entirely
- 4 lookup tables removed entirely
- `app_settings` added
- `piggy_banks` added (Phase 1, not Phase 2 as in v1.x plan)

**There is no migration path from the v1.x schema.** Any developer with a v1.x test store should wipe and re-onboard — clear the app's local data (on Android, clearing the app's storage) and run a fresh install. This is acceptable: no production data exists yet. The app has not shipped to the store.

### schemaVersion

`schemaVersion = 2` was the Bucket Model (5 tables). `schemaVersion = 3` added notification infrastructure. `schemaVersion = 4` is the current version — it adds per-row `uid` columns for backup de-duplication. The upgrade handler has no `from < 2` block — v1.x users simply reinstall.

### v3 Migration — Notification records, investment_type, and notification settings

**Migration version:** v2 → v3 (`schemaVersion = 3`)

Changes included in v3:
1. **`recurring_templates.investment_type`** — new nullable text column. Null for income/expense templates; stores the investment category string (e.g., `'mutual_fund'`) for SIP templates so the scheduler can copy it onto spawned pending entries without requiring the user to re-select it.
2. **`notification_records` table** — new table (full definition in §6). Powers the Notification Center screen and bell badge.
3. **`app_settings` notification columns** — 7 new columns: 6 boolean notification toggles (all default `true`) and 1 integer expense-alert threshold (default `500000` paise = ₹5,000).

```
migrateV2ToV3:
  1. addColumn  recurring_templates.investment_type   // nullable text — no backfill needed
  2. createTable notification_records (with its indexes)
  3. addColumn  app_settings.notify_salary_reminders     // default true
     addColumn  app_settings.notify_recurring_reminders  // default true
     addColumn  app_settings.notify_piggy_reminders      // default true
     addColumn  app_settings.notify_budget_alerts        // default true
     addColumn  app_settings.notify_cycle_nudges         // default true
     addColumn  app_settings.notify_app_updates          // default true
     addColumn  app_settings.expense_alert_threshold_paise  // default 500000
     // Column defaults apply automatically — the existing app_settings row (id=1)
     // gets all toggle columns = true and threshold = 500000 with no explicit UPDATE.
```

Wired into the upgrade handler as: `if (from < 3) migrateV2ToV3()`.

### v4 Migration — Per-row uid for backup de-duplication

**Migration version:** v3 → v4 (`schemaVersion = 4`)

Changes included in v4:
1. **`bucket_entries.uid`** — new text column, auto-minted UUID for fresh inserts, backfilled with distinct UUIDs for all existing rows. UNIQUE index `idx_entries_uid`.
2. **`piggy_banks.uid`** — same pattern. UNIQUE index `idx_piggy_uid`.
3. **`recurring_templates.uid`** — same pattern. UNIQUE index `idx_template_uid`.

**Rationale:** Many stores (including SQLite) cannot add a NOT NULL column with distinct per-row defaults, and have no built-in UUID function. The migration therefore: add the column as nullable → backfill each existing row with an app-minted UUID → create the UNIQUE index. All three tables follow the same pattern via a shared backfill helper.

```
migrateV3ToV4:
  backfillUidColumn(table = bucket_entries,      index = idx_entries_uid)
  backfillUidColumn(table = piggy_banks,         index = idx_piggy_uid)
  backfillUidColumn(table = recurring_templates, index = idx_template_uid)

backfillUidColumn(table, index):
  // Adds uid as nullable, backfills every existing row with a fresh app-minted UUID
  // (the store has no UUID function), then creates the UNIQUE index. Kept public so the
  // migration test can exercise the real backfill against a v3 store.
  ALTER TABLE <table> ADD COLUMN uid TEXT
  rows = SELECT id FROM <table>
  for each row:
    UPDATE <table> SET uid = <newUid()> WHERE id = row.id
  CREATE UNIQUE INDEX IF NOT EXISTS <index> ON <table> (uid)
```

Wired into the upgrade handler as: `if (from < 4) migrateV3ToV4()`.

### Post-Launch Freeze (store day 1)

Once the first build is uploaded to the store's internal testing, the shipped schema version is frozen. Any subsequent schema change (new column, new table, dropped column) **must**:
- Increment `schemaVersion` (to 5, 6, etc.)
- Add an `if (from < N)` block inside the upgrade handler
- Create a new numbered migration `vN_<description>`
- Write a migration test that verifies the upgraded schema matches the declared one (a schema-verifier style test)

### Migration Convention

Each migration is a small, named, version-targeted unit (e.g., `v5_example`) that performs only its additive change. Example: add a nullable `memo` column to `bucket_entries`.

```
migrateV4ToV5:
  addColumn bucket_entries.memo   // nullable text
```

### Module Organization

A typical layout for the data-store module mirrors the entities and migrations conceptually:

```
core/database/
├── data-store assembly (tables + version + migration wiring)
├── store provider / connection
├── enums
├── access objects (one per table):
│   ├── profile
│   ├── app_settings
│   ├── bucket_entries
│   ├── piggy_banks
│   ├── recurring_templates
│   ├── notification_records   ← added v3
│   └── categories             ← added migration 0004
└── migrations:
    ├── v3_notifications        ← added v3
    ├── v4_uid                  ← added v4
    ├── 0004_categories         ← adds categories table + indexes
    └── 0005_note_column        ← adds bucket_entries.note; v5+ added as needed
```

---

## Invariants & Constraints

| Invariant | Enforcement Layer |
|-----------|-----------------|
| `app_settings.expenses_pct + investments_pct + savings_pct = 100` | Store CHECK constraint on `app_settings` table |
| `app_settings` pct values each >= 0 | Store CHECK constraint |
| `app_settings` has exactly one row (id=1) | Store CHECK `(id = 1)` on `app_settings` table |
| `profile` has exactly one row (id=1) | Store CHECK `(id = 1)` on `profile` table |
| `profile.salary_day IS NULL OR BETWEEN 1 AND 31` — days 29–31 clamped to month's last day at runtime | Store CHECK constraint; runtime clamp via the core date-utilities layer |
| `bucket_entries.amount_paise != 0` | Store CHECK on `bucket_entries` |
| `bucket_entries` with `bucket_type = 'income'` have `kind = 'allocation'` and `amount_paise > 0` | Store CHECK on `bucket_entries` |
| `kind = 'transfer'` entries always have a non-null `transfer_id` | Store CHECK on `bucket_entries`. Applies to redeem entries too — redeem now writes a real paired Piggy −/Expense + transfer, both sides with a shared `transfer_id`. |
| `piggy_bank_id` is non-null IFF `bucket_type = 'piggy'` | App layer (`BucketRepository` validates before every insert). Cannot be fully expressed as a portable CHECK in all stores. |
| `transaction_group_id` group has 1 income entry + one entry per non-zero receiver (2–4 rows total) | App layer — `BucketRepository.addAutoSplit()` writes all entries atomically in a single store transaction. A 0%/sub-paise receiver is skipped to satisfy `CHECK (amount_paise != 0)`; non-skipped entries sum to exactly the income. Bucket invariant test verifies this. |
| Every `transfer_id` group has exactly 2 entries with opposing signs summing to 0 | App layer — `BucketRepository.addTransfer()` (and convenience wrappers) always writes both sides in a single store transaction. Transfer-pair invariant test verifies this. |
| Σ Allocated across {Expense, Savings, Investment} = SUM of all confirmed Income entries | App layer — invariant preserved by: (a) auto-split writes income + non-zero receivers atomically (zero-share buckets skipped; non-skipped receivers sum to income); (b) piggy transfers (including redeem, which is now a real Piggy −/Expense + paired transfer) are excluded from Allocated via `watchAllocated()`'s NOT EXISTS subquery; (c) main-bucket transfers shift Allocated equally between source and destination. Tested by the critical Σ Allocated = Σ Income invariant test. |
| Active piggy banks have non-negative `pending_action_count` | Store CHECK `(pending_action_count >= 0)` on `piggy_banks` |
| `pending_action_count > 0` implies `action_required = true` | Store CHECK `(pending_action_count = 0 OR action_required = true)` on `piggy_banks` |
| Completed piggies have a non-null `completed_at` | Store CHECK `(status != 'completed' OR completed_at IS NOT NULL)` on `piggy_banks` |
| `piggy_banks.goal_amount_paise > 0` | Store CHECK on `piggy_banks` |
| `piggy_banks.monthly_amount_paise IS NULL OR monthly_amount_paise > 0` | Store CHECK on `piggy_banks`; nullable for `trigger_type = 'manual'` piggies |
| `recurring_templates.default_amount_paise > 0` | Store CHECK on `recurring_templates` |
| `recurring_templates.scheduled_day BETWEEN 1 AND 31` — days 29–31 clamped to month's last day at runtime | Store CHECK on `recurring_templates`; runtime clamp via the core date-utilities layer |
| Bucket balance is never stored — always computed | App — no balance column exists anywhere. Balance = `SUM(amount_paise) WHERE bucket_type = ? AND status = 'confirmed'`. |
| Rollover is not a stored concept | App — no toggle, no flag. Surplus persists naturally (cumulative model). Leftover Redistribute popup gives intentional end-of-cycle action. |
| Foreign-key enforcement is on for every store connection | Store — enabled on connection open |
| Completed piggies receive no new entries | App — `BucketRepository.addPiggyCredit()` checks piggy status before writing. |

---

## Indices

| Index name | Table | Columns | Query pattern optimized |
|------------|-------|---------|------------------------|
| `idx_entries_bucket_date` | `bucket_entries` | `(bucket_type, date)` | "All entries for bucket X in date range" — primary entry list query on each section screen |
| `idx_entries_bucket_status` | `bucket_entries` | `(bucket_type, status)` | "All pending entries for this bucket" — confirmation queue per section tab |
| `idx_entries_transaction_group` | `bucket_entries` | `(transaction_group_id)` | "All entries of an auto-split group (2–4 rows)" — audit trail, invariant test |
| `idx_entries_transfer` | `bucket_entries` | `(transfer_id)` | "Paired transfer entries" — audit trail, transfer pair invariant test |
| `idx_entries_piggy` | `bucket_entries` | `(piggy_bank_id)` | "All entries in a specific piggy bank" — piggy detail screen, balance computation |
| `idx_entries_template` | `bucket_entries` | `(recurring_template_id)` | "Entries spawned from this template" — notification scheduler deduplication |
| `idx_template_active_day` | `recurring_templates` | `(is_active, scheduled_day)` | "Active templates firing on day N" — notification scheduler on boot |
| `idx_notif_created` | `notification_records` | `(created_at)` | "Notification Center list sorted newest-first" — primary Notification Center query |
| `idx_notif_is_read` | `notification_records` | `(is_read)` | "Unread count for bell badge" — `watchUnreadCount()` query |
| `idx_entries_uid` | `bucket_entries` | `(uid)` UNIQUE | Merge-import skip-by-uid lookup — `importMergeFromJson()` de-duplication |
| `idx_piggy_uid` | `piggy_banks` | `(uid)` UNIQUE | Merge-import skip-by-uid lookup |
| `idx_template_uid` | `recurring_templates` | `(uid)` UNIQUE | Merge-import skip-by-uid lookup |
| `idx_categories_taxonomy_name` | `categories` | `(taxonomy, name)` UNIQUE | Deduplication guard for insertCategory + seed idempotency (`onConflictDoNothing`) |
| `idx_categories_taxonomy` | `categories` | `(taxonomy)` | Fast lookup by taxonomy — `getCategories(taxonomy)` query |

Primary key indices (`id`) are implicit and not listed.

---

## Query Patterns

These are the canonical query patterns the data-access layer and `BucketRepository` serve. Each is described conceptually with one minimal, portable illustrative SQL statement. A `watch*` query returns a reactive stream that re-emits whenever any matching row changes.

### 1. Bucket balance meter (Remaining for one bucket)

Used for every Remaining card and Home screen bucket balance card. Returns a reactive integer stream — updates whenever any entry is added/updated. The Remaining balance is the signed sum of all confirmed entries for the bucket.

```
e.g., in SQL:
  SELECT SUM(amount_paise) FROM bucket_entries
  WHERE bucket_type = 'expense' AND status = 'confirmed'
```

### 2. Allocated sub-total (excludes piggy transfers)

Used for the Expense/Savings/Investment Allocated card number. Piggy transfers are excluded so "Allocated" reflects only the true income share + main-bucket transfer adjustments. Counts `allocation` entries plus main-bucket transfer entries, where a transfer is "main-bucket" iff no entry in its `transfer_id` group references a piggy bank.

```
e.g., in SQL:
  SELECT SUM(amount_paise) FROM bucket_entries
  WHERE bucket_type = 'expense' AND status = 'confirmed'
  AND (
    kind = 'allocation'
    OR (
      kind = 'transfer'
      AND transfer_id IS NOT NULL       -- defensive guard; no orphan entries should exist
      AND NOT EXISTS (
        SELECT 1 FROM bucket_entries e2
        WHERE e2.transfer_id = bucket_entries.transfer_id
          AND e2.piggy_bank_id IS NOT NULL
      )
    )
  )
```

Redeem is a real paired transfer: Piggy −fullBalance + Expense +fullBalance share a `transfer_id`. The Expense +entry has a piggy-side partner (`piggy_bank_id IS NOT NULL`), so the `NOT EXISTS` subquery already excludes it from Allocated — no special handling needed. The `transfer_id IS NOT NULL` guard is kept as a defensive check. (OQ-P3 is moot under the paired-redeem model — there are no orphan NULL-`transfer_id` redeem entries.)

### 3. Entry list for a bucket with optional date range

Powers each section's entry timeline. Returns a reactive list stream of the bucket's confirmed entries within an optional date range, newest first.

```
e.g., in SQL:
  SELECT * FROM bucket_entries
  WHERE bucket_type = 'expense'
    AND status = 'confirmed'
    AND date >= :from AND date <= :to
  ORDER BY date DESC
```

### 4. Pending confirmation queue

Powers the Pending section on Income, Expense, Investment screens, and drives the tab badge count. Returns a reactive list stream of pending entries (optionally filtered by bucket), oldest first.

```
e.g., in SQL:
  SELECT * FROM bucket_entries
  WHERE status = 'pending' AND bucket_type = 'expense'
  ORDER BY date ASC
```

### 5. Active piggy banks total balance (Expense card footnote)

"₹X in piggies" footnote on the Expense Allocated/Spent/Remaining card. Hidden when the result is 0. Sums confirmed entry amounts across all active piggy banks.

```
e.g., in SQL:
  SELECT SUM(be.amount_paise)
  FROM bucket_entries be
  JOIN piggy_banks pb ON be.piggy_bank_id = pb.id
  WHERE pb.status = 'active' AND be.status = 'confirmed'
```

### 6. Auto-split entry group (audit trail)

Retrieves all entries for one income confirmation event (2–4 rows). Income entry always present; receiver entries only for non-zero shares. Used by the audit view and invariant tests. One-shot read by `transaction_group_id`.

```
e.g., in SQL:
  SELECT * FROM bucket_entries WHERE transaction_group_id = 'TG-abc123'
  -- returns 2–4 rows (income + non-zero receivers; zero-share buckets were skipped on insert)
```

### 7. Cumulative bucket balance over time (Phase 2 analytics)

Running daily balance for analytics charts — balance at the end of each calendar day. A windowed running sum over date-ordered confirmed entries (implement in the service layer over raw data if your store lacks window functions).

```
e.g., in SQL:
  SELECT date, SUM(amount_paise) OVER (ORDER BY date ASC ROWS UNBOUNDED PRECEDING)
  FROM bucket_entries
  WHERE bucket_type = 'expense' AND status = 'confirmed'
  ORDER BY date ASC
```

### 8. Dashboard summary (composes all balance values)

The dashboard composes these reactive values into one derived state. Each is a reactive stream; the dashboard re-renders whenever any of them changes:

```
incomeBalance     = watchBalance(income)
expenseRemaining  = watchBalance(expense)
expenseAllocated  = watchAllocated(expense)
expenseSpent      = watchSpent(expense)
piggiesTotal      = watchActivePiggiesTotalBalance()
savingsRemaining  = watchBalance(savings)
investRemaining   = watchBalance(investment)
pendingCount      = count of watchPending()   // across all buckets
```

---

## Open Questions

None. All schema decisions are locked based on `overview.md v2.0` and `tech-overview.md v2.0`. The only intentionally deferred items are Phase 2 additions (analytics aggregation tables, user-editable category tables) — these are out of scope and will be introduced via numbered migrations when needed.

**Previously open — resolved in this document (v3 migration):**

| Origin OQ | Finding | Resolution in this doc |
|-----------|---------|----------------------|
| `11-piggy-bank.md §OQ-P3` | `watchAllocated()` was vacuously including the redeem Expense +entry (which had `transfer_id = NULL` under the old one-sided archive model) in Allocated, inflating Expense Allocated on every redeem. | Moot under the current paired-redeem model. Redeem now writes a real Piggy −/Expense + paired transfer sharing a `transfer_id`; the Expense +entry has a piggy-side partner with `piggy_bank_id` set, so the NOT EXISTS subquery excludes it from Allocated automatically. The `transfer_id IS NOT NULL` guard is kept as a defensive check. |
| `11-piggy-bank.md §OQ-P2` | `deleteEntriesForPiggy(piggyBankId)` was missing from the bucket-entries access object, blocking the Delete Piggy flow. | Added to the `BucketEntries` access contract — see `§Data-Access Contracts §BucketEntries access`. |
| `10-investment.md §OQ-I3` | `recurring_templates` had no `investment_type` column, so the notification scheduler couldn't copy the SIP category onto materialized pending entries. | Added nullable `investment_type` text column to `recurring_templates` via migration v3. See `§Table Definitions §5`. |
| `13-notifications.md §OQ-1` | `notification_records` table and `app_settings` notification columns were proposed but unassigned to a migration version. | Assigned to **migration v3**. `notification_records` added as Table §6 with its data-access contract; 7 notification-settings columns added to `app_settings`. See `§Migration Plan §v3`. |

---

## Related Docs

| Document | Relevance |
|----------|-----------|
| [`docs/overview.md §The Bucket Model`](../overview.md) | Product spec for signed entries, `kind` values, Allocated/Spent/Remaining definitions, piggy sub-bucket rules, paired transfer semantics |
| [`docs/overview.md §Piggy Bank`](../overview.md) | Piggy bank trigger types, dismiss/catch-up flow, partial withdrawal, full redeem (paired Piggy −/Expense + transfer, then archive), `action_required` + `pending_action_count` pattern |
| [`docs/overview.md §Inter-Bucket Transfers`](../overview.md) | All allowed transfer directions, what is a single entry vs a paired transfer |
| [`docs/overview.md §Calendar Month Boundary & Leftover Redistribute Flow`](../overview.md) | When and how the Leftover Redistribute popup fires — why `salary_cycles` table is not needed |
| [`docs/overview.md §Key Platform Rules`](../overview.md) | Rules 5, 6, 7, 12, 13 — the invariants this schema is designed to enforce |
| [`docs/tech-overview.md §Database Design`](../tech-overview.md) | ER diagram, full column specs, ADR-005 (polymorphic table decision), ADR-015 (transaction_group_id pattern), BucketRepository method signatures, Σ Allocated invariant test code |
| [`docs/tech-overview.md §Testing Strategy`](../tech-overview.md) | Bucket invariant tests — transfer pair test, auto-split test, piggy round-trip test, Σ Allocated = Σ Income test |
| [`docs/notion-tracker-reference.md`](../notion-tracker-reference.md) | Source of the 15 expense category names; the real system this schema automates |
| [`docs/planning/01-phase1-architecture.md`](01-phase1-architecture.md) | Folder conventions, reactive state hierarchy, store provider as an async-initialized value, bootstrap pattern |
</content>
</invoke>
