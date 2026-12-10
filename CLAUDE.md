# Hundi — Personal Finance Manager

## Project Summary

Hundi is a manual-first Android personal finance manager built with **React Native (Expo)**. Users declare their monthly income, split it by percentage into Expenses, Savings, and Investments, and track every entry against those buckets. No bank linking, no UPI integration — the user is always in full control.

**Platform:** Android-first (React Native + Expo), offline-first, local storage. iOS possible later.
**Active codebase:** `hundi-reactnative/`. **All development happens here — it is the only codebase.**
**History:** Hundi was originally prototyped in Flutter (formerly `frontend/`); that code has been removed (recoverable from git history if ever needed). Always verify components/tokens against `hundi-reactnative/src/`.
**Play Store Title:** Hundi — Personal Finance Manager

---

## Documentation

This project's documentation lives under `docs/`. Key documents:

- **`docs/overview.md`** — Complete project overview: what Hundi is, the origin story, user philosophy, the percentage split system, how each section works (Income, Expenses, Savings, Investments), confirmation flow, rollover feature, piggy bank, notifications, analytics, data strategy, monetization, and feature phases. **Read this first before building anything.**
- **`docs/tech-overview.md`** — Complete technical overview: tech stack, folder structure, data model, notification architecture, reactive state chain, auth model, sync strategy, ADRs, and deployment plan. The doc is written framework-agnostic; the **active stack is the React Native one in the Tech Stack table below**. **Read this before writing any code.**
- **`docs/design-overview.md`** — Complete design specification: visual identity, color system (light + dark), typography (Plus Jakarta Sans + Inter), neumorphic shadow system, spacing scale, component specs, and theme mapping. **Read this before building any UI.**
- **`docs/planning/`** — Feature specs and implementation plans (before coding starts)
- **`docs/feature_flow/`** — How implemented features work end-to-end (after coding)
  - **`docs/feature_flow/neumorphism-system.md`** — How the neumorphic UI system works (raised vs inset, shadow stacking). Written for the original Flutter implementation (`NeuShadows`/`NeuInsetContainer`/`drawDRRect`); in **React Native the equivalent is the `Surface` component** (native `boxShadow`, `elevation="raised|inset…"`). Read for the *concept*; the RN mechanics live in `hundi-reactnative/src/components/Surface.tsx`.
- **`docs/issues/`** — Active bugs and investigations
- **`docs/resolved/`** — Fixed issues with resolution details
- **`docs/deployment/`** — Deployment and Play Store publishing guides
- **`docs/debug/`** — Debugging guides and runbooks

- **`docs/build-tracker.md`** — Whole-app build state + flaw tracker: RESUME HERE orientation, screen inventory with .pen frame mapping, navigation graph (all ❌ broken/missing edges), data layer reference, and a running severity-rated flaw list. **Read this at the start of any coding session** to restore full context fast and avoid re-investigating known issues.

When in doubt about how Hundi works — rules, philosophy, flows, edge cases — start with `docs/overview.md`. When in doubt about how it's built — architecture, DB schema, patterns, TBD decisions — start with `docs/tech-overview.md`. When picking up a coding session and need to know what's built, what's wired, and what's broken — start with `docs/build-tracker.md`.

---

## Working on the Pencil design file

**Anything that touches `design/hundi_design.pen` — reading, editing, building components, fixing layouts — REQUIRES reading `design/CLAUDE.md` first.** That file captures:

- Pencil renderer gotchas (silent inner→outer shadow rewrites, `[vertical, horizontal]` padding order, flex default = none, no auto-wrap, etc.)
- Variable / token vocabulary (`$bg-light`, `$accent`, `$light-*` palette tokens, etc.)
- `icon_font` type usage for Material Symbols Rounded icons
- The two hard rules: **always use variables (never raw hex)** and **reuse components (never redraw)**
- MCP tool usage patterns (`batch_design`, `batch_get`, `snapshot_layout`, `get_screenshot`)
- Kit ↔ code parity contract (the `.pen` mirrors `hundi-reactnative/src/`)

Skipping `design/CLAUDE.md` and going straight to MCP calls is how regressions creep in — silent escape bugs, missing layouts, hardcoded hex that won't theme-flip. Read it first.

---

## Core Rules (read before coding)

1. **Confirm everything** — nothing auto-logs. Every income, expense, investment, and piggy bank credit requires explicit user confirmation via popup.
2. **Income fills buckets atomically** — confirming income writes 4 entries simultaneously (Income + 3 split-receiving buckets). The Expense bucket can go negative before income arrives — the app allows it and resolves correctly after confirmation.
3. **Percentages must sum to 100%** — the split UI must enforce this at all times.
4. **No rollover toggle** — there is no rollover feature. Surplus in the Expense bucket persists naturally (Hundi is always cumulative). The Leftover Redistribute popup at cycle-end lets the user intentionally move surplus to Savings/Investment.
5. **Piggy Bank is a sub-bucket of Expense** — filled FROM the Expense bucket (via Top Up or a recurring contribution — NEVER from the salary split; income splits into exactly 3 buckets), through paired ±transfer rows (amber, both directions). It is NOT a fourth split category. Like every transfer, funding a piggy **LOWERS** the Expense bucket's Allocated and redeeming/withdrawing **RESTORES** it — there is no piggy exclusion (every `kind='transfer'` row re-plans its bucket's Allocated, uniformly). The "Σ Allocated = total income" invariant still holds because a piggy's balance belongs to its parent: **Expense section = Expense bucket + its piggy sub-buckets**, so Σ Allocated across (Expense-section, Investment, Savings) = total income confirmed.
6. **No bank linking, ever** — Hundi is manual-first by design.
7. **UI language only** — interactions are buttons, fields, popups, toggles. Never describe them as conversations or AI chat.

---

## Tech Stack

Active stack — the React Native app in `hundi-reactnative/`:

| Component | Choice |
|-----------|--------|
| Framework | React Native 0.85 + **Expo SDK 56** (Android-first, iOS possible later) |
| Routing | `expo-router` (file-based, `src/app/`) |
| Language | TypeScript (`@/*` → `./src/*` path alias) |
| Animation | `react-native-reanimated` 4 + `react-native-worklets` + `react-native-gesture-handler` |
| Graphics / charts | `react-native-svg` (progress rings, custom shapes); `expo-linear-gradient` + `@react-native-masked-view` (gradient text) |
| Fonts | `@expo-google-fonts/*` — Plus Jakarta Sans, Inter, Roboto Mono, Material Symbols Rounded |
| Local DB | **Not yet chosen (TBD)** — likely `expo-sqlite` or a small persisted store |
| State Management | **Not yet chosen (TBD)** — currently plain React state; pick a store (e.g. Zustand/Jotai) when shared state appears |
| Notifications | **TBD** — `expo-notifications` (local scheduled) when the feature lands |
| Auth (Phase 2) | TBD — JWT + secure storage (`expo-secure-store`) |
| Backend (Phase 2) | FastAPI (Python) + MongoDB (motor async driver) |

> **TBD rows are genuinely unchosen** — don't assume a library is in place. Confirm with the user before adding a state-management or persistence dependency (each native dep needs a dev-client rebuild).

---

## Theme & Design Tokens — Shared Only

Every visual value in the app must come from the centralized theme under `hundi-reactnative/src/theme/` (imported as `@/theme`). Raw literals are banned everywhere else.

| Token type | Source of truth | How to read it |
|------------|-----------------|----------------|
| **Color (theme-flipping)** | `useTheme()` → `ThemeColors` (`src/theme/colors.ts`, `useTheme.ts`) | Named **hues**: `theme.red`, `theme.indigo`, `theme.amber`, `theme.emerald`, `theme.blue` (shift per mode for contrast). Brand: `theme.accent`, `theme.accentSoft`. Surfaces/text: `theme.background`, `theme.surface`, `theme.textPrimary/Secondary/Muted`, `theme.border`, `theme.borderSoft`. |
| **Color (constant gradients)** | `src/theme/colors.ts` | `brandGradients.{red,indigo,amber,emerald}` (`[top,bottom]`), `accentGradient`, `brandGlow` — constant across light/dark. |
| **Shadow / elevation** | the **`Surface`** component (`src/components/Surface.tsx`), backed by `src/theme/shadows.ts` | `<Surface elevation="raised\|raisedSm\|raisedLg\|raisedXl\|insetSm\|insetMd…">` — native `boxShadow`. Don't hand-roll shadows. |
| **Typography** | `typography.<name>` (`src/theme/typography.ts`) | Named kit styles mirroring the `.pen` TypeStyles 1:1: `display`, `h1`–`h4`, `bodyLg`, `body`, `label`, `caption`, `labelSm`, `overline`, `mono` (Roboto Mono), `meta`, `micro`, `number`. Apply as `style={[typography.h2, { color: theme.textPrimary }]}`. |
| **Spacing** | `spacing.s1..s9` (`src/theme/spacing.ts`) | 4 px-based scale. |
| **Radius** | `radius.xs/sm/md/lg/xl/pill` (`src/theme/radius.ts`) | |
| **Motion** | `motion.*` (`src/theme/motion.ts`) + Reanimated | durations + easing curves |

> **Colors are hue-named, not use-case-named.** As of the 2026-06 rename, there is **no** `spent`/`saved`/`invested`/`income` or `success`/`danger`/`warning`/`info` token — those map to `red`/`indigo`/`amber`/`emerald`/`blue`. Only `accent`/`accentSoft` stay semantic (brand identity). Two-tier: hue primitives + `accent` alias. Never reintroduce the old role names.

### Hard rules

1. **No raw hex.** `'#...'` literals are forbidden outside `src/theme/`. Read colors via `useTheme()` (`theme.*`) or `brandGradients.*`. The only exceptions are true neutrals where no token exists (prefer a token).
2. **No raw inline `TextStyle`, and never fabricate `fontSize`/`letterSpacing`.** Feature/component code applies a NAMED style via `typography.<name>` — e.g. `typography.h2`, `typography.overline` — usually `style={[typography.h2, { color: theme.x }]}`. NEVER spread a style and override `fontSize` to make a new size: pick the named style that fits, or **add a new named style** to `typography.ts` and mirror it to the `.pen` TypeStyles. The named styles ARE the type scale.
3. **No raw font-family strings / `useFonts` in feature code.** Fonts live in `src/theme/fonts.ts` + `typography.ts`.
4. **No raw pixel paddings/radii.** Use `spacing.*` and `radius.*`. Magic numbers betray the spec.
5. **Need a new token?** Add it to the appropriate `src/theme/` file. Never inline. Then mirror the addition to the Pencil `.pen` variables (see `design/CLAUDE.md`).
6. **Reuse-first — mirror the `.pen`'s component model.** The `.pen` is authored entirely from reusable refs; RN mirrors that. Before hand-writing ANY `View`/`Text`/divider/shadow, reach for the existing shared component in `src/components/` (`Surface`, `Card`, `Button`, `IconButton`, `Fab`, `FabMenu`, `ListItem`, `Divider`, `ProgressBar`/`ProgressRing`, `Banner`, `Icon`, `Logo`, `GradientText`) and a `typography.*` style. Bespoke is the exception. If a `.pen` ref has no RN equivalent and it'll recur, **extract a new shared component** (or add a small prop) rather than inlining — and the UI kit (`src/app/kit.tsx`) must dogfood its own shared components, never re-implement them.

### Why this matters

The light/dark switch only works if every color goes through `useTheme()` (driven by `useColorScheme()`). A raw `'#6B6E82'` is frozen — it stays grey when the app flips mode. The Pencil design file uses the same token names (`$accent`, `$divider`, the hue primitives, etc.), so any new RN token must be added to the `.pen` variables block too — otherwise design and code drift.

---

## Project Agents

This project has local Claude Code subagents at `.claude/agents/`. Each is self-refining and carries its session learnings. **Always invoke the matching agent** for the task — do not do this work in the main thread.

### Decision table — which agent for which task

| If the task is… | Use this agent | Why |
|---|---|---|
| **React Native / Expo work — anything that edits `.tsx`/`.ts` in `hundi-reactnative/`** (components, screens, theme, state, routing) | **`hundi-rn-dev`** | The only app. Knows the `@/theme` token system, the neumorphic `Surface` approach, `.pen`→component mapping, RN gotchas (inset shadows, per-weight fonts, native deps), and the kit-parity contract. |
| Building or modifying the UI kit inside `design/hundi_design.pen` (the `r5iujT` frame and its sections — components, TypeStyles, variables, showcase tiles) | **`pencil-uikit-builder`** | Knows the kit's component-per-finished-element philosophy, naming convention, and how to add new reusables / variables safely. |
| Designing a **product screen** inside `design/hundi_design.pen` using kit refs and existing tokens — top-level frames at document root that compose the kit | **`pencil-screen-designer`** | Knows the Header/Body/Footer layout pattern, the closest-match TypeStyle table, and treats the kit as read-only. |

### Hard rule — never cross the line

- `pencil-screen-designer` **never modifies the kit** — no new components, no new variables, no flagging showcase tiles `reusable: true` without explicit user approval. When a screen needs something the kit doesn't have, it STOPS and asks.
- `pencil-uikit-builder` **never edits screens** — it lives inside the kit frame and the variables block only.
- `hundi-rn-dev` **never edits the `.pen` file** — Pencil ↔ code sync is the user's call, not silent.

If a task spans two surfaces (e.g., "add a new TypeStyle to the kit AND use it in this screen"), invoke them in sequence: kit-builder first, then screen-designer.

### Trigger phrases for self-refinement

Each agent appends to its own Living Knowledge section when asked:

| Agent | Triggers |
|---|---|
| `hundi-rn-dev` | "refine yourself", "update hundi-rn-dev with what we learned", "add to RN agent" |
| `pencil-uikit-builder` | "refine yourself", "update pencil-uikit-builder with what we learned", "add to pencil agent" |
| `pencil-screen-designer` | "refine yourself", "update pencil-screen-designer with what we learned", "add to screen agent" |

The trigger context disambiguates which agent self-refines — if the session was RN work, "refine yourself" hits the RN agent; if it was screen design, it hits the screen agent. When ambiguous, ask.

---

## Communication Style — Chat Replies

**Applies to:** direct chat replies to the user (reviews, audits, Q&A, status).
**Does NOT apply to:** `global-doc-master` docs, specialized agent reports, code comments, commit messages, pre-command explanations.

**Structure — Normal body + Caveman TL;DR:**
- **Body** — explain in normal conversational English. Full reasoning, complete sentences, teaches context so the reply is re-readable later. Shape each point as *what's wrong* → *why it matters* → *fix*.
- **TL;DR line at the end** — one-line caveman summary. Drop articles/filler, fragments OK, keep code/paths exact. Format: `**TL;DR:** <one line>`.
- Skip the TL;DR only when the whole reply is already ≤2 sentences (it'd be redundant).

**Formatting:**
- Tables for 3+ parallel items. Code blocks for paths/trees. `###` headers for multi-issue audits.
- Severity: 🔴 high · 🟡 medium · 🟢 low. Bold the key noun per line.
- Match length to question: simple Q → one line, no TL;DR. Full audit → structured report with TL;DR at the bottom.

**Strip filler:** "It's worth noting", "As you may know", "In summary", "Let me know if you need anything else", preambles restating the question.

**Before sending:** scannable in 10s? every sentence adds info? issues self-contained? TL;DR present if body >2 sentences?

---

## Reference Source Files

| File | Purpose |
|------|---------|
| `docs/notion-tracker-reference.md` | Founder's 2022–2024 Notion tracker — the real system Hundi is automating |
| `design/hundi_design.pen` | Canonical design reference (kit + screens). Encrypted — Pencil MCP only. |
| `hundi-reactnative/src/app/kit.tsx` | **Live UI Kit** (active) — on-device showcase of every component + token. Dogfoods the shared components in `src/components/`. |
| `hundi-reactnative/src/theme/` | Token source of truth (`colors`, `typography`, `shadows`, `spacing`, `radius`, `motion`). Imported as `@/theme`. |
