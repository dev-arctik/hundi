# Hundi — Onboarding Flow

> **Stack-agnostic implementation guide.** Describes the onboarding feature in terms of
> screens, fields, validation rules, state transitions, component composition, and the
> exact data-store write sequence. Any language/framework can build this — framework
> names have been replaced with the underlying concepts (reactive state, routing layer,
> local data store, etc.).

**Type:** Implementation Guide
**Version:** v2.1
**Status:** Approved — Ready for Implementation
**Created:** 2026-04-20
**Last Updated:** 2026-05-13
**Change Log:**
- v2.0 — Reordered from 7 steps to 6: Personal Info moved before Intro screens; Salary made skippable; Split defaults corrected to 60-30-10 (Expenses/Investments/Savings); step count in the onboarding stepper corrected to 4 data steps.
- v2.1 — Salary skip now collects split too; `app_settings.active` split always upserted; ₹1,00,000 visual placeholder on Split screen when salary skipped.
- v2.1.1 — Consistency eval cross-check pass: fixed version header (v2.0 → v2.1); all other checks passed (column names, data-access methods, enum values, page indices, section refs, kit line numbers all verified).
**Author:** Devansh Raj

---

## Summary

This document is the complete implementation brief for Hundi's Phase 1 onboarding flow. It covers every screen, field, validation rule, state transition, component composition, and the exact local data-store write sequence that runs when the user taps "Open Hundi" at the end.

Onboarding is the first feature built. It gates all app functionality: the **onboarding route guard** in the navigation/routing layer (conceptual module `core/router`) blocks `/home` and all tab routes until `profile.onboarding_completed = true`. The route guard's entry point for new/incomplete users is the first intro screen. Once onboarding completes, two data-store writes bootstrap the budget engine: `app_settings` (split percentages) is upserted, then `profile` is inserted last to trigger the route guard re-evaluation. If salary was confirmed, the bucket data-access layer's `addAutoSplit()` operation also writes the 4 initial `bucket_entries` rows before the profile insert.

**Writes at completion:**
1. `app_settings` (id=1) — upserted with the user's chosen split percentages (`expenses_pct`, `investments_pct`, `savings_pct`). Always written, even when salary was skipped. This row is pre-seeded on install with the 60-30-10 default; onboarding overwrites it with the user's chosen split.
2. `bucket_entries` (4 rows) — written atomically via the bucket data-access `addAutoSplit()` operation, only when salary was NOT skipped. The 4 rows are: 1 income credit + 3 allocation entries (expense, investment, savings), all sharing one `transaction_group_id` (ADR-015).
3. `profile` (id=1) — written last so the route guard does not fire until `app_settings` (and `bucket_entries` if applicable) are already committed.

**Skipped Salary cascade:** If the user skips the Salary step, the flow continues to Step 6 (Split) — split is still collected and saved. `profile.monthly_expected_income = 0` and no `bucket_entries` rows are written at completion. `app_settings` IS upserted with the user's chosen percentages. The user lands on Home with a ₹0 budget ring and a prominent "Confirm your first income" CTA. When the user later confirms their first income, the bucket data-access `addAutoSplit()` operation reads the current `app_settings` split and writes the 4 entries — no re-prompt needed. The Home screen spec MUST inherit this empty-budget state — see §Salary Skip Cascade.

**Downstream dependencies:** the **budget value** (a reactive/computed value that reads the active cycle + split config), the **profile value** (a reactive value that gates routing), and the **notification scheduler** (reads `salary_day` to schedule the first salary reminder — skipped if salary was not set).

---

## Scope

### In Scope

- All onboarding screens: Splash (reference only) + 3 Intro screens + Personal Info (3 sub-screens: Name+Age, Work Profile, How Heard) + Salary + Split + Done
- The `OnboardingState` in-memory model — all fields, types, defaults
- The **onboarding state controller** — the state-holder object with all setter methods and the `submit()` data-store write sequence
- Preset split templates (names, percentages, descriptions)
- Validation rules for every collected field
- Navigation rules (back/forward, salary skip, stepper state)
- Exact data-store transaction pseudocode for the completion write
- Error cases and retry behavior
- Logged event list
- Component-to-module mapping for every onboarding element

### Out of Scope

- Splash screen (native + branded) — implemented at the conceptual `features/splash` module; architecture in [`docs/planning/01-phase1-architecture.md`](./01-phase1-architecture.md) §3. Step 1 in this doc is a reference only — do NOT re-spec it here.
- Post-onboarding features: income entry, expense entry, budget display
- Settings → "Edit Profile" flow — separate planning doc when built
- Recurring template seeding during onboarding — user sets up recurring entries after onboarding via the Income / Expenses / Investments screens

---

## Flow Diagram

```
[/splash]  ← already shipped; features/splash module
    │
    │ bootstrap resolves, profile.onboarding_completed = false
    ▼
[STEP 1 — INTRO 1 — Pain / Month-end empty]        ← entry point for new users
    │                                                   full-bleed, no main stepper
    │ "Next"
    ▼
[STEP 2 — INTRO 2 — The Percentage Split]
    │
    │ "Next"
    ▼
[STEP 3 — INTRO 3 — No Pressure]
    │
    │ "Next" / "Let's get started"
    ▼
[STEP 4 — PERSONAL INFO — Name + Age]     ← main 4-dot stepper appears (Info active)
    │
    │ "Next" (valid)
    ▼
[STEP 4b — WORK PROFILE]                  ← stepper still shows Info active (step 1 of 4)
    │
    │ "Next"
    ▼
[STEP 4c — HOW HEARD]                     ← stepper still shows Info active (step 1 of 4)
    │
    │ "Submit" → advances to Salary
    ▼
[STEP 5 — SALARY — Monthly In-Hand + Salary Day]   ← SKIPPABLE; stepper: Salary active
    │                           ▲
    │ "Lock In" (valid)          │ back
    │ "Skip for now"             │
    ▼                           │
[STEP 6 — SPLIT — Preset Chips + 3-knob slider]   ← NOT SKIPPABLE; stepper: Split active
    │   (when salary skipped: shows ₹1,00,000 placeholder banner +
    │    rupee amounts computed against ₹1,00,000 visual base)
    │                           ▲
    │ "Set My Split"             │ back
    ▼
[STEP 7 — DONE — Celebration + Summary]            ← stepper: Done active
    │
    │ Data-store transaction fires:
    │   UPSERT app_settings (id=1)     ← ALWAYS (even when salary skipped)
    │   addAutoSplit() bucket_entries ← only if salary was NOT skipped (4 rows)
    │   INSERT profile (last — triggers route guard re-evaluation)
    │
    │ profile.onboarding_completed = true emitted
    │ profile reactive value rebuilds
    │ onboarding route guard re-evaluates → redirect to /home
    ▼
[/home]
```

**Navigation rules summary:**
- Intro screens (Steps 1–3): full-bleed, no main stepper, no skip button; each advances with a primary "Next" button; back on Intro 1 is blocked (first screen)
- Personal Info (Step 4): first screen with the main 4-dot stepper (Info active at index 0); back arrow blocked — this is the first data screen and the screen is non-dismissible
- Work Profile (Step 4b) and How Heard (Step 4c): Info step still active in the stepper; ghost "Back" available
- Salary (Step 5): "Skip for now" ghost button advances to Split without writing income data — Split is still collected; salary day range is 1–31 (days 29–31 clamped to the month's last day at runtime by the core date-utilities layer)
- Split (Step 6): no skip; "Set My Split" is the only forward path; shows ₹1,00,000 placeholder visual when salary was skipped
- Done (Step 7): no back arrow — screen is non-dismissible; "Edit split" ghost is the only way back
- No swipe navigation — the page container disables swipe gestures; navigation is button-driven only
- Step index is NOT persisted; app kill always restarts at Intro 1 (the onboarding route guard entry point)

---

## Step-by-Step Specifications

---

### Step 1 — Splash

**Already shipped.** Do not re-spec here. Reference points:
- The splash screen in the `features/splash` module
- A minimum-display timer (`splashMin = 1500ms` from the motion tokens) → replace-navigation to the onboarding screen
- The onboarding flow begins with the intro screens (Steps 1–3); Personal Info (Step 4) follows after the user has seen the product story

**Transition into Step 1:** After splash, the onboarding route guard redirects to the first intro screen (intro-first order). Personal Info follows the intro screens, not the other way around.

---

### Step 4 — Personal Info: Name, Age, Work Profile, How Heard

**Purpose:** Collect user identity data after the intro screens. Placed after the product explanation so users already understand what Hundi is and why it asks these questions. The Personal Info step is split into 3 sequential sub-screens rather than one combined form:
- **4a — Name + Age**: required fields; Next is blocked until both pass validation.
- **4b — Work Profile**: single-select chip group; optional; always advances.
- **4c — How Heard**: single-select chip group; optional; "Submit" advances to Salary.

All three sub-screens show the main 4-dot stepper with **Info active (step 1 of 4)**.

**Stepper state:** The main 4-dot stepper (Info / Salary / Split / Done) is visible from this step onward. Info is active (index 0) across all three sub-screens. The intro screens do NOT show the main stepper.

**Layout (Step 4a — Name + Age):**
```
┌──────────────────────────────────────────┐
│  [←] blocked (first data screen)         │
│    Step 1 of 4                           │ ← onboarding stepper
│    ● ─── ○ ─── ○ ─── ○                  │
│  Info Salary Split Done                  │
│                                          │
│  FIRST THINGS FIRST                      │ ← overline, accent colour
│  Let's get to know you                   │ ← .t-h1
│  Just a few questions to get to          │ ← .t-body --text-secondary
│  know you better.                        │
│                                          │
│  FULL NAME                               │ ← overline label
│  ┌────────────────────────────────────┐  │
│  │  Mr. Bean                          │  │ ← neu text field (§32 · hundi_design.pen)
│  └────────────────────────────────────┘  │
│                                          │
│  AGE                                     │
│  ┌──────────────┐                        │
│  │  26          │                        │ ← neu text field (number keyboard, 12–99)
│  └──────────────┘                        │
│                                          │
│         [ Next ]                         │ ← .btn-primary, btn-block
└──────────────────────────────────────────┘
```

**Layout (Step 4b — Work Profile):**
```
┌──────────────────────────────────────────┐
│    Step 1 of 4   ● ─── ○ ─── ○ ─── ○    │
│                                          │
│  PROFESSION                              │ ← overline, accent colour
│  Tell us about work                      │ ← .t-h1
│                                          │
│  [ Student ] [ Salaried ] [ Freelancer ] │ ← chip group, single-select
│  [ Business ] [ Other ]                  │
│                                          │
│         [ Next ]                         │
│       [ Back (ghost) ]                   │
└──────────────────────────────────────────┘
```

**Layout (Step 4c — How Heard):**
```
┌──────────────────────────────────────────┐
│    Step 1 of 4   ● ─── ○ ─── ○ ─── ○    │
│                                          │
│  THANKS FOR GIVING US A TRY <3           │ ← overline, accent colour
│  Where'd you find us?                    │ ← .t-h1
│                                          │
│  [ YouTube ] [ Instagram ] [ Reddit ]    │ ← chip group, single-select
│  [ Friend ] [ Other ]                    │
│                                          │
│         [ Submit ]                       │ ← advances to Salary
│       [ Back (ghost) ]                   │
└──────────────────────────────────────────┘
```

**Components:**
- Onboarding stepper — conceptual `core/components/navigation` (§35 · `hundi_design.pen`)
- Onboarding step wrapper — `features/onboarding/components`
- Neu text field — `core/components/inputs` (§32 · `hundi_design.pen`)
- Chip — `core/components/feedback` (§23 · `hundi_design.pen`) — used for Work Profile and How Heard single-select groups
- Primary button — `core/components/buttons` (§10 · `hundi_design.pen`)
- Ghost button — `core/components/buttons` ("Back" on Work Profile and How Heard)

**Fields and validation:**

| Field | Screen | Type | Required | Input Component | Keyboard | Validation |
|-------|--------|------|----------|-----------------|----------|------------|
| Name | Personal Info | string | Yes | neu text field | Text | Non-empty after trim; max 64 chars |
| Age | Personal Info | integer | Yes | neu text field | Number | Integer; 12–99 inclusive |
| Work profile | Work Profile | string (nullable) | No | Chip group (single-select) | — | No validation; always advances |
| How heard | How Heard | string (nullable) | No | Chip group (single-select) | — | No validation; always advances |

**Work profile chip options:**
Student / Salaried / Freelancer / Business / Other

**How heard chip options:**
YouTube / Instagram / Reddit / Friend / Other

**Next button:** Disabled until Name and Age pass validation. Inline error messages appear adjacent to fields on first failed "Next" tap — not on keystroke. On success, advances to Work Profile.

**Back behavior:** Back arrow does nothing — this is the first data screen. The hardware/system back gesture is blocked.

**In-memory state written:** `onboardingState` updated with `name`, `age`.

**Data-store writes:** None.

**Log event:** Log `onboarding_started` (info level) — fires exactly once, on first render of this screen. Log `onboarding_step_completed` with `{step: 'personal_info'}` on valid Next tap.

---

### Steps 1–3 — Intro Screens: Pain / The Percentage Split / No Pressure

**Purpose:** Three full-bleed screens explaining the core product philosophy before asking for any personal data. Each has a distinct narrative arc — problem (month-end empty), solution (percentage split), reassurance (no pressure, backdate anything). There is no skip button — users advance through all three before reaching Personal Info.

**Stepper state:** The main 4-dot stepper is HIDDEN on all three intro screens. Each intro uses a full-bleed layout (no header bar, no stepper). The intro shell provides the body/footer layout; each screen owns its illustration and copy.

**Intro Screen 1 — Pain: Month-end, no money?**

**Layout:**
```
┌──────────────────────────────────────────┐
│                                          │ ← no header, no stepper, no skip
│          [Receipt card illustration]     │ ← raised neumorphic card: expense rows
│           (Subscriptions, Shopping,      │   draining to ₹0 balance — the pain point
│            Electricity bill → ₹0)        │
│                                          │
│  Month-end,                              │ ← .t-h2
│  no money?                               │
│                                          │
│  Salary hits. The joy kicks in.          │ ← .t-body-lg
│  Impulse buys follow. By month-end       │
│  you're empty — no savings, forget       │
│  investments.                            │
│                                          │
│         [  Next  ]                       │ ← .btn-primary, btn-lg, btn-block
└──────────────────────────────────────────┘
```

**Next behavior:** Advance to Intro 2.

**Back behavior:** Blocked — this is the first screen; onboarding is non-dismissible.

---

**Intro Screen 2 — The Percentage Split**

**Layout:**
```
┌──────────────────────────────────────────┐
│                                          │ ← no header, no stepper, no skip
│          [Split bar illustration]        │
│          (placeholder: split bar SVG)    │
│                                          │
│  Invest first. Spend what's left.        │ ← .t-h1
│                                          │
│  Set your investment and savings         │ ← .t-body-lg
│  percentage first. Your expense          │
│  budget is whatever remains.             │
│                                          │
│         [  Next  ]                       │
└──────────────────────────────────────────┘
```

**Next behavior:** Advance to Intro 3.

**Back behavior:** Go back to Intro 1.

---

**Intro Screen 3 — No Pressure**

**Layout:**
```
┌──────────────────────────────────────────┐
│                                          │ ← no header, no stepper, no skip
│          [Calendar illustration]         │
│                                          │
│  Skip a day? Fine.                       │ ← .t-h1
│                                          │
│  Log it later. Backdate anything.        │ ← .t-body-lg
│  Hundi never nags — just one daily       │
│  reminder until you've confirmed.        │
│                                          │
│         [  Next  ]                       │ ← .btn-primary, btn-lg, btn-block
└──────────────────────────────────────────┘
```

**Next button behavior:** Advance to Personal Info (first data screen).

**Back behavior:** Go back to Intro 2.

**Components (all three intro screens):**
- Onboarding shell — `features/onboarding/components` (full-bleed layout, no stepper)
- Primary button — `core/components/buttons` (Next)

**Fields:** None on any intro screen.

**Data-store writes:** None.

**Log events:**
- No step-completed or intro-skipped events — intro screens are not data steps and have no skip

---

### Step 5 — Salary: Monthly In-Hand + Salary Day

**Purpose:** Collect the two core financial inputs — monthly take-home salary and the day salary arrives each month. This step is SKIPPABLE because some users (freelancers, students, variable-income earners) do not have a fixed monthly salary. Forcing a number here would cause abandonment or entry of a meaningless placeholder value.

**Skip cascade:** If skipped, `onboardingState.salarySkipped = true`, `monthlyIncomeInPaise` stays at 0, `salaryDay` stays at the default (25). The user still proceeds to Step 6 (Split) — split is mandatory regardless. At completion (Step 7), `app_settings` IS upserted with the user's chosen percentages, but no `bucket_entries` rows are written (no real income → nothing to allocate yet). The user lands on Home with a ₹0 budget ring. The Home screen spec MUST show a prominent "Confirm your first income" CTA in this state.

**Route:** Salary screen (Step 5 of the onboarding flow)

**Stepper state:** Step 2 of 4 active (Salary dot lit).

**Layout:**
```
┌──────────────────────────────────────────┐
│  [←]    Step 2 of 4                      │
│    ✓ ─── ● ─── ○ ─── ○                  │
│  Info Salary Split Done                  │
│                                          │
│  Your monthly income                     │ ← .t-h2
│                                          │
│  MONTHLY IN-HAND SALARY                  │ ← overline (no asterisk — step is skippable)
│  (take-home, not CTC)                    │ ← .t-caption (--text-secondary)
│  ┌────────────────────────────────────┐  │
│  │  ₹   |  0                          │  │ ← amount field (core/components/inputs)
│  └────────────────────────────────────┘  │
│                                          │
│  SALARY DAY                               │
│  [ 1st ] [ 7th ] [ 15th ] [ 25th ] [30th]│ ← preset chips (default: 25th selected)
│  ┌────────────────────────────────────┐  │
│  │  Some other day (1st – 31st)       │  │ ← free-form field; accepts 1–31
│  └────────────────────────────────────┘  │
│  (days 29–31 clamped to month's last day │
│   at runtime — see §Validation Rules)    │ ← .t-caption (--text-muted)
│                                          │
│  This sets a recurring monthly salary    │ ← .t-caption (--text-secondary)
│  reminder. You'll confirm it each cycle. │
│                                          │
│         [ Continue ]                     │ ← .btn-primary, btn-block
│                                          │
│      [ Skip for now ]                    │ ← .btn-ghost, btn-block
└──────────────────────────────────────────┘
```

**Components:**
- Onboarding stepper (§35 · `hundi_design.pen`)
- Amount field — `core/components/inputs`
  - ₹ prefix: PJS 22px/700
  - Number input; decimal input is stripped (minor-unit conversion: amount × 100; see money storage note below)
  - Inset (`--neu-inset`) container; focus ring on tap
- Salary day — preset chip group (1st, 7th, 15th, 25th, 30th) + free-form text field for any other day (1–31); default chip: 25th; free-form field wins when non-empty and valid; UI rejects values outside 1–31 at keystroke level
- Ghost button — `core/components/buttons` ("Skip for now")
- Primary button — `core/components/buttons` ("Lock In")

> **Money storage:** Amounts are stored as integer **minor units** (paise = 1/100 ₹). A small formatting helper converts minor units → display strings (e.g. `9999999900` → `₹99,99,999`). Integer money avoids float rounding errors. The amount field captures rupees from the user and multiplies by 100 to produce paise.

**Fields and validation:**

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Monthly in-hand income | integer (paise) | No (step is skippable) | If provided: > 0; positive integer; max ₹99,99,999 (9,999,999,900 paise) |
| Salary day | integer | No (default 25) | Integer 1–31 inclusive; default 25; days 29–31 clamped to month's last day at runtime |

**Salary day default = 25.** Rationale: most Indian corporate salaries credit between the 25th–1st of the month. 25th covers the majority without being arbitrary.

**"Lock In" button:** Disabled until income > 0 and any custom day entry is valid (salary day has a preset chip default so it's always set unless the user types an invalid custom value). Helper text explains the recurring-confirmation model.

**"Skip for now" behavior:** Set `onboardingState.salarySkipped = true` → advance to Step 6 (Split). Split is still collected even when salary was skipped — it is never bypassed.

**Back behavior:** Back arrow → goes back to How Heard (Step 4c).

**In-memory state written:**
- On Continue: `onboardingState` updated with `monthlyIncomeInPaise`, `salaryDay`, `salarySkipped = false`
- On Skip: `onboardingState` updated with `salarySkipped = true`

**Data-store writes:** None.

**Log events:**
- Log `onboarding_step_completed` with `{step: 'salary'}` on Continue
- Log `onboarding_salary_skipped` on Skip

---

### Step 6 — Split: Preset Templates + Customization

**Purpose:** Let the user choose how to divide their income. Investment and Savings percentages are set explicitly; Expense percentage is always the remainder (`100 - invest - save`). This enforces the Rich Dad philosophy: invest and save first, live on what's left. This step is NOT skippable — a split must be set before the budget engine can function, regardless of whether salary was entered. The split is always saved to the data store, even when salary was skipped (so it applies immediately when the user later confirms their first income — no re-prompt needed).

**Route:** Split screen (Step 6 of the onboarding flow)

**Stepper state:** Step 3 of 4 active (Split dot lit).

**Layout:**
```
┌──────────────────────────────────────────┐
│  [←]    Step 3 of 4                      │
│    ✓ ─── ✓ ─── ● ─── ○                  │
│  Info Salary Split Done                  │
│                                          │
│  Set your split                          │ ← .t-h2
│                                          │
│  CHOOSE A STARTING POINT                 │ ← overline
│  ┌────────────────┐ ┌────────────────┐   │
│  │ Rich Dad       │ │ Balanced       │   │ ← preset chip row
│  │ 60/30/10       │ │ 50/30/20       │   │   .chip / .chip.selected
│  └────────────────┘ └────────────────┘   │   (format: Expenses/Invest/Savings)
│  ┌────────────────┐ ┌────────────────┐   │
│  │ Beginner       │ │ Custom         │   │
│  │ 70/10/20       │ │                │   │
│  └────────────────┘ └────────────────┘   │
│                                          │
│  ┌──────────────────────────────────┐    │
│  │  [Expense ██  Invest ██  Save █]  │    │ ← split bar (inset track)
│  │                                  │    │
│  │  EXPENSES (remainder)  60 %      │    │ ← read-only, opacity 0.5
│  │  ────────────────────────────    │    │
│  │  INVESTMENTS           30 %      │    │ ← slider row (draggable)
│  │  ────────────────────────────    │    │
│  │  SAVINGS               10 %      │    │ ← slider row (draggable)
│  │                          SUM 100 │    │ ← mono sum indicator
│  └──────────────────────────────────┘    │
│                                          │
│  ⚠ 0% in any bucket — are you sure?     │ ← warning banner (if any = 0)
│                                          │
│       [ Set My Split ]                   │ ← .btn-primary, btn-block
└──────────────────────────────────────────┘
```

**Salary-skipped visual state:**

When `state.salarySkipped == true`, the Split screen renders in a modified visual state. The sliders and preset chips work identically — only the income-display layer changes.

Layout addition (inserted between the screen title and the preset chip row, above "CHOOSE A STARTING POINT"):

```
┌──────────────────────────────────────────┐
│  ╔══════════════════════════════════════╗ │
│  ║  Salary skipped — showing ₹1,00,000  ║ │  ← info banner
│  ║  as an example. You can confirm your  ║ │    §33 · hundi_design.pen
│  ║  actual income later.                 ║ │    (exact wording: build-phase designer's call;
│  ╚══════════════════════════════════════╝ │     this banner MUST exist)
└──────────────────────────────────────────┘
```

The placeholder income value is defined as a top-level constant (not on `OnboardingState` — state stays clean):

```
// Placeholder income used for visual rupee amount display on the Split screen
// when salary was skipped. ₹1,00,000 in paise.
// Visual only — never written to the data store. profile.monthly_expected_income stays at 0.
CONSTANT placeholderIncomeForVisual = 10000000   // 1,00,000 × 100 paise
```

**Rupee amount display alongside percentages:** When `state.salarySkipped == true`, each split row shows both the percentage and a rupee amount computed against `placeholderIncomeForVisual`. For example with the default 60/30/10 split:

```
EXPENSES (remainder)  60%   ₹60,000
INVESTMENTS           30%   ₹30,000
SAVINGS               10%   ₹10,000
```

The rupee amounts update live as the user drags sliders (computed as `(pct / 100) * placeholderIncomeForVisual`, displayed in `₹` format). When salary was NOT skipped, only percentages are shown (the existing behavior — no rupee amounts on screen at this stage).

**UI kit note:** The current split-setter showcase tile (`hundi_design.pen`) renders percentages only — no rupee amounts. To support the placeholder-rupee display, the production Split screen will need either:
- A `previewIncome:` parameter added to the reusable split-setter component, OR
- The rupee amount rendering done inline on the Split screen page (outside the reusable component)

Build phase must decide which approach. Flag this in the implementation handoff.

**Components:**
- Onboarding stepper (§35 · `hundi_design.pen`)
- Chip (preset buttons) — `core/components/feedback` (§23 · `hundi_design.pen`)
- Split setter — `core/components/hundi`
  - UI kit reference: split-setter showcase tile at `hundi_design.pen`
  - Default values from kit (`hundi_design.pen`): `expense = 60, invest = 30, save = 10`
  - Three-segment bar at top: Expense (red/spent) / Invest (indigo) / Save (amber), proportional widths
  - Two draggable sliders: Investments, Savings
  - Expense row: read-only, `opacity: 0.5`, no thumb — value = `100 - invest - save`
  - Sum-to-100 enforcement via clamping (`hundi_design.pen`):
    - `setInvest(v)`: if `invest + save > 100` → clamp save; then `expense = 100 - invest - save`
    - `setSave(v)`: if `invest + save > 100` → clamp invest; then `expense = 100 - invest - save`
  - Sum indicator: `'${expense + invest + save} %'` (`hundi_design.pen`) — always 100 by clamping
- Banner (warning) — `core/components/feedback` (§33 · `hundi_design.pen`) — shown only when any bucket = 0%
- Primary button

**Default split: 60-30-10 (Expenses / Investments / Savings).** Matches the founder's real system (Notion tracker reference), [`docs/overview.md`](../overview.md) lines 113–120, and the UI kit defaults at `hundi_design.pen`.

**Preset selection behavior:** Tapping a preset chip auto-fills the two slider values (Investments + Savings). The user can then drag sliders to override. Once any slider moves away from a preset's exact values, no chip is highlighted ("Custom" implicitly active but no chip selected). If the user manually enters values that match a preset, that preset chip re-highlights.

**Fields and validation:**

| Field | Type | Constraint | Error |
|-------|------|-----------|-------|
| `investmentsPct` | integer | 0–100; `investmentsPct + savingsPct <= 100` | Clamped by slider, no error message |
| `savingsPct` | integer | 0–100; `investmentsPct + savingsPct <= 100` | Clamped by slider |
| `expensesPct` | integer (derived) | `= 100 - invest - save`; always >= 0 | Enforced by clamping |

**Zero-bucket warning:** If any bucket lands on 0%, a warning banner appears below the split setter: "One bucket is 0%. You won't track [Investments/Savings/Expenses] this cycle. Is that intended?" The "Set My Split" button stays enabled — the warning is advisory, not blocking. This matches [`overview.md`](../overview.md) line 120 philosophy (not paternalistic, but informed).

**Back behavior:** Back arrow → Salary screen (Step 5). Slider values are preserved in `OnboardingState` — no reset on back.

**In-memory state written:** `onboardingState` updated with `investmentsPct`, `savingsPct`, `expensesPct`.

**Data-store writes:** None.

**Log event:** Log `onboarding_step_completed` with `{step: 'split', invest: x, save: y, expense: z}`.

---

### Step 7 — Done: Celebration + Summary

**Purpose:** Show a visual summary of what was set, write all data to the data store, redirect to `/home`. The data-store transaction fires before the celebration animation plays — if it fails, the user sees a retry banner instead of the celebration.

**Route:** Done screen (Step 7 of the onboarding flow)

**Stepper state:** Step 4 of 4 active (Done dot lit).

**Layout:**
```
┌──────────────────────────────────────────┐
│  [←] blocked (non-dismissible)           │
│    ✓ ─── ✓ ─── ✓ ─── ●                  │
│                                          │
│  ┌──────────────────────────────────┐    │
│  │  (indigo gradient card)          │    │ ← .celebration card
│  │                                  │    │   (§41 · hundi_design.pen)
│  │  You're set, {name}!             │    │ ← PJS 22px/800 white
│  │  {income} /month                 │    │ ← PJS 36px/800 white
│  │  [no income line if skipped]     │    │
│  │                                  │    │
│  │  {invest}% Invest  {save}% Save  │    │ ← 14px white 0.9 opacity
│  │  {expense}% Expenses             │    │
│  │                                  │    │
│  └──────────────────────────────────┘    │
│                                          │
│  Cycle starts: {start_date}              │ ← .t-caption (--text-secondary)
│  [omitted if salary skipped]             │
│                                          │
│       [ Open Hundi ]                     │ ← .btn-primary, btn-block
│                                          │
│  [  Edit split  ]                        │ ← .btn-ghost (back to split page)
└──────────────────────────────────────────┘
```

**Components:**
- Onboarding stepper (§35 · `hundi_design.pen`)
- Celebration card — `core/components/hundi` (§41 · `hundi_design.pen`)
  - Full indigo gradient background
  - Flat white-pill (`.celebration-btn`) and underlined-link (`.celebration-link`) buttons — neumorphic shadows are disabled inside the gradient card (per [`design-overview.md`](../design-overview.md) §CelebrationCard — Buttons section and the flat-vs-neumorphic rule at §Do / Don't table)
  - Conditionally omits income line if `salarySkipped = true`
- Spinner — `core/components/feedback` (shown during data-store write)
- Primary button ("Open Hundi")
- Ghost button ("Edit split" — navigates back to the Split screen)

**"Open Hundi" behavior:**
1. Button shows a loading state (spinner)
2. The onboarding state controller's `submit()` fires — runs the data-store transaction (see §Data-Store Write Sequence)
3. On success: the profile reactive value emits the new profile row → the onboarding route guard re-evaluates → replace-navigation → `/home`
4. On failure: loading state clears, inline error banner shown with retry option

**Replace-navigation note:** The Done screen → Home navigation uses replace-style navigation (driven by the route guard) so pressing hardware back from Home does not return to the onboarding flow. This is critical — a partially-complete user landing back in onboarding is a broken state.

**Non-dismissible:** The Done screen blocks hardware/system back entirely. "Edit split" ghost button is the only way back.

**In-memory state written:** None — all data was collected in steps 2, 4, and 5.

**Data-store writes:** Full transaction — see §Data-Store Write Sequence at Step 6.

**Log events:**
- On success: log `onboarding_completed` with `{salary_skipped: bool, salary_day: x, invest_pct: y, save_pct: z, expense_pct: w, split_saved: true, auto_split_written: !state.salarySkipped}`
- On failure: log `onboarding_db_write_failed` (error level) with the error and stack trace
- On retry: log `onboarding_retry`

---

## Salary Skip Cascade

When the user taps "Skip for now" on the Salary screen, `OnboardingState.salarySkipped` is set to `true`. The user still proceeds through Step 6 (Split) — split is always collected. This has downstream effects that the Home screen spec MUST implement:

| Condition | Effect |
|-----------|--------|
| `salarySkipped = true` | No `bucket_entries` rows written at completion |
| `app_settings` upserted | YES — always. User's chosen percentages are saved so they apply immediately when income is later confirmed. |
| `profile.monthly_expected_income = 0` | Written to the profile row regardless of skip |
| Budget ring on Home | Shows ₹0 / ₹0 with empty ring |
| Home CTA | Prominent "Confirm your first income" card/banner above the ring, primary action |
| Notification | No salary reminder scheduled (the notification scheduler checks for `salaryDay > 0` before scheduling) |

The user can set income later via the Income entry flow (separate spec). When they confirm their first income entry, the bucket data-access `addAutoSplit()` operation reads `app_settings.active split` and writes the 4 entries automatically — the Home screen spec MUST NOT re-prompt for a split. Once they confirm income, the budget reactive value rebuilds with the actual amount and the saved split percentages.

---

## OnboardingState Model

Lives in the onboarding feature module's state file (conceptual `features/onboarding/state`). Plain immutable value object — no code generation. Uses a manual copy-with-overrides since the project uses hand-written reactive state holders (see [`01-phase1-architecture.md`](./01-phase1-architecture.md) §5).

**`placeholderIncomeForVisual` constant:** This is a top-level constant in the same module, NOT a field on `OnboardingState`. State itself stays clean — it only tracks what the user actually entered. The placeholder exists purely in the presentation layer (Split screen uses it to render rupee amounts when `state.salarySkipped == true`).

```
// ₹1,00,000 in paise — visual base for rupee amounts on the Split screen
// when salary was skipped. Never stored; profile.monthly_expected_income stays 0.
CONSTANT placeholderIncomeForVisual = 10000000
```

```
// Immutable in-memory state for the entire onboarding flow.
// Nothing is written to the data store until submit() is called on the Done screen.
// If the user kills the app mid-onboarding, this state is lost — that is correct.
// Restart always goes back to Personal Info per the onboarding route guard.

STRUCT OnboardingState:

  // --- Personal Info ---
  name        : string   = ''       // collected on Step 2
  age         : integer? = null     // null until the user enters a value
  workProfile : string?  = null
  howHeard    : string?  = null

  // --- Salary ---
  monthlyIncomeInPaise : integer = 0
  salaryDay            : integer = 25     // 1–31; default 25 (most common Indian salary date); days 29–31 clamped to month's last day at runtime
  salarySkipped        : boolean = false  // true if user tapped "Skip for now"
                                          //   → no bucket_entries rows are written at completion;
                                          //     only app_settings.active split is upserted with
                                          //     the user's chosen split

  // --- Split ---
  investmentsPct : integer = 30    // default 30 — matches Rich Dad preset
  savingsPct     : integer = 10    // default 10 — matches Rich Dad preset
  // expensesPct is derived — no field stored; compute as needed

  // --- Submission ---
  isSubmitting : boolean = false
  submitError  : string? = null    // null = no error; non-null = show retry banner

  // Derived — not stored, always computed from the two writable fields.
  // Matches the UI kit split-setter default: expense = 60 (hundi_design.pen).
  DERIVED expensesPct = 100 - investmentsPct - savingsPct

  // copyWith — returns a new OnboardingState with the given fields overridden,
  // every other field carried over unchanged. (Immutable update pattern.)
  FUNCTION copyWith(<any subset of the fields above>) -> OnboardingState
```

---

## Onboarding State Controller

Lives in the onboarding feature module's state file (conceptual `features/onboarding/state`).

The onboarding state controller is a reactive state holder over an `OnboardingState`. UI components call setters for each collected field; `submit()` is called on the Done screen. The profile data-access layer is injected via the constructor (from the shared `core/profile` module).

```
// Reactive state holder for the complete onboarding flow.
// Components call setters for each collected field; submit() is called on the Done screen.
// The profile data-access layer is injected (from core/profile).

CONTROLLER OnboardingController(profileRepository, dataStore):
    state = OnboardingState()              // initial empty state
    // profileRepository : the profile data-access layer (core/profile)
    // dataStore         : the local data store handle (core/data-store)

  // --- Personal Info setters ---

  FUNCTION setName(value):
    state = state.copyWith(name = trim(value))

  FUNCTION setAge(value):
    // Validates 12–99; caller should also validate before calling this.
    ASSERT 12 <= value <= 99
    state = state.copyWith(age = value)

  FUNCTION setWorkProfile(value):
    state = state.copyWith(workProfile = value)

  FUNCTION setHowHeard(value):
    state = state.copyWith(howHeard = value)

  // --- Salary setters ---

  FUNCTION setMonthlyIncome(paise):
    // Caller converts ₹ text input → paise (multiply by 100). Validates > 0.
    state = state.copyWith(monthlyIncomeInPaise = paise, salarySkipped = false)

  FUNCTION setSalaryDay(day):
    ASSERT 1 <= day <= 31
    state = state.copyWith(salaryDay = day)

  FUNCTION skipSalary():
    // User tapped "Skip for now". Income stays 0; no income/allocation entries
    // will be written at completion.
    state = state.copyWith(salarySkipped = true)

  // --- Split setter ---

  FUNCTION setSplit(investmentsPct, savingsPct):
    // The split-setter component clamps values before calling this.
    // expensesPct = 100 - invest - save (derived in OnboardingState).
    // Callable even when state.salarySkipped == true — split is always collected
    // so it can be saved to the data store and applied when the user later confirms income.
    ASSERT investmentsPct + savingsPct <= 100
    state = state.copyWith(investmentsPct = investmentsPct, savingsPct = savingsPct)

  // --- Submission ---

  // Runs the full data-store transaction. Called when the user taps "Open Hundi".
  // On success: the profile reactive value re-emits via the data-store change stream,
  //             and the route guard redirects to /home.
  // On failure: sets submitError so the Done screen shows a retry banner.
  FUNCTION submit():
    IF state.isSubmitting: RETURN          // guard against double-tap

    // Required-field guard — name + age must be present/valid before any write.
    // This is an invalid in-memory state case (e.g. app restarted while sitting
    // on Done, clearing in-memory state), NOT a DB failure — show a friendly
    // message and return without running the transaction or logging an error.
    IF NOT nameValid OR NOT ageValid:
      state = state.copyWith(
        isSubmitting = false,
        submitError  = 'Please complete your profile to continue.',
      )
      RETURN

    state = state.copyWith(isSubmitting = true, submitError = null)

    TRY:
      runOnboardingTransaction()
      // No explicit navigation here — the profile reactive value emits the new row,
      // the route guard reacts and pushes /home automatically.
    CATCH error, stackTrace:
      LOG onboarding_db_write_failed (error level) with error, stackTrace
      state = state.copyWith(
        isSubmitting = false,
        submitError  = 'Could not save your profile. Tap to try again.',
      )

  FUNCTION runOnboardingTransaction():
    // See §Data-Store Write Sequence for the full transaction pseudocode.
    dataStore.transaction(...)
```

The controller is exposed as a reactive value the UI observes. Its dependencies are resolved from the reactive graph: the profile data-access layer (a reactive value over `core/profile`) and the local data-store handle (a reactive value over `core/data-store`).

---

## State & Data Wiring

Matches [`01-phase1-architecture.md`](./01-phase1-architecture.md) §5 (state-holder hierarchy and module locations).

```
Onboarding state controller                  features/onboarding/state
   │  writes via the profile data-access     core/profile
   │  upserts split via the app-settings     core/data-store (app_settings access)
   │    data-access
   │  writes 4 bucket entries via            core/data (bucket data-access)
   │    addAutoSplit()                         — only if state.salarySkipped == false
   │
   ▼
Profile data-access: upsertProfile()         core/data-store (profile access)
   │
   ▼
Profile reactive value (observable stream)   core/profile
   │  watches the profile data-access change stream
   │
   ▼
Onboarding route guard (router layer)        core/router
   │  reads the current profile value synchronously
   │  profile.onboardingCompleted == true → redirect to Routes.home
   ▼
/home
```

**Cross-feature import rule:** The onboarding state controller lives in `features/onboarding`. It writes to the data store via the profile data-access layer in `core/profile` and the data-access layer in `core/data-store`. It does not import from any other feature module. This is correct per the cross-feature import rule in [`01-phase1-architecture.md`](./01-phase1-architecture.md) §5.

---

## Preset Split Templates

Sourced from [`docs/overview.md`](../overview.md) lines 113–119 (Preset Templates table). Displayed as chips on the Split screen.

| Template Name | Expenses % | Investments % | Savings % | Description |
|--------------|-----------|--------------|-----------|-------------|
| Rich Dad | 60 | 30 | 10 | The founder's system — aggressive investing, lean spending |
| Balanced | 50 | 30 | 20 | Higher savings priority; good for emergency fund building |
| Beginner | 70 | 10 | 20 | High expense phase: new city, early career, rent pressure |
| Custom | — | — | — | No preset; user drags sliders to any valid combination |

**Default selection:** Rich Dad (60/30/10) is pre-selected when the Split screen first renders. Matches [`overview.md`](../overview.md) default, the founder's real Notion tracker system, and the UI kit's split-setter defaults at `hundi_design.pen` (`expense = 60, invest = 30, save = 10`).

**Chip rendering:**
- Selected preset: `.chip.selected` (indigo gradient fill, white text)
- Unselected preset: `.chip` (raised neumorphic, `--text-primary`)
- "Custom" chip: never highlighted (no fixed values to match against)
- When sliders are dragged away from a preset's exact values: all chips deselect

---

## Validation Rules Catalog

| Field | Min | Max | Required | Keyboard | Error Message |
|-------|-----|-----|----------|----------|---------------|
| Name | 1 char (after trim) | 64 chars | Yes | Text | "Name is required" |
| Age | 12 | 99 | Yes | Number | "Please enter a valid age (12–99)" |
| Work profile | — | — | No | Dropdown | — |
| How heard | — | — | No | Dropdown | — |
| Monthly income (paise) | 1 (₹0.01) | 9,999,999,900 (₹99,99,999) | No (step skippable) | Number | "Please enter your monthly income" |
| Salary day | 1 | 31 | No (default 25) | Chips + free-form field | — (UI rejects out-of-range input; store CHECK is final guard; days 29–31 clamped to the month's last day at runtime by the core date-utilities layer) |
| `investmentsPct` | 0 | 100 − `savingsPct` | Yes (default 30) | Slider | — (clamped by slider) |
| `savingsPct` | 0 | 100 − `investmentsPct` | Yes (default 10) | Slider | — (clamped by slider) |
| `expensesPct` (derived) | 0 | 100 | N/A | N/A | — (enforced by derivation) |

**Data-store-level constraints (from [`02-data-model.md`](./02-data-model.md) §Invariants):**
- `profile.salary_day IS NULL OR BETWEEN 1 AND 31` — store-level CHECK on `profile` (days 29–31 clamped to the month's last day at runtime by the core date-utilities layer)
- `app_settings.expenses_pct + investments_pct + savings_pct = 100` — store-level CHECK on `app_settings` (app validates before write; the store is the final guard)
- `app_settings` pct values each `>= 0` — store-level CHECK on `app_settings`
- `bucket_entries.amount_paise != 0` — store-level CHECK; auto-split entry amounts are always positive
- `transaction_group_id` group always has exactly 4 entries — enforced at the app layer by the bucket data-access `addAutoSplit()` operation writing all 4 atomically

The app-layer validation listed above is defense-in-depth — the store-level constraints are the final guard.

**Error display pattern:** Inline text in `--danger` color, 12px, positioned directly below the offending field with 6px gap and left alignment. Only shown after the user has tapped "Continue" once (not on keystroke).

---

## Navigation Rules

| From | Event | To | Notes |
|------|-------|----|-------|
| Intro 1 | "Next" | Intro 2 | advance |
| Intro 1 | Back arrow | (blocked) | First screen; onboarding is non-dismissible |
| Intro 2 | "Next" | Intro 3 | advance |
| Intro 2 | Back arrow | Intro 1 | go back |
| Intro 3 | "Next" | Personal Info (Name+Age) | advance into data collection |
| Intro 3 | Back arrow | Intro 2 | go back |
| Personal Info (Name+Age) | "Next" (valid) | Work Profile | advance |
| Personal Info (Name+Age) | Back arrow | (blocked) | First data screen; non-dismissible |
| Work Profile | "Next" | How Heard | advance |
| Work Profile | "Back" | Personal Info (Name+Age) | go back |
| How Heard | "Submit" | Salary | advance to Salary (Info step complete) |
| How Heard | "Back" | Work Profile | go back |
| Salary | "Lock In" (valid) | Split | advance |
| Salary | "Skip for now" | Split | advance + `skipSalary()` — Split shows ₹1,00,000 placeholder banner |
| Salary | Back arrow | How Heard | go back |
| Split | "Set My Split" | Done | advance |
| Split | Back arrow | Salary | go back |
| Done | "Open Hundi" → success | Home | Via the route guard after profile value emits |
| Done | "Edit split" | Split | go back to Split screen |
| Done | Hardware back | (blocked) | Done screen is non-dismissible |
| Any screen | App killed | Intro 1 on relaunch | No step persistence; the onboarding route guard always restarts at the first intro screen |

**Navigation note:** Navigation is button-driven only — no swipe gestures between steps. Accidental swipe mid-onboarding would expose a partially filled step.

**Salary skip forward path note:** "Skip for now" and "Lock In" both advance to Split from the Salary screen. The only difference is whether `skipSalary()` was called on the controller. The Split screen reads `state.salarySkipped` to decide whether to show the ₹1,00,000 placeholder banner and rupee amounts — it does not change its core slider behavior. The split values themselves are written independently of the skip flag.

---

## Data-Store Write Sequence at Step 6

Fires inside the onboarding state controller's `runOnboardingTransaction()` when the user taps "Open Hundi". All inserts run in a single data-store transaction — atomic, all-or-nothing.

**Data-store init precondition:** Per [`01-phase1-architecture.md`](./01-phase1-architecture.md) §3, data-store initialization is the first async operation at startup, completing before any route is shown. By the time this transaction runs, the data store is fully initialized.

**Salary skip condition:** If `state.salarySkipped == true`, the bucket data-access `addAutoSplit()` call is skipped — no `bucket_entries` rows are written. `app_settings` is ALWAYS upserted — the user made a real split decision that must be honored. When the user later confirms their first income via the Home income flow, `addAutoSplit()` reads `app_settings` at that moment and writes the 4 entries — no re-prompt needed.

```
FUNCTION runOnboardingTransaction():
  today = currentDateTime()

  TRANSACTION (atomic, all-or-nothing):

    // ── Step 1: UPSERT app_settings (id=1) — ALWAYS, even when salary skipped ──
    //
    // The user's chosen split is persisted here. This is a singleton upsert —
    // the row was pre-seeded with 60-30-10 defaults at data-store creation.
    // Onboarding overwrites it with the user's actual choice.
    //
    // When the user later changes their split via Settings, the settings controller
    // also upserts this same row.
    //
    // Columns written (02-data-model.md §app_settings):
    //   expenses_pct    = state.expensesPct
    //   investments_pct = state.investmentsPct
    //   savings_pct     = state.savingsPct
    //   updated_at      = today
    //
    // Store CHECK: expenses_pct + investments_pct + savings_pct = 100
    // App validates sum = 100 before this write; the store is the final guard.
    appSettings.upsert(
      id              = 1,
      expensesPct     = state.expensesPct,
      investmentsPct  = state.investmentsPct,
      savingsPct      = state.savingsPct,
      updatedAt       = today,
    )

    // ── Step 2: Write initial auto-split entries (only if salary was NOT skipped) ──
    //
    // No real income confirmed → no bucket_entries rows at this point.
    // When the user confirms their first income later, addAutoSplit()
    // reads app_settings at that moment and writes the 4 entries.
    //
    // Rounding rule (02-data-model.md §BucketRepository):
    //   expense    = income × expensesPct / 100    (rounded down)
    //   investment = income × investmentsPct / 100 (rounded down)
    //   savings    = income − expense − investment  (absorbs remainder)
    // This guarantees the 4 entries always sum to exactly incomeAmountPaise.
    //
    // All 4 entries share a single transaction_group_id (a generated unique id) (ADR-015).
    // bucket_type: income (+), expense (+), investment (+), savings (+) — all kind=allocation.
    IF NOT state.salarySkipped:
      bucketData.addAutoSplit(
        incomeAmountPaise   = state.monthlyIncomeInPaise,
        transactionGroupId  = newUniqueId(),
        date                = today,
        description         = 'Opening salary',   // build-phase call on exact wording
        incomeSourceType    = 'salary',
        expensesPct         = state.expensesPct,
        investmentsPct      = state.investmentsPct,
        savingsPct          = state.savingsPct,
      )

    // ── Step 3: INSERT profile (singleton, id=1) ─────────────────────────
    //
    // Written last so the route guard does not re-evaluate until app_settings
    // (and bucket_entries if applicable) are already committed.
    // The profile reactive value watches the profile data-access change stream —
    // it will only emit once the profile row is committed to the store.
    //
    // Columns written (02-data-model.md §profile):
    //   name                    = state.name
    //   age                     = state.age            (required; assert non-null)
    //   work_profile            = state.workProfile    (nullable)
    //   how_heard               = state.howHeard       (nullable)
    //   currency_code           = 'INR'
    //   monthly_expected_income = state.monthlyIncomeInPaise (0 if skipped)
    //   salary_day              = state.salaryDay      (25 if skipped, still recorded)
    //   onboarding_completed    = true
    //   created_at / updated_at = today
    //
    // Store CHECK: id = 1, salary_day IS NULL OR BETWEEN 1 AND 31
    profile.upsert(
      // Required columns (non-nullable, no default) take raw values.
      name                  = state.name,
      createdAt             = today,
      updatedAt             = today,
      // Optional columns (nullable or with a default) take a wrapped/explicit value.
      age                   = state.age,            // asserted non-null at submit()
      workProfile           = state.workProfile,
      howHeard              = state.howHeard,
      currencyCode          = 'INR',
      monthlyExpectedIncome = state.monthlyIncomeInPaise,
      salaryDay             = state.salaryDay,
      onboardingCompleted   = true,
    )

    // ── No seed calls needed ──────────────────────────────────────────────
    //
    // app_settings (id=1) was already seeded at data-store creation.
    // Categories, payment methods, etc. live in core/constants as
    // compile-time constants — no INSERT statements needed.
    // Reference: 02-data-model.md §Seed Data

  END TRANSACTION

  LOG onboarding_completed with {
    salary_skipped     : state.salarySkipped,
    salary_day         : state.salaryDay,
    invest_pct         : state.investmentsPct,
    save_pct           : state.savingsPct,
    expense_pct        : state.expensesPct,
    split_saved        : true,                    // always true — app_settings always upserted
    auto_split_written : NOT state.salarySkipped, // true when addAutoSplit() ran; false when salary was skipped
  }
```

**Transaction ordering rationale:** `profile` is inserted last. The profile reactive value watches the profile data-access change stream — it will only emit once the profile row is committed to the store. Inserting profile last guarantees that when the route guard re-evaluates, `app_settings` is already upserted (always), and `bucket_entries` rows (if salary was not skipped) are also present. This prevents a race where the budget value or a bucket-balance value tries to read the active split or balance before those writes exist.

**`addAutoSplit()` — the atomic 4-entry write:**

The bucket data-access layer lives at the conceptual `core/data` module. The full operation signature and rounding contract are specified in [`docs/planning/02-data-model.md`](./02-data-model.md) §BucketRepository. The 4 entries written are:
- `bucket_type = income`, `kind = allocation`, `amount_paise = incomeAmountPaise` (positive)
- `bucket_type = expense`, `kind = allocation`, `amount_paise = floor(income × expensesPct / 100)` (positive)
- `bucket_type = investment`, `kind = allocation`, `amount_paise = floor(income × investmentsPct / 100)` (positive)
- `bucket_type = savings`, `kind = allocation`, `amount_paise = income − expense − investment` (positive; absorbs rounding remainder)

All 4 share one `transaction_group_id` (a generated unique id). The wrapping data-store transaction ensures all 4 are written or none are (atomicity).

---

## Error Cases

| Error | Layer | User-Facing Behavior |
|-------|-------|---------------------|
| Name empty or whitespace-only | App (controller validation) | Inline error below Name field: "Name is required" |
| Age outside 12–99 | App (controller validation) | Inline error below Age field: "Please enter a valid age (12–99)" |
| Income = 0 on "Continue" (not Skip) | App (controller validation) | Inline error below Amount field: "Please enter your monthly income" |
| Salary day outside 1–31 | App (UI rejects out-of-range keystrokes) | Impossible via UI; store-level CHECK as final guard |
| `invest + save > 100` | App (split-setter clamping) | Impossible via UI; slider clamps before calling `setSplit()` |
| Store CHECK violation (sum ≠ 100) | Data store | Transaction rolls back; `submit()` catches the exception → shows retry banner |
| Data-store transaction failure (disk full, store locked) | App | Loading state clears; inline error banner: "Could not save your profile. Tap to try again." + retry button re-invokes `submit()` |
| `age` null or missing when `submit()` called (e.g. app killed on Done screen and relaunched — in-memory state is reset but route lands on Done) | App — required-field guard in `submit()` | Shows a friendly inline banner: "Please complete your profile to continue." No transaction runs, no error logged. User taps back and re-enters Personal Info. |

---

## Module Layout — Onboarding Feature

Organized feature-first: the onboarding feature owns its screens, components, and state. Shared elements (stepper, buttons, inputs, banners) live in the `core` layer and are reused here.

```
features/onboarding/
├── screens/
│   ├── intro_1                  # Step 1 — Pain intro screen
│   ├── intro_2                  # Step 2 — Percentage Split intro screen
│   ├── intro_3                  # Step 3 — No Pressure intro screen
│   ├── personal_info            # Step 4a — Name + Age
│   ├── work_profile             # Step 4b — Work Profile
│   ├── how_heard                # Step 4c — How Heard
│   ├── salary                   # Step 5 — Salary + Salary Day
│   ├── split                    # Step 6 — Split preset + customization
│   └── done                     # Step 7 — Celebration + data-store write
├── components/
│   ├── onboarding_shell         # Full-bleed wrapper for intro screens (no stepper)
│   ├── onboarding_step_wrapper  # Shared padding + safe-area wrapper for data steps
│   └── onboarding_illustrations # Intro slide illustrations
└── state/
    └── onboarding_state         # OnboardingState + onboarding controller + reactive value
```

Intro screens (Steps 1–3) use a full-bleed shell component with no main stepper. Data screens (Personal Info through Done, Steps 4–7) use the step wrapper component with the main 4-dot stepper.

---

## Analytics / Logging Events

All events use the app logger at info level. No network, no analytics SDK. PII is never logged (name, age are not included in any event payload).

| Event Name | When Fired | Data |
|-----------|-----------|------|
| `onboarding_started` | First render of Personal Info screen | `{}` |
| `onboarding_step_completed` | User taps Continue from Personal Info | `{'step': 'personal_info'}` |
| `onboarding_intro_skipped` | User taps "Skip" from any intro screen | `{'from_screen': 1 \| 2 \| 3}` |
| `onboarding_step_completed` | User taps Continue from Salary | `{'step': 'salary'}` |
| `onboarding_salary_skipped` | User taps "Skip for now" from Salary | `{}` |
| `onboarding_step_completed` | User taps "Set My Split" from Split | `{'step': 'split', 'invest': x, 'save': y, 'expense': z}` |
| `onboarding_edit_split` | User taps "Edit split" from Done | `{}` |
| `onboarding_completed` | Data-store transaction commits successfully | `{'salary_skipped': bool, 'salary_day': x, 'invest_pct': y, 'save_pct': z, 'expense_pct': w, 'split_saved': true, 'auto_split_written': bool}` |
| `onboarding_retry` | User taps retry after a submission failure | `{}` |
| `onboarding_db_write_failed` | Data-store transaction throws — error level | `error:`, `stackTrace:` |

---

## Open Questions

1. **Personal Info ordering — RESOLVED.** Decided: intro screens come FIRST (intro1 → intro2 → intro3 → Personal Info). The A/B test concern (drop-off on cold-ask Personal Info) was addressed by leading with the product story first so users understand the context before being asked for their name and age. No feature flag needed — the order is locked.

2. **`placeholderIncomeForVisual` locale-awareness (Phase 3).** The placeholder amount is hardcoded at ₹1,00,000 (one lakh). This is a natural, round, relatable number for Indian users. If Hundi expands to other locales in Phase 3 (e.g., USD users where $100,000 is appropriate vs. $1,000 for a more grounded example), the constant may need to become locale-sensitive. For now it is hardcoded. Flag this when locale/currency support is scoped.

---

## Related Docs

| Document | Relevance |
|----------|-----------|
| [`docs/overview.md`](../overview.md) | Onboarding flow (lines 133–141), percentage split philosophy (lines 95–130), preset templates (lines 113–119), platform rules (lines 609–621) |
| [`docs/design-overview.md`](../design-overview.md) | Stepper spec (§Stepper), split-setter spec (§Hundi-Specific Components), CelebrationCard spec, text-field/amount-field specs (§Inputs), button variants (§Buttons), chip variants (§Chips) |
| [`docs/planning/01-phase1-architecture.md`](./01-phase1-architecture.md) | Router graph + onboarding gate (§1–4), reactive-state conventions (§5), module layout (§7), logging (§9) |
| [`docs/planning/02-data-model.md`](./02-data-model.md) | `profile` entity (§1. `profile`), `app_settings` entity (§2. `app_settings`), `bucket_entries` entity (§3. `bucket_entries`), bucket data-access (§BucketRepository), seed data (§Seed Data), invariants (§Invariants & Constraints) |
| [`docs/notion-tracker-reference.md`](../notion-tracker-reference.md) | Founder's original 60/10/30 split — informs Rich Dad preset default and rationale |
| [`design/hundi_design.pen`](../../design/hundi_design.pen) | §32 Text fields, §35 Stepper, §37 Split setter, §38 Confirm popup, §41 Celebration, §23 Chips, §33 Banners |
