# Hundi — Technical Overview
# docs/tech-overview.md
# Stack-agnostic technical reference: architecture, capability layers, data model (Bucket Model),
# reactive state chain, notification system, ADRs, and deployment plan. Describes the WHAT
# (logic, data concepts, product rules) so Hundi can be built in any language/framework.

**Version:** v2.0
**Last Updated:** 2026-05-13
**Status:** Active — Pre-Implementation (Architecture Finalized, App Shell + UI Kit In Progress)
**Type:** Existing Project Technical Overview

---

**Change Log:**
- v2.0 (2026-05-13) — Restructured for the Bucket Model (see overview.md v2.0). Database Design rewritten: one polymorphic `bucket_entries` table replaces 4 specialized entry tables; `salary_cycles` and `split_configurations` removed; `piggy_banks` and `app_settings` added as first-class Drift tables; `recurring_templates` retained. ER diagram replaced. Architecture reactive chain updated for bucket model. Key Design Patterns updated: `BucketRepository` introduced, `bucketBalanceProvider(BucketType)` family documented. Notification Architecture aligned with overview.md v2.0 types. Data Export JSON structure updated for `bucket_entries` top-level key. Migration Plan section added (no v1.0→v2.0 migration — fresh schema). Testing strategy updated with bucket invariant tests. Known Limitations updated with 3 implementation flags from overview.md v2.0 rewrite. ADR-005 repurposed for Bucket Model with Signed Entries decision. SQLite rationale updated (cycle_id reference removed).
- v1.3 (2026-04-18) — Added ADR-012 (typography via google_fonts package v8.x) and ADR-013 (fl_chart for all chart rendering including budget ring arc).
- v1.0 (2026-03-29) — Initial document.

---

## System Purpose & Scope

Hundi is an offline-first personal finance manager. It organizes a single user's money into typed **buckets** — Income, Expense, Savings, Investment, and user-created Piggy Banks. Every money flow is a **signed entry** on a bucket. When income is confirmed, four entries are created atomically (one per bucket, sharing a `transaction_group_id`). All inter-bucket movements use paired ± entries linked by a `transfer_id`. Nothing is auto-logged; the user confirms every event.

**Core responsibility:** Store, compute, and present a single user's income, expense, savings, and investment records as bucket balances — derived from signed entries against a user-defined percentage split applied at each income confirmation event — entirely on-device in Phase 1, with an optional backend sync layer added in Phase 2.

**System boundaries:**

- Handles: income/expense/investment/savings record keeping, percentage-based bucket split at income confirmation, local notifications scheduling, local data persistence, JSON/CSV export and import, piggy bank goal tracking (Phase 1), inter-bucket transfers
- Does NOT handle: bank linking, UPI transactions, payment processing, investment execution, cloud sync (Phase 1), multi-user or multi-device data (Phase 1)

### Non-Goals

- **No bank/UPI linking** — manual-first by design. This is a deliberate product decision, not a limitation.
- **No automated transaction detection** — SMS reading is Phase 2 only, user-opt-in, processed entirely on-device.
- **No cloud backend in Phase 1** — zero server infrastructure. Infrastructure cost target for Year 1 is ₹3,100 (app store fee + domain only).
- **No login/auth in Phase 1** — single profile, single device. No account system.
- **No real-time sync in Phase 1** — data lives on-device. Backup is manual export only in Phase 1.
- **No rollover toggle** — removed in v2.0 of the product spec. Surplus in the Expense bucket persists naturally (cumulative data model). The Leftover Redistribute popup gives the user a structured end-of-cycle moment to move surplus intentionally.

---

## Architecture Overview

### Architecture Pattern

**Offline-first single-page mobile application.** Reference target is Android; the design is cross-platform-capable. No network dependency for core functionality. All data is stored locally in the on-device data store; all computations (bucket balances, split amounts, upcoming events) happen in-app via reactive derived state.

The system is designed as two independent layers:

- **Phase 1 — Local-only:** The app + a local data store + a reactive state layer. Zero network dependency.
- **Phase 2 — Optional sync:** Adds a backend web service + a server database for backup/recovery + a push-notification service for server-triggered notifications. The local layer remains the source of truth.

This pattern was chosen because:

- Users in India frequently have unreliable connectivity
- Financial data is sensitive — keeping it on-device avoids cloud data breach risks
- Phase 1 infrastructure budget is effectively ₹0/month

### System Diagram

```
┌──────────────────────────────────────────────────────────────┐
│                        Client App                            │
│                                                              │
│  ┌─────────────────┐     ┌──────────────────────────────┐   │
│  │    UI Layer     │────▶│     Reactive State Layer     │   │
│  │  (Screens,      │     │  (observable derived state)  │   │
│  │   Components)   │◀────│  values watch other values   │   │
│  └─────────────────┘     └──────────────┬───────────────┘   │
│                                         │                   │
│                          ┌──────────────▼───────────────┐   │
│                          │        Service Layer         │   │
│                          │  (Budget engine, Transfer    │   │
│                          │   logic, Split validation,   │   │
│                          │   Cycle resolution)          │   │
│                          └──────────────┬───────────────┘   │
│                                         │                   │
│                          ┌──────────────▼───────────────┐   │
│                          │    Repository Layer          │   │
│                          │    (BucketRepository over    │   │
│                          │     the data-access layer)   │   │
│                          └──────────────┬───────────────┘   │
│                                         │                   │
│              ┌──────────────────────────▼─────────────────┐ │
│              │           Local Data Store                  │ │
│              │   Typed queries, data-access layer,         │ │
│              │   migration support, foreign keys enforced  │ │
│              └────────────────────────────────────────────┘ │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │       Local (on-device) Notification Scheduler         │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │       OS-backed Encrypted Secret Store                 │  │
│  │       (Phase 2: access + refresh token storage)        │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘

          Phase 2 additions (not in scope for MVP):
┌──────────────────────────────────────────────────────────┐
│  Backend web service → server database (backup payloads) │
│  Token auth (Bearer) ←── OS-backed encrypted secret store│
│  Push channel ─────────→ push-notification service       │
└──────────────────────────────────────────────────────────┘
```

### Reactive State Chain

The reactive state layer is built from **observable derived values** — a computed value re-emits whenever its source data changes. When income is confirmed, the entire UI tree updates automatically:

```
income_confirmed_event (user taps Confirm in popup)
        │
        ▼
4 signed entries written atomically to bucket_entries
  (kind=allocation; bucket_type: income, expense, investment, savings)
  all share same transaction_group_id
        │
        ▼
bucket_entries data emits a change to its observers
        │
        ├──▶ bucket-balance value (bucket=income)     recomputes
        ├──▶ bucket-balance value (bucket=expense)    recomputes
        ├──▶ bucket-balance value (bucket=investment) recomputes
        └──▶ bucket-balance value (bucket=savings)    recomputes
                │
                │ observers are notified
                ▼
        home dashboard value (all 4 bucket cards rebuild)
        expense entries value    (entry list rebuilds)
        income entries value     (entry list rebuilds)
        investment entries value (entry list rebuilds)
        savings entries value    (entry list rebuilds)
        active-piggies-total value (₹X in piggies footnote on Expense card rebuilds)

  Additionally, if any active piggy bank has trigger_type = after_income_split:
        │
        ▼
  Contribution popup fires for each such piggy bank (one per piggy, in sequence)
```

This means every feature screen never needs an explicit refresh call — they react to the single-source change automatically. This is simpler than the v1.0 model (4 separate streams on 4 separate tables) because `bucket_entries` is one entity.

### Request Lifecycle (User logs an expense)

1. User taps "Quick Add" or opens the Expense screen and taps Add
2. The UI renders the expense entry form (amount, category, date, payment method, optional description)
3. User fills the form and taps Confirm
4. The reactive state layer notifies the service layer
5. Service layer validates the entry
6. `BucketRepository.addEntry()` writes a single `−entry` to `bucket_entries` with `bucket_type = expense`
7. The data store emits a change — the expense bucket-balance value recomputes
8. UI layer rebuilds affected components — bucket balance card, expense list, monthly summary — with new data

For recurring entries, the lifecycle starts at the notification layer: the scheduler fires a local notification → user opens app → a pending confirmation popup is shown → same confirm/deny flow above.

---

## Technology Layers

The table below frames each layer as a **capability** — what it must do — and names the reference-build choice as illustrative. Any equivalent in your stack works.

| Layer | Capability required | Reference build (illustrative) |
|-------|---------------------|--------------------------------|
| **Language** | Strongly typed, null-safe, good async support. No float precision issues — important for financial math (store money as integers, never floats). | A modern statically-typed language; reference build used a compiled, null-safe language. |
| **UI Framework** | Cross-platform-capable component UI with a mature widget/component library and good animation support for the budget meter UI. Should compile to a small, fast app for low-end Android devices. | A cross-platform UI framework (Android now, iOS later). |
| **Platform Target** | A mobile app — reference target is Android (API 21+); the design is cross-platform-capable. India is overwhelmingly Android; iOS skipped Phase 1 due to ₹8,000/year app store fee. | Android. |
| **Local Data Store** | A relational store — financial data is relational (bucket entries with categories, investment types, piggy bank links). Must support SQL-style aggregations (`SUM(amount) WHERE bucket_type = ?`), typed access from app code, and versioned migrations. (ADR-001) | An embedded relational store accessed through a type-safe data-access layer. |
| **Reactive State** | Observable derived state: a computed value re-emits when its source changes. One confirmed income must fan out to 4 bucket-balance recomputes automatically, with low boilerplate and type safety. (ADR-002) | A reactive state library that watches the entry data and parameterizes bucket-balance values by bucket type. |
| **Charts** | Pie, bar, and line charts, plus a ring/arc for the budget meter. Smooth built-in animations. Open-source license. (ADR-003, ADR-013) | A permissively-licensed charting library that covers pie/bar/line and the budget ring arc. |
| **Local Notifications** | On-device scheduled notifications with platform channels and exact-alarm scheduling — no server. | A local notification scheduler. |
| **Secret Storage** | Phase 2: OS-backed encrypted on-device storage for access and refresh tokens. | An OS-backed encrypted secret store. |
| **Navigation/Routing** | Declarative routing with a persistent bottom-nav shell and a route guard that gates onboarding. | The navigation/routing layer of your UI framework. |
| **Backend Framework** | Phase 2 only: an async web service that auto-documents its API and validates request bodies. | A backend web service (any async web framework). |
| **Server Database** | Phase 2 only: stores per-user backup/sync payloads as blobs (document or relational). | A server database (document or relational). |
| **Auth** | Phase 2: short-lived access token + longer-lived refresh token, stored in the OS-backed secret store. | Bearer access + refresh tokens. |
| **Server Notifications** | Phase 2: a push-notification service for admin-pushed content (tips, updates) on a free tier. | A push-notification service. |
| **Dependency Manager (app)** | Standard package/dependency management for the client stack. | The app's dependency manager. |
| **Dependency Manager (backend)** | Standard dependency management and isolated environment for the backend. | The backend's dependency manager. |
| **Export/Import** | Locate device storage directories and serialize/deserialize JSON. | File I/O + JSON serialization utilities. |
| **Native Splash** | A platform-native splash screen using the neumorphic base color and the Hundi logo. | A native-splash generator. |

### Capabilities Your Stack Must Provide

The Phase 1 build needs the following capabilities. Pick equivalents in your stack — the reference build's package choices are listed only to illustrate intent.

| Capability | Purpose | Notes on choice |
|------------|---------|-----------------|
| Type-safe relational data-access | Typed queries and generated data-access code with migration support over the local store. | A key-value/NoSQL store lacks JOIN capability; aggregations would load full datasets into memory. Relational is the right fit. |
| Platform binding for the local store | Bind the relational store to the mobile platform. | Required platform layer. |
| Reactive state management | Reactive derived-state chain. | Prefer a low-boilerplate, compile-time-safe option. |
| Declarative routing | Persistent bottom-nav shell + a route guard for the onboarding gate. | Raw navigator APIs tend to be verbose. |
| Charting | Bar (trends), line (projection), pie (breakdown), and the budget ring arc. | Prefer an open-source/permissive license over commercial-license libraries. |
| Web-font loading | Plus Jakarta Sans, Inter, JetBrains Mono — all OFL-1.1, cached on-device. See ADR-012. | Cached-on-first-run keeps install size down vs bundling font files (~750 KB). |
| Icon set | Material Symbols Rounded — Hundi's icon family. Curve harmony with neumorphic shapes. | Avoid mixing icon families (Phosphor/FontAwesome create visual dissonance with rounded neumorphic surfaces). |
| Local notification scheduling | Exact-alarm scheduling for salary reminders, due-date confirmations, daily reminders, budget warnings. | Server-side push has latency and an offline dependency. |
| Native splash | Native splash screen with neumorphic bg color + Hundi logo. | — |
| Lightweight key-value storage | App settings not stored in the relational store (theme mode, currency symbol). | The relational store is overkill for flat scalar settings that don't need querying. |
| Structured logging | A logger with level control (verbose in debug, terse in release). | Plain print statements lack level control. |
| Locale formatting | Date/number formatting with Indian locale (₹ symbol, dd/MM/yyyy dates, lakh/crore grouping). | — |
| File-system access | Locate device storage directories for JSON/CSV export files. | — |
| Mocking (test) | Mocking in unit tests. | Prefer a mocking library that needs no code generation. |
| Codegen / build step (dev) | Generate the data-access layer's build artifacts after schema changes. | Run the codegen/build step whenever the schema changes. |
| OS-backed secret store (Phase 2) | Encrypted token storage. | — |
| Push-notification client (Phase 2) | Receive server-pushed notifications. | — |

> **Note:** The reference build's dependency manifest currently has only the splash-layer subset installed (reactive state, web fonts, the icon set). Full Phase 1 dependencies above are the finalized list from `docs/planning/01-phase1-architecture.md §Dependencies` — added progressively as features are built.

---

## Project Structure

### Architecture Choice: Feature-First

Hundi uses **feature-first** module organization — each feature owns its screens, components, state, models, and data wiring together. Shared code (used by 2+ features) lives in a shared/core layer. This is the pattern recommended by community architecture guides for apps of this size.

Feature-first was chosen over layer-first because at Hundi's scale, jumping between separate `screens/`, `state/`, and `components/` trees for a single feature change is unnecessary friction.

### Component Placement Rule

| Condition | Location |
|-----------|----------|
| Used by 2+ features | Shared core — shared components, grouped by kind |
| Used by only 1 feature | That feature's own components folder |
| Design tokens (colors, spacing, shadows, radius, motion) | Shared core — theme/design-token set |
| Neumorphic rendering primitives | Shared core — neumorphic primitives group |
| Hundi-specific multi-feature patterns (split setter, confirmation popup, entry row, celebration, piggy card) | Shared core — domain-pattern group |
| Feature-specific hero components used only in one feature (budget ring) | That feature's own components folder |

### Conceptual Module Layout

Organize the codebase into a **shared/core layer** plus **feature modules**. The principle: shared code used by 2+ features lives in core; everything specific to one feature lives with that feature.

**Shared / core layer:**

- **Design tokens (theme)** — the single source of truth for colors, typography, spacing, shadows, radius, and motion. Resolves into one design-token set per theme (light/dark). See "Theme System" below.
- **Bootstrap** — opens the data store and the key-value preferences store in parallel; the splash screen waits on this.
- **Data store** — the local store definition (all entities), a singleton accessor, and versioned migration definitions.
- **Preferences** — the lightweight key-value store accessor.
- **Profile** — reads the singleton profile reactively from the store; a small data-access wrapper plus a plain model.
- **Routing** — the route definitions plus the onboarding route guard.
- **Services** — the split engine / bucket-balance engine, the notification scheduler, and the export/import logic.
- **Logging** — a logging singleton.
- **Feedback** — a service to surface success/error messages (snackbars/toasts).
- **Constants** — default expense categories, payment methods, investment types.
- **Shared components** — neumorphic primitives, buttons, inputs, cards, dialogs, feedback components, navigation chrome, display rows, and the Hundi domain patterns (split setter, piggy card, celebration card, upcoming section, amount text).

**Feature modules (feature-first):** `onboarding`, `splash`, `home`, `income`, `expense`, `savings`, `investment`, `piggy_bank`, `settings`. Each owns its screens, components, state, models, and feature-local data wiring. A dev-only `_dev` module hosts a live UI-kit kitchen sink.

**Backend module (Phase 2):** organize the backend web service into `auth` (login/register/refresh-token endpoints, token creation/validation, an auth dependency/middleware), `sync` (push/pull endpoints, payload schemas, sync logic), `notifications` (admin notification endpoints, push logic), and a `database` layer (server-database connection + collection/table references). Plus a dependency manifest, a container build file, and an example environment file.

### Theme System

Hundi's theme system resolves into **design-token sets** — one set per theme (light/dark). It has three conceptual layers:

1. **Base UI theme** — standard surface properties: the color scheme, the text scale, the scaffold/background color.
2. **Neumorphic shadow token set** — the neumorphic shadow presets, defined separately for light and dark mode.
3. **Semantic finance-color token set** — the 4 finance-domain colors (`spent`, `income`, `invested`, `saved`) that adapt to dark mode.

Both extended token sets are registered with the theme and read through a theme-resolved accessor. This is the standard mechanism for custom design tokens — every color flows through the token set so the light/dark switch works (a raw hex literal would stay frozen at its light-mode value).

> **Temporary:** a dev-only global theme-mode notifier exists, used by the UI-kit dev screen's theme-cycle FAB. This intentionally bypasses the reactive state layer for the dev-only UI kit. Production theme switching will use a reactive theme-mode notifier as defined in `docs/planning/01-phase1-architecture.md §6`.

**Token set names (canonical — use exactly these names in code):**

| Token set | Carries | Accessed via |
|-----------|---------|--------------|
| Neumorphic shadow set | All 8 shadow presets (raisedXl, raisedLg, raised, raisedSm, raisedXs, inset, insetSm, pressed) | theme-resolved accessor → neumorphic shadow set → `raised` |
| Semantic finance colors | `spent`, `income`, `invested`, `saved` | theme-resolved accessor → semantic colors → `spent` |

Both token sets support a copy-with operation and an interpolate (lerp) operation — required for smooth light/dark theme animation.

**Token modules (canonical roles — keep these responsibilities):**

| Module | What it defines |
|--------|----------------|
| Theme assembly | The `light` and `dark` theme objects — registers both extended token sets |
| Colors | Static color constants + the semantic-finance color set |
| Typography | The full text scale — all text-style slots mapped to the UI-kit type scale |
| Spacing | The spacing scale `s1` through `s9` (4px–96px) |
| Shadows | The neumorphic shadow set with `light` and `dark` static presets |
| Radius | Radius constants `xs` through `pill` |
| Motion | Duration and easing-curve constants |
| Theme controller (dev) | Dev-only theme-mode notifier for the UI-kit FAB — not used in production |

The full token-to-constant mapping is in `docs/design-overview.md` § "Design Token to Constant Mapping".

### Current Implementation State

As of 2026-05-13, the parts actually built are:

```
- main app entry (with a dev theme-mode listener)
- core/theme: ALL 8 theme modules implemented
- core shared components:
    - brand: Hundi logo (SVG/PNG switcher)
    - buttons: ghost button, primary button
    - feedback: banner
    - neumorphic primitive: inset container
- features:
    - _dev: live UI-kit kitchen sink
    - onboarding: onboarding screen + intro dots, illustrations, step wrapper
    - splash: splash screen
```

Everything else in the module layout above is planned but not yet created. The full component library and all feature implementations are in progress.

### Shared Component Naming Convention

**Rule:** All shared primitive components use the `Hundi` prefix. Neumorphic variants of standard controls use the `Neu` prefix. Product-specific patterns use their natural name (no prefix).

| Type | Prefix | Examples |
|------|--------|---------|
| Bespoke Hundi UI primitives | `Hundi` | `HundiCard`, `HundiPrimaryButton`, `HundiDialog`, `HundiAppBar` |
| Neumorphic rewrites of standard controls | `Neu` | `NeuTextField`, `NeuSlider`, `NeuCheckbox`, `NeuSwitch` |
| Product-specific Hundi patterns | No prefix | `BudgetRing`, `SplitSetter`, `ConfirmationPopup`, `EntryRow`, `PiggyCard`, `CelebrationCard` |
| Utility components with no design opinion | No prefix | `AmountText`, `SkeletonLoader`, `EmptyState`, `StatCard`, `SectionDivider` |

**Rationale:** the `Hundi` prefix (not `App`) avoids collision with framework built-ins (e.g. `AppBar`, `AppTheme`). Community convention uses product-name prefixes for bespoke components.

---

## Database Design

### The Bucket Model — Data Primitives

Hundi's entire data model is built on two primitives:

1. **Signed entries** — every money flow is a `+` or `−` entry on a bucket. A bucket's balance is simply the sum of `amount` over its entries. No cached balance column anywhere.
2. **Linked entry groups** — related entries are linked by either `transaction_group_id` (4-entry auto-split group on income confirmation) or `transfer_id` (paired ± entries for inter-bucket transfers).

Every entry also carries a `kind` value — one of three: `allocation`, `spend`, or `transfer`. `kind` is what makes Allocated/Spent/Remaining filterable without ambiguity. Within `transfer`, there are two subtypes determined at query time (not stored): **piggy transfers** (where either entry in the `transfer_id` pair has a non-null `piggy_bank_id`) and **main-bucket transfers** (where both entries have null `piggy_bank_id` and `bucket_type` is one of expense/savings/investment). Piggy transfers do NOT shift Allocated; main-bucket transfers DO shift Allocated.

**Why one polymorphic entity over 4 specialized entities:**

The v1.0 schema had 4 separate entities: `income_entries`, `expense_entries`, `savings_entries`, `investment_entries`. Every entity carried 90% of the same columns (`amount`, `date`, `description`, `transaction_group_id`, `transfer_id`, `is_recurring`, `recurring_template_id`). The only thing that differed was a handful of per-type fields (e.g., `category_id` on expenses, `investment_type_id` on investments). This duplication meant 4 data-access objects, 4 repositories, 4 separate reactive subscriptions, and 4 query patterns for what was conceptually one question: "what entries belong to this bucket?".

The v2.0 decision (ADR-005): replace all 4 entities with a single `bucket_entries` entity discriminated by a `bucket_type` enum. Per-type fields are nullable on the main entity. This gives:
- One data-access object, one repository (`BucketRepository`) for all entry CRUD
- One reactive source for all bucket queries — one change fans out reactively
- Balance query is trivially "sum of `amount` over `bucket_entries` where `bucket_type = ?` and `piggy_bank_id` is null" (or `= piggyId` for piggy banks)
- Type safety on `bucket_type` via an enum — `expense`, `savings`, etc.

**Income confirmation example (₹40,000, 60-30-10 split):**

```
bucket_entries: +4000000  bucket_type=income,     transaction_group_id=TG1
bucket_entries: +2400000  bucket_type=expense,    transaction_group_id=TG1
bucket_entries: +1200000  bucket_type=investment, transaction_group_id=TG1
bucket_entries: +400000   bucket_type=savings,    transaction_group_id=TG1
```

All 4 entries written atomically in a single transaction.

**Inter-bucket transfer example (moving ₹3,000 from Expense to Savings):**

```
bucket_entries: -300000  bucket_type=expense,  transfer_id=T1
bucket_entries: +300000  bucket_type=savings,  transfer_id=T1
```

**Piggy bank contribution (₹1,500 from Expense to "Trip to Goa"):**

```
bucket_entries: -150000  bucket_type=expense, transfer_id=T2
bucket_entries: +150000  bucket_type=piggy,   transfer_id=T2, piggy_bank_id=3
```

### Why a Relational Store

Financial data in Hundi is inherently relational:

- All entries live in one entity with a `bucket_type` discriminator — queries like "sum of all expense entries for July" are natural `WHERE bucket_type = 'expense' AND date >= ? AND date < ?` aggregations
- Piggy bank entries need a foreign-key join to `piggy_banks` to show goal name + progress
- Recurring templates link to `bucket_entries` via `recurring_template_id`
- Investment entries need `investment_type` for ledger grouping

A relational store handles all of this naturally. A type-safe data-access layer over it keeps raw SQL strings out of feature code. Schema changes are handled via versioned migration definitions.

### Schema

The full schema (entity definitions, data-access method signatures, seed data, migration plan) is defined in `docs/planning/02-data-model.md`. **Note: that document is currently v1.1 (pre-Bucket Model) and is due for a cascade rewrite.** The canonical schema for v2.0 is defined here.

Throughout this section, column types are written generically (`integer`, `text/string`, `boolean`, `datetime`). Map them to your store's native types.

#### Core Entities

| Entity | Type | Purpose |
|--------|------|---------|
| `profile` | entity | Singleton user profile (id=1). Name, age, work, currency, `salary_day` (nullable 1-28), `monthly_expected_income` (paise — used as default for upcoming-salary notification; actual income is always from latest confirmed entry), `onboarding_completed`. |
| `app_settings` | entity | Current active split percentages (`expenses_pct`, `investments_pct`, `savings_pct`) + quiet hours window. Split lives here as a stored entity (not the lightweight key-value store) so it participates in backup/restore. `theme_mode` and `currency_symbol` remain in the key-value store (display-only, don't need backup). |
| `bucket_entries` | entity | **The single source of truth for every money flow.** One row per entry. Polymorphic on `bucket_type`. |
| `piggy_banks` | entity | First-class bucket type — one row per piggy bank goal. Linked from `bucket_entries.piggy_bank_id`. |
| `recurring_templates` | entity | Definitions for recurring entries. Linked from `bucket_entries.recurring_template_id`. |

#### `bucket_entries` — Full Column Spec

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | integer, autoincrement | No | PK |
| `bucket_type` | text (enum: `income`, `expense`, `savings`, `investment`, `piggy`) | No | Discriminator. CHECK: `bucket_type = 'income'` → `kind = 'allocation' AND amount_paise > 0`. |
| `kind` | text (enum: `allocation`, `spend`, `transfer`) | No | What this entry represents. `allocation` = money arriving from outside the system (income auto-split, manual income). `spend` = real consumption (purchases, SIPs, emergency withdrawals). `transfer` = paired movement between buckets. Used to compute Allocated and Spent sub-totals. |
| `piggy_bank_id` | integer, FK → `piggy_banks.id` | Yes | **Set IFF `bucket_type = piggy`**. NULL on all other types. CHECK: `bucket_type = 'piggy' XOR piggy_bank_id IS NULL` enforced at app layer. Transfer subtype (piggy vs main-bucket) is derived: a `transfer` is a piggy transfer if ANY entry in the same `transfer_id` group has a non-null `piggy_bank_id`. |
| `amount_paise` | integer (large-range) | No | Signed minor units. Positive = money into bucket, negative = money out. `CHECK(amount_paise != 0)`. |
| `date` | datetime | No | The LEDGER date — when the money event happened / when the user acted. User-provided on manual entries (can be backdated); recurring confirms are dated the CONFIRM day (product decision 2026-07), which may differ from the scheduled due day. |
| `occurrence_date` | datetime | Yes | Which recurring OCCURRENCE a template-spawned row settles (the clamped scheduled due date). Stamped on placeholders + preserved through confirm (RN migration `0012`). All per-cycle logic (materializer dedup, UPCOMING-hide, after-split piggy dedup) keys on `coalesce(occurrence_date, date)` — never `date` alone (overdue confirms would double-spawn). NULL on manual entries + legacy rows (which were dated at the occurrence, so the fallback is exact). |
| `description` | text | Yes | Free-text label. "Lunch at Swiggy", "Moved to Savings", "SIP — HDFC Smallcap". |
| `transaction_group_id` | text | Yes | Shared UUID across the 4 entries of one income auto-split. NULL on all other entries. |
| `transfer_id` | text | Yes | Shared UUID across a paired ± transfer pair. NULL on non-transfer entries. |
| `status` | text (enum: `confirmed`, `pending`, `skipped`) | No | `pending` = awaiting user action; `skipped` = user denied this cycle's recurring item (kept, not deleted, so the materializer won't re-spawn until next cycle — also written by the early-skip on UPCOMING items). Only `confirmed` entries affect bucket balance display. |
| `is_recurring` | boolean | No | `true` if spawned from a recurring template. |
| `recurring_template_id` | integer, FK → `recurring_templates.id` | Yes | Set IFF `is_recurring = true`. |
| `income_source_type` | text | Yes | Only for `bucket_type = income`. E.g., `salary`, `freelance`, `rental`, `other`. |
| `expense_category` | text | Yes | Only for `bucket_type = expense`. One of the 15 preset categories or user-added. |
| `payment_method` | text | Yes | Only for `bucket_type = expense`. E.g., `gpay`, `cash`, `debit_card`, `credit_card`, `upi`. |
| `investment_type` | text | Yes | Only for `bucket_type = investment`. E.g., `mutual_fund`, `stocks`, `smallcase`, `other`. |
| `created_at` | datetime | No | Auto-set on insert. |
| `updated_at` | datetime | No | Auto-updated on edit. |

> Per-type fields are nullable on the main entity. This is the Phase 1 choice (simpler, no JOINs for per-type detail). If per-type fields grow significantly, they can be extracted to sub-entities in a numbered Phase 2 migration.

#### `piggy_banks` — Full Column Spec

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | integer, autoincrement | No | PK |
| `name` | text | No | User-defined goal name. E.g., "Trip to Goa". |
| `goal_amount_paise` | integer | No | Target total. `CHECK(goal_amount_paise > 0)`. |
| `monthly_amount_paise` | integer | No | Default contribution per trigger. Can be edited. `CHECK(monthly_amount_paise > 0)`. |
| `trigger_type` | text (enum: `after_income_split`, `specific_date`, `manual`) | No | Controls when the contribution popup fires. |
| `trigger_day` | integer | Yes | Day 1–28. Only set when `trigger_type = specific_date`. `CHECK(trigger_day BETWEEN 1 AND 28)`. |
| `status` | text (enum: `active`, `completed`) | No | `completed` = archived on redeem. App layer prevents new entries when `completed`. |
| `action_required` | boolean | No | `true` = user dismissed the contribution popup without accepting or denying. Shows "Action required" indicator on piggy card. Cleared to `false` when user resolves the pending action. |
| `pending_action_count` | integer | No | Incremented each time the user dismisses a contribution popup without acting. Shows "Action required (N pending)" on the card when > 1. Decremented as the user resolves each cycle via the catch-up flow. Cannot be negative. |
| `created_at` | datetime | No | — |
| `completed_at` | datetime | Yes | Set when status transitions to `completed`. |

#### `app_settings` — Full Column Spec

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | integer, CHECK id=1 | No | Singleton row |
| `expenses_pct` | integer | No | `CHECK(expenses_pct + investments_pct + savings_pct = 100)` — enforced at app layer; DB CHECK on insert/update. |
| `investments_pct` | integer | No | |
| `savings_pct` | integer | No | |
| `quiet_hours_start` | text | Yes | HH:MM format. Null = no quiet hours. |
| `quiet_hours_end` | text | Yes | HH:MM format. |

> `theme_mode` and `currency_symbol` remain in the lightweight key-value store — they are display-only preferences, not financial data, and do not need to participate in JSON backup/restore.

#### `recurring_templates` — Full Column Spec

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | integer, autoincrement | No | PK |
| `bucket_type` | text (same enum as `bucket_entries`) | No | What kind of entry this template spawns. |
| `piggy_bank_id` | integer, FK → `piggy_banks.id` | Yes | Set IFF `bucket_type = piggy`. |
| `default_amount_paise` | integer | No | Pre-filled in the confirmation popup. User can edit before confirming. `CHECK > 0`. |
| `description` | text | No | E.g., "Monthly rent", "HDFC SIP", "Salary from Gradscaler". |
| `scheduled_day` | integer | No | Day 1–28. `CHECK BETWEEN 1 AND 28`. |
| `is_active` | boolean | No | `false` = template paused (skips notification scheduling). |

#### Entities Removed from v1.0

| Entity | v1.0 Role | v2.0 Replacement |
|--------|-----------|-----------------|
| `income_entries` | Stored income records | Rows in `bucket_entries` with `bucket_type = income` |
| `expense_entries` | Stored expense records | Rows in `bucket_entries` with `bucket_type = expense` |
| `savings_entries` | Stored savings flows | Rows in `bucket_entries` with `bucket_type = savings` |
| `investment_entries` | Stored investment records | Rows in `bucket_entries` with `bucket_type = investment` |
| `salary_cycles` | Materialized salary period boundaries | **Removed entirely.** Cycle math (start_date/end_date) is computed from `profile.salary_day` + month context when needed for the Leftover Redistribute popup. No entity needed. |
| `split_configurations` | Versioned split history with `effective_from_date` | **Removed.** Current split lives in `app_settings`. Historical splits are implicit: each auto-split transaction group's 3 receiving entries implicitly encode the split ratios applied at that moment (by their relative amounts). If the user needs to know what split was used, the income entry + the 3 split entries sharing its `transaction_group_id` tell the full story. |
| `notification_state` | Confirmation queue tracker | Replaced by `status = 'pending'` on `bucket_entries` rows. Pending entries ARE the queue. |
| `categories` | Expense category lookup | Inline in `bucket_entries.expense_category` as a text enum. Preset category list lives in the shared `categories` constants module. |
| `payment_methods` | Payment method lookup | Inline in `bucket_entries.payment_method` as a text enum. |
| `income_source_types` | Income source lookup | Inline in `bucket_entries.income_source_type` as a text enum. |
| `investment_types` | Investment type lookup | Inline in `bucket_entries.investment_type` as a text enum. |

> The lookup entities (`categories`, `payment_methods`, etc.) are moved to in-code constants rather than DB rows. Phase 1 does not need user-editable lookup tables — the preset sets are sufficient. This eliminates 4 entities, 4 data-access objects, and seeding complexity. If user-editable categories are needed in Phase 2, they can be added as a new `custom_categories` entity via a numbered migration.

### ER Diagram

```
┌─────────────────────────────────┐
│            profile              │  Singleton (id=1)
│  id, name, age, work_profile    │  Gates routing via the profile value
│  currency_code                  │
│  monthly_expected_income_paise  │  Default for notifications; NOT a cached balance
│  salary_day (nullable, 1-28)    │  Used to time Leftover Redistribute popup
│  onboarding_completed           │
└─────────────────────────────────┘

┌──────────────────────────────────┐
│          app_settings            │  Singleton (id=1)
│  id                              │  Current active split — used at every income confirmation
│  expenses_pct                    │  CHECK: sum = 100
│  investments_pct                 │
│  savings_pct                     │
│  quiet_hours_start (nullable)    │
│  quiet_hours_end (nullable)      │
└──────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│                          bucket_entries                              │
│                                                                      │
│  id (PK autoincrement)                                               │
│  bucket_type  TEXT  NOT NULL  (income|expense|savings|investment|piggy) │
│  kind  TEXT  NOT NULL  (allocation|spend|transfer)                  │
│    CHECK: bucket_type='income' → kind='allocation' AND amount>0     │
│  piggy_bank_id  INT  nullable  FK → piggy_banks.id                  │
│    CHECK: bucket_type='piggy' XOR piggy_bank_id IS NULL             │
│  amount_paise  INT  NOT NULL  CHECK(amount_paise != 0)              │
│  date  DATETIME  NOT NULL                                            │
│  description  TEXT  nullable                                         │
│  transaction_group_id  TEXT  nullable                                │
│  transfer_id  TEXT  nullable                                         │
│  status  TEXT  NOT NULL  (confirmed|pending)                         │
│  is_recurring  BOOL  NOT NULL                                        │
│  recurring_template_id  INT  nullable  FK → recurring_templates.id  │
│  income_source_type  TEXT  nullable   (income rows only)            │
│  expense_category  TEXT  nullable     (expense rows only)           │
│  payment_method  TEXT  nullable       (expense rows only)           │
│  investment_type  TEXT  nullable      (investment rows only)        │
│  created_at  DATETIME  NOT NULL                                      │
│  updated_at  DATETIME  NOT NULL                                      │
└────────────┬─────────────────────────────────────────────┬──────────┘
             │ FK piggy_bank_id                            │ FK recurring_template_id
             ▼                                             ▼
┌──────────────────────────────────┐   ┌────────────────────────────────────┐
│          piggy_banks             │   │        recurring_templates         │
│                                  │   │                                    │
│  id (PK autoincrement)           │   │  id (PK autoincrement)             │
│  name  TEXT  NOT NULL            │   │  bucket_type  TEXT  NOT NULL        │
│  goal_amount_paise  INT  > 0     │   │  piggy_bank_id  INT  nullable       │
│  monthly_amount_paise  INT  > 0  │   │    FK → piggy_banks.id             │
│  trigger_type  TEXT              │   │  default_amount_paise  INT  > 0    │
│    (after_income_split|          │   │  description  TEXT  NOT NULL        │
│     specific_date|manual)        │   │  scheduled_day  INT  1-28          │
│  trigger_day  INT  nullable 1-28 │   │  is_active  BOOL  NOT NULL         │
│  status  TEXT  (active|completed)│   └────────────────────────────────────┘
│  action_required  BOOL           │
│  pending_action_count  INT  >= 0 │
│  created_at  DATETIME            │
│  completed_at  DATETIME  nullable│
└──────────────────────────────────┘
```

**Amount storage:** All amounts are stored as **integer minor units** — paise, where ₹1 = 100 paise — to eliminate float rounding errors. Integer money avoids the float precision problems (e.g. `0.1 + 0.2`) that corrupt financial math. The display layer divides by 100 and a small formatting helper converts minor units → display strings.

### Key Entities Summary

| Entity | Purpose | Primary Query |
|--------|---------|---------------|
| `profile` | Singleton user data + onboarding gate | `SELECT * WHERE id = 1` |
| `app_settings` | Current active split percentages + quiet hours | `SELECT * WHERE id = 1` |
| `bucket_entries` | All money flows — the entire financial record | sum of `amount_paise` where `bucket_type = ?` and `status = 'confirmed'` |
| `piggy_banks` | Goal-based saving buckets | `SELECT * WHERE status = 'active'` |
| `recurring_templates` | Recurring entry definitions (salary, SIPs, rent) | `SELECT * WHERE is_active = true` |

### Indexing Strategy

- `bucket_entries(bucket_type, date)` — primary query pattern: "all entries for this bucket in this date range"
- `bucket_entries(bucket_type, status)` — for showing pending confirmation queue per bucket
- `bucket_entries(transaction_group_id)` — for finding all 4 entries of an income auto-split group
- `bucket_entries(transfer_id)` — for finding paired transfer entries
- `bucket_entries(piggy_bank_id)` — for listing entries in a specific piggy bank
- `bucket_entries(recurring_template_id)` — for notification scheduler queries

### Database Invariants

These must always be true. Any code that writes to the store must preserve them.

- **Bucket balance = sum of confirmed signed entries** — never store a cached balance column. Every displayed balance is computed as the sum of `amount_paise` where `bucket_type = ?` and `status = 'confirmed'`.
- **Split percentages sum to 100** — `expenses_pct + investments_pct + savings_pct = 100` enforced by a DB CHECK constraint in `app_settings`. UI enforces before write.
- **Confirmed income only triggers split** — only `bucket_entries` rows with `bucket_type = income AND status = confirmed` trigger the 4-entry auto-split write. Pending entries must not trigger any writes.
- **Atomic income confirmation** — the 4-entry split group is always written in a single transaction. Partial writes must never happen. All 4 entries share the same `transaction_group_id`.
- **Every transfer is a paired ± entry** — any movement of money between buckets creates exactly two entries sharing a `transfer_id`: one negative on the source bucket and one positive on the destination bucket. No single-sided transfers.
- **piggy_bank_id set IFF bucket_type = piggy** — `piggy_bank_id` must be non-null when `bucket_type = piggy` and null for all other bucket types. Enforced at the service/repository layer before every insert.
- **Income entries are always kind=allocation and amount > 0** — `bucket_entries` rows with `bucket_type = income` must have `kind = 'allocation'` and `amount_paise > 0`. Income is a one-way totalizer. Enforced at the service layer before every insert; CHECK at DB level.
- **Σ Allocated across main buckets equals total confirmed income** — the sum of Allocated for Expense + Savings + Investment must always equal the total income confirmed (sum of `amount_paise` where `bucket_type = 'income' AND kind = 'allocation' AND status = 'confirmed'`). Piggy transfers preserve this invariant by not touching Allocated. Main-bucket transfers preserve it by shifting Allocated equally between source and destination. This invariant must hold after every operation; any violation is a bug.
- **No zero-amount entries** — `CHECK(amount_paise != 0)` on `bucket_entries`.
- **No cascading deletes** — deleting an income entry does not auto-delete associated expense/savings/investment entries from the same `transaction_group_id`. Each entry is independent. Bucket balance simply recomputes on next read.
- **Rollover is not a stored concept** — there is no rollover toggle or rollover flag in the schema. Surplus in the Expense bucket naturally persists because the data model is always cumulative. The Leftover Redistribute popup gives the user a structured moment to transfer that surplus before the next salary cycle.
- **Active piggy banks have non-negative pending_action_count** — `pending_action_count` is always >= 0. `action_required = true` IFF `pending_action_count > 0`. Subsequent trigger cycles do not fire new popups while `action_required = true` — the user must resolve via the catch-up flow first.

### Migration Plan

Since v2.0 is a fundamental data-model change (one polymorphic `bucket_entries` entity replaces 4 specialized entities; `salary_cycles` and `split_configurations` removed), **there is no migration path from v1.0 schema to v2.0**.

This is acceptable: no production data exists yet. Phase 1 has not shipped to an app store. Any developer with a v1.0 test database should wipe it and re-onboard:

```
1. Wipe the local app data on the test device/emulator
   (clear the app's stored data so the next launch starts fresh).
2. Relaunch the app and re-onboard.
```

After app-store launch, every schema change requires a proper numbered migration. Pre-launch: drop and recreate is acceptable.

---

## Authentication

### Phase 1

No authentication. Single user, single device, no login. The device OS provides sufficient security (device lock, OS app sandboxing).

### Phase 2 — Bearer Token Auth

When the backend sync feature is added:

| Aspect | Decision |
|--------|---------|
| **Token type** | Signed JSON Web Token (or equivalent stateless bearer token) |
| **Access token** | Short expiry (15–30 minutes) — sent as `Authorization: Bearer <token>` header |
| **Refresh token** | Longer expiry (30 days) — used to obtain a new access token without re-login |
| **Storage** | OS-backed encrypted secret store on-device. Never stored in the plain key-value store or plain files. |
| **Transport** | HTTPS only. No cookies — mobile apps don't have a cookie jar. Bearer header only. |
| **Backend** | The backend exposes an auth dependency/middleware (`get_current_user`) injected into protected endpoints. |

Token refresh flow:

```
API call returns 401 (token expired)
        │
        ▼
App sends refresh token to POST /auth/refresh
        │
        ├── Success → receive new access token → retry original request
        │
        └── Failure (refresh expired) → show login screen → re-authenticate
```

---

## Backend API (Phase 2)

### Backend Web Service

The backend is responsible for three things only: auth, sync, and admin notifications. All business logic (bucket balance computation, split calculation) remains in the client app. The server never recomputes — it only stores and returns payloads.

### API Conventions

- **Base URL:** `/api/v1/`
- **Auth header:** `Authorization: Bearer <token>`
- **Request/response format:** JSON
- **Validation:** schema validation on all request bodies (use whatever request-validation mechanism your web framework provides)
- **Error format:**
  ```json
  { "detail": "Human-readable error message", "code": "ERROR_CODE" }
  ```

### Endpoints

| Method | Path | Purpose | Auth Required |
|--------|------|---------|---------------|
| `POST` | `/auth/register` | Create new account | No |
| `POST` | `/auth/login` | Get access + refresh tokens | No |
| `POST` | `/auth/refresh` | Exchange refresh token for new access token | No (refresh token in body) |
| `POST` | `/sync/push` | Upload local data as JSON payload | Yes |
| `GET` | `/sync/pull` | Download last synced payload for this user | Yes |
| `POST` | `/notifications/send` | Admin: push notification to all or specific users | Admin only |

### Sync Strategy

```
On-device local store (primary source of truth)
        │
        │  when online, periodically
        ▼
POST /sync/push → server database stores the JSON payload per user_id
        │
        │  on new device install / account restore
        ▼
GET /sync/pull → JSON payload → populate local store
```

The server database stores one record per user containing the full data export payload. This is a blob store for backup payloads — all querying happens in the local store on-device.

---

## Key Design Patterns

### Code Organization

| Pattern | Where | Purpose |
|---------|-------|---------|
| **Repository Pattern** | Feature data layer + the data-access layer | Separates data access from business logic. One data-access object for `bucket_entries`; `BucketRepository` composes it and exposes typed methods. |
| **Service Layer** | Core services + feature-level services | Budget computation, split calculation, transfer logic, piggy bank logic, export. UI calls reactive values; values call services; services call repositories. |
| **Feature-first module structure** | Feature modules | Everything for a feature lives together (screen, components, state). Cross-feature shared code goes in core. |
| **Reactive derived values** | Feature state + core services | State and async data. Values watch other values — income confirmation cascades to all bucket balance recomputes automatically. |

### BucketRepository Pattern

Instead of 4 feature-specific repositories (IncomeRepository, ExpenseRepository, etc.), a single `BucketRepository` exposes typed generic methods. The following is **language-neutral pseudocode** — preserve the method contracts and the embedded rules:

```
BucketRepository

  ── Single entry writes ──────────────────────────────────────────────────
  addEntry(entry) → newId
    # Add a single entry (expense spend, savings withdrawal, manual income)

  ── Auto-split (income confirmation) ────────────────────────────────────
  addAutoSplit(incomeAmountPaise, transactionGroupId, date, description,
               expensesPct, investmentsPct, savingsPct)
    # Write 4-entry auto-split atomically — income confirmation.
    # Creates: Income +X (kind=allocation), Expense +X*pct (kind=allocation),
    #          Investment +X*pct (kind=allocation), Savings +X*pct (kind=allocation)
    # All 4 share transactionGroupId. Single transaction — never partial.

  ── Transfers ───────────────────────────────────────────────────────────
  addTransfer(fromBucket, toBucket, amountPaise, transferId,
              fromPiggyBankId?, toPiggyBankId?)
    # Write paired ± transfer entries — inter-bucket move.
    # Piggy transfers: set fromPiggyBankId or toPiggyBankId (whichever side is piggy).
    # Main-bucket transfers: both piggy IDs null; fromBucket and toBucket are
    #   one of expense/savings/investment → shifts Allocated on both sides.

  addPiggyCredit(piggyBankId, amountPaise, transferId)
    # Piggy bank contribution (after popup confirm).
    # Convenience over addTransfer: Expense −, Piggy +, kind=transfer.

  addPiggyPartialWithdrawal(piggyBankId, amountPaise, transferId)
    # Piggy partial withdrawal (mid-goal, piggy stays active).
    # Convenience over addTransfer: Piggy −, Expense +, kind=transfer.

  redeemPiggy(piggyBankId, fullBalancePaise, description)
    # Full piggy redeem (piggy archived — status: active → completed).
    # Creates: Expense +fullBalance (kind=transfer, description "credited ₹X from <name>").
    # No paired −entry on the piggy bucket; the archive flag is the mechanism.
    # Sets piggy_banks.status = 'completed', piggy_banks.completed_at = now.

  ── Balance computations (observable values) ──────────────────────────────
  watchRemaining(type, piggyBankId?) → observable<int>
    # Remaining — true bucket balance (ALL confirmed entries, all kinds).
    # = sum of amount_paise where bucket_type = type and status = 'confirmed'
    #   [and piggy_bank_id = piggyBankId — for piggy buckets]

  watchBalance(type, piggyBankId?) → observable<int>
    # Alias for watchRemaining — used in balance card contexts.

  watchAllocated(type) → observable<int>
    # Allocated — income share + net main-bucket transfer adjustments.
    # Excludes piggy transfers (any entry in the transfer_id group has piggy_bank_id set).
    #
    # Conceptually: sum of amount_paise where bucket_type = type and status='confirmed'
    #   AND ( kind = 'allocation'
    #         OR ( kind = 'transfer'
    #              AND no entry in the same transfer_id group has piggy_bank_id set ) )
    #
    # e.g., in SQL:
    #   SELECT SUM(amount_paise) FROM bucket_entries
    #   WHERE bucket_type = type AND status = 'confirmed'
    #   AND ( kind = 'allocation'
    #         OR ( kind = 'transfer'
    #              AND NOT EXISTS ( SELECT 1 FROM bucket_entries e2
    #                               WHERE e2.transfer_id = bucket_entries.transfer_id
    #                                 AND e2.piggy_bank_id IS NOT NULL ) ) )
    # Note: the Income bucket has no meaningful Allocated (it IS the allocation source).

  watchSpent(type) → observable<int>
    # Spent — real consumption only (kind=spend, sum of absolute values of negative entries).
    # = abs(sum of amount_paise) where bucket_type = type and kind = 'spend'
    #   and amount_paise < 0 and status = 'confirmed'

  ── Entry reads ──────────────────────────────────────────────────────────
  watchEntries(type, piggyBankId?) → observable<list<BucketEntry>>
    # Watch all confirmed entries for a bucket (re-emits on change).

  ── Mutations ────────────────────────────────────────────────────────────
  updateEntry(id, updates)
  deleteEntry(id)
```

**Transfer subtype derivation rule (applied at query time, not stored):**
A `transfer` entry is classified as a **piggy transfer** if ANY entry in the same `transfer_id` group has a non-null `piggy_bank_id`. Piggy transfers are excluded from Allocated. A **main-bucket transfer** is one where all entries in the `transfer_id` group have null `piggy_bank_id` — these shift Allocated.

### Reactive Value Hierarchy

The reactive layer is organized as a dependency hierarchy — each level watches the level(s) below it:

```
Level 0 — Platform primitives
  database value          → opens the local store singleton
  preferences value       → loads the key-value store singleton

Level 1 — Bootstrap / Settings
  bootstrap value         → waits on Level 0; splash watches this
  themeMode value         → reads/writes theme mode from the key-value store
  profile value           → reads Profile reactively from the store
  appSettings value       → reads AppSettings (split %, quiet hours) from the store

Level 2 — Bucket balance engine
  bucketBalance(BucketType)     → watchRemaining — SUM of ALL confirmed entries
                                   parameterized by bucket type — one value per BucketType
  bucketAllocated(BucketType)   → watchAllocated — income-split + main-bucket transfers only
                                   parameterized by bucket type
  bucketSpent(BucketType)       → watchSpent — kind=spend entries only
                                   parameterized by bucket type
  bucketEntries(BucketType)     → observable list of entries for a bucket
                                   parameterized by bucket type

  activePiggiesTotal            → SUM(balance) for all piggy_banks WHERE status='active'
                                   Used for "₹X in piggies" footnote on Expense card and
                                   Home Expense card. Both surfaces read this same value.
                                   Tapping the footnote opens the Piggy Banks list view.
                                   Conceptually: sum of amount_paise over bucket_entries
                                     joined to piggy_banks on piggy_bank_id
                                     where piggy_banks.status = 'active'
                                       and bucket_entries.status = 'confirmed'

Level 3 — Feature values
  expenses      → wraps bucketEntries(expense) + Allocated/Spent/Remaining
  savings       → wraps bucketEntries(savings) + Allocated/Spent/Remaining
  investments   → wraps bucketEntries(investment) + Allocated/Spent/Remaining
  piggyBanks    → active piggy banks list + per-piggy balance stream
  dashboard     → composes all bucketBalance values + upcoming + activePiggiesTotal
  upcoming      → pending + near-due recurring_templates
```

**Reactive value type guide:**

| Type | When | Example |
|------|------|---------|
| Synchronous computed value | Derived value, no async | `budget` value |
| One-shot async value | One-time async data load | `bootstrap`, `preferences` |
| Observable stream value | A store query that reactively updates | `bucketEntries(expense)` |
| Parameterized observable value | A store query with a parameter | `bucketBalance(BucketType)` |
| Mutable state holder with methods | Mutable state plus mutation methods | `ThemeModeNotifier`, `OnboardingNotifier` |
| Simple writable value | A plain writable value, no logic | Month selector state, filter toggle |

### BucketEntryColor Helper

The color of an entry in any bucket's record list is determined by `kind` and, for transfers, by which direction the Expense bucket's side goes. This logic is encapsulated in a helper to avoid per-screen duplication. Rules (anchored to Expense as the spending hub):

- `allocation` → green (semantic `income` color)
- `spend` → red (semantic `spent` color)
- `transfer`, Expense entry is **negative** (money LEAVING Expense) → yellow/orange
- `transfer`, Expense entry is **positive** (money ARRIVING at Expense) → purple/violet
- `transfer`, neither side is Expense (e.g., Savings ↔ Investment) → neutral gray

For paired transfers, BOTH sides share the same color — pass either entry. The resolver checks the entry's `bucket_type` and `amount_paise`:

- If `bucket_type == expense`: direction is determined by the sign of `amount_paise`.
- If `bucket_type != expense`: fetch the paired entry (same `transfer_id`, `bucket_type == expense`) and use that entry's sign. If no expense entry in the pair → neutral.

Color token cross-reference (actual hex values live in `docs/design-overview.md` and the colors token module):

| Color Name | Token | Usage |
|---|---|---|
| Green | semantic `income` | `kind = allocation` |
| Red | semantic `spent` | `kind = spend` |
| Yellow / Orange | `transferOut` | Transfer flowing AWAY from Expense (both sides) |
| Purple / Violet | `transferIn` | Transfer flowing TOWARD Expense (both sides) |
| Gray | `transferNeutral` | Transfer not involving Expense (Savings ↔ Investment) |

Color is the primary signal. An icon from Material Symbols Rounded is always paired with it as an accessibility redundant signal. The icon spec lives in `docs/design-overview.md`.

### Error Handling Strategy

- Repository methods return async results or observable streams — store errors surface as typed exceptions/errors
- Service layer catches and rethrows with user-facing context
- UI layer handles errors via in-app snackbars/toasts or error states — never silent crashes
- Screens render async state as one of `loading / data / error` — loading shows a skeleton, error shows an inline card with retry
- No null-returning error paths — typed exceptions/results are preferred over `null` returns

### Validation

Input validation happens at two levels:

1. **UI level** — form validators prevent invalid input before submission (amount > 0, percentages sum to 100)
2. **Service level** — service layer re-validates business rules before writing to the store

### Naming Conventions

Use your language's idiomatic casing for code identifiers; the entity/column/event conventions below are part of the data contract and should be kept.

| Entity | Convention | Example |
|--------|-----------|---------|
| **Files** | snake_case | `budget_service`, `income_screen` |
| **Classes/Types** | PascalCase | `BudgetService`, `BucketRepository` |
| **Methods** | language-idiomatic (e.g. camelCase) | `computeBucketBalance()`, `addAutoSplit()` |
| **DB entities** | snake_case plural | `bucket_entries`, `piggy_banks` |
| **DB columns** | snake_case | `bucket_type`, `amount_paise`, `piggy_bank_id` |
| **Constants** | SCREAMING_SNAKE | `MAX_SPLIT_PERCENTAGE`, `DEFAULT_UPCOMING_WINDOW_DAYS` |
| **Components (shared core)** | PascalCase — `Hundi` prefix for primitives, `Neu` prefix for neumorphic controls, no prefix for product patterns | `HundiCard`, `NeuTextField`, `BudgetRing`, `ConfirmationPopup` |
| **Components (feature-only)** | PascalCase + feature context | `IncomeSummaryCard`, `ExpenseFilterSheet` |
| **Generated build artifacts** | follow your codegen tool's convention — never edit manually | generated data-access artifacts |
| **Reactive values** | name + a `value`/`provider`-style suffix per your stack | `themeMode` value, `bucketBalance` value |
| **State holders** | PascalCase + `Notifier` suffix | `ThemeModeNotifier`, `OnboardingNotifier` |
| **Log events** | snake_case strings | `'income_confirmed'`, `'split_changed'` |

---

## Notification Architecture

All user-critical notifications are **local scheduled** — no internet dependency. The push-notification service is only for admin-pushed content (tips, announcements).

### Scheduling Logic

```
On recurring template creation:
  → Schedule "day before" notification at scheduled_day - 1 (heads-up)
  → Schedule "due date" confirmation notification at scheduled_day

On confirmation popup — Confirm tapped:
  → Cancel all pending reminders for that template
  → Reschedule notifications for next month's scheduled_day

On confirmation popup — Deny tapped:
  → Cancel all pending reminders for that template
  → Entry removed / not logged

On confirmation popup — dismissed (no action):
  → Daily reminder fires at fixed time every day
  → No timeout, no auto-marking, no escalation
  → Continues until user taps Confirm or Deny

On Leftover Redistribute trigger (day-before-salary or month-end):
  → Check if Expense bucket balance > 0
  → If yes: fire "You saved ₹X — redistribute?" popup

On Piggy bank credit trigger (after_income_split type):
  → Check trigger after each successful income auto-split
  → Fire contribution popup for each active piggy bank with trigger_type = after_income_split

On Expense bucket projected depletion:
  → Service layer computes: (current expense balance) / (avg daily spend rate)
  → If projected depletion date < next expected salary date: fire warning notification
```

### Notification Types

| Trigger | Timing | Type |
|---------|--------|------|
| Upcoming salary | Day before expected salary date | Local scheduled |
| Salary due | On the due date | Local scheduled |
| Salary ignored | Every day after due date at fixed time | Local scheduled (daily) |
| Recurring expense due | On the due date | Local scheduled |
| Recurring investment due | On the due date | Local scheduled |
| Piggy bank credit trigger | After income split runs / on specific date | Local scheduled |
| Piggy bank budget warning | Before contribution date, if Expense balance may not cover it | Triggered by service layer |
| Expense bucket depletion warning | When balance projected to reach ₹0 before next income | Triggered by service layer |
| Leftover redistribute | Day before salary / last day of month (if salary_day not set) | Local scheduled |
| Piggy bank goal reached | When sum of `amount_paise` for `piggy_bank_id = X` reaches `goal_amount_paise` | Triggered by service layer on balance update |
| App updates / tips | Admin-controlled | Push-notification service (server-triggered) |

### Platform Permissions Required

On Android, the reference target:

- `SCHEDULE_EXACT_ALARM` — required for exact due-date notifications on Android 12+
- `RECEIVE_BOOT_COMPLETED` — reschedule notifications after device reboot

On other platforms, request the equivalent exact-scheduling and boot-reschedule permissions.

---

## Data Export and Restore

### Export Formats

| Format | Use Case |
|--------|---------|
| **JSON** | Full data export for backup and restore. All entities serialized to a structured JSON document. |
| **CSV** | Human-readable export for spreadsheet review. One CSV per bucket type (income, expense, savings, investment, piggy). |

### Export Flow

```
User taps Export in Settings
        │
        ▼
Service layer queries all entities in the local store
        │
        ▼
Serializes to JSON
        │
        ▼
File written to device Downloads folder via file-system access
        │
        ▼
System share sheet opens (user can email, save to Drive, etc.)
```

### JSON Export Structure (v2.0)

The v2.0 export uses a flat `bucket_entries` array with `bucket_type` as the discriminator. This replaces the v1.0 structure that had separate top-level keys per entry type.

```json
{
  "version": "2.0",
  "exported_at": "2026-05-13T14:30:00Z",
  "profile": { ... },
  "app_settings": {
    "expenses_pct": 60,
    "investments_pct": 30,
    "savings_pct": 10,
    "quiet_hours_start": null,
    "quiet_hours_end": null
  },
  "bucket_entries": [
    {
      "id": 1,
      "bucket_type": "income",
      "piggy_bank_id": null,
      "amount_paise": 4000000,
      "date": "2026-04-25T00:00:00Z",
      "description": "Salary from Gradscaler",
      "transaction_group_id": "tg-abc123",
      "transfer_id": null,
      "status": "confirmed",
      "is_recurring": true,
      "recurring_template_id": 1,
      "income_source_type": "salary",
      "expense_category": null,
      "payment_method": null,
      "investment_type": null,
      "created_at": "...",
      "updated_at": "..."
    }
    // ... all entries across all bucket_types
  ],
  "piggy_banks": [ ... ],
  "recurring_templates": [ ... ]
}
```

### Restore Flow

```
User taps Import in Settings → picks JSON file
        │
        ▼
Service layer reads and validates JSON structure (checks version field)
        │
        ▼
Existing data cleared (user confirms before this step)
        │
        ▼
All entries written to the local store via BucketRepository
        │
        ▼
Reactive values refresh — UI reflects restored data
```

---

## Environment and Configuration

### Phase 1 Configuration

| Setting | Storage | Default |
|---------|---------|---------|
| `expenses_pct` | `app_settings` entity | 60 |
| `savings_pct` | `app_settings` entity | 10 |
| `investments_pct` | `app_settings` entity | 30 |
| `quiet_hours_start` | `app_settings` entity | null (no quiet hours) |
| `quiet_hours_end` | `app_settings` entity | null |
| `currency_symbol` | key-value store | ₹ |
| `theme_mode` | key-value store | system |

No environment variables needed in Phase 1 — zero server infrastructure.

### Phase 2 Secrets

Phase 2 will require:

- `SERVER_DB_URI` — server database connection string
- `TOKEN_SIGNING_KEY` — for signing access/refresh tokens
- `PUSH_SERVER_KEY` — push-notification service admin key

Backend secrets are managed via an environment file (excluded from version control). Client build-time values use your framework's build-time config mechanism. Never hardcode credentials.

### Local Development Setup

```
# Client app
- Verify the toolchain is installed and healthy
- Install dependencies
- Run the codegen / build step to regenerate data-access build artifacts after schema changes
- Run on a connected device or emulator
- Run unit and component tests
- Run the linter / static analysis — before every commit
- Build a release artifact

# Remote / tunnel testing (phone on local network, dev machine as server)
- Serve the app over the local network and tunnel it to the device

# Backend (Phase 2)
- Install backend dependencies via the backend's dependency manager
- Start the dev server with autoreload
```

---

## Testing Strategy

| Type | Tooling | Location | What to Test |
|------|---------|----------|-------------|
| **Unit** | Your test runner + a mocking library | `test/unit/` | Bucket balance engine, split calculator, transfer logic, piggy bank logic, export round-trip |
| **Component/Widget** | Your UI test framework | `test/widget/` | Core component primitives — smoke tests only |
| **Integration** | Your integration-test framework | `integration_test/` | Not required Phase 1 — add before Phase 2 sync ships |

### Priority Test Targets

- `BucketRepository.watchBalance()` — bucket balance = SUM of confirmed signed entries; test correctness across all bucket types
- `BucketRepository.addAutoSplit()` — atomic write of 4 entries; verify all 4 share `transaction_group_id`; verify amounts match split percentages exactly in paise (integer) arithmetic
- `BucketRepository.addTransfer()` — paired ± entries; verify `transfer_id` shared; verify source bucket balance decreases and destination increases by same amount
- `BudgetService.computeSplit()` — split computation for all preset ratios; paise rounding edge cases
- `SplitValidator.validate()` — three percentages sum to exactly 100 — test precision edge cases
- `ExportService.toJson()` / `fromJson()` — round-trip test: export → import → verify all rows match

### Bucket Invariant Tests

These tests verify the data-level invariants that must always hold:

- **Transfer pair invariant:** For every `transfer_id` value, the sum of `amount_paise` where `transfer_id = ?` must equal 0 (the − and + sides cancel out)
- **Auto-split invariant:** For every `transaction_group_id` value, the 3 split entries (expense + investment + savings) must sum to exactly the income entry's amount
- **Piggy bank completion invariant:** For every `piggy_bank_id` where `status = completed`, the sum of `amount_paise` where `piggy_bank_id = ?` must equal `goal_amount_paise`
- **Split config invariant:** `app_settings.expenses_pct + investments_pct + savings_pct = 100` after every settings write
- **piggy_bank_id presence invariant:** Every `bucket_entries` row with `bucket_type = piggy` must have a non-null `piggy_bank_id`; every row with any other `bucket_type` must have a null `piggy_bank_id`
- **Income entries kind invariant:** Every `bucket_entries` row with `bucket_type = income` must have `kind = 'allocation'` and `amount_paise > 0`

**Σ Allocated = Σ Income invariant test** — the most important catch-all drift test:

```
test "main bucket Allocated sum equals total confirmed income":
  # Insert some income events + auto-splits + various transfer types
  # (main-bucket transfers, piggy transfers, partial withdrawals, redeems)

  expense     = first value of repo.watchAllocated(expense)
  savings     = first value of repo.watchAllocated(savings)
  investment  = first value of repo.watchAllocated(investment)
  totalIncome = first value of repo.watchBalance(income)

  assert expense + savings + investment == totalIncome
```

This test MUST pass after every income confirmation, every main-bucket transfer, every piggy contribution, and every piggy redeem. It is the single most important invariant check in the test suite.

**Piggy round-trip test** — verifies Allocated is preserved across a full piggy lifecycle:

```
test "Expense Allocated unchanged after piggy contribution + redeem cycle":
  # Confirm ₹100,000 income with 60-30-10 split
  # → Expense Allocated should be 60,000

  allocatedBefore = first value of repo.watchAllocated(expense)

  # Contribute ₹1,000/month for 10 months to a piggy (kind=transfer, piggy subtype)
  # Then redeem the full ₹10,000 (piggy archived, Expense +10,000, kind=transfer)

  allocatedAfter = first value of repo.watchAllocated(expense)

  # Allocated MUST NOT change — piggy round-trips are invisible to Allocated
  assert allocatedAfter == allocatedBefore
  # But Remaining SHOULD be the same (deposits and redeem cancel out)
  # And the piggy balance should be 0 after full redeem
```

### Mocking Convention

Use a mocking library that requires no code generation, if one is available in your stack.

### Running Tests

```
- Run unit + component tests
- Run with coverage to produce a coverage report
- Run the linter / static analysis (run before every commit)
```

---

## Deployment

### App Store Release Pipeline

```
Developer pushes to main branch
        │
        ▼
Run tests + static analysis
        │
        ▼
Build the release artifact (signed app bundle)
        │
        ▼
Manual QA on a physical device
        │
        ▼
Upload the bundle to the app store console
        │
        └──▶ Internal Testing → Closed Testing → Production
```

### Infrastructure (Phase 1)

| Component | Service | Cost |
|-----------|---------|------|
| Mobile app | App store (reference: Google Play) | ₹2,000 one-time |
| Privacy policy page | Personal subdomain (static HTML) | ~₹1,100/year (domain) |
| Backend | None in Phase 1 | ₹0 |
| **Total Year 1** | | **~₹3,100** |

### Infrastructure (Phase 2)

| Component | Service |
|-----------|---------|
| Backend web service | Cloud VM or container |
| Server database | A managed database (free tier for early users) |
| Push notifications | A push-notification service (free tier) |

---

## Security Considerations

| Area | Approach |
|------|----------|
| **Input validation** | UI + service layer double-validation for all amount, date, and percentage fields |
| **Data at rest** | OS-level device encryption covers the local store data files |
| **Secrets** | Phase 2: OS-backed encrypted secret store for tokens; build-time config for build-time keys. Never hardcoded. |
| **Network** | Phase 1 has zero attack surface (no network). Phase 2: HTTPS only, token auth on all sync endpoints. |
| **Export files** | Written to device Downloads; user controls what they share |
| **Dependency scanning** | Audit dependencies for outdated/vulnerable versions + manual review before each release |

---

## Architecture Decision Records

> ADRs record the reference build's decisions and the trade-offs behind them. The *reasoning* is portable across stacks; specific technology names are illustrative of the reference build.

### ADR-001: A relational store for local storage

- **Context:** A key-value/NoSQL store was the alternative. Both are common on mobile.
- **Decision:** A relational store accessed through a type-safe data-access layer. Financial data is relational — bucket entries with category lookups, investment types, piggy bank FKs. SQL-style `SUM`, `GROUP BY`, and `WHERE` clauses are natural fits. The data-access layer gives type-safe access and versioned migrations.
- **Alternatives rejected:** A key-value/NoSQL store — faster for key-value access but lacks JOIN capability; aggregations require loading full datasets into memory.
- **Consequences:** Schema is defined upfront. Migrations required for schema changes. Generated data-access build artifacts must be regenerated after schema changes (run the codegen/build step).

### ADR-002: Reactive derived state for state management

- **Context:** Several state-management approaches exist (basic shared state, an explicit-state-machine pattern, reactive derived state).
- **Decision:** Reactive derived state. A bucket-balance value parameterized by bucket type, watching one `bucket_entries` source, creates the same reactive rollup chain as the founder's Notion tracker — income confirmed → all bucket balances recompute → all watching screens update. Compile-time safety and no UI-context dependency make it testable.
- **Alternatives rejected:** An explicit-state-machine pattern — valid for large teams needing formal state machines; overkill for a solo/small team app of this scope. Basic shared state — lacks compile-time safety and automatic disposal.
- **Consequences:** Learning curve if contributors are used to a different pattern. All state lives in reactive values, not in the UI tree.

### ADR-003: A permissively-licensed charting library

- **Context:** Some charting libraries require a commercial license. A permissively-licensed, well-maintained one is preferred.
- **Decision:** A permissively-licensed (MIT-style) charting library. Covers pie/bar/line and the budget ring arc, with active maintenance.
- **Alternatives rejected:** Commercial-license charting libraries — full-featured but require a fee for commercial apps.
- **Consequences:** None significant. Handles all chart types needed for Phase 2 analytics.

### ADR-004: A backend web service + server database for Phase 2

- **Context:** A backend is needed for optional sync/backup and server-triggered notifications. A managed BaaS (e.g. Firestore + Functions) was the alternative.
- **Decision:** A self-hosted async backend web service + a server database the founder is familiar with. The web service is async-native, auto-generates API docs, and validates request bodies — ideal for financial data payloads.
- **Alternatives rejected:** A managed BaaS — adds heavy vendor dependency and charges per read/write, which could become expensive at scale.
- **Consequences:** Requires deploying and maintaining a backend server in Phase 2. Added complexity but full control over data and costs.

### ADR-005: Bucket Model with Signed Entries — one polymorphic `bucket_entries` entity

- **Context:** The v1.0 schema used 4 specialized entry entities (`income_entries`, `expense_entries`, `savings_entries`, `investment_entries`) with per-bucket semantics. "Savings Used" was a concept tracked separately. A `salary_cycles` entity materialized salary period boundaries. `split_configurations` tracked versioned split history with `effective_from_date` FKs to cycles.
- **Decision:** Replace all 4 specialized entities with one `bucket_entries` entity polymorphic on a `bucket_type` enum (`income`, `expense`, `savings`, `investment`, `piggy`). Every entry carries a `kind` value (`allocation` / `spend` / `transfer`) — this is what enables Allocated/Spent/Remaining sub-totals without separate entities or cached fields. Auto-splits at income confirmation write 4 entries atomically with a shared `transaction_group_id`. Transfers between buckets are paired ± entries sharing a `transfer_id`. The transfer subtype (piggy vs main-bucket) is derived at query time from whether any entry in the `transfer_id` group has a non-null `piggy_bank_id` — no separate subtype column needed. Remove `salary_cycles` entirely — cycle math is computed on demand from `profile.salary_day` + date context. Remove `split_configurations` — current split lives in `app_settings`; historical split is recoverable from `transaction_group_id` groups (the relative amounts of the 3 receiving entries encode the ratio). Per-type fields (category, payment_method, investment_type) are nullable on the main entity for Phase 1 simplicity.
- **Alternatives rejected:**
  - Keeping 4 separate entities — preserves per-type typing but duplicates 90% of schema (amount, date, description, transaction_group_id, transfer_id, status, is_recurring, recurring_template_id are identical across all 4). Means 4 data-access objects, 4 repositories, 4 reactive subscriptions, and complex multi-source joins on the dashboard. No meaningful benefit at Phase 1 scale.
  - Event-sourcing approach (append-only event log + projections) — overkill for Phase 1; adds rebuild-from-events complexity for no user-facing gain.
  - Separate per-type sub-entities joined to a shared parent — adds JOIN complexity on every read. Deferred as a Phase 2 option if per-type field count grows.
  - Adding a `transfer_subtype` enum column (`piggy` / `main_bucket`) — redundant. The subtype is fully derivable from whether any entry in the `transfer_id` group has `piggy_bank_id` set. Storing it separately risks the subtype drifting out of sync with the actual data.
- **Consequences:** One data-access object and one repository (`BucketRepository`) for all entry CRUD instead of 4 each. Balance query is the sum of `amount_paise` where `bucket_type = ? AND status = 'confirmed'`. Allocated sub-total requires a more complex query that excludes piggy-transfer entries (see `BucketRepository.watchAllocated`). Type safety on `bucket_type` and `kind` via enums. `savings_entries` is no longer conceptually special — Savings is a first-class bucket with signed entries like all others. "Savings Used" is just a `bucket_type = savings` row with a negative `amount_paise` and `kind = spend`. Investment sells are not tracked — Hundi is a cash-flow tracker, not a portfolio manager.

### ADR-006: Offline-first, no login in Phase 1

- **Context:** Year 1 infrastructure budget is ~₹3,100. A backend would add complexity and cost before product-market fit is established.
- **Decision:** All data stored locally. No login, no cloud sync, no server in Phase 1.
- **Alternatives rejected:** A managed BaaS with auth (free tier) — adds vendor dependency and an online requirement.
- **Consequences:** User loses all data if they uninstall or lose their device without exporting. Acceptable for Phase 1 given the target user profile.

### ADR-007: Split applies at each income event — incomes are NOT pooled

- **Context:** Users can have multiple income sources (salary + freelance). The split could apply per-source or to the combined total at month end.
- **Decision:** Each income confirmation event independently triggers its own 4-entry auto-split. Incomes are never pooled. This matches the original Notion tracker behavior and the Bucket Model primitive.
- **Alternatives rejected:** Month-end pooling — more complex trigger logic; users with salary on Apr 25 and freelance on May 7 would have their buckets filled with a delay, creating a confusing UI state where the bucket shows ₹0 until month-end.
- **Consequences:** The Expense bucket balance grows incrementally with each income confirmation event. Bucket balances always reflect actual confirmed income.

### ADR-008: Bucket balance = always computed, never stored

- **Context:** Bucket balances could be stored as running totals or derived on demand.
- **Decision:** Always computed: balance = sum of `amount_paise` where `bucket_type = ? AND status = 'confirmed'`. No cached balance column anywhere in the schema.
- **Alternatives rejected:** Stored running balance — simpler queries but introduces derived fields that can become inconsistent with actual entries.
- **Consequences:** Balance display requires aggregating `bucket_entries`. Acceptable since balance is a display value, not a frequent write path. The observable-stream value makes this reactive and fast.

### ADR-009: Rollover toggle removed — replaced by Leftover Redistribute popup

- **Context:** The original v1.0 product spec had a "Rollover toggle" — a UI control that would show/hide prior-cycle surplus in the current cycle's budget view. During the v2.0 product reframe (Bucket Model), this was evaluated and removed.
- **Decision:** No rollover toggle. The data model is always cumulative — surplus in the Expense bucket naturally persists because Hundi tracks every signed entry. The Leftover Redistribute popup gives the user a structured, intentional moment to move that surplus before the next salary arrives (triggered on the day before expected salary, or last day of the calendar month if salary day was not set).
- **Alternatives rejected:** Rollover toggle — introduced a display-layer filter that was confusing (the store still had cumulative data, the toggle only hid surplus visually). The Leftover Redistribute approach is more honest: surplus is visible and the user decides what to do with it deliberately.
- **Consequences:** The service layer does not need cycle-boundary filtering for display purposes. All bucket queries are simple cumulative sums. The Leftover Redistribute popup must fire correctly based on `profile.salary_day` or month-end.

### ADR-010: Cross-platform UI framework retained over the leading alternative

- **Context:** During the neumorphism inset-shadow investigation, the lack of a native CSS-equivalent `inset` shadow in the chosen UI framework raised the question of whether a different cross-platform framework would have been a better choice.
- **Decision:** Retain the chosen framework. A framework switch was evaluated and rejected.
- **Key finding:** The leading alternative has the exact same inset-shadow gap. A CSS `inset` shadow is a renderer primitive that belongs to browser layout engines — neither framework inherits it. The alternative's workarounds mirror the chosen framework's workarounds 1:1.
- **Supporting factors for the chosen framework:**
  - Ahead-of-time compilation produces a smaller, faster app — relevant for Indian low-end Android devices
  - Its language has no float precision issues — important for financial math (JavaScript's `0.1 + 0.2 = 0.30000000000004` is a known risk)
  - A mature, type-safe local-store data-access story
  - A single coherent reactive state-management answer; the alternative's ecosystem is fragmented here
  - First-class, engine-native animation primitives
- **Consequences:** Commit to low-level 2D canvas drawing for any rendering gap rather than hoping for package fixes.

### ADR-011: Gradient-fake inset shadows primary, canvas-painter fallback

- **Context:** The chosen UI framework's shadow primitive has no `inset` property. Neumorphism requires inset shadow rendering for text fields, switch tracks, slider tracks, the segmented control container, checkbox/radio states, and the budget ring inner well.
- **Decision:** Two-tier inset shadow approach — no extra package dependencies:
  - **Tier 1 (primary):** `NeuInsetContainer` — a linear-gradient fake-inset. Zero dependencies, renderer-safe, SDK-agnostic.
  - **Tier 2 (hero element only):** `NeuInsetPainter` — a low-level 2D-canvas-painted neumorphic rendering for the budget ring inner well.
- **Alternatives rejected:**
  - A third-party inset-shadow package — had an open rendering-engine bug (blocky gradients) on the launch platform's default renderer. Revisit only if that bug closes.
  - A full neumorphic-widget package — requires rebuilding the entire component layer around a parallel styling API that collides with the neumorphic shadow token set.
  - A pre-1.0, low-adoption styling package — too immature.
- **Consequences:** Zero neumorphism package dependencies in Phase 1. One custom-painter element to maintain. If the third-party package's bug closes, re-evaluate in Phase 2.

### ADR-012: Web-font loading via a font-loader library (v8.x)

- **Context:** Hundi requires Plus Jakarta Sans, Inter, and JetBrains Mono. Two approaches: bundle the font files as assets, or use a font-loader library that downloads and caches them.
- **Decision:** A font-loader library (v8.x). All three fonts are OFL-1.1 licensed and available as named accessors.
- **Rationale:** Single dependency for any future font additions. Automatic on-device caching after first load. OFL-1.1 permits free commercial use.
- **Alternatives rejected:** Bundling font files — adds ~750 KB to install size vs download-and-cache on first run.
- **Consequences:** ~250 KB per font variant downloaded on first app run and cached thereafter. Internet required on first launch — acceptable since users are online for the app-store install.

### ADR-013: One charting library for all chart rendering including the budget ring

- **Context:** The budget ring is a chart-shaped element. Phase 2 adds bar/line/pie charts. Two approaches for the ring: the charting library's pie chart, or a bespoke low-level 2D canvas arc.
- **Decision:** The charting library for every chart-shaped element including the budget ring arc. `NeuInsetPainter` (the Tier 2 canvas painter) remains for the budget ring's inner well — that is neumorphic depth, not a chart operation.
- **Rationale:** Single library for all chart work. Built-in animation support. The pie chart with the center-space radius set appropriately (e.g. 90 for a 240px outer) leaves an exactly-sized inner circle (180px) for the `NeuInsetPainter` well. A start-offset of -90° starts the arc at 12 o'clock.
- **Consequences:** Arc gradient requires a shader-mask wrapper — the chart section color is a single color. Inner well uses `NeuInsetPainter`. Outer frame uses the `raisedLg` shadow preset.

### ADR-014: Bucket Model adoption (v2.0 product reframe)

- **Context:** The v1.0 product spec modeled finance as "income gates the budget" — confirmed income was a prerequisite for the Expense bucket to have any balance. The v2.0 reframe (2026-05-13) adopted the Bucket Model: every money flow is a signed entry, balances are always cumulative sums, and the Expense bucket can go negative before income arrives (resolves correctly after confirmation).
- **Decision:** Adopt the Bucket Model fully. All entries use one `bucket_entries` entity with `transaction_group_id` (4-entry auto-split groups) and `transfer_id` (inter-bucket transfer pairs). Budget is computed as `SUM(entries)` — never stored. Savings and Investment buckets fill from the auto-split atomically, not from derived monthly computations.
- **Implications for tech-overview:**
  - DB schema: all 4 specialized entry entities collapsed into `bucket_entries`. `salary_cycles` and `split_configurations` removed. `app_settings` promoted to a stored entity. Lookup entities (`categories`, `payment_methods`, `income_source_types`, `investment_types`, `notification_state`) removed in favor of in-code constants.
  - ADR-009 updated: rollover toggle removed, replaced by Leftover Redistribute.
  - `savings_entries` is no longer conceptually different from other buckets — it is a first-class bucket with signed entries like all others.
  - Piggy Bank promoted to Phase 1 (each piggy bank IS a bucket — the data model cost is near-zero).
- **Consequences:** Any code generating a single-sided transfer (only a `−entry` or only a `+entry` when money moves between buckets) is a bug. The invariant "every transfer is a paired ± entry pair" is enforced by the service layer and tested by `BucketRepository` unit tests.

### ADR-015: Auto-split uses a shared `transaction_group_id` across all 4 entries

- **Context:** Each income confirmation event creates 4 entries (Income, Expense, Investment, Savings) atomically. These entries need to be queryable as a group for audit ("show me the full split for this income event") and for the Σ Allocated invariant test.
- **Decision:** All 4 entries of one income confirmation share a single `transaction_group_id` UUID. The transaction is written in a single atomic transaction — partial writes are impossible. This is the only group-linkage mechanism for auto-split entries; `transfer_id` is not used (it is reserved for paired ± inter-bucket transfers).
- **Alternatives rejected:**
  - Using `transfer_id` for auto-split groups — conflates two different relationship semantics in one column. `transfer_id` is semantically a "two-sided money move"; auto-split is a "one income event fans out to 4". Separate IDs keep the semantics clear.
  - No group ID (deriving grouping from date + amount) — fragile. Two salary confirmations on the same day for the same amount would be indistinguishable.
- **Consequences:** `transaction_group_id` is only set on the 4-entry auto-split group (and null on all other entries). Querying `bucket_entries` for a given `transaction_group_id` always returns exactly 4 rows: the income entry + 3 split entries. The auto-split invariant test verifies this.

---

## Known Limitations

| Item | Impact | Severity | Plan |
|------|--------|----------|------|
| No data backup in Phase 1 (manual export only) | User loses all data if device lost without exporting | High — user-facing risk | Phase 2 adds server sync and cloud-drive backup |
| Single-device only in Phase 1 | Cannot access Hundi data on a second phone | Medium — user inconvenience | Phase 2 addresses with server sync |
| Notification scheduling may miss if device is off | Recurring notifications on exact due date can be missed | Low — rare scenario | The boot-reschedule permission partially mitigates this |
| No undo for deletions | Deleted entry is gone (no recycle bin) | Low — UX gap | Mitigated by confirmation-before-delete; deferred to Phase 2 polish |
| Exact-alarm restriction on Android 12+ | Exact alarm scheduling requires explicit user permission grant | Medium — setup friction | Required during onboarding; app explains why the permission is needed |
| The dev-only theme controller is an artifact | The dev-only theme-mode notifier in the theme layer is not connected to the reactive state layer | Low — dev concern only | Will be replaced by a reactive theme-mode notifier when the bootstrap value is wired into the app entry |
| `docs/planning/02-data-model.md` is pre-Bucket Model (v1.1) | Schema doc still describes 4 separate entry entities, `salary_cycles`, `split_configurations` | Medium — dev risk: implementer may follow wrong schema | Cascade rewrite to v2.0 required as next doc step. Canonical schema for v2.0 is this document. |
| **[RESOLVED] Investment sell → Income cascade UX** | Originally flagged: selling stock with destination=Income was a speculative flow that needed UX design. **Resolution (overview.md v2.0):** Sells are NOT tracked at all. Hundi tracks investments as cash flow only. If the user wants to record cash returned from a sell, they manually log a new Income entry (which triggers a fresh auto-split). No special sell flow, no `destination_bucket_type` column needed, no UX gap to solve. | — | Closed. |
| **[RESOLVED] Piggy Bank "action_required" dismiss timeout** | Originally flagged: no behavior defined when a user dismisses contribution popups indefinitely across multiple cycles. **Resolution (overview.md v2.0):** Subsequent trigger cycles do NOT fire new popups while `action_required = true`. `pending_action_count` increments per dismissed cycle and is shown on the card ("Action required (2 pending)"). User resolves via a catch-up flow — resolves each cycle individually. `pending_action_count` is now a first-class column on `piggy_banks`. | — | Closed. |
| **[RESOLVED] Savings → Expense double-counting in analytics** | Originally flagged: an emergency spend from Savings was incorrectly modeled as a `−entry` on Savings AND a `−entry` on Expenses. **Resolution (overview.md v2.0, Rule #7):** Emergency spend from Savings is a SINGLE `−entry` directly on the Savings bucket (`kind=spend`). There is no paired Expense entry. Money is logged from the bucket it actually came from. No double-counting, no analytics flag, no special handling needed. | — | Closed. |

---

*Document version: v2.0*
*Created: 2026-03-29*
*Last Updated: 2026-05-13*
*Sources: `docs/overview.md` v2.0, `docs/planning/01-phase1-architecture.md` v1.1, `docs/planning/02-data-model.md` v1.1 (pre-Bucket Model — pending cascade rewrite), the reference build's dependency manifest, the reference build's source tree scan*
