# Hundi — Phase 1 Architecture & App Shell

**Type:** Implementation Guide (stack-agnostic)
**Version:** v1.1
**Status:** Approved — Ready for Implementation
**Created:** 2026-04-20
**Last Updated:** 2026-04-20
**Author:** Devansh Raj
**Change Log:** v1.1 — fixed redirect guard logic, moved the profile reactive value to the core layer to respect layering.

---

## Summary

This document defines the complete app-shell architecture for Hundi's Phase 1 MVP — the scaffolding that every feature is built on top of. It covers the routing graph, bootstrap sequence, splash implementation, onboarding gate, reactive-state conventions, theme bootstrap, module layout, async/error patterns, logging, and testing expectations. It describes **logic, data concepts, and product rules** so a developer in any language or framework can build the app shell.

All decisions in this document are **locked and approved**. The project has not been scaffolded yet — this is the blueprint executed during the initial scaffold. No clarifying questions remain open. The next documents in the sequence are `02-data-model.md` (data model / entity definitions) and `03-onboarding-flow.md` (step-by-step onboarding UX).

Phase 1 is offline-only, single-profile, single-device, no auth, no backend. The reference target is a mobile app (Android first); the design is cross-platform-capable.

---

## 1. Route Graph

### Shell Structure

The navigation/routing layer wraps the five bottom-nav tabs in a persistent **shell** that keeps the bottom navigation bar visible across navigations. Onboarding lives **outside** the shell — it does not show the bottom nav.

```
/                          ← Shell (bottom nav always visible)
├── /home                  ← HomeScreen          (tab index 0)
├── /income                ← IncomeScreen         (tab index 1)
├── /expenses              ← ExpensesScreen       (tab index 2)
├── /savings               ← SavingsScreen        (tab index 3)
├── /investments           ← InvestmentsScreen    (tab index 4)
└── /settings              ← SettingsScreen       (peer of tabs, inside shell)

/onboarding                ← outside shell — no bottom nav
└── /onboarding/step/:n    ← not tracked; restart always goes to /onboarding

/splash                    ← transient; dismissed once bootstrap resolves
```

**Settings placement:** `/settings` is inside the shell (same navigator level as the tabs) but does NOT appear in the bottom nav. It is pushed from the Home screen's top-right icon button. Being inside the shell means the nav bar is still visible when settings is open — consistent with mobile conventions for settings accessed via a toolbar action.

**No deep links in Phase 1.** No URL scheme registration, no web URL handling.

### Route Constants

All route strings live in one place — no magic strings scattered through the codebase. Define a single set of named path constants and reference them everywhere; never use raw strings like `/home` in feature code.

```
Route constants (single source of truth):
  splash       = "/splash"
  onboarding   = "/onboarding"

  # Shell-level tabs
  home         = "/home"
  income       = "/income"
  expenses     = "/expenses"
  savings      = "/savings"
  investments  = "/investments"

  # Shell-level non-tab screens
  settings     = "/settings"
```

### Onboarding Gate via a Route Guard

A route guard runs on every navigation. It reads the current profile state synchronously — if the profile hasn't loaded yet (bootstrap still running), it lets navigation proceed (the splash is already showing). Once loaded, it decides:

| `profile` value | `onboarding_completed` | Destination | Redirect to |
|-----------------|------------------------|-------------|-------------|
| `null` (still loading) | — | Anywhere | No redirect (splash handles the wait) |
| non-null | `false` | Anywhere except `/onboarding*` | `/onboarding` |
| non-null | `true` | Under `/onboarding*` or `/splash` | `/home` |
| non-null | `true` | Anywhere else | No redirect (pass-through) |

The guard logic, expressed as steps that run on every navigation:

```
ROUTE GUARD (runs on every navigation):
  profile = read current profile value (synchronous, non-blocking)

  # Still loading — splash handles this; don't redirect mid-bootstrap.
  if profile is null: return NO_REDIRECT

  onboardingDone = profile.onboardingCompleted
  onOnboarding   = currentLocation starts with "/onboarding"
  onSplash       = currentLocation == "/splash"

  if not onboardingDone:
    return onOnboarding ? NO_REDIRECT : "/onboarding"

  # Onboarding done — bounce away from onboarding and the transient splash.
  if onOnboarding or onSplash: return "/home"
  return NO_REDIRECT
```

The router is wired so the guard can read reactive state synchronously on every navigation. In a reactive-state stack, the simplest approach is to expose the router itself as a reactive value whose closure can read the profile value on demand.

### How the Guard Re-evaluates

The routing layer does not natively re-run the guard when reactive state changes. A **refresh bridge** connects the two: when the profile value changes, the bridge signals the router to re-run the guard at the current location. Without it, finishing onboarding would flip `onboarding_completed = true` in the store but the router would never re-evaluate, leaving the user stuck on `/onboarding`.

```
REFRESH BRIDGE:
  subscribe to the profile value
  on every change (loading → loaded, or onboarding_completed: false → true
    after onboarding commit):
      signal the router to re-run the guard

  on teardown: cancel the subscription (e.g. during hot reload / state reset)
```

Cancel the subscription when the router is torn down to avoid leaks.

### Profile Reactive Value Shape

The profile is exposed as a synchronous, observable value derived from an underlying reactive stream of the profile entity:

```
profileStream  → observes the profile entity in the local data store;
                 re-emits whenever the profile row changes
profile        → flattens profileStream to a plain "profile-or-null" value
                 for the route guard. null = still loading or in error
                 → guard returns NO_REDIRECT (no-op).
```

The flattened value is `null` while loading and while in an error state — exactly the "still loading → don't redirect" signal the gate expects. Reading the `profile` value synchronously on every navigation event is therefore safe.

**Module placement:**
```
core/router        ← router instance, guard logic, refresh bridge, route constants
core/profile       ← profileStream + profile reactive values
```

**Future option — independent per-tab navigation stacks:** The current single shell is correct for Phase 1 placeholder screens. Once real feature screens land, upgrading to a shell that gives each tab its **own** navigation stack preserves scroll/page state when switching tabs — a localized routing change, no logic changes needed.

---

## 2. App Entry / Bootstrap Sequence

### Startup Order

```
APP ENTRY — startup order matters:
  1. Initialize the UI framework binding first — required before any
     platform/native calls.
  2. Lock orientation to portrait — must happen before the first frame
     to take effect (Hundi is portrait-only on mobile).
  3. Warm the settings store (key-value preferences) BEFORE rendering —
     the theme-mode value reads it synchronously on the first frame (§6);
     resolving it up front prevents a "still-loading" error on startup.
  4. Render the app, reusing the same already-warmed settings store so the
     resolved value is shared by the whole UI tree.

NOTE — logger initialization is intentionally deferred (logging milestone
not yet wired). When added, it belongs between step 2 and 3.

The local data store opens lazily via the bootstrap value while the splash
shows — no need to block on it at app entry.
```

```
on app entry:
  initialize UI framework binding
  lock orientation to portrait
  warm settings store (await it so theme-mode never reads an unresolved value)
  render the app, sharing the warmed settings store with the UI tree
```

### Inside the Root App Component

The root component reads the current theme mode from reactive state and re-renders when the user switches between Light / Dark / System in Settings. It wires the light and dark theme-resolved design-token sets, the active theme mode, and the router into the root.

```
ROOT APP COMPONENT:
  themeMode = watch theme-mode reactive value
  router    = the router instance

  render the app with:
    title       = "Hundi"
    lightTheme  = light design-token set
    darkTheme   = dark design-token set
    themeMode   = themeMode      # re-renders on change
    router      = router
```

### Bootstrap Value

The splash screen waits on a single async **bootstrap value**. It encapsulates all async startup work — opening the data store and loading the settings store — so the splash has one async state to observe.

```
core/bootstrap     ← the bootstrap value
```

```
BOOTSTRAP (async, completes when the app is ready to show UI):
  await in parallel:
    - open the local data store
    - load the settings store
  # After both resolve, the profile value becomes readable.
```

---

## 3. Splash Implementation

### Native Splash

The platform's native splash mechanism (e.g. the OS-provided launch screen on modern Android) shows instantly at process start. Configure it with:

```
native splash config:
  background color (light) = #E4E9F2   # --bg light mode (neumorphic base surface)
  background color (dark)  = #1E2028   # --bg dark mode
  logo image               = the Hundi logo asset
  fullscreen               = false
```

Regenerate the native splash assets via the relevant tooling whenever this config changes.

### Branded In-App Splash Screen

Displayed after the native splash dismisses, while the bootstrap value is still loading. Neumorphic style — a raised card on the base surface with the Hundi logo and tagline. See the App Bar / "not-in-standard-components" sections of the live UI kit reference (`design/hundi_design.pen`) for pixel-accurate component reference.

```
features/splash    ← the splash screen
```

Navigation logic inside the splash:

```
SPLASH SCREEN:
  observe the bootstrap value
  when bootstrap completes successfully:
    profile = read the profile value
    dest = (profile.onboardingCompleted == true) ? "/home" : "/onboarding"
    navigate to dest
```

**Minimum display time:** 1.5 seconds — even if bootstrap resolves faster, the splash stays visible for at least 1.5s to avoid a jarring flash. Implemented by waiting on both the bootstrap completion AND a 1.5s timer before navigating.

### Asset Convention

```
assets/
└── images/
    ├── hundi_logo        # 192×192px — used by native splash + branded splash
    └── hundi_logo_dark   # dark variant (if needed for native splash)
```

Declare the asset folder with the app's asset/bundling config.

---

## 4. Onboarding Gate

Fully implemented via the route guard — see Section 1. No component-level auth guards needed.

### Behavior Rules

| Scenario | Result |
|----------|--------|
| App launched fresh, no profile row in the data store | Redirect to `/onboarding` |
| User exits app mid-onboarding (before completing) | On relaunch → always restart from step 1 of `/onboarding` |
| Onboarding completed, app launched | Redirect to `/home` |
| User somehow navigates to `/onboarding` after completion | Redirect to `/home` |

**Persistence:** Only one value is persisted — `onboarding_completed` (boolean) — stored in the `profile` entity. No `onboarding_step_index` is saved. Interrupted onboarding always restarts.

**When onboarding completes:** the onboarding state writer commits the completed profile to the store via the profile repository. The store emits a new value on the profile stream; the profile reactive value (in `core/profile`) picks it up reactively. The route guard fires on the next navigation event and routes to `/home`.

---

## 5. Reactive State Conventions

### Reactive-Value Hierarchy

All reactive values follow a strict dependency order. Lower-level values never depend on higher-level ones. Each level describes derived/observable values that re-emit when their sources change.

```
Level 0 — Platform primitives
  database         → opens the local data store singleton
  preferences      → loads the settings (key-value) store singleton

Level 1 — Bootstrap / Settings
  bootstrap        → waits on Level 0; splash observes this
  themeMode        → reads/writes the theme mode from the settings store
  profile          → reads Profile reactively from the data store
                     (core/profile)
                     writer: onboarding state writer
                     (features/onboarding)

Level 2 — Budget engine
  incomeSummary    → sum of confirmed income for current cycle
  budget           → confirmed_income × split_pct — drives everything below

Level 3 — Feature values
  expenses         → expense entries + remaining budget from the budget value
  savings          → savings allocated − savings used
  investments      → investment entries for current cycle
  dashboard        → composes budget + all feature summaries for home screen
```

### Reactive-Value Module Locations

| Reactive value | Module |
|----------------|--------|
| `database` | `core/database` |
| `preferences` | `core/preferences` |
| `bootstrap` | `core/bootstrap` |
| `themeMode` | `core/theme` |
| router | `core/router` |
| `profile` | `core/profile` |
| onboarding state writer | `features/onboarding` |
| `budget` | `core/services` |
| Feature values | `features/<feature>` |

### Reactive-Value Naming

- Name derived/observable values consistently with a clear suffix denoting "reactive value" in your stack's idiom (e.g. a `…Value`/`…Provider`/`…Store` suffix): `themeMode`, `expenses`, `bootstrap`.
- Name mutable state holders / writers with a "notifier"/"controller" suffix: theme-mode writer, onboarding writer.
- Use one consistent casing convention throughout — no mixed styles.

### Choosing the Right Kind of Reactive Value

| Kind | Use When | Hundi Example |
|------|----------|---------------|
| **Synchronous computed value** | A value derived synchronously from other reactive values | `budget` (derives from income × split%) |
| **One-shot async value** | One-time async data load; doesn't change after load | `bootstrap`, `preferences` |
| **Observable stream value** | A data-store query that reactively updates on writes | `expenses`, `income` (the data-access layer returns streams) |
| **Mutable state holder with methods** | Mutable state the user can change via actions | theme-mode writer (user switches Light/Dark/System), onboarding writer |
| **Simple writable value** | A trivial writable value, no logic | Month selector state, filter toggle |

**Keep async state holders out of Phase 1** — a mutable-state-holder plus observable-stream values cover all cases without the added complexity.

### Component Conventions

- **Default:** a read-only reactive component — use when a component only reads reactive values.
- **With local animation / controllers:** a stateful component — only when a local animation controller or text-input controller is needed.
- **Keep the dependency surface small** — avoid optional reactivity helpers that aren't essential for Phase 1.
- **Hand-write reactive values; avoid codegen for them.** Any codegen the data-access layer needs is separate and unrelated.

### Cross-Feature Import Rule

Feature A must never import directly from Feature B. If Feature B exposes data that Feature A needs, it goes through a **shared reactive value in the core layer**, or the feature exposes a value that core reads.

```
// Wrong — income importing from expenses' internals:
import features/expenses/...

// Right — both read from the core budget value:
import core/services/budget
```

---

## 6. Theme Bootstrap

### Theme-Mode State

```
core/theme         ← theme-mode state
```

The theme-mode state holder persists the user's choice to the settings store. Default is **System** (follows the device setting). The user overrides via Settings → a segmented control (Light / Dark / System).

```
THEME-MODE STATE HOLDER:
  on init:
    saved = settings store get "theme_mode"
    state = match saved against {light, dark, system}, default system

  action setMode(mode):
    state = mode
    settings store set "theme_mode" = mode

  theme-mode reactive value:
    requires the settings store to be resolved before first read
    constructs the holder from the resolved settings store
```

### Design-Token Set Files

The app defines two theme-resolved **design-token sets** (one per light/dark theme). Organize the tokens into these conceptual groups in `core/theme`:

| Group | Exposes | Purpose |
|-------|---------|---------|
| App theme | `light` + `dark` design-token sets | Full theme objects; register both token extensions |
| Colors | base color constants + a semantic-color set | Static color constants + theme-flipping semantic colors |
| Typography | the text style scale | All text styles mapped to the UI kit type scale |
| Spacing | `s1`–`s9` | 4px–96px spacing tokens |
| Shadows | the neumorphic shadow set | 8 shadow presets (light + dark constants) |
| Radius | `xs`–`pill` | Corner-radius constants |
| Motion | durations + easing curves | Animation duration and easing-curve constants |

All canonical names match `docs/tech-overview.md` §Theme System and `docs/design-overview.md` §Design Token mapping. Do not rename these groups or exports.

### Token-Set Access Pattern

Read a theme-resolved token set from the current theme context. Token sets are always registered in both light and dark themes — a missing token set is a coding error, not a runtime condition worth handling gracefully.

```
shadows  = current theme's shadow token set
colors   = current theme's semantic-color token set

# Usage:
render a surface with:
  shadow       = shadows.raised        # raised neumorphic surface
  cornerRadius = radius.lg
```

### Root Theme Wiring

```
ROOT APP:
  lightTheme = light design-token set     # with token extensions registered
  darkTheme  = dark design-token set       # with token extensions registered
  themeMode  = from the theme-mode value   # re-renders on change
  router     = the router
```

---

## 7. Module Conventions

### Full Phase 1 Module Layout

Matches `docs/tech-overview.md` lines 218–388, reduced to Phase 1 scope (no `piggy_bank`, no `analytics`). Features have **no** `data` submodule — all store access goes through a single shared bucket repository in the core layer. See `docs/conventions.md §B.2` for the locked decision.

Organize the codebase **feature-first**: shared code used by 2+ features lives in `core`; everything else lives inside its feature module. The names below are conceptual module/layer names, mirror them in your stack's idiomatic file/package structure.

```
core/
├── bootstrap            # the bootstrap value
│
├── database             # the local data store + its access singleton
│   ├── app database     # the store: all entities + data-access objects
│   ├── database value   # store singleton
│   └── migrations       # versioned migration definitions
│       └── v3 notifications  # only migration; on-create builds all
│                              # entities + seeds defaults
│
├── preferences          # the settings (key-value) store value
│
├── profile              # core/profile (read + write the profile entity)
│   ├── profile value    # reads Profile from the store
│   ├── profile repository  # store-access wrapper (reads + writes)
│   └── profile model    # plain model (if needed beyond the store row)
│
├── router               # router instance + guard + route constants
│
├── services             # shared cross-feature logic
│   ├── budget service       # split computation, rollover, budget engine
│   ├── budget value         # wraps the budget service
│   ├── notification service # local notification scheduling
│   └── export service       # JSON + CSV export/import logic
│
├── theme                # design-token sets + theme-mode state
│   ├── app theme        # light + dark token sets
│   ├── colors           # base colors + semantic-color set
│   ├── typography       # text style scale
│   ├── spacing          # s1–s9
│   ├── shadows          # neumorphic shadow set
│   ├── radius           # corner-radius constants
│   ├── motion           # durations + easing curves
│   └── theme-mode state # the theme-mode state holder
│
├── logging              # the app logger (wraps a logging library)
│
├── feedback             # snackbar service — error/success snackbars
│
├── constants
│   ├── categories       # 15 default expense categories
│   ├── payment methods  # GPay, Cash, Debit Card, Credit Card, UPI
│   └── investment types # Mutual Fund, Stocks, SmallCase, Other
│
└── components           # shared UI components (used by 2+ features)
    ├── primitives       # neumorphic inset surfaces (gradient + canvas-drawn)
    ├── buttons          # primary/secondary/tonal/outlined/ghost/danger,
    │                      icon button, FAB, segmented control
    ├── inputs           # text field, amount field, search bar, date picker,
    │                      slider, checkbox, radio, switch
    ├── cards            # card, stat card
    ├── dialogs          # dialog, confirmation popup, alert dialog, bottom sheet
    ├── feedback         # banner, snackbar, tooltip, status badge,
    │                      notification badge, chip, linear progress,
    │                      progress ring, spinner, skeleton loader, empty state
    ├── navigation       # app bar, bottom nav, tab bar, stepper,
    │                      month pill selector
    ├── display          # list, entry row, section divider
    └── hundi (domain)   # split setter, celebration card, upcoming section,
                           amount text

features/
├── splash               # splash screen
│
├── onboarding
│   ├── screens          # onboarding screen
│   │                      # Stepper: Intro × 3 → Profile → Income → Split → Done
│   ├── components       # onboarding step wrapper
│   └── state            # onboarding writer — writes profile via the profile
│                          repository in core/profile
│
├── home
│   ├── screens          # home screen
│   ├── components        # budget ring (chart arc + canvas-drawn inset well),
│   │                       dashboard summary (mini stat cards row)
│   └── state            # dashboard value — reads the bucket repository from core
│
├── income
│   ├── screens          # income screen
│   ├── components       # income source card
│   ├── state            # income value — reads the bucket repository; no per-feature repo
│   └── models           # income entry
│
├── expenses
│   ├── screens          # expenses screen
│   ├── components
│   ├── state            # expenses value — reads the bucket repository; no per-feature repo
│   └── models           # expense entry
│
├── savings
│   ├── screens          # savings screen
│   ├── components
│   ├── state            # savings value — reads the bucket repository; no per-feature repo
│   └── models           # savings-used entry
│
├── investments
│   ├── screens          # investments screen
│   ├── components
│   ├── state            # investments value — reads the bucket repository; no per-feature repo
│   └── models           # investment entry
│
└── settings
    ├── screens          # settings screen
    ├── components
    └── state            # settings value

test/
├── unit/
│   ├── services         # budget service, export service
│   ├── core/data        # bucket repository — auto-split, transfers, invariants
│   └── core             # validators, date helpers
└── widget/
    └── core             # smoke tests for component primitives

assets/
└── images
    └── hundi_logo

# plus: platform/native project folders, dependency manifest,
#       linter/formatter config, native splash config
```

### Feature Submodule Rules

Every feature follows this internal layout:

```
features/<feature>/
├── screens     # Full-page screens — pushed by the router
├── components  # Feature-specific components; not shared outside this feature
├── state       # Reactive values for this feature; read the bucket repository from core
└── models      # Plain models (if needed beyond store-generated row types)
```

There are NO per-feature `data` submodules. The locked decision (see `docs/conventions.md §B.2`) is a single shared bucket repository in the core layer, used by all features. Feature reactive values read the bucket repository directly — no intermediate per-feature repository layer.

**Strict rule:** No file in `features/A` ever imports from `features/B`. Cross-feature data flows only through shared values in the core services layer.

---

## 8. Error & Async State Conventions

### Async-State Handling in Screens

Every screen that observes an async/reactive value branches on its three states: **loading**, **data**, and **error**. No ad-hoc "is it loading?" boolean checks scattered around — branch on the state explicitly.

```
SCREEN with async data:
  entries = observe the expenses value
  branch on entries' state:
    data    → render ExpenseList(entries)
    loading → render the skeleton loader (neumorphic shimmer from core/components)
    error   → render an error card with message + a retry action
              (retry = re-run / invalidate the expenses value)
```

Loading → skeleton (not a spinner). Error → inline card + retry.

### Error Sources and How They Surface

| Error Source | How It Surfaces | Component Used |
|--------------|-----------------|----------------|
| Store read failure | The observable value enters its error state → screen shows inline error card | `ErrorCard` (to be built in core/components) |
| Store write failure (e.g., confirm income) | Caught in the value/service, shown as a snackbar | snackbar service in `core/feedback` |
| Form validation | Inline, adjacent to the field | Inline text in the `--danger` color |
| Split % ≠ 100 | Inline under the split setter component | Inline text in the `--danger` color |

**Rule of thumb:** read failures surface **inline** (they block a region of content); write failures and transient action failures surface as **snackbars**; validation surfaces **inline next to the offending field**.

### Error Handling in Reactive Values

Service/repository errors are always caught and converted into the value's **error state**. Never let a raw exception bubble to the framework's error boundary.

```
EXPENSES VALUE (observable stream):
  try:
    db = read the resolved data store
    yield from db.expenses.watchAll()
  catch (error, stack):
    log error "expenses_stream_failed" with error + stack
    emit the error onto the stream  # surfaces as the value's error state in the UI
```

### No Global Error Boundary in Phase 1

The platform's default debug error screen and native crash screen are acceptable for uncaught exceptions in Phase 1. A global uncaught-error handler will be added in Phase 2 alongside a crash-reporting SDK.

---

## 9. Logging

### App Logger

```
core/logging       ← the app logger
```

The app logger wraps a logging library. It uses a verbose/pretty printer in debug builds (readable output) and a simple printer in release builds (no color, no stack traces in prod logs). Expose level-based methods and always log a snake_case event name plus a structured data map. Never use raw print/console output directly in feature code.

```
APP LOGGER:
  init():
    isDebug = (build is not a production build)
    configure printer = isDebug ? pretty/verbose : simple

  v(event, data?)  → trace-level log
  d(event, data?)  → debug-level log
  i(event, data?)  → info-level log
  w(event, data?)  → warning-level log
  e(event, error?, stack?)  → error-level log

  # Usage: logger.i("income_confirmed", {amount: 50000, source: "salary"})
```

### Log Level Guide

| Level | Method | When to Use | Examples |
|-------|--------|------------|---------|
| verbose | `logger.v` | Trace-level; off by default in dev | Reactive-value rebuilds, stream events |
| debug | `logger.d` | Dev-only; not in release | Form field changes, intermediate values |
| info | `logger.i` | Key user actions — always logged | `income_confirmed`, `split_changed`, `entry_added` |
| warning | `logger.w` | Recoverable issues | Notification scheduling failed, unknown prefs key |
| error | `logger.e` | Exceptions, store write failures | `db_write_failed`, `json_parse_error` |

### Log Format Convention

```
# event_name as snake_case string + structured data map
logger.i("income_confirmed", {
  amount:      50000,
  source_type: "salary",
  cycle_id:    3,
})
```

---

## 10. Testing Conventions

### Phase 1 Test Expectations

| Type | Tooling | Requirement | Coverage Target |
|------|---------|------------|----------------|
| Unit tests | your language's test runner + a mocking library | **Must ship** | Budget engine, split calc, rollover, date helpers, validators |
| Component/widget tests | your UI test harness | **Should ship** | Core component primitives in `core/components` — smoke tests only |
| Integration tests | an end-to-end test harness | **Not required** | Add in Phase 2 before sync ships |

### Test Folder Structure

Mirrors the module layout — a test for `core/services/budget service` lives at `test/unit/services/budget_service_test`.

```
test/
├── unit/
│   ├── services             # budget service, export service
│   └── core
│       ├── data             # bucket repository test (auto-split, transfers, invariants)
│       └── (validators, date helpers)
└── widget/
    └── core                 # smoke tests for primitives
```

### Priority Unit Test Targets

| Target | Why |
|--------|-----|
| Budget service — compute split | Core financial math — must be correct for all split ratios |
| Budget service — compute remaining | Rollover ON vs OFF produces different results; both branches must be tested |
| Budget service — handle negative budget | Expense before income confirmed is a valid state — do not block, do not crash |
| Split validator — validate | Three percentages sum to exactly 100 — test precision edge cases |
| Export service — toJson / fromJson | Round-trip test: export → import → verify all rows match |
| Date helpers — upcoming window | 5-day upcoming window logic used by Income, Expenses, Investments screens |

### Mocking Convention

Use a mocking library that requires no code generation. For the bucket repository specifically, prefer a real **in-memory store** over a mock repository — swap in an in-memory instance of the data store rather than faking the repository. See `docs/conventions.md §B.6` for the canonical test pattern.

```
TEST — "budget recomputes when income confirmed":
  build a test scope that overrides the data store with an IN-MEMORY store
  repo = the bucket repository from that scope
  # exercise repo.addAutoSplit(), repo.watchBalance(), etc.
  # assert the bucket invariants hold (see 02-data-model.md):
  #   - confirming income writes 4 entries atomically
  #     (Income + 3 split-receiving buckets)
  #   - Expense bucket may go negative before income arrives, resolves after
  #   - split percentages sum to exactly 100
  #   - Piggy contributions are paired ±entries from Expense only,
  #     and never shift Expense's Allocated total
```

### Running Tests

```
run unit + component tests
run tests with a coverage report
run the linter / static analysis  # before every commit
```

---

## Dependencies — Capabilities Your Stack Must Provide

This is the Phase 1 capability checklist. Pick equivalent dependencies in your stack for each capability; the concept matters, not the specific package.

| Capability | What it does for Hundi |
|------------|------------------------|
| **Reactive state management** | Hand-written derived/observable values, no codegen needed |
| **Local relational data store** | Type-safe local database with a migration story (the data-access layer) |
| **Navigation / routing layer** | Declarative routes with a persistent shell for the bottom nav |
| **Local (on-device) notification scheduler** | Exact-time scheduling for salary + recurring reminders |
| **Charting** | All chart-shaped UI including the budget ring arc (see ADR-013) |
| **Typography / web fonts** | Plus Jakarta Sans, Inter, JetBrains Mono (see ADR-012) |
| **Native splash screen** | Instant OS-level launch screen |
| **Settings (key-value) store** | Lightweight prefs: theme mode, split %, currency, rollover, quiet hours |
| **Logging** | Pretty/verbose output in debug, simple output in release |
| **Date + number formatting** | Indian locale (₹, dd/MM/yyyy, lakh/crore) |
| **File system access** | For JSON/CSV export |

**Dev-time capabilities:**

| Capability | What it does |
|------------|--------------|
| **Test runner** | Unit + component tests |
| **Code generation / build step** | If the data-access layer needs generated build artifacts |
| **Mocking library** | Prefer one with no codegen requirement |
| **Linter + formatter** | Static analysis, run before every commit |

**Notes:**
- A push-notification service and an OS-backed encrypted secret store are **Phase 2** — not included here.
- Export serialization needs CSV + JSON capability — the JSON capability is typically a language built-in; a CSV helper may be added when the export service is implemented.
- The data-access layer may require its own codegen/build step. This is separate from any reactive-state codegen — reactive values are hand-written (no reactive-state codegen; see the ADR referenced above).
- After adding a dependency, resolve dependencies before re-running the codegen/build step.

---

## Open Questions

None. All decisions are resolved and locked in this document.

---

## Next Steps

| Step | Doc |
|------|-----|
| Define entity definitions, data-access objects, migrations, and store-level invariant enforcement | `docs/planning/02-data-model.md` *(not yet written)* |
| Design the onboarding flow step-by-step (screens, data collection, split setup, Done state) | `docs/planning/03-onboarding-flow.md` *(not yet written)* |
| Build the core component library against the UI kit | No separate doc — use `design/hundi_design.pen` as the pixel-accurate reference |
| Scaffold the project with the module conventions defined in Section 7 | This doc is the input |

---

## Related Docs

| Document | Purpose |
|----------|---------|
| [`docs/overview.md`](../overview.md) | Product spec — onboarding flow (lines 133–141), Phase 1 scope (lines 569–585), platform rules (lines 609–620) |
| [`docs/tech-overview.md`](../tech-overview.md) | Tech stack locked (lines 130–162), canonical module structure (lines 218–388), 13 ADRs (lines 866–989), testing strategy (lines 787–807), error pattern (lines 619–623) |
| [`docs/design-overview.md`](../design-overview.md) | Theme + token-extension system, component registry, design token mapping |
| [`hundi_design.pen`](../../design/hundi_design.pen) | Pixel-accurate visual reference for all components — single source of truth for shadows, colors, and spacing tokens (41 sections) |
