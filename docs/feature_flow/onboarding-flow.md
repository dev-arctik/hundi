# Flow: Onboarding

**Last Updated:** 2026-06-10
**Status:** Active
**Type:** End-to-End Flow

---

## Overview

Onboarding is the first-launch gate that collects the user's profile (name, age, work profile) and financial setup (monthly income, salary day, income split percentages), then runs a single atomic SQLite transaction to persist everything. The route guard (`OnboardingGate`) blocks all main-app routes until `profile.onboardingCompleted = true` is written.

---

## Architecture Diagram

```
App launch
   │
   ▼
RootLayout (_layout.tsx)
  ├─ useFonts() + useDbBootstrap()
  │     — run Drizzle migrations + seed profile/settings singletons
  │     — hold native splash until BOTH resolve
  ▼
OnboardingGate (state/OnboardingGate.tsx)
  ├─ useProfile()  ← Drizzle useLiveQuery on profile id=1
  │     — null → no redirect (still loading)
  │     — onboardingCompleted=false → push /onboarding/intro1
  │     — onboardingCompleted=true  → push /home
  ▼
Onboarding screens
  ├─ INTRO PHASE (3 screens, no stepper, no state collection)
  │     intro1 → intro2 → intro3
  │
  └─ DATA PHASE (6 screens, 4-step Stepper, state → onboardingStore)
        personal-info → work-profile → how-heard
            → salary (skippable) → split → done
                                              │
                                              │ "Open Hundi" tap
                                              ▼
                                        onboardingStore.submit()
                                              │
                                              ▼
                                        runOnboardingTransaction()
                                          1. upsertSettings (app_settings id=1)
                                          2. addAutoSplit (4 bucket_entries) ← if salary not skipped
                                          3. upsertProfile (profile id=1, onboardingCompleted=true)
                                              │
                                              ▼
                                        Drizzle change listener fires
                                              │
                                              ▼
                                        useProfile() re-emits
                                              │
                                              ▼
                                        OnboardingGate → router.replace('/home')
```

---

## User Flow

### Intro Phase

1. App shows native splash (held by `SplashScreen.preventAutoHideAsync()` until fonts + DB are ready).
2. Native splash hides; branded React splash (`/`, `Splash.tsx`) renders for 1.8 s.
3. Splash routes → `/onboarding/intro1` (all users, including returning — F-16 known limitation).
4. `OnboardingGate` checks `profile.onboardingCompleted`; if `true`, immediately replaces to `/home` before intro1 is visible.
5. New user sees **Intro 1** (month-end receipts illustration). Taps **Next** → **Intro 2**.
6. **Intro 2** (bank trap → plan illustration). Taps **Next** → **Intro 3**.
7. **Intro 3** (pay-yourself-first). Taps **Let's set yours** → **Personal Info**.

### Data Phase — Step 1: Personal Info (3 sub-screens)

8. **Personal Info** (`/onboarding/personal-info`): User enters full name and age. Stepper shows "Info" active. Taps **Next** — validated (name ≥ 1 char, age 12–99). On failure, inline field errors appear. On pass, values committed to `onboardingStore`. → **Work Profile**.
9. **Work Profile** (`/onboarding/work-profile`): User picks profession chip (Student / Salaried / Freelancer / Business / Other). Pre-selected to "Salaried". Taps **Next** → **How Heard**.
10. **How Heard** (`/onboarding/how-heard`): User picks acquisition source (YouTube / Instagram / Reddit / Friend / Other). Taps **Submit** → **Salary**.

### Data Phase — Step 2: Salary (skippable)

11. **Salary** (`/onboarding/salary`): User enters monthly in-hand income (₹ prefix field) and picks salary day (preset chips: 1st/7th/15th/25th/30th, or free-form 1–31 field). Taps **Lock In** — validates income > 0 and custom day valid. Commits income (paise) and salary day to store. → **Split**.
12. **Skip path**: User taps **Skip for now** — `skipSalary()` sets `salarySkipped=true`, `monthlyIncomeInPaise` stays 0. → **Split**.

### Data Phase — Step 3: Split

13. **Split** (`/onboarding/split`): Pre-seeded with store values (defaults: 60/30/10 Expenses/Investments/Savings). User optionally picks a preset chip to seed the three-slider `SplitSetter`. Salary skipped → ₹1,00,000 placeholder shown in split amounts. Slider drag commits investments/savings pct to store; expenses is always derived (100 − invest − save). Taps **Set My Split** → **Done**.

### Data Phase — Step 4: Done

14. **Done** (`/onboarding/done`): Shows hero (salary-entered variant: "Let's get RICH" + income amount; salary-skipped variant: "Log income, buckets fill" + placeholder). Shows 3-tile split preview with real percentages and amounts. Shows safety banner. Taps **Open Hundi  →** — calls `onboardingStore.submit()`.
15. `submit()` validates name/age still present (in-memory guard for app restart edge case). Runs `runOnboardingTransaction()`. On success, does NOT navigate — the `profile` write fires `OnboardingGate` which replaces to `/home` automatically.
16. On DB error: `submitError` set → "Couldn't save" danger Banner appears, button changes to **Try again**. User retaps to retry the full transaction.

---

## Technical Flow

### Frontend

| Component | File | Line(s) | Purpose |
|-----------|------|---------|---------|
| `RootLayout` | `src/app/_layout.tsx` | 1–57 | Bootstrap: loads fonts, runs DB migrations, seeds singletons, holds native splash, mounts `OnboardingGate` |
| `OnboardingGate` | `src/state/OnboardingGate.tsx` | 1–42 | Route guard: redirects based on `profile.onboardingCompleted` reactively |
| `SplashScreenPage` | `src/app/index.tsx` | 1–30 | 1.8s branded splash; hardcodes `router.replace('/onboarding/intro1')` (F-16) |
| `OnboardingLayout` | `src/app/onboarding/_layout.tsx` | 1–10 | Headerless `Stack` for all onboarding screens |
| `OnboardingShell` | `src/app/onboarding/_shell.tsx` | 21–44 | Shared scaffold for the 3 intro screens (safe-area space-between column, no scroll) |
| `OnboardingScreen` | `src/components/OnboardingScreen.tsx` | 17–41 | Shared scaffold for 6 data screens (keyboard-avoiding scroll via `KeyboardAwareScrollView`) |
| `Intro1` | `src/app/onboarding/intro1.tsx` | 1–87 | Intro 1 — month-end receipt illustration |
| `Intro2` | `src/app/onboarding/intro2.tsx` | 1–120 | Intro 2 — bank trap → plan illustration |
| `Intro3` | `src/app/onboarding/intro3.tsx` | — | Intro 3 — pay-yourself-first |
| `PersonalInfo` | `src/app/onboarding/personal-info.tsx` | 1–95 | Name + age fields; inline validation; commits to store |
| `WorkProfile` | `src/app/onboarding/work-profile.tsx` | 1–77 | Profession chip picker; single-select |
| `HowHeard` | `src/app/onboarding/how-heard.tsx` | 1–78 | Acquisition source chip picker; single-select |
| `Salary` | `src/app/onboarding/salary.tsx` | 54–179 | Income field + salary-day chips/field; skippable |
| `SplitScreen` | `src/app/onboarding/split.tsx` | 46–120 | Preset chips + `SplitSetter` sliders; always-sum-100 |
| `Done` | `src/app/onboarding/done.tsx` | 68–170 | Summary screen; calls `submit()`; shows error banner on failure |

### API Routes

N/A — Hundi is offline-first. No HTTP calls in onboarding. All writes are local SQLite via Drizzle.

### State Management

| Store/Hook | File | Actions | Role |
|------------|------|---------|------|
| `useOnboardingStore` | `src/state/onboardingStore.ts:49–123` | `setName`, `setAge`, `setWorkProfile`, `setHowHeard`, `setMonthlyIncome`, `setSalaryDay`, `skipSalary`, `setSplit`, `submit` | In-memory only Zustand store; accumulates multi-step form data; `expensesPct` is derived (`100 − invest − save`); all values lost on app kill before `submit()` completes |
| `useProfile` | `src/state/useProfile.ts:17–20` | read-only | Reactive `profile` singleton via Drizzle `useLiveQuery`; drives `OnboardingGate` |

### Controllers / Business Logic

| Function | File | Purpose |
|----------|------|---------|
| `onboardingStore.submit` | `src/state/onboardingStore.ts:86–122` | Double-tap guard; in-memory field validation; calls `runOnboardingTransaction`; sets `isSubmitting` / `submitError` flags |
| `runOnboardingTransaction` | `src/db/repository.ts:184–231` | All-or-nothing SQLite TX: `upsertSettings` → `addAutoSplit` (if salary not skipped) → `upsertProfile` (last, triggers gate) |
| `upsertSettings` (internal) | `src/db/repository.ts:78–90` | Writes `app_settings` id=1 with the 3 split percentages |
| `addAutoSplit` (internal) | `src/db/repository.ts:129–163` | Writes 4 `bucket_entries` rows (income + expense + investment + savings); expense/investment use `Math.floor`, savings absorbs remainder |
| `upsertProfile` (internal) | `src/db/repository.ts:45–75` | Writes `profile` id=1 with `onboardingCompleted=true` last |
| `seedDefaults` | `src/db/migrate.ts:18–29` | Called at bootstrap; idempotent insert-if-absent for `profile` and `app_settings` singletons (60-30-10 defaults) |
| `useDbBootstrap` | `src/db/migrate.ts:35–47` | Runs Drizzle migrations + `seedDefaults`; returns `{ready, error}` to gate rendering |

### Database

| Table | Operations | Key Fields |
|-------|-----------|------------|
| `profile` | Seeded (INSERT, conflict-skip) at bootstrap; upserted at onboarding completion | `id=1`, `name`, `age`, `work_profile`, `how_heard`, `monthly_expected_income` (paise, 0 if skipped), `salary_day`, `onboarding_completed` |
| `app_settings` | Seeded (INSERT, conflict-skip) at bootstrap with 60-30-10; upserted at onboarding completion with user's chosen split | `id=1`, `expenses_pct`, `investments_pct`, `savings_pct` (must sum to 100 — CHECK constraint) |
| `bucket_entries` | 2–4 rows inserted atomically at completion (only when salary not skipped) | `bucket_type` (income/expense/investment/savings), `kind='allocation'`, `amount_paise`, `status='confirmed'`, `transaction_group_id` (shared UUID), `is_recurring=false` |

**Rounding rule for `addAutoSplit`:**
- `expense = Math.floor(income × expensesPct / 100)`
- `investment = Math.floor(income × investmentsPct / 100)`
- `savings = income − expense − investment` (absorbs the paise remainder)
- Zero-share rows are filtered out (SQLite `CHECK entry_amount_nonzero` forbids `amountPaise = 0`)

### Real-time Events

N/A — no WebSocket or SSE. Reactivity is Drizzle `useLiveQuery` over SQLite change events.

---

## Authentication & Authorization

No auth in Phase 1. The only "gate" is the onboarding route guard:
- `OnboardingGate` reads `profile.onboardingCompleted` reactively.
- If `false` (or profile null during bootstrap loading), all non-onboarding routes redirect to `/onboarding/intro1`.
- If `true`, onboarding + splash routes redirect to `/home`.
- Implemented in `src/state/OnboardingGate.tsx:20–39`.

---

## Error Handling

| Scenario | Behavior | Where |
|----------|----------|-------|
| Invalid name (empty or >64 chars) | Inline field error shown; **Next** blocked | `personal-info.tsx:40–41, 77–78` |
| Invalid age (non-integer, <12, >99, empty) | Inline field error shown; **Next** blocked | `personal-info.tsx:41, 87–88` |
| Invalid custom salary day (not 1–31) | Inline field error on the free-form day field; **Lock In** blocked | `salary.tsx:88–89, 100, 167` |
| Income field empty on **Lock In** | Inline error "Please enter your monthly income"; **Lock In** blocked | `salary.tsx:140` |
| App restart mid-onboarding | `onboardingStore` is in-memory only — all form state is lost. User must restart onboarding. No data is written until `submit()` completes. | `onboardingStore.ts:49` (no persist middleware) |
| DB write fails on **Open Hundi** | `submitError` set → danger Banner "Couldn't save" + retry copy; button becomes **Try again**; user retaps; full transaction retried | `done.tsx:144–148, 161`; `onboardingStore.ts:117–120` |
| Profile re-write guard (double-tap) | `isSubmitting` flag set at start of `submit()`; subsequent taps return early | `onboardingStore.ts:88` |
| `age == null` guard in transaction | `runOnboardingTransaction` throws immediately (never reached on normal path — `submit()` guards first) | `repository.ts:189–191` |

---

## Edge Cases

- **Salary skip + Split**: When the user skips salary, the `SplitSetter` displays ₹1,00,000 as the visual amount basis (module-level constant `placeholderIncomeForVisual = 10_000_000` paise). The actual stored income remains 0 paise. Split percentages ARE still collected and saved.
- **Returning user on splash**: `OnboardingGate` will redirect to `/home` before `/onboarding/intro1` renders (the splash timer fires → replaces to intro1 → Gate fires immediately → replaces to home). The user briefly passes through intro1 but never sees it. This is F-16 (low severity — latency only, not a UX bug visible to the user).
- **Preset chip → Custom**: Deviating any slider from a preset's exact values silently switches the active chip to "Custom". Picking "Custom" directly leaves the existing split values unchanged.
- **Back navigation on Done**: Tapping **Edit split** navigates `router.back()` to the Split screen, not to Salary — the Stepper shows Split active, allowing re-adjustment without losing earlier data.
- **Salary day 29–31**: The field accepts days 29–31 (the data model allows it). Month-clamping when the selected day doesn't exist in the current month is NOT implemented — `clampDayToMonth()` exists in `src/core/date.ts` but is not called during onboarding or cycle computation yet. This is F-15.
- **`expensesPct` is never stored**: It is always derived as `100 − investmentsPct − savingsPct` via the `selectExpensesPct` selector (`onboardingStore.ts:46`). The store holds only `investmentsPct` and `savingsPct`.

---

## Key Code Snippets

**Transaction write order — profile written last to avoid premature gate fire:**
```ts
// src/db/repository.ts:194–230
db.transaction((tx) => {
  upsertSettings(tx, data, now);        // 1. split percentages
  if (!data.salarySkipped) {
    addAutoSplit(tx, { ... }, now);     // 2. income + 3 allocation entries
  }
  upsertProfile(tx, { ... }, now);     // 3. profile — LAST (triggers the route guard)
});
```

**Rounding in `addAutoSplit` — savings absorbs the paise remainder:**
```ts
// src/db/repository.ts:131–133
const expense = Math.floor((income * a.expensesPct) / 100);
const investment = Math.floor((income * a.investmentsPct) / 100);
const savings = income - expense - investment; // absorbs remainder
```

**`OnboardingGate` — reactive redirect logic:**
```ts
// src/state/OnboardingGate.tsx:20–38
useEffect(() => {
  if (profile == null) return;
  const onOnboarding = segments[0] === 'onboarding';
  const onSplash = segments[0] === undefined || segments[0] === 'index';
  if (!profile.onboardingCompleted) {
    if (!onOnboarding) router.replace('/onboarding/intro1');
    return;
  }
  if (onOnboarding || onSplash) router.replace('/home');
}, [profile, segments, router]);
```

**`submit()` — no explicit navigation on success:**
```ts
// src/state/onboardingStore.ts:102–116
// No explicit navigation — the profile change drives the route guard.
runOnboardingTransaction({ ... });
set({ isSubmitting: false });
```

---

## Related Flows

- `docs/feature_flow/piggy-bank-flow.md` — the only other end-to-end flow currently documented
- `docs/planning/03-onboarding-flow.md` — the spec this flow implements (v2.1)
- `docs/planning/01-phase1-architecture.md` — architecture context: splash gating, DB bootstrap, OnboardingGate
- `docs/planning/02-data-model.md` — full schema for `profile`, `app_settings`, `bucket_entries`
- `docs/build-tracker.md §6` — onboarding build state, known TODOs (F-15, F-16)
