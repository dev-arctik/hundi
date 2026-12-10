# Hundi — Design Overview

**Last Updated:** 2026-06-02
**Version:** 2.3
**Status:** Active — Locked in the UI kit reference implementation
**Type:** Design Overview (language/framework-agnostic)
**Target Platforms:** Mobile app — reference target is Android; the design is cross-platform-capable

This document is the complete, stack-neutral design specification for Hundi: the visual identity, color system (light + dark), typography scale, spacing/radius scales, neumorphic shadow system, component specs and states, motion, accessibility, and how every design token maps onto whatever theming mechanism your platform provides. The values (hex colors, font names, pixel scales, easing curves) are exact and binding; the *implementation framing* is generic so a developer in any language or framework can build Hundi from this doc.

**Visual source of truth:** the live UI kit reference implementation (the in-app dev "UI Kit" screen) is the canonical reference for all tokens, shadows, components, and rendered examples. The kit lazy-renders all 41 sections in a scrollable list at native fidelity. This document mirrors that kit. When the kit and this doc conflict, the kit wins — update this doc to match.

> **Note on the "reference build":** this doc is framework-agnostic, and its older sections (the changelog above, the "Code Organization" file-org table, and the inset-shadow research) cite a **Flutter** reference build with `*.dart` file paths. That Flutter app was **removed on 2026-06-12** — the live implementation is now the **React Native + Expo** app under `hundi-reactnative/` (live kit: `src/app/kit.tsx`; tokens: `src/theme/`; components: `src/components/`). Read the Flutter file paths as the *role* each file played (`app_colors.dart` → color tokens, etc.), not as live locations. The design *values* in this doc remain exact and binding regardless of stack.

**Changelog:**
- **v2.3 (2026-06-02):** Type Scale updated from 10 to 15 named styles. Replaced `.t-amount` (44px) row with `number` (40px/800/Plus Jakarta Sans/tabular figures — the actual Flutter `AppTextStyles` getter). Added `h4` (PJS 16/700), `label` (Inter 14/600/primary), `labelSm` (Inter 12/600/secondary), `meta` (Inter 10/700/ls 1.0), `micro` (Inter 10/500). `mono` corrected to Roboto Mono (was JetBrains Mono). Flutter access path updated to `context.text.<name>` (`AppTextStyles` ThemeExtension) — the old `textTheme.<slot>` guidance is additive, not replaced. Font Families table mono row updated to Roboto Mono. Typography Rules overline/caption notes updated to reflect Flutter names and line-heights.
- **v2.2 (2026-06-02):** Theme system expanded with two new ThemeExtensions registered in `app_theme.dart`: `NeuTints` (7 alpha-derived tokens: `divider`, `dividerStrong`, `tintAccent`, `tintAccentHi`, `focusRing`, `surfaceOverlay`, `info`) and `AppTextStyles` (15 named kit TypeStyles as a ThemeExtension, ergonomic `context.text.*` accessor). Added `AppType` numeric token class documenting font-size/line-height/letter-spacing scales. Updated `NeuShadows` field inventory — the extension no longer carries `inset`/`insetSm`/`pressed` as `List<BoxShadow>` fields; it carries `insetFill: Color` (flat color approximation for small icon wells ≤40px). Widget Registry: renamed `HundiCard` → `NeuCard` (with `NeuCardVariant` enum), added `NeuDivider` and `NeuListItem`. Typography section updated: `displayLarge` is 44px (was 56px doc-claimed), `displaySmall` carries kit H2 (28px), `headlineLarge` carries Body-LG (18px), M3 slot table corrected to match `app_typography.dart`. Mono font corrected to Roboto Mono (not JetBrains Mono — `AppTextStyles.mono` uses `GoogleFonts.robotoMono()`; JetBrains Mono remains documented as fallback option in typography font-family table). Source Files table updated — all "To be created" files now exist. `SemanticColors` code snippet corrected — actual class has 9 fields (`spent`/`spentGradient`, `invested`/`investedGradient`, `saved`/`savedGradient`, `success`, `accent`, `accentSoft`) not the old 4-field version with `income`.
- **v2.1 (2026-06-01):** Home screen hero redesigned. The circular budget ring (`BudgetRing`) is no longer the Home screen hero — it is replaced by the bare bold "Available to Spend" statement (`AvailableToSpendHero`). Updated §Progress / Budget Meter section to reflect this. Updated Phone Mockups table. Added new Home-screen widgets to the Widget Registry (Hundi Patterns): `AvailableToSpendHero`, `StatTiles`, `PiggyChip`, `RecentActivityList`, `EmptyHomeHero`, `ActionNeededCard`, `HundiFabMenu`. `BudgetRing` remains in the kit as a reusable analytics/reporting chart component — it is no longer the home hero.
- **v2.0 (2026-05-13):** Major kit restructure to M3 spec parity. The Dart kit now has 41 sections organized in explicit M3 groups (Foundations §01–09, Actions §10–13, Date & time §14, Loading & progress §15–16, Navigation §17, Sheets §18, All other §19–32, Not in M3 §33–35, Hundi patterns §36–41). Logo added as §09 Foundations. All component sections rebuilt to M3-spec (Variants → States → Hundi patterns subsection structure). Key component updates: Chips rebuilt to 4 M3 variants (Assist / Filter / Input / Suggestion); Dialogs rebuilt to 3 M3 variants (Basic / Icon-led / Full-screen); Dividers added with 4 M3 variants (Full-width / Inset / Middle / Vertical); List items rebuilt with 3 M3 line-count variants plus Hundi entry-list pattern; Search rebuilt with 3 M3 states (Idle / Active / Docked); Loading indicator split to its own section (§16) covering linear bar + circular spinner + contained chip in S/M/L sizes; Indeterminate checkbox state added; Slider thumb border added (1.5px per-brightness accent, per-row bucket color in split setter). All Hundi-pattern section numbers shifted by 1 to §36–41 (from old §35–41). Phone mockups now §41.
- **v1.9.1 (2026-04-21):** Bug fix — `.btn-icon` was missing a browser-default reset, which caused the user-agent button border to bleed through as a dark crescent on pill-shaped icon buttons (most visible in dark mode). Added `border: none`, `outline: none`, `-webkit-appearance: none`, `appearance: none`, `cursor: pointer`. Added a proper `:focus-visible` ring (accent-colored outline, 2px offset) so keyboard focus is still discoverable. This was a long-standing oversight, not a regression from this session's changes. All other button classes (`.btn`, `.fab`, `.theme-toggle`, `.celebration-*`) already had the reset.
- **v1.9 (2026-04-21):** Banner icon tile switched from `--neu-raised-xs` to `--neu-inset-sm` for consistency with `.list-leading` and `.entry-icon`. New system rule: **semantic icons sit in wells everywhere, not on raised pedestals.** Flutter `HundiBanner` updated to use the new `NeuInsetContainer` (custom `CustomPainter` with `BlurStyle`-based inset rendering). UI kit CSS and this doc updated in lockstep.
- **v1.8 (2026-04-21):** Removed the standalone "Amount input" section from the UI kit (Section 19 — it demoed a button-inside-text-field pattern we don't want). `AmountField` in Flutter is now framed as a **preset of `NeuTextField`** — same chassis, same inset shadow, just configured for ₹ entry with tabular digits, paise conversion, and Indian lakh-comma formatting. Amount entry never combines with an inline button; use a separate button row (see §Confirmation popup). The `.amount-input` CSS class remains in the kit for its legitimate uses in confirm-popup and phone-preview demos, where it renders an amount display without any inline action.
- **v1.7 (2026-04-21):** Removed the 4px left accent bar from the `.banner` component — in the neumorphic system, depth + icon color already carry emphasis, and a flat CSS-era stripe felt out of place. Variants now differ only by icon color. Kit CSS and this doc updated in lockstep.
- **v1.6 (2026-04-20):** Added SVG to asset inventory as the preferred master source; added "Visual Hierarchy & the Height Illusion" subsection documenting the brand's dual-reading philosophy (descriptive area hierarchy vs. prescriptive perceived-height hierarchy) and the geometric constraints that preserve the illusion.
- **v1.5 (2026-04-20):** Added Brand & Logo section documenting the three-pill logo, color-to-bucket mapping (Red/Indigo/Gold → Expenses/Investment/Savings), asset inventory, and canonical bar order. Fixed split-setter bar order on line 578 to match the logo's Expense → Investment → Savings sequence. Added ErrorCard to Widget Registry and Source Files (cross-referenced from `docs/planning/01-phase1-architecture.md`).

---

## Design Philosophy

Hundi is a manual-first personal finance app for disciplined young Indian professionals. The visual design must feel **calm, focused, and trustworthy** — not like a flashy banking app or a gamified fintech product. Every screen should communicate clarity: the user should know exactly where their money stands at a glance, without noise.

From the kit's Philosophy section (§01 in the UI kit):

> "Hundi is about discipline — paying yourself first, confirming every rupee. The UI should feel deliberate and physical, not loud or gamified. Neumorphism fits because surfaces feel pressable — every tap earns a recorded entry. Nothing auto-logs; the interface mirrors that."

**Visual style:** Soft neumorphism — dual-shadow surfaces using a single shared background hue as the base. Light source is simulated from the top-left. Raised elements extrude toward the user; inset elements appear pressed into the surface.

### Six Design Principles

These are locked in the kit. Every new screen, component, or interaction must be checked against all six.

| # | Principle | Definition (from kit) |
|---|-----------|----------------------|
| 01 | **Soft, not flat** | Surfaces are shaped with light — raised for action, inset for input, pressed for state. No harsh borders. |
| 02 | **Amount is hero** | The ₹ figure always wins typographic hierarchy. Everything else is label, caption, or context. |
| 03 | **Meaning before color** | Red = money leaving. Amber = saved. Indigo = invested. Green = earned. Color is information, not decoration. |
| 04 | **One decision at a time** | Popups, confirmations, and forms are single-purpose. Nothing pulls attention in two directions. |
| 05 | **Manual, always** | Buttons, toggles, popups — never "smart suggestions." The user confirms everything; UI language is action-first. |
| 06 | **Culturally rooted** | ₹ symbol, Indian number grouping (lakh/crore), warm indigo — not Silicon Valley blue. |

**Mood / Personality:** Calm, trustworthy, focused, modern, quietly confident

**Inspirations:** Linear.app (clean type hierarchy, restrained color), Notion (calm neutrals), Vercel dashboard (mono/display font pairing), early Neumorphic finance UIs (soft card surfaces)

---

## Brand & Logo

### Logo Concept

The Hundi logo is three rounded pills of decreasing width, arranged horizontally. The widths are unequal — the Red pill is widest, Indigo is medium, Gold is narrowest — visually encoding that Expenses are typically the largest bucket, followed by Investment, then Savings. Each pill carries a top-to-bottom linear gradient sourced directly from the semantic finance tokens (`--spent`, `--invested`, `--saved`) defined in the Color System below (lines 65–68). The logo IS the design system's color language made visible: the same hues that color every chart segment, split bar, and entry row in the app are the hues that form the mark.

Logo geometry (from `design/design.pen`):
- Frame: 180×180px composition
- All three pills: 126px tall
- Widths: Red 60px / Indigo 36px / Gold 24px
- Corner radii: Red `r30` / Indigo `r18` / Gold `r12` — decreasing to match width
- Gradient rotation: 180° (top → bottom)

### Visual Hierarchy & the Height Illusion

All three capsules are geometrically the same height — 126px — yet the Gold Savings pill reads as the tallest element in the mark. This is intentional: the illusion encodes Hundi's core philosophy, and the geometry is engineered to produce it reliably.

Each capsule uses `rx = width/2`, making every shape a true pill (semicircular caps top and bottom). The **straight shaft** between those caps has length `height − width`. Because all three heights are equal, narrower pills produce longer shafts:

| Pill | Width | Cap diameter (rx × 2) | Shaft length (126 − width) | Shaft : width aspect |
|---|---|---|---|---|
| Red (Expenses) | 60px | 60px | **66px** | 1.10 : 1 — reads stubby / grounded |
| Indigo (Investment) | 36px | 36px | **90px** | 2.50 : 1 — balanced |
| Gold (Savings) | 24px | 24px | **102px** | 4.25 : 1 — reads elongated / tall |

Gold's shaft is 1.55× longer than Red's.

**Why the illusion works:** Narrow-and-tall shapes trigger the vertical-line elongation bias — a well-documented perceptual effect where humans perceive vertical extents as longer than equivalent horizontal extents, and oblong shapes as taller than their true measurement. Gold reads as the tallest element in the mark despite all three pills being mathematically the same height.

**What the illusion encodes — the dual reading:**

| Reading | Order | Meaning |
|---|---|---|
| Descriptive (area / visual weight) | Red > Indigo > Gold | Current reality — Expenses is the largest cash outflow bucket for most users (60–70% of income); widths are in a 10 : 6 : 4 ratio |
| Prescriptive (perceived height) | Gold > Indigo > Red | Aspirational — keep Expenses in check and Savings grows tall over time |

The logo tells both readings at once. A user who glances at the mark sees spending dominates today AND savings aspires to rise — that tension IS the Hundi promise.

**Constraints for any future logo revision:**
- Preserve the 10 : 6 : 4 width ratio (Red dominant in area)
- Preserve `rx = width/2` on every pill — full-capsule geometry is what generates the illusion; changing the corner-radius-to-width ratio breaks it
- Never equalize the widths

Live source: `design/design.pen`. SVG export: `design/assets/hundi-logo-transparent.svg`.

### Color-to-Bucket Mapping

| Logo pill (left → right) | Bucket | Gradient top | Gradient bottom | Semantic token |
|---|---|---|---|---|
| Red (widest, r30) | **Expenses** | `#EF4444` | `#F87171` | `--spent` |
| Indigo (medium, r18) | **Investment** | `#6366F1` | `#8B8FFF` | `--invested` (also matches `--accent`) |
| Gold (narrowest, r12) | **Savings** | `#F59E0B` | `#FBBF24` | `--saved` |

**Lock:** The logo gradient values are the canonical reference for these three semantic tokens. Any change to `--spent`, `--invested`, or `--saved` values must update the logo assets AND this table, in lockstep.

### Canonical Bar Order

Anywhere three colored segments represent the three financial buckets, the order is always:

**Expense (red) → Investment (indigo) → Savings (gold)** — left-to-right or clockwise, always.

This applies to every multi-bucket visual in the app:

| Surface | How order applies |
|---|---|
| Logo | Left-to-right pill arrangement |
| Split setter bar | Left-to-right flex segments |
| Budget ring breakdown | Clockwise arc segments |
| Celebration card | Left-to-right color strip |
| Analytics pie chart | Clockwise slice order |

### Asset Inventory

All rendered assets are in `design/assets/`.

| Asset | Use case |
|---|---|
| `hundi-logo-transparent.svg` | **Preferred master asset** — scalable, transparent, accessible (`role="img"`). Use for web marketing, documentation, high-DPI displays, and any context where vector output is possible. PNG variants below are derived renders for Android native splash, pre-composited marketing images, and contexts requiring raster output. |
| `hundi-logo-transparent.png` | Default brand mark — transparent background, adapts to any surface |
| `hundi-logo-on-light.png` | Pre-composited on neumorphic `--bg` light — for docs, marketing decks, store listings |
| `hundi-logo-on-dark.png` | Pre-composited on neumorphic `--bg` dark |
| `hundi-splash-icon-only-light.png` | Android 12+ native (OS-rendered) splash (light) |
| `hundi-splash-icon-only-dark.png` | Android 12+ native (OS-rendered) splash (dark) |
| `hundi-splash-icon-wordmark-light.png` | App-rendered branded splash (light) — shown after the native splash, while the app bootstraps |
| `hundi-splash-icon-wordmark-dark.png` | App-rendered branded splash (dark) |
| `hundi-splash-full-light.png` | Marketing / Play Store feature graphic — icon + wordmark + "Personal Finance Manager" tagline |
| `hundi-splash-full-dark.png` | Dark variant of full splash for marketing |

> **Source hierarchy:** SVG is the master. PNGs are exported derivatives. If any color or geometry needs to change, update the SVG first and re-export PNGs to match.

### Splash Strategy Cross-Reference

| Stage | Asset(s) | Wiring |
|---|---|---|
| Native Android 12+ splash (instant, OS-rendered) | `hundi-splash-icon-only-{light,dark}.png` | OS-native splash mechanism — see `docs/planning/01-phase1-architecture.md` §3 |
| App-rendered branded splash (while the app bootstraps) | `hundi-splash-icon-wordmark-{light,dark}.png` | the splash screen (splash feature module) |
| Marketing / Play Store feature graphic | `hundi-splash-full-{light,dark}.png` | Static asset — not rendered at runtime |

### Clear Space & Minimum Size

- **Clear space:** minimum padding around the logo equal to the Red pill's width (~one-third of total logo width). No other element intrudes into this zone.
- **Minimum size — icon only:** 24×24px (app tab bar, favicon). Below this, the three pills lose legibility.
- **Minimum size — icon + wordmark:** 96px wide. Below this, the wordmark becomes illegible.

### Wordmark

| Property | Value |
|---|---|
| Typeface | Plus Jakarta Sans — same as body typography (ADR-012 in `docs/tech-overview.md`) |
| Weight | SemiBold or Medium — rendered PNGs in `design/assets/` are the exact reference |
| Color | `--accent` (`#6366F1` light / `#8B8FFF` dark) |
| Case | Always lowercase "hundi" — never capitalize |
| Tracking | Slightly tight — reference the rendered PNGs |

### Do / Don't

| Do | Don't |
|---|---|
| Use the transparent PNG when possible — it adapts to any background | Recolor the pills for seasonal themes, "light mode," or any variant purpose |
| Use the native splash + app-rendered branded splash together per `docs/planning/01-phase1-architecture.md` §3 | Skip the native splash and rely on a blank white screen while the app boots |
| Keep the Red pill as visually dominant — it represents the largest bucket (Expenses) | Flip the pill order or shrink the Red pill — it encodes the brand hierarchy |
| Pair with Plus Jakarta Sans wordmark | Pair with any other typeface for the "hundi" wordmark |
| Place on a solid panel when the background is photographic | Place directly on busy photographic backgrounds without a solid panel behind it |

---

## Color System

All color values are sourced directly from the UI kit reference implementation — the project's single source of truth for design tokens.

### Brand Colors

| Token | Name | Light Mode | Dark Mode | Usage |
|-------|------|-----------|-----------|-------|
| `--accent` | Indigo | `#6366F1` | `#8B8FFF` | Primary CTA buttons, active states, accent text |
| `--accent-soft` | Soft Indigo | `#A5A9FF` | `#A5A9FF` | Hover states, focus rings, soft highlights |
| `--accent-gradient` | Indigo Gradient | `linear-gradient(135deg, #6366F1 0%, #8B8FFF 100%)` | `linear-gradient(135deg, #7C83FD 0%, #A5A9FF 100%)` | Primary buttons, FAB, progress fills, active nav, amount display |

Indigo was chosen as the accent because:
- It conveys trust and calm authority without being cold (unlike blue)
- It is distinct from standard Indian banking apps (which tend to navy or orange)
- It pairs naturally with the neutral grey surface palette

### Semantic Colors (Finance Domain)

These colors carry specific financial meaning throughout the app. They are used ONLY for their designated context — never interchanged.

| Token | Light Mode | Dark Mode | Financial Meaning |
|-------|-----------|-----------|-------------------|
| `--spent` | `#EF4444` | `#F87171` | Expenses, deductions, money going out |
| `--income` | `#10B981` | `#34D399` | Income, credits, money coming in |
| `--invested` | `#6366F1` | `#8B8FFF` | Investment entries (shares accent color intentionally — both are "forward" money) |
| `--saved` | `#F59E0B` | `#FBBF24` | Savings, pending confirmations |

### Entry-Kind Colors (Bucket Model)

These four tokens encode the `kind` field of every bucket entry as a visual signal. They are applied by the entry-color resolver — a small helper that takes an entry plus the active theme and returns one of the four tokens (see `docs/tech-overview.md` — entry-color helper) — and must NOT be used for any purpose other than entry-kind encoding. Color is the primary signal; each token has a mandatory Material Symbols Rounded icon pairing (see Iconography below) so colorblind users lose no information.

| Token | Light Mode | Dark Mode | Semantic |
|-------|-----------|-----------|----------|
| `--entry-allocation` | `#059669` | `#34D399` | Money flowing INTO a bucket from outside the system — salary auto-split entries, manual income additions. Same green family as `--income` (both mean "money arriving") but applied specifically to the split sub-entries rather than the income event itself. |
| `--entry-spend` | `#EF4444` | `#F87171` | Real consumption — purchases on Expense, emergency withdrawals from Savings, SIP confirmations on Investment (cash deployed). Reuses `--spent` exactly. |
| `--entry-transfer-out` | `#C2410C` | `#FB923C` | Money flowing AWAY from Expense — toward piggies or toward other main buckets. Both sides of a paired transfer share this color. A burnt-orange family, deliberately distinct from `--saved` amber (`#F59E0B`). |
| `--entry-transfer-in` | `#7C3AED` | `#C084FC` | Money flowing TOWARD Expense — from piggies returning, or from other main buckets. Both sides of a paired transfer share this color. A violet family, deliberately distinct from `--invested` indigo (`#6366F1`). |

**Color-anchoring rule:** Transfer colors are anchored to the **Expense bucket's direction**. The pairing rule from `docs/overview.md` §Color-Coded Entry Lists applies: both sides of any paired transfer share the same color group — determined by whether money is moving toward or away from Expense (the spending hub). Transfers between non-Expense buckets (e.g., Savings ↔ Investment) use `--text-muted` neutral — they do not involve the hub.

**WCAG contrast verification (non-text elements, WCAG 1.4.11 — 3:1 minimum against adjacent surface):**

| Token | Light surface `#E4E9F2` | Dark surface `#1E2028` | Result |
|-------|------------------------|----------------------|--------|
| `--entry-allocation` `#059669` | 3.09:1 | — | Non-text AA ✓ (same tier as `--spent` light) |
| `--entry-allocation` dark `#34D399` | — | 8.45:1 | AA ✓ |
| `--entry-spend` (= `--spent`) `#EF4444` | 3.09:1 | — | Non-text AA ✓ |
| `--entry-spend` dark `#F87171` | — | 5.87:1 | AA ✓ |
| `--entry-transfer-out` `#C2410C` | 4.25:1 | — | Non-text AA ✓ |
| `--entry-transfer-out` dark `#FB923C` | — | 7.18:1 | AA ✓ |
| `--entry-transfer-in` `#7C3AED` | 4.68:1 | — | Non-text AA ✓ |
| `--entry-transfer-in` dark `#C084FC` | — | 6.15:1 | AA ✓ |

Note: `--entry-allocation` and `--entry-spend` on the light surface are at 3.09:1 — within WCAG 1.4.11 non-text contrast (3:1 minimum). This is the same tier as the existing `--spent` and `--income` tokens (the doc already notes these as acceptable for icon/dot use, not as body text). These tokens are used as icon fills and 4px colored bars — they are non-text elements.

### Entry-Kind Cross-Reference Table

Quick-reference for the four entry-kind tokens and their mandatory icon pairings. This table is the single lookup source when implementing the entry-color resolver or building entry list items.

| Token | CSS Variable | Light Hex | Dark Hex | Bucket model semantic | Material Symbol (Rounded) | WCAG non-text (light / dark) |
|-------|-------------|-----------|----------|-----------------------|--------------------------|------------------------------|
| Allocation | `--entry-allocation` | `#059669` | `#34D399` | Auto-split entries landing in a bucket when income is confirmed; manual income additions | `savings` (filled, FILL 1) | 3.09:1 / 8.45:1 ✓ |
| Spend | `--entry-spend` | `#EF4444` | `#F87171` | Real consumption: purchases, emergency Savings withdrawals, deployed SIPs | `shopping_bag` (filled, FILL 1) | 3.09:1 / 5.87:1 ✓ |
| Transfer-out | `--entry-transfer-out` | `#C2410C` | `#FB923C` | Money flowing AWAY from Expense — piggy contributions, leftover redistribute, main-bucket moves out | `arrow_outward` (outline, FILL 0) | 4.25:1 / 7.18:1 ✓ |
| Transfer-in | `--entry-transfer-in` | `#7C3AED` | `#C084FC` | Money flowing TOWARD Expense — piggy redeems/withdrawals, main-bucket moves in | `arrow_downward_alt` (outline, FILL 0) | 4.68:1 / 6.15:1 ✓ |
| (Neutral transfer) | `--text-muted` | `#A0A4B8` | `#6B6E82` | Transfer between non-Expense buckets (Savings ↔ Investment) — rare, does not involve the spending hub | `swap_horiz` (outline, FILL 0) | — |

### Semantic UI Colors

| Token | Light Mode | Dark Mode | Usage |
|-------|-----------|-----------|-------|
| `--success` | `#10B981` | `#34D399` | Confirmation actions, confirmed badges |
| `--warning` | `#F59E0B` | `#FBBF24` | Pending states, budget warnings |
| `--danger` | `#EF4444` | `#F87171` | Destructive actions, error states, over-budget |
| `--info` | `#3B82F6` | `#60A5FA` | Informational banners, tips |

### Surface & Background Colors

| Token | Light Mode | Dark Mode | Usage |
|-------|-----------|-----------|-------|
| `--bg` | `#E4E9F2` | `#1E2028` | Page background, base surface for neumorphism |
| `--bg-elevated` | `#ECEFF7` | `#252832` | Slightly lighter surface (skeleton shimmer, elevated areas) |
| `--surface` | `#E4E9F2` | `#1E2028` | Same as `--bg` — used explicitly when naming the "surface" is clearer in context |

### Text Colors

| Token | Light Mode | Dark Mode | Usage |
|-------|-----------|-----------|-------|
| `--text-primary` | `#2A2D3E` | `#F5F5FA` | Main headings, primary labels, amounts |
| `--text-secondary` | `#6B6E82` | `#A0A4B8` | Metadata, subheadings, supporting text |
| `--text-muted` | `#A0A4B8` | `#6B6E82` | Captions, overlines, placeholder text, timestamps |
| `--text-on-accent` | `#FFFFFF` | `#FFFFFF` | Text on indigo gradient backgrounds |

### Utility Colors

| Token | Light Mode | Dark Mode | Usage |
|-------|-----------|-----------|-------|
| `--shadow-dark` | `rgba(163, 177, 198, 0.55)` | `rgba(0, 0, 0, 0.5)` | The "dark" side of neumorphic shadows |
| `--shadow-light` | `rgba(255, 255, 255, 0.95)` | `rgba(255, 255, 255, 0.04)` | The "light" side of neumorphic shadows |
| `--divider` | `rgba(107, 110, 130, 0.12)` | `rgba(160, 164, 184, 0.1)` | List item dividers, section separators |
| `--overlay` | `rgba(40, 44, 60, 0.35)` | `rgba(0, 0, 0, 0.6)` | Modal backdrops |

### Category Palette

A derived 8-hue token set (one entry in your theme's design-token sets) that gives each expense category, savings reason, and investment type its own distinct color in chip pickers and entry-row icon tiles. This palette sits alongside the semantic finance tokens — it does NOT replace them. Entry-row kind coloring (`--entry-spend`, `--entry-allocation`, etc.) still follows the entry-color resolver (see Entry-Kind Colors below); the category palette is a second, orthogonal layer that tints the *which category* dimension, not the *what kind of entry* dimension.

**Rationale:** A finance ledger with 15+ expense categories reads better when Food/Dining (amber), Transport (blue), Medical (rose), etc. are visually distinct at a glance — a single `--spent` red on every expense chip forces the user to read the label, instead of scanning by color.

**Lookup contract:** the palette exposes a `colorFor(value)` function — given a category/reason/type string, it returns the theme-resolved hue for the current light/dark mode.

**The 8-hue ring (index 0–7):**

| Index | Hue name | Preset examples |
|-------|----------|----------------|
| 0 | Teal | Insurance, Personal care, Stocks, Debit card |
| 1 | Blue | Home & family, Transport, Car repair, GPay, Mutual fund |
| 2 | Violet | Hobby & education, Credit card, Education, UPI, Smallcase |
| 3 | Pink | Fun/discretionary, Shopping, Entertainment |
| 4 | Amber | Food & dining, Family help |
| 5 | Lime | Groceries, Home repair, Bonds, Cash |
| 6 | Cyan | Bills & utilities, Other, ETF, Net banking |
| 7 | Rose | Gifts, Medical/health, Medical (savings) |

**Light/dark tokens:** each of the 8 hues (teal, blue, violet, pink, amber, lime, cyan, rose) has a light and dark value. A neutral fallback hue is returned when `value` is null or empty (no category selected).

**Preset assignments:** 15 expense categories + 5 savings reasons + 5 investment types + 4 payment methods have explicit ring-index assignments (defined in a static assignment map) so semantically meaningful colors are stable (e.g., `food_dining` always → amber, `transport` always → blue).

**Custom/user-added entities:** any `value` string not in the assignment map gets a stable hashed index (`abs(hash(value)) % 8`) — the same custom category always maps to the same hue across chips, rows, and detail screens.

**Hard rules:**
- Use the category palette for *per-category tinting* only (chip background/icon fill in category pickers; leading icon tile in the entry row).
- Never apply category-palette colors to the kind-bar, amount text, or any element already governed by the entry-color resolver.
- Light/dark swap is hard-cut — the palette does not interpolate (tween) between themes.

### Dark Mode

Full dark mode is supported with a separate token set. Key behavioral differences:
- The neumorphic shadow-light becomes extremely subtle (`rgba(255,255,255,0.04)`) — a too-bright light shadow produces visible halos on dark backgrounds
- Semantic colors shift to lighter tints (e.g., `#EF4444` → `#F87171`) for better contrast on dark surfaces
- The accent gradient shifts to a slightly lighter range (`#7C83FD`–`#A5A9FF`) to avoid muddiness

### Color Theory Rationale

**Primary choice:** Indigo (`#6366F1`) — sits at the intersection of blue's trust/reliability and purple's creativity/confidence. Unlike standard banking blues, it feels fresh and modern. It reads as "this person has their finances under control" rather than "this is a corporate bank app."

**Color harmony:** Monochromatic base (all surfaces use the same grey-blue hue family) with a single saturated accent (indigo) and a set of semantic signal colors (red/green/amber) that stand out clearly against the neutral surface.

**Accessibility compliance:**
- `--text-primary` on `--bg`: `#2A2D3E` on `#E4E9F2` — meets WCAG AA (contrast: ~8.5:1)
- `--text-secondary` on `--bg`: `#6B6E82` on `#E4E9F2` — meets WCAG AA for large text (contrast: ~4.8:1)
- `--accent` on white/light bg: `#6366F1` on `#ECEFF7` — meets WCAG AA (contrast: ~4.5:1)
- `--text-on-accent` (white) on `--accent` (`#6366F1`): ~5.3:1 — WCAG AA ✓
- Color is never the only state indicator — always paired with icons or text labels

---

## Typography

All font values sourced from the §03 Typography section of the UI kit.

### Font Families

| Role | Font | Fallback Stack | Why This Font |
|------|------|---------------|---------------|
| **Display / Headings** | Plus Jakarta Sans | `-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` | Geometric, confident, modern. Heavy weights (700–800) create clear hierarchy. The slightly condensed capital letterforms are ideal for rupee amount display. Letter-spacing `-0.02em` at large sizes. |
| **Body / UI** | Inter | `-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` | The standard for data-dense UIs. Optimized for screen readability at small sizes (13–15px). Neutral personality keeps attention on financial data, not the font. |
| **Mono** | Roboto Mono | `'SF Mono', Menlo, monospace` | Used for cycle IDs, timestamps, and precision-display values. Maps to the `mono` named style. |

**Font-family token specs** (three named families, each with a platform fallback stack):
```
font-display: 'Plus Jakarta Sans', system-sans-serif
font-body:    'Inter', system-sans-serif
font-mono:    'Roboto Mono', system-monospace
```
Concrete fallback stacks (use the equivalent platform-default system fonts on your target): `Plus Jakarta Sans → -apple-system, 'Segoe UI', sans-serif`; `Inter → -apple-system, 'Segoe UI', sans-serif`; `Roboto Mono → 'SF Mono', Menlo, monospace`.

**Font pairing rationale:** Plus Jakarta Sans has a rounded, modern geometric personality that contrasts cleanly with Inter's neutral utility face. At large sizes PJS commands attention (budget numbers, greeting, section headings); at small sizes Inter handles density (entry rows, captions, metadata). The two fonts share similar x-heights, making mixed-size layouts visually cohesive.

**Sourcing the fonts:** all three are freely available web/desktop fonts — bundle the font files as app assets, or load them at runtime from a font-delivery service in your stack (cache to device on first load so the app is offline-friendly after first run). All three are free for commercial use:

| Font | Role | License |
|------|------|---------|
| Plus Jakarta Sans | Display / Headings | OFL-1.1, free commercial use |
| Inter | Body / UI | OFL-1.1, free commercial use |
| Roboto Mono | Mono (cycle IDs, timestamps) | Apache 2.0, free commercial use |

### Type Scale

The system has **15 named styles** — this *is* the type scale. Define them once as a named text-style set in your theming layer and reference styles by name (`overline`, `number`, etc.) — never re-derive a size/weight inline. All 15 are mirrored 1:1 as TypeStyle components in §03 Typography of the `.pen` UI kit (frame `r5iujT`).

If your UI toolkit ships its own built-in text-style slots (e.g., a Material-style `textTheme`), you may keep those for the toolkit's own widgets; the 15 named styles below are the kit-true path for Hundi-authored components. (The reference implementation maps the 15 styles onto a `context.text.<name>` accessor and additionally fills the toolkit's built-in slots — see the toolkit-slot mapping table later in this doc.)

| Style name | Font | Size | Weight | Letter Spacing | Line Height | Color role | Notes |
|------------|------|------|--------|----------------|-------------|------------|-------|
| `display` | Plus Jakarta Sans | 56 | 800 | -1.0 | 1.15 | primary | Hero / brand numerals |
| `h1` | Plus Jakarta Sans | 40 | 700 | -0.8 | 1.15 | primary | Page titles / greetings |
| `h2` | Plus Jakarta Sans | 28 | 700 | -0.5 | 1.15 | primary | Section / intro titles |
| `h3` | Plus Jakarta Sans | 20 | 600 | -0.2 | 1.15 | primary | Card / dialog titles |
| `h4` ¹ | Plus Jakarta Sans | 16 | 700 | -0.2 | 1.15 | primary | Small card / tile titles |
| `bodyLg` | Inter | 18 | 400 | 0 | 1.4 | primary | Lead paragraphs, onboarding body |
| `body` | Inter | 15 | 400 | 0 | 1.4 | primary | Default running text |
| `label` ¹ | Inter | 14 | 600 | 0 | 1.4 | primary | UI labels, list-row headlines, buttons |
| `caption` | Inter | 13 | 500 | 0 | 1.4 | secondary | Sub-amounts, supporting meta |
| `labelSm` ¹ | Inter | 12 | 600 | 0 | 1.4 | secondary | Small tile / swatch / chip labels |
| `overline` | Inter | 11 | 700 | 1.2 | 1.4 | secondary | Section eyebrows — pass already-uppercase strings |
| `mono` | **Roboto Mono** | 13 | 500 | 0 | 1.4 | accent | Cycle IDs, timestamps, code values |
| `meta` | Inter | 10 | 700 | 1.0 | 1.4 | secondary | Tiny UPPERCASE sub-group labels |
| `micro` | Inter | 10 | 500 | 0 | 1.4 | secondary | Smallest annotations, fine print |
| `number` | Plus Jakarta Sans | 40 | 800 | -0.5 | 1.15 | primary | Big tabular figures — amounts, percentages. Enables the **tabular-figures** font feature (fixed-width digits). Caller applies the gradient shader/fill when needed. |

¹ Later addition — not in the original kit; mirrored back to the `.pen` TypeStyle set.

**No `amount` style.** The old `.t-amount` (44px) is replaced by `number` (40px). The big-number style is the `number` named style.

**Gradient text on `number`:** apply the indigo accent gradient as a text fill (e.g., clip the gradient to the glyph shapes) over the `number` style for hero amount display. See "Gradient Text (hero amounts)" under Implementation Notes for the technique.

### Typography Rules

- **Heading letter-spacing:** Tightest at `display` (ls −1.0) → tight at `h1` (−0.8) → snug at `h2`/`number` (−0.5) → base-tight at `h3`/`h4` (−0.2). Body/UI styles use ls 0.
- **Overline style:** 11px, weight 700, letter-spacing 1.2, line-height 1.4, secondary color. Pass already-uppercase strings — the style does NOT auto-uppercase; uppercasing is the caller's responsibility.
- **Caption style:** 13px, weight 500, line-height 1.4, secondary color.
- **Meta style:** 10px, weight 700, letter-spacing 1.0, secondary color. Tiny UPPERCASE labels — same uppercase convention as `overline`.
- **Line height:** 1.4 for all body/UI styles (Inter). 1.15 for all heading/display styles (Plus Jakarta Sans). `number` uses 1.15 (heading family).
- **Tabular figures:** the `number` style enables the tabular-figures font feature — digit columns stay stable when amounts update. No other style uses tabular figures by default.

---

## Spacing System

All spacing values sourced from the §06 Spacing section of the UI kit.

### Base Unit

**Grid base: 4px** — all spacing tokens are multiples of 4px.

### Spacing Scale

| Token | Value | Common Usage |
|-------|-------|--------------|
| `--space-1` | 4px | Icon-to-text gap, chip close button margin |
| `--space-2` | 8px | Between chips, between badges, small gaps |
| `--space-3` | 12px | Internal padding of small chips/badges, list gaps |
| `--space-4` | 16px | Card padding (small), list item padding, form field margin |
| `--space-5` | 24px | Card padding (standard), sidebar padding, section internals |
| `--space-6` | 32px | Card padding (large), dialog padding, section padding |
| `--space-7` | 48px | Page top padding, empty state padding |
| `--space-8` | 64px | Between major page sections |
| `--space-9` | 96px | XL layout gaps (rare) |

### Key Spacing Patterns

| Context | Value |
|---------|-------|
| List item padding | `--space-4` vertical, `--space-5` horizontal |
| Card internal padding (standard) | `--space-5` (24px) |
| Card internal padding (large/dialog) | `--space-6` (32px) |
| Gap between cards in a grid | `--space-4` (16px) |
| Between page sections | `--space-8` (64px) |
| Bottom nav padding | `--space-3` (12px) |
| Button internal padding (medium) | `12px 24px` |
| Button internal padding (small) | `8px 16px` |
| Button internal padding (large) | `16px 32px` |
| Page edge padding (mobile) | `--space-5` (24px) — sidebar uses `--space-4` to `--space-5` |
| Between icon and text in button | `--space-2` (8px) |

### Whitespace Philosophy

Generous whitespace on key screens (home, budget meter, dialogs), compact density on list screens (entry rows, upcoming section). Financial tracking is a focus activity — the home screen should feel calm and spacious. The transaction list screens are scanning surfaces — they can be denser.

---

## Elevation & Shadows

Hundi uses **neumorphism** — a shadow system where every raised element casts two shadows: a dark shadow (bottom-right) and a light shadow (top-left), simulating a soft light source. This only works when the surface color matches the background color exactly.

### Neumorphic Shadow Presets

All values sourced from the §04 Elevation section of the UI kit. Shadows use `--shadow-light` and `--shadow-dark` which adapt to light/dark mode.

| Token | Shadow Values | Usage |
|-------|--------------|-------|
| `--neu-raised-xl` | `-12px -12px 28px var(--shadow-light), 12px 12px 28px var(--shadow-dark)` | Phone mockups, major hero surfaces |
| `--neu-raised-lg` | `-8px -8px 20px var(--shadow-light), 8px 8px 20px var(--shadow-dark)` | Progress ring, celebration card, prominent sections |
| `--neu-raised` | `-6px -6px 14px var(--shadow-light), 6px 6px 14px var(--shadow-dark)` | Standard cards, sidebar, app bar |
| `--neu-raised-sm` | `-3px -3px 7px var(--shadow-light), 3px 3px 7px var(--shadow-dark)` | Entry rows, icon buttons, nav pills |
| `--neu-raised-xs` | `-2px -2px 4px var(--shadow-light), 2px 2px 4px var(--shadow-dark)` | Chips, badges, tiny elements |
| `--neu-inset` | `inset -4px -4px 8px var(--shadow-light), inset 4px 4px 8px var(--shadow-dark)` | Input fields, active nav items, progress track |
| `--neu-inset-sm` | `inset -2px -2px 4px var(--shadow-light), inset 2px 2px 4px var(--shadow-dark)` | Small inset wells, icon containers |
| `--neu-pressed` | `inset -3px -3px 6px var(--shadow-light), inset 3px 3px 6px var(--shadow-dark)` | Button active/pressed state |

### Critical Neumorphism Rule

**When surface color ≠ page color: go flat.** The two-light-source shadow illusion breaks down when the surface has a different background from the surrounding page. Examples where flat (no shadow) is correct:
- Inside a palette scope or mode-pinned section
- Elements on the indigo gradient (celebration card actions use flat white pill buttons, not neumorphic)
- Content inside colored semantic banners

### Implementation Note — Raised Shadows

Each raised preset is a **pair of drop shadows**: one dark, offset toward bottom-right, and one light, offset toward top-left, both with the same blur radius. Translate the CSS shorthand `OFFSET-X OFFSET-Y BLUR COLOR` directly. For example, `--neu-raised` (light mode) is:

```
dark  shadow: color rgba(163,177,198,0.55), offset (+6, +6), blur 14
light shadow: color rgba(255,255,255,0.95), offset (-6, -6), blur 14
```

Most UI toolkits express a drop shadow with these same four inputs (color, x-offset, y-offset, blur). Stack the two shadows on the element. **The surface fill color must exactly match the page background** for the neumorphic illusion to hold. (For true *inset* wells, drop shadows alone are insufficient on some toolkits — see "Inset wells" under Implementation Notes.)

### Border Radius

All values sourced from the §05 Shape section of the UI kit.

| Token | Value | Usage |
|-------|-------|-------|
| `--r-xs` | 8px | Small internal elements, checkboxes |
| `--r-sm` | 12px | Entry icon containers, input fields (some), date cells |
| `--r-md` | 20px | Standard cards, list containers, app bar |
| `--r-lg` | 28px | Dialogs, split setter, piggy bank cards, date picker |
| `--r-xl` | 40px | Large feature surfaces |
| `--r-pill` | 999px | Buttons, chips, badges, inputs, bottom nav, sliders |

**Design convention:** Large radius (pill, `--r-lg`) for interactive controls and overlays. Medium radius (`--r-md`) for content containers and cards. Small radius (`--r-sm`, `--r-xs`) for internal icons and micro-elements.

---

## Iconography

| Property | Value | Rationale |
|----------|-------|-----------|
| **Library** | Material Symbols Rounded | Rounded variant matches the soft, curved aesthetic of neumorphism. Variable font axes allow tuning fill, weight, and optical size. |
| **Default style** | Outline (FILL 0) | Clean and unobtrusive at rest. Active/selected states can use FILL 1 for visual confirmation. |
| **Variable axes** | `opsz 20–48, wght 300–700, FILL 0–1, GRAD -50–200` | Full range loaded; specific values set per context. |
| **Default variant settings** | `'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24` | Neutral weight at default optical size. |
| **Active/filled variant** | `'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24` | `.filled` class — used for active nav icons, confirmed states |
| **Bold variant** | `'FILL' 0, 'wght' 600, 'GRAD' 0, 'opsz' 24` | `.bold` class — used for emphasis |

**Sourcing the icons:** use a Material Symbols Rounded icon package for your stack, or embed the variable icon font directly and reference glyphs by name.

### Icon Size Usage

| Size | Context | Kit Section (UI kit) |
|------|---------|----------------------------------|
| 12–14px | Chips (close button), step dots, small event icons | §11 Icon buttons / §41 Phone mockups |
| 16px | Buttons (small), phone icon buttons, navigation inner icon | §11 Icon buttons / §41 Phone mockups |
| 20px | Default — bottom nav icons, list leading icons, FAB mini | §17 Bottom nav / §19–32 component sections |
| 22–24px | Entry icons, standard icon buttons | §36–41 Hundi patterns / §11 Icon buttons |
| 26px | FAB primary | §12 FAB |
| 36px | Empty state illustrations | §36–41 Hundi patterns (empty-state tiles) |

### Icon Colors

- Navigation icons (inactive): `--text-secondary`
- Navigation icons (active): `--accent`
- Entry icons: resolved by the entry-color resolver — see Entry-Kind Icon Pairings below
- Button icons: inherit button text color
- Decorative / empty state: `--text-muted`

### Entry-Kind Icon Pairings

Color alone is not enough for colorblind users. Every entry-row leading icon MUST use the icon from this table paired with its entry-kind color token. The icon serves as the redundant accessibility signal when color perception is reduced.

All icons are Material Symbols Rounded (the project's icon family). Icon container: 44×44px, `--r-sm` (12px), `--neu-inset-sm` (the well technique — semantic icons sit in wells, not on raised pedestals). Icon size: 22–24px.

| Entry kind | Color token | Material Symbol | Fill state | Rationale |
|------------|-------------|-----------------|-----------|-----------|
| `allocation` | `--entry-allocation` (green) | `savings` | FILL 1 (filled) | A filled savings-jar icon reads as "money arriving and being deposited." Matches the concept of income flowing into a bucket. |
| `spend` | `--entry-spend` (red) | `shopping_bag` | FILL 1 (filled) | Universal purchase symbol. Filled state signals the action is complete (item bought). |
| `transfer.out` | `--entry-transfer-out` (orange) | `arrow_outward` | FILL 0 (outline) | Directional arrow pointing up-and-right: "money leaving this bucket toward somewhere else." Outline keeps it visually lighter than the solid allocation/spend icons — a transfer is a move, not a terminal event. |
| `transfer.in` | `--entry-transfer-in` (violet) | `arrow_downward_alt` | FILL 0 (outline) | Directional arrow pointing down: "money arriving from somewhere else." Pair with `arrow_outward` (transfer.out) makes the two directions a visual opposites pair. |
| (neutral transfer) | `--text-muted` (gray) | `swap_horiz` | FILL 0 (outline) | Horizontal swap icon: money moving laterally between two non-Expense buckets. No dominant direction. |

**Split entries (income confirmation):** When the income confirmation fires, the auto-split creates 4 entries simultaneously (Income +X, Expense +X, Investment +X, Savings +X — all `kind=allocation`). All four entries use the `savings` / green icon. The Income bucket entry is additionally decorated with the user-facing income source label in the row headline.

**Colorblind users:** The five icon shapes (savings-jar, shopping-bag, outward-arrow, downward-arrow, swap) are distinct enough to be recognized without color. Do not substitute alternate icons in these five slots without re-verifying shape distinctiveness.

---

## UI Kit Structure (41 Sections)

The UI kit reference implementation is the source of truth for this section map. The kit lazy-renders all 41 sections in a scrollable list — scroll to any section to see all tokens, components, and states rendered at native fidelity.

| Group | Sections | §§ |
|-------|----------|-----|
| **Foundations** | Philosophy, Color, Typography, Elevation, Shape, Spacing, Motion, Icons, Logo | 01–09 |
| **M3 Actions** | Buttons, Icon buttons, FAB, Segmented buttons | 10–13 |
| **M3 Date & time** | Date picker | 14 |
| **M3 Loading & progress** | Progress indicators (determinate), Loading indicator (indeterminate) | 15–16 |
| **M3 Navigation** | Bottom nav | 17 |
| **M3 Sheets** | Bottom sheet | 18 |
| **M3 All other** | App bar, Badges & avatars, Cards, Checkbox & radio, Chips, Dialogs, Dividers, List items, Search, Slider, Snackbar, Switch, Tabs, Text fields | 19–32 |
| **Not in M3** | Banners, Skeleton loading, Stepper | 33–35 |
| **Hundi patterns** | Budget ring, Split setter, Confirm popup, Entry rows, Piggy bank, Celebration | 36–41 |

**Section structure convention (all component sections):** Each component section is organized as:
1. **Variants** — All visual variants of the component side by side
2. **States** — Default → Hover → Focus → Active/Pressed → Disabled states
3. **Hundi patterns** — Production-specific shapes that use this component

Not all sections have all three sub-sections — stateless atoms (e.g., Dividers) skip the States sub-section.

---

## Component Specifications

### Buttons

All button specs sourced from the §10 Buttons section of the UI kit.

| Variant | CSS Class | Background | Text Color | Border | Elevation | Usage |
|---------|-----------|-----------|------------|--------|-----------|-------|
| **Primary** | `.btn-primary` | Indigo gradient | White | None | `--neu-raised-sm` + `0 4px 18px rgba(99,102,241,0.35)` | Main CTA — Confirm income, Add entry, Continue |
| **Secondary** | `.btn-secondary` | `--bg` (neumorphic) | `--text-primary` | None | `--neu-raised` | Secondary actions — Cancel, Back |
| **Tonal** | `.btn-tonal` | `--bg` | `--accent` | `1.5px rgba(99,102,241,0.15)` | `--neu-raised-sm` | Mid-emphasis with accent color hint |
| **Outlined** | `.btn-outlined` | Transparent | `--accent` | `1.5px var(--accent)` | None | De-emphasized with accent reference |
| **Ghost** | `.btn-ghost` | Transparent | `--accent` | None | None | Minimal — inline text-like actions |
| **Danger** | `.btn-danger` | `--bg` (neumorphic) | `--spent` (`#EF4444`) | None | `--neu-raised` | Destructive — Delete entry, Deny income |
| **Disabled** | `[disabled]` | — | — | — | — | `opacity: 0.5; pointer-events: none` |
| **Icon-only** | `.btn-icon` | `--bg` | `--text-primary` | None | `--neu-raised` | 48×48px circular; `.btn-icon.sm` is 36×36px |

**Button sizes:**
| Modifier | Padding | Font Size |
|----------|---------|-----------|
| Default (medium) | `12px 24px` | 14px / weight 600 |
| `.btn-sm` | `8px 16px` | 12px |
| `.btn-lg` | `16px 32px` | 16px |
| `.btn-block` | Full width | — |

**Button states:**
- Default → Hover: `transform: translateY(-1px)` (primary) / no transform (secondary)
- Active/Pressed: `transform: translateY(0)` + switch to `--neu-pressed` or `--neu-inset-sm`
- FAB hover: `transform: scale(1.06)`
- FAB active: `transform: scale(0.96)`
- All transitions: `var(--dur-fast)` (0.18s) with `var(--ease-out)` or `var(--ease-spring)` for FAB

**FAB (Floating Action Button):** 60×60px, indigo gradient, `--neu-raised + 0 8px 24px rgba(99,102,241,0.4)`. Transitions use `--ease-spring` for the scale bounce effect. Mini FAB: 44×44px. Extended FAB: 56px tall, `0 24px` padding.

**Segmented control:** Inset pill container, active segment gets `--neu-raised-sm` with accent color text. Used for Rollover toggle and other binary/ternary choices.

**Critical segmented rule:** The segmented container must NEVER stretch to full width. From the kit: "always hugs content width, never stretches." It must shrink-wrap its content and align to the start of its row (in CSS terms: `display: inline-flex; width: fit-content; align-self: flex-start`; in any layout system, size the container to its content and left-align it rather than letting it fill). Forgetting this causes the container to stretch across the full row, breaking the inset pill illusion.

### Inputs

| Property | Value |
|----------|-------|
| **Base style** | Pill-shaped (`.r-pill`), `--neu-inset` shadow |
| **Padding** | `14px 22px` |
| **Font** | 14px Inter body |
| **Border** | None (neumorphic inset replaces border) |
| **Focus state** | `--neu-inset` + `0 0 0 2px var(--accent-soft)` focus ring |
| **Error state** | `--neu-inset` + `0 0 0 2px var(--danger)` |
| **Placeholder** | `--text-muted` color |
| **Label style** | Uppercase, 11px, weight 700, `--text-muted`, letter-spacing `0.1em` |
| **Error message** | 12px, `--danger` color, positioned below input with 6px gap + left padding |
| **Helper text** | 12px, `--text-muted`, same position as error |

**Amount input (preset of the standard text field):** Not a separate component — it's the same text-field chassis configured for ₹ entry. Prefix: the ₹ symbol rendered in Plus Jakarta Sans 22px/700, matching the number input's font inside. Container uses `--neu-inset` like any other text field. **Never** combine with an inline action button — use a separate Confirm/Deny button row below (see §Confirmation popup).

**Search bar (§27):** The kit follows M3 search bar states. 56dp tall, pill-shaped inset container throughout.

| State | Appearance | Notes |
|-------|-----------|-------|
| **Idle** | `--neu-inset` pill, `search` icon (leading), placeholder text `--text-muted`, no focus ring | Resting state when not in use |
| **Active** | Same inset well, `search` swaps to `arrow_back` (leading), focus ring `0 0 0 2px var(--accent-soft)`, text cursor visible, `close` (trailing) appears when text is present | Focused state during typing |
| **Docked search view** | Active bar at top, raised `.card` results container drops below it; results use standard 1-line list items | Full search experience with results |
| **Disabled** | `--neu-inset` pill, all content at `opacity: 0.5`, no interaction | Rare — search temporarily unavailable |

Padding: `12px 20px` horizontal. Font: 14px Inter. The bar is always `--neu-inset` — it never uses the raised shadow.

### Cards

| Variant | CSS Class | Shadow | Border | Usage |
|---------|-----------|--------|--------|-------|
| **Raised (standard)** | `.card` | `--neu-raised` | None | Main content cards, summary cards |
| **Outlined** | `.card-outlined` | None | `1.5px var(--divider)` | Lower-emphasis containers |
| **Filled / Inset** | `.card-filled` | `--neu-inset-sm` | None | Active/selected state containers |

**Card padding:** `--space-5` (24px) standard. **Card border radius:** `--r-md` (20px).

**Mini stat card (`.card-mini-*):** Label at 10px/700/uppercase/`--text-muted`. Value at 24px/800/display font.

### List Items & Entry Rows

The kit (§26) follows M3 list-row anatomy. Single row primitive drives all variants and composes the Hundi entry list.

**M3 Anatomy (all variants share):**
- Leading: 40×40px inset-sm icon container (`--r-sm` 12px) OR avatar. Icon color: `--accent` for generic, semantic color for entry rows.
- Headline: 15px/400 Inter, `--text-primary`
- Optional supporting text (line 2): 13px/400 Inter, `--text-secondary`
- Optional supporting text (line 3): 13px/400 Inter, `--text-muted`
- Trailing: amount column, chevron, or action button

**M3 Line-Count Variants:**

| Variant | Lines | Min height | Padding | Usage |
|---------|-------|-----------|---------|-------|
| **1-line** | Headline only | 56dp | `--space-3` vertical, `--space-5` horizontal | Compact lists — notification types, split preset selection |
| **2-line** | Headline + 1 supporting line | 72dp | `--space-3` vertical | Standard entry rows — amount + category + date |
| **3-line** | Headline + 2 supporting lines | 88dp | `--space-3` vertical | Long-form items — entry with description + note |

**States:**
- **Default:** `--neu-raised` container, standard colors
- **Selected:** `rgba(99,102,241,0.08)` background tint on the row
- **Disabled:** `opacity: 0.5` on the entire row

**Container spec (grouped list style — `.list / .list-item`):**
- Container: `--neu-raised`, `--r-md` (20px) radius
- Divider: 1px `--divider` between items (Inset divider variant — respects leading icon indent)
- Hover: `rgba(99, 102, 241, 0.03)` background tint

**Amount column (`.list-amount`):**
- Plus Jakarta Sans, 15px, weight 700
- `.out` → `--spent` color
- `.in` → `--income` color
- `.inv` → `--invested` color

**Hundi entry row (`.entry-row`) — Hundi pattern (§39 in kit):** Different from the standard grouped list — raised individual cards, not a list container with internal dividers. Each row is its own neumorphic raised card. Entry icon: 44×44px, `--r-sm` (12px), inset-sm. This is the pattern used in the Expenses, Income, Savings, and Investment section screens for the entry timeline.

**Kit reference:** §26 (M3 List items) covers the generic list primitive. §39 (Entry rows) covers the Hundi-specific entry card variant with full color-coding and state demos.

### Dialogs & Popups

The kit (§24) follows M3 dialog taxonomy with 3 variants, plus Hundi-specific confirmation patterns.

**M3 Variants:**

| Variant | Icon | Title | Body | Actions | Usage |
|---------|------|-------|------|---------|-------|
| **Basic** | None | Yes | Optional | ≤2 text buttons | Standard confirmations — delete, discard, proceed |
| **Icon-led** | 28px semantic icon above title | Yes | Yes | ≤2 text buttons | Status-signaling dialogs — error, success, warning states |
| **Full-screen** | None | Yes (in app bar area) | Scrollable content | Close X + primary action | Long-form content, change split flow |

**States:**
- **Without divider** (default): action row floats after body text, no horizontal rule above it
- **With divider**: a `--divider` rule separates the body from the action row. Use when the body can scroll (full-screen dialogs, long confirmation text).

**Common container spec (all variants):**

| Property | Value |
|----------|-------|
| **Container** | `--bg`, `--r-lg` (28px), `--neu-raised-xl`, `min-width: 260px`, `max-width: 380px` |
| **Sizing** | `width: fit-content; align-self: flex-start; height: fit-content` — dialog must hug its content, never stretch to fill a flex parent |
| **Padding** | `--space-6` (32px) |
| **Title** | Plus Jakarta Sans, 20px, weight 700 |
| **Body text** | 14px Inter, `--text-secondary`, line-height 1.6, `max-width: 300px` |
| **Action row** | `justify-content: flex-end`, `gap: --space-3` |
| **Overlay** | `--overlay` color with backdrop |

**Critical dialog rule:** The dialog must shrink-wrap its content in BOTH dimensions and not be stretched by its parent — the equivalent of setting `width: fit-content`, `align-self: flex-start`, and `height: fit-content` together. Without start-alignment, a flex/stack parent will stretch the dialog to the container's full height; without content-width sizing, it will expand to fill horizontal space. Use whatever your layout system offers to force intrinsic (shrink-to-content) width and height on the dialog container, then center the dialog itself on screen.

**Hundi patterns (§24):**
- **Delete confirm** (Basic variant): icon-led with `--danger` red icon (trash_can), title "Delete entry?", body text confirming what gets deleted, Danger + Cancel buttons.
- **Change split** (Full-screen variant): full-screen dialog containing the split-setter component. Title "Change split" in app bar, Close X button, primary "Apply" button only fires when sum = 100%.

**Reference wiring:** in the UI kit, tapping a trigger tile opens the corresponding live modal dialog.

**Confirmation popup (`.confirm-popup`) — Hundi-specific:**
The universal confirm/deny popup for income, expenses, and investments. Same container spec as dialog. Adds:
- Source label: 11px, uppercase, weight 700, `--text-muted`, letter-spacing `0.12em`
- Entry label: Plus Jakarta Sans, 18px, weight 700, margin-bottom `--space-5`
- Amount input: standard amount-input component
- Two action buttons: Ghost (Deny) + Primary (Confirm) — note Deny uses `.btn-ghost`, not `.btn-danger`. The confirmation popup is not a destructive action; denying simply dismisses the prompt without recording an entry.

**Bottom sheet (`.bottom-sheet`):** `--r-lg --r-lg 0 0` radius, `--neu-raised-lg`, max-width 420px. Handle indicator: 40px wide, 4px tall, `--text-muted`, 30% opacity.

### Dividers

The kit (§25) follows M3 divider taxonomy. Four variants, plus Hundi patterns.

**M3 Variants:**

| Variant | Implementation | Width | Usage |
|---------|-------------|-------|-------|
| **Full-width** | Full container width, 1px | Spans the entire screen width | Section breaks in full-bleed layouts |
| **Inset** | Indented left by leading icon width | Below a leading-icon list item | Entry list dividers — respects the icon column indent |
| **Middle** | Symmetric horizontal padding | Between two containers without edge contact | Card stacks, form group separators |
| **Vertical** | 100% height, 1px | Inline between two horizontal siblings | Side-by-side action tiles, stat card pairs |

All variants use `--divider` (`rgba(107,110,130,0.12)` light / `rgba(160,164,184,0.1)` dark) as the divider color.

**Hundi patterns (§25):**
- **Labelled "or" separator** — Middle variant with a `--text-muted` label centered on the divider line. Used in the confirmation flow between "Confirm" and "Manual entry" paths.
- **Date group header** — Full-width divider with a date label (e.g., "Today", "Yesterday", "Apr 25") floated to the left side. Used in the entry timeline list to group entries by date. Label: 11px/700/uppercase/`--text-muted`, left edge at `--space-5` (matching card padding).

### Navigation

**App bar (`.app-bar`):**
- `--neu-raised`, `--r-md` (20px)
- Title: Plus Jakarta Sans, 18px, weight 700
- Actions: icon-only `.btn-icon` buttons with gap `--space-2`

**Bottom navigation bar (`.bottom-nav`):**
- Pill-shaped container, `--neu-raised`, padding `--space-3`
- Each nav item: icon (20px) stacked above label (10px)
- **Active item:** `--neu-inset` + `--accent` color — visually pressed into the surface
- **Inactive item:** `--text-secondary` color
- Tabs: Home, Income, Expenses, Savings, Investments

**Month selector pills (`.phone-months`):** Horizontal pill row. Active month: indigo gradient fill. Inactive: raised neumorphic pill with `--text-secondary`.

### Badges & Status Indicators

| Badge Type | CSS Class | Style |
|-----------|-----------|-------|
| Pending | `.badge-pending` | `--saved` color (amber) |
| Confirmed | `.badge-confirmed` | `--income` color (green) |
| Spent / Expense | `.badge-spent` | `--spent` color (red) |
| Invested | `.badge-invested` | `--invested` color (indigo) |
| Notification count | `.badge-notification` | `--danger` bg, white text, pill, 20px min-height |

Base badge: `--neu-raised-sm`, pill radius, 11px/700, padding `6px 12px`.

### Progress Indicators (§15 — Determinate)

**Circular progress ring (budget meter):**
- Outer ring: 240px circle, `--neu-raised-lg`
- Inner well: 180px circle, `--neu-inset`
- SVG arc with `stroke-linecap: round`, rotated -90°
- Center label: value at 28px/800, sub-label at 10px/700/uppercase/`--text-muted`
- Phone mockup size: 170px outer, 125px inner

**Linear progress bar (determinate):**
- Track: `--neu-inset`, pill radius, 12px tall (thin: 6px)
- Fill: indigo gradient + `0 0 10px rgba(99,102,241,0.5)` glow
- Both accept any fill color — same widget expresses budget overruns (red) or goal milestones (green) by passing a different `color` parameter.

**Note:** The kit separates determinate progress (§15) from indeterminate loading (§16). Both use the same track chassis — the distinction is whether a fill percentage is known.

### Loading Indicator (§16 — Indeterminate)

Used for unknown-duration work — API calls, DB reads, sync operations. Three widget types, each in three sizes.

**Linear indeterminate bar:**
- Same track as the determinate bar (`--neu-inset`, pill radius)
- Fill: animated sweep across the full track width using `--accent-gradient`
- Sizes: S (6px tall), M (10px tall), L (14px tall)

**Circular spinner:**
- Spinning `--accent` arc on a transparent background
- Sizes: S (20×20px), M (32×32px), L (40×40px)
- `border-top-color: --accent`, 3px border, 0.9s linear spin

**Contained chip (loading in a surface):**
- Pill container with spinner + label — "Loading…" or contextual text
- Three elevation styles: **Tonal** (accent-tinted background `color-mix(in srgb, var(--accent) 12%, transparent)`), **Raised** (`--neu-raised-sm`), **Inset** (`--neu-inset-sm`)
- Padding: matches chip sizing (S: `8px 12px`, M: `10px 16px`, L: `12px 20px`)
- Used inline when a button or card is loading — replaces the button content, preserves the container shape

**Skeleton loading:**
- Shimmer animation using `--bg` → `--bg-elevated` → `--bg` gradient, `background-size: 200% 100%`
- `--neu-inset-sm` shadow
- Duration: 1.4s ease-in-out infinite
- Use skeleton for page-level initial loads; use the circular spinner or linear bar for action-level loading (button taps, pull-to-refresh)

### Banners / Snackbars

**Banner (`.banner`):**
- `--neu-raised-sm` shadow, no left accent bar — depth + icon color carry emphasis in the neu system
- Left icon: 32px circle, **`--neu-inset-sm`** (pressed into the card), semantic color icon — consistent with `.list-leading` and `.entry-icon`. System rule: semantic icons sit in wells everywhere, not on raised pedestals.
- Title: 14px/600. Body: 13px/`--text-secondary`
- Variants: `.banner` (info), `.banner.warn`, `.banner.success`, `.banner.danger` — variant changes only the icon color

**Snackbar (`.snackbar`):**
- Dark pill: `--text-primary` background, `--bg` text color
- Pill radius, `0 6px 20px rgba(0,0,0,0.25)` drop shadow
- Action text in `--accent-soft`

**Tooltip (`.tooltip`):**
- Same dark pill as snackbar
- Positioned above target with 8px gap

### Chips

The kit (§23) follows the M3 chip taxonomy. Only the **Elevated** style is used — the flat/outlined M3 style is omitted because outline borders fight the neumorphic shadow contract.

**M3 Variants:**

| Variant | Icon/Avatar | Trailing | Usage in Hundi |
|---------|------------|---------|----------------|
| **Assist** | Leading icon (optional) | None | Contextual quick-action hints |
| **Filter** | None | Chevron `expand_more` (optional) | Analytics date range, category filter |
| **Input** | Avatar (optional) | Dismiss `×` | Tagged selected values, payment method tags |
| **Suggestion** | None | None | Suggested values in entry forms |

**States (all variants):**

| State | Background | Shadow |
|-------|-----------|--------|
| Resting | `--bg` | `--neu-raised-sm` |
| Selected | Indigo gradient | `--neu-raised-sm + rgba(99,102,241,0.3)` glow |
| Disabled | `--bg` | `--neu-raised-sm` at `opacity: 0.5` |
| Input (inset) | `--bg` | `--neu-inset-sm` |

Chip padding: `8px 14px`, radius: pill, font: 12px/600.

**Hundi patterns (§23 — production surfaces):**
- **Bucket filter row** — Filter variant chips, one per bucket (Expenses / Savings / Investments). Selected chip fills with that bucket's semantic gradient.
- **Category tags** — Filter variant, horizontal scroll row. Selected chip fills with the category's own hue from `CategoryPalette.colorFor(value)` (not the generic indigo gradient) — teal for insurance, amber for food, rose for medical, etc. Category icon renders at FILL 1 inside the chip. Unselected chips use the standard `--neu-raised-sm` resting state.
- **Payment method tags** — Input variant with dismiss `×`, used in the expense entry form to show the selected payment method.

**Note on M3 flat/outlined chips:** intentionally omitted. The kit CSS comment states: "M3's flat/outlined style is intentionally omitted because outline borders fight the neumorphic shadow contract." All chips use the Elevated style only.

### Checkbox, Radio, Switch, Slider

All four selection controls share the same neumorphic language.

**Checkbox:**
- Size: 22×22px, `border-radius: 6px` (custom — not a token value)
- Unchecked: `--neu-inset-sm`
- Checked: indigo gradient fill + `--neu-raised-xs` + `0 2px 8px rgba(99,102,241,0.4)` + white ✓ checkmark
- **Indeterminate** (three-state, e.g., parent of a mixed child group): same `--neu-inset-sm` well as unchecked, but shows a centered horizontal dash (−) in `--accent` color instead of the ✓. Never uses the gradient fill — it reads as "partial" not "confirmed". Used in notification preference settings where a parent checkbox controls multiple sub-options.

**Radio:**
- Size: 22×22px, `border-radius: 50%`, `--neu-inset-sm`
- Selected: 10×10px indigo gradient circle centered inside the ring (no outer fill change)

**Switch:**
- Track: 60×32px pill, `--neu-inset`, transitions with `--dur-med`
- Thumb: 24×24px circle, `--bg`, `--neu-raised-sm`, `top: 4px; left: 4px`
- On state: thumb translates `28px` right, thumb gets indigo gradient fill
- Duration: `--dur-med` (0.3s) for both thumb translate and track color

**Slider:**
- Track: 8px tall, full width, pill radius, `--neu-inset`
- Fill: indigo gradient from left edge to thumb position
- Thumb: 24×24px circle, `--bg`, `--neu-raised-sm`, positioned at fill endpoint
- **Thumb border:** 1.5px solid accent ring on the thumb. In light mode: `--accent` (`#6366F1`). In dark mode: `--accent-soft` (`#A5A9FF`). The border visually ties the thumb to the gradient fill — without it the thumb reads as disconnected on the surface.
- **Split setter per-row thumb color:** In the split setter (§37), each slider row uses its bucket's semantic color for the thumb border instead of the generic accent. Investment row: `--invested` (`#6366F1`). Savings row: `--saved` (`#F59E0B`). Expenses row is read-only (no thumb). See the §37 Split Setter section of the UI kit — the reference slider implements per-brightness, per-bucket border color.
- The split setter uses three linked sliders — see Domain Patterns below

### Date Picker

| Property | Value |
|----------|-------|
| **Container** | `--bg`, `--r-lg` (28px), `--neu-raised`, padding `--space-5` (24px) |
| **Header** | Month/year title (PJS 16px/700) + prev/next `.btn-icon.sm` buttons |
| **Day-of-week row** | 10px/700/uppercase/`--text-muted`, letter-spacing `0.08em`, 7-column grid |
| **Date cells** | Square aspect ratio, 13px/500, `--r-sm` (12px) |
| **Cell: hover** | `--neu-raised-xs` |
| **Cell: today** | `--accent` color, weight 700 |
| **Cell: selected** | Indigo gradient fill, white text, `--neu-raised-xs + 0 4px 10px rgba(99,102,241,0.4)` |
| **Cell: out-of-month** | `--text-muted`, `opacity: 0.4` |
| **Grid gap** | 4px |
| **Nav icon size** | 16px Material Symbols Rounded |

### Month Selector Pills

Two variants exist in the kit for different contexts:

| Variant | CSS Class | Padding | Font | Usage |
|---------|-----------|---------|------|-------|
| Full-size | `.month-pill` | `10px 20px` | 13px/600 | Analytics/reporting screens |
| Compact | `.phone-month` | `8px 4px`, `flex: 1` | 11px/600 | Phone mockup header, inline month tabs |

Both variants: `--r-pill`, `--neu-raised-sm` inactive. Active state: indigo gradient fill, white text. The full-size `.month-pill.active` adds a `0 4px 12px rgba(99,102,241,0.3)` glow that the compact phone variant omits.

### Stepper

Used for onboarding progress: Intro → Profile → Income → Split → Done.

| State | Dot style | Label style |
|-------|-----------|-------------|
| Done | `--bg`, `--text-muted` color, shows ✓ checkmark | 11px, `--text-muted` |
| Active | Indigo gradient fill, white text, `--neu-raised-sm` | 11px, `--accent`, weight 700 |
| Upcoming | `--bg`, `--neu-inset-sm`, number label | 11px, `--text-muted` |

- Dot: 28×28px circle
- Connector line between steps: 2px height, `--shadow-dark` color, `opacity: 0.2`
- Container: `display: flex; align-items: center; gap: --space-2`

### Hundi-Specific Components

**Universal Bucket Card (`.bucket-summary-card`):**

Appears at the top of every bucket screen — Expense, Savings, Investment, and each Piggy Bank. Provides the three canonical readings defined in the Bucket Model.

Container: `--neu-raised`, `--r-lg` (28px), padding `--space-5` (24px). Full width of the screen (respects `--space-5` page margins).

```
┌──────────────────────────────────────────────┐  ← --neu-raised  --r-lg
│  Allocated              ₹60,000              │
│  Spent                  ₹50,000              │
│  Remaining               ₹9,000              │
│             ── ₹1,000 in piggies ──          │  ← footnote (Expense card only)
└──────────────────────────────────────────────┘
```

**Row layout:** Each of the three lines is a two-column row — label left-aligned, number right-aligned.

| Element | Typography | Color |
|---------|-----------|-------|
| Label ("Allocated", "Spent", "Remaining") | Inter 13px / weight 500 / `--text-secondary` | `--text-secondary` |
| Number | Plus Jakarta Sans 24px / weight 700 | Context-dependent — see below |
| Row gap (between label and number) | Flex spacer (label left, number right) | — |
| Row-to-row gap | `--space-2` (8px) | — |

**Remaining number color (health indicator):**
- Positive and ≥ 20% of Allocated → `--entry-allocation` green (healthy)
- Positive but < 20% of Allocated (getting low) → `--entry-transfer-out` orange (caution)
- Zero or negative → `--entry-spend` red (over budget / empty)
- Savings/Investment buckets: Remaining always uses `--text-primary` — no health threshold applies; those buckets don't have a "budget" concept

**Allocated and Spent numbers:** Always `--text-primary`.

**Monospace digits:** Use the `number` style (Plus Jakarta Sans 40/800 with the tabular-figures font feature) for hero amounts. For tabular figures on smaller amounts, enable the tabular-figures font feature on the relevant style. Digit columns stay stable when values update.

---

**"₹X in Piggies" Footnote (Expense card only):**

A sub-line below the three-number trio on the Expense bucket card. Surfaces the total balance locked in active piggy banks, explaining the gap between Allocated and Remaining that isn't accounted for by Spent.

```
── ₹1,000 in piggies ──
```

| Property | Spec |
|----------|------|
| Typography | Inter 12px / weight 400 |
| Color | `--entry-transfer-out` orange (`#C2410C` light / `#FB923C` dark) — same color family as the transfer-out entries that created these balances |
| Prefix/suffix decorators | `──` (em-dashes with space) flank the text, rendered in `--text-muted` at 60% opacity to keep the focus on the amount |
| Alignment | Centered horizontally within the card |
| Visibility | Hidden when the active-piggies total is 0 or there are no active piggies. Never show "₹0 in piggies." |
| Interaction | Tappable row — navigates to the Piggy Banks list view. Pressed state: `--neu-inset-sm` (the whole footnote line dims slightly). No separate tap target padding needed — the card's bottom padding provides enough touch area. |
| Position | Below the three-row amount block, with `--space-2` (8px) gap above it and `--space-1` (4px) gap to the card bottom padding |
| Excludes | Archived (completed/redeemed) piggies. Only counts `status = active` piggy banks. |

**Data source:** the active-piggies total — a reactive (observable) derived value that sums `balance` across all active piggy buckets and re-emits when any of them change. See `docs/tech-overview.md` reactive state chain.

---

**Split setter (`.split-setter`):**
- Container: `--neu-raised`, `--r-lg`, padding `--space-6`
- Split bar at top: 20px pill-shaped track (inset) with three colored flex segments in order: **Expense (red) / Investment (indigo) / Savings (gold)** — matches the canonical bar order established in §Brand & Logo, which also matches the logo's left-to-right pill arrangement.
- Bar track: `--neu-inset`, `--r-pill`
- Three slider rows: label + color dot + slider track + percentage number
- Percentage value: Plus Jakarta Sans, 20px, weight 800
- **Expense row is read-only:** the expense slider track has `opacity: 0.5` and no draggable thumb — the expense percentage is always the remainder after Invest + Save are set. This enforces the Rich Dad philosophy of paying yourself first. In code, disable the expense slider and compute its value reactively as `100 − (Invest + Save)`.
- Sum indicator: small label showing "SUM · 100%" in uppercase mono style, used to confirm the constraint is met
- Validation: the three percentages must always equal 100. The UI enforces this — if Investment + Savings > 100, clamp them.

**Piggy bank card (`.piggy-card`):**

Container: `--neu-raised`, `--r-lg` (28px), padding `--space-5` (24px).

**Header row:**
- Left: Goal name in Plus Jakarta Sans 17px / weight 700 / `--text-primary`, uppercase
- Right: Goal amount in Inter 13px / weight 500 / `--text-secondary` (e.g., "₹10,000 goal")
- Example: `WATCH · ₹10,000 goal` — center-dot separator in `--text-muted`

**Progress bar:**
- Same linear-progress component as used elsewhere — `--neu-inset` track, pill radius, 12px tall
- Fill color: `linear-gradient(90deg, var(--invested), var(--entry-allocation))` — starts indigo (Investment-family), ends emerald-green as it approaches 100%. Visual signal: "this money is growing toward its goal."
- Fill percentage driven by `piggy.balance / piggy.targetAmount`, clamped to [0, 1]
- Below the bar: `₹X saved · ₹Y goal` in Inter 12px / weight 400 / `--text-secondary`, left-aligned

**"Action required" badge:**
- Visible when `piggy.pendingActionCount > 0`
- Style: pill badge, `--saved` amber fill (amber = "pending / needs action" per the badge convention), white text, 11px/700
- Label: "Action required (N pending)" where N = `pendingActionCount`
- Position: top-right corner of the card, overlapping the card edge

**Trigger type indicator:**
- Tiny icon (14px) + label (Inter 11px / `--text-muted`) at the bottom-left of the card
- Icon + text pairs:
  - Auto (after salary split): `bolt` (outline) + "After salary"
  - Specific date: `calendar_today` (outline) + "Xth of month" (e.g., "5th of month")
  - Manual only: `touch_app` (outline) + "Manual"

**Card states:**

| State | Visual | Notes |
|-------|--------|-------|
| Active (default) | Standard raised card, all elements visible | Normal running piggy |
| Active — action required | Same card + amber "Action required" badge top-right | User dismissed a credit popup; pendingActionCount ≥ 1 |
| Completed / archived | `opacity: 0.6` on entire card; progress bar fully filled (indigo gradient, 100%); footer label "Redeemed · Month Year" in `--text-muted`; no trigger indicator, no action badge; a `check_circle` (filled, `--entry-allocation` green) icon top-right instead of the action badge | Read-only. Tapping opens history, not a contribution flow. |

**Completed-section label:** Archived piggy cards appear in a separate "Completed" section on the Piggy Banks screen, grouped under a `SectionDivider` labeled "Completed". Full opacity within that section is intentional — the `0.6` opacity is only when an archived card appears inline with active cards (rare).

**Rollover celebration card (`.celebration`):**
- Full indigo gradient background (`--r-lg`, padding `--space-6`, centered text)
- Additional indigo glow: `box-shadow: var(--neu-raised-lg), 0 8px 32px rgba(99,102,241,0.35)`
- Content: sparkle emoji (40px) → title (PJS 22px/800) → sub-text (14px/0.9 opacity) → amount (PJS 36px/800)
- **Two action button types — both flat, neither neumorphic:**
  - `.celebration-btn` — white pill button with indigo text (`color: var(--accent)`), 14px/700, `12px 24px` padding, `--r-pill`. Used for the primary action ("Move to Savings").
  - `.celebration-link` — transparent background, white underlined text (80% opacity), `text-underline-offset: 3px`. Used for secondary dismiss ("Skip for now").
- Why flat: the gradient background means surface color ≠ page color, breaking the two-shadow illusion. Neumorphic shadows on gradient produce visible halos. Per the kit comment: "Celebration actions: FLAT, no neumorphism — the gradient bg breaks the two-light-source shadow illusion, so we go flat-pill for contrast."

**Upcoming section:** Standard entry row cards (`--neu-raised-sm`) with a "pending" badge, shown as a distinct section between the summary card and the logged entries list. Visible only when a recurring entry is within 5 days of its due date.

**Entry List Item (`.entry-row`) — Color-Coded Bucket Entry:**

Each entry in a bucket's timeline list is a raised individual card (not a shared container with dividers — see §39 in the kit vs §26 list-item primitive). Full spec:

```
┌────────────────────────────────────────────────────┐  ← --neu-raised-sm
│ ▌ [icon]  Title text                  +₹1,000     │
│ ▌         Secondary text / date                   │
└────────────────────────────────────────────────────┘
  ↑ 4px colored bar
```

| Element | Spec |
|---------|------|
| **Left color bar** | 4px wide, full row height, `--r-xs` on the exposed corners. Color = entry-kind token (`--entry-allocation`, `--entry-spend`, `--entry-transfer-out`, `--entry-transfer-in`, or `--text-muted` for neutral transfers). No bar for the Income bucket's own entries (all are allocation, the bar would always be the same green — omit for visual calm). |
| **Icon container** | 44×44px, `--r-sm` (12px), `--neu-inset-sm`. Icon: 22px Material Symbol Rounded. Color: entry-kind token (same as the color bar). |
| **Title** | Inter 14px / weight 500 / `--text-primary`. Entry description or source name. |
| **Secondary text** | Inter 12px / weight 400 / `--text-secondary`. Date ("Apr 25") + category or type. |
| **Amount (trailing)** | Plus Jakarta Sans 15px / weight 700. Signed: `+₹X` for positive entries, `−₹X` for negative entries. Color: entry-kind token. Enable the tabular-figures font feature to prevent digit-width jitter as values update. |
| **Row container** | `--neu-raised-sm`, `--r-md` (20px), padding `--space-3` vertical / `--space-4` horizontal. Each row is its own card with a 4px gap between rows. |
| **Pressed state** | Switch to `--neu-inset-sm` on the entire row container (the whole card presses in). Duration: `--dur-fast` (0.18s). |
| **Pending state** | Badge in top-right of row: `--badge-pending` (amber) showing "Pending". Row is not tappable until confirmed or denied. |

**Amount sign convention:** The sign (`+` or `−`) is displayed explicitly in the amount column — unlike the existing `--spent` convention in the Financial Amount Display section (which uses color alone). Entry rows are information-dense scanning surfaces where explicit signs prevent ambiguity at a glance, especially for transfer entries where direction is less obvious from color alone.

**Color is primary, icon is redundant accessibility signal.** On every entry row, both the icon AND the amount color encode the same kind. A colorblind user reading only icons can distinguish all five entry types by icon shape.

**Code reference:** Color resolved by the entry-color resolver (given an entry + the active theme, returns one of the five tokens above — see `docs/tech-overview.md`). The entry-row component receives the resolved color and applies it to the bar, icon, and amount simultaneously.

---

**Entry icon color convention (`.entry-icon.*`) — UPDATED for bucket model:**

Entry icons now use the entry-kind tokens, not the old financial-type tokens. The mapping:

| Entry kind | Token | Color |
|------------|-------|-------|
| `allocation` | `--entry-allocation` | Green `#059669` light / `#34D399` dark |
| `spend` | `--entry-spend` | Red `#EF4444` light / `#F87171` dark |
| `transfer.out` | `--entry-transfer-out` | Orange `#C2410C` light / `#FB923C` dark |
| `transfer.in` | `--entry-transfer-in` | Violet `#7C3AED` light / `#C084FC` dark |
| neutral transfer | `--text-muted` | Gray |

The old `.income`, `.invested`, `.saved` icon CSS classes (which mapped to `--income`, `--invested`, `--saved`) remain in the kit for non-entry contexts (static list items in Income/Investment screens that don't have a `kind` field). Entry rows — which have an entry `kind` — must use the entry-kind tokens via the entry-color resolver. Never mix the two conventions on the same component type.

---

## Do / Don't

Rules extracted from actual UI kit decisions. Each item maps to a concrete kit implementation.

### Neumorphism

| DO | DON'T |
|----|-------|
| Apply `--neu-raised` / `--neu-inset` only when the surface color matches the page background exactly | Apply neumorphic shadows on gradient backgrounds (celebration card, palette scope containers) — go flat instead |
| Use `--r-pill` for inputs and buttons | Mix radius tokens inconsistently — cards are `--r-md` (20px), dialogs `--r-lg` (28px), controls `--r-pill` |
| Use `--neu-inset` for input fields and active nav items to signal "pressed in / selected" | Use `--neu-inset` for cards or general containers — inset is reserved for inputs and active states |
| Use two shadows per element (one light, one dark) with opposite offsets | Use a single-sided drop shadow — that's Material, not neumorphic |
| In dark mode, keep `--shadow-light` very subtle (4% white) | In dark mode, use the same `--shadow-light` as light mode — it produces visible halos on dark surfaces |

### Typography

| DO | DON'T |
|----|-------|
| Use Plus Jakarta Sans for amounts, headings, and the app name | Use Inter for amounts — PJS geometric letterforms work better for ₹ figures |
| Use the `number` style (40px/800/PJS/tabular) with a gradient text fill for hero budget numbers | Use a plain text color for amounts — the gradient marks them as the primary information |
| Apply negative letter-spacing at display/H1 sizes (use the named type tokens) | Apply tight tracking to body or caption text |
| Use the `overline` style (11px/700/ls 1.2) for section labels — pass already-uppercase strings | Use sentence-case or lowercase for overline labels, or override `overline` letter-spacing inline |

### Color

| DO | DON'T |
|----|-------|
| Use `--spent` (red) exclusively for expense entries and destructive actions | Reuse red for warnings or pending states — that's `--warning` (amber) |
| Use `--saved` (amber) for savings entries AND for pending/unconfirmed states | Use amber for anything other than savings or pending — it carries that meaning throughout the app |
| Use `--invested` (indigo, same as accent) for investment entries | Use a separate color for investments — they intentionally share the accent to signal "forward money" |
| Use `--income` (green) for confirmed income and success states | Use green for anything that isn't income or a confirmation action |

### Components

| DO | DON'T |
|----|-------|
| Use `.btn-ghost` for Deny in confirmation popups | Use `.btn-danger` for Deny — denying a prompt is not a destructive action, just a dismissal |
| Set `width: fit-content; align-self: flex-start` on segmented controls | Let segmented controls stretch to fill a row — the pill hugs its content |
| Set `width: fit-content; align-self: flex-start; height: fit-content` on dialogs | Let dialogs stretch in a flex container — they must hug their content dimensions |
| Disable the Expenses slider in the split setter and compute it as the remainder | Allow the user to drag all three sliders independently — Expenses is always 100 − (Invest + Save) |
| Use flat white-pill and underlined-link buttons inside the celebration card | Apply neumorphic shadows on buttons inside a gradient card |

### Icons

| DO | DON'T |
|----|-------|
| Use Material Symbols Rounded for all UI iconography | Mix in Material Icons (non-variable) or any other library |
| Use FILL 1 for active/selected icon states | Use FILL 1 for all icons by default — outline (FILL 0) is the resting state |
| Keep decorative emoji (🎉 celebration, 🏖 piggy goal, 🎯 onboarding) as content | Replace emoji with icons in chrome/navigation positions |

---

## Responsive Design

Hundi is a **mobile app** (reference target: Android; the design is cross-platform-capable). The design is inherently mobile-only in Phase 1. Web/tablet responsiveness is not in scope — all layout is single-column vertical scroll.

### Layout Strategy

**Single-column, scroll-based layout.** All screens follow this shell:

```
┌──────────────────────────────┐
│  App Bar / Page Header       │
├──────────────────────────────┤
│  Summary / Hero Card         │
├──────────────────────────────┤
│  Upcoming Section (if active)│
├──────────────────────────────┤
│  Entry List (scrollable)     │
│  ...                         │
│  ...                         │
├──────────────────────────────┤
│  Bottom Navigation Bar       │
└──────────────────────────────┘
```

**Page edge padding:** `--space-5` (24px) horizontal margins on all screens.

**Touch targets:** Minimum 44×44px for all interactive elements (Apple HIG) / 48×48px (Material Design). Icon buttons are explicitly `48px` or `36px` (`.btn-icon.sm`). Bottom nav items are `flex: 1` within the pill container.

**Phone mockup reference dimensions:** Width 300px, aspect ratio 9:19.5 (as used in the §41 phone mockup section of the UI kit).

---

## Motion & Animation

### Motion Philosophy

**Functional motion only** — every animation must communicate state change, confirm user action, or guide attention. No decorative motion that delays user interaction. The one exception: the rollover celebration card may use a more expressive entrance to reward the user's discipline.

### Duration Scale

| Token | Value | Usage |
|-------|-------|-------|
| `--dur-fast` | `0.18s` | Button presses, hover state changes, color transitions |
| `--dur-med` | `0.3s` | Switches, dropdowns, theme transitions, progress fills |
| `--dur-slow` | `0.5s` | Dialog entrance, skeleton shimmer cycle (1.4s), loading animations |

### Easing Curves

| Token | Curve | Usage |
|-------|-------|-------|
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Elements entering — fast deceleration into resting position. Used for most transitions. |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Elements moving — smooth start and stop. |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | FAB spring scale on press/hover — slight overshoot for tactile feel. Used sparingly. |

### Animation Rules

- **Button press:** `translateY(-1px)` on hover (primary), `translateY(0)` on active + switch to pressed shadow
- **FAB:** `scale(1.06)` hover, `scale(0.96)` active, using `--ease-spring` for bounce
- **Switch/toggle:** Thumb translates `28px`, duration `--dur-med`. Track color transition simultaneous.
- **Skeleton shimmer:** Background position slides from `-200%` to `200%`, 1.4s, `ease-in-out`, infinite
- **Month pill scroll:** Horizontal pill list — active pill gets gradient fill with `--dur-fast` transition
- **Progress fill:** `--accent-gradient` fill with glow, transition on width change using `--dur-med`
- **Prefers-reduced-motion:** Honor the OS/platform "reduce motion" accessibility setting. When it is on, skip all non-essential transitions and show final states immediately. (Every platform exposes this flag — e.g., a `prefers-reduced-motion` media query on the web, or a "disable animations" accessibility query on mobile.)

---

## Accessibility

### WCAG Compliance Target

**Target level: WCAG AA**

### Key Contrast Ratios

| Pair | Light Mode | Dark Mode | Standard |
|------|-----------|-----------|----------|
| `--text-primary` on `--bg` | ~8.5:1 | ~11:1 | WCAG AA ✓ |
| `--text-secondary` on `--bg` | ~4.8:1 | ~4.5:1 | WCAG AA ✓ (large text) |
| `--accent` on `--bg` | ~4.5:1 | ~4.2:1 | WCAG AA (use at 16px+) |
| White on `--accent` | ~5.3:1 | ~3.5:1 | WCAG AA ✓ |
| `--spent` on `--bg` | ~5.2:1 | — | WCAG AA ✓ |
| `--income` on `--bg` | ~5.8:1 | — | WCAG AA ✓ |

### Accessibility Rules

- Color is NEVER the only state indicator — badges always include a text label (e.g., "Pending", "Confirmed") alongside color
- All interactive elements must have visible focus indicators — the 2px `--accent-soft` focus ring on inputs
- Amount fields are labeled with uppercase label above, not just placeholder text
- Entry rows include icon + text label + amount, never relying on color alone to distinguish entry types
- Bottom navigation: each item has icon AND text label always visible (not icon-only)
- Touch targets: all buttons, nav items, list items meet 44×48px minimum
- Dialog and bottom sheet have visible close/dismiss paths (Deny button or sheet handle)

---

## Design Tokens Summary

Complete token reference, written as CSS custom properties for portability — these are the canonical name→value pairs. Mirror them into your platform's theming mechanism (two resolved token sets, one per light/dark theme). The names and values are binding; the storage format is yours.

```css
/* ─── Surfaces (Light Mode) ─── */
--bg: #E4E9F2;
--bg-elevated: #ECEFF7;

/* ─── Surfaces (Dark Mode) ─── */
/* --bg: #1E2028; */
/* --bg-elevated: #252832; */

/* ─── Text ─── */
--text-primary: #2A2D3E;        /* dark: #F5F5FA */
--text-secondary: #6B6E82;      /* dark: #A0A4B8 */
--text-muted: #A0A4B8;          /* dark: #6B6E82 */
--text-on-accent: #FFFFFF;

/* ─── Accent ─── */
--accent: #6366F1;               /* dark: #8B8FFF */
--accent-soft: #A5A9FF;
--accent-gradient: linear-gradient(135deg, #6366F1 0%, #8B8FFF 100%);
/* dark gradient: linear-gradient(135deg, #7C83FD 0%, #A5A9FF 100%) */

/* ─── Financial Semantic Colors ─── */
--spent: #EF4444;                /* dark: #F87171 */
--income: #10B981;               /* dark: #34D399 */
--invested: #6366F1;             /* dark: #8B8FFF */
--saved: #F59E0B;                /* dark: #FBBF24 */

/* ─── Entry-Kind Colors (Bucket Model) ─── */
/* Applied by the entry-color resolver — do not use outside entry-row context */
--entry-allocation:    #059669;  /* dark: #34D399 — money flowing INTO a bucket (auto-split, income) */
--entry-spend:         #EF4444;  /* dark: #F87171 — real consumption (same as --spent) */
--entry-transfer-out:  #C2410C;  /* dark: #FB923C — money leaving Expense (to piggies or other buckets) */
--entry-transfer-in:   #7C3AED;  /* dark: #C084FC — money arriving at Expense (from piggies or other buckets) */

/* ─── UI Semantic Colors ─── */
--success: #10B981;              /* dark: #34D399 */
--warning: #F59E0B;              /* dark: #FBBF24 */
--danger: #EF4444;               /* dark: #F87171 */
--info: #3B82F6;                 /* dark: #60A5FA */

/* ─── Utilities ─── */
--shadow-dark: rgba(163, 177, 198, 0.55);  /* dark: rgba(0,0,0,0.5) */
--shadow-light: rgba(255, 255, 255, 0.95); /* dark: rgba(255,255,255,0.04) */
--divider: rgba(107, 110, 130, 0.12);      /* dark: rgba(160,164,184,0.1) */
--overlay: rgba(40, 44, 60, 0.35);         /* dark: rgba(0,0,0,0.6) */

/* ─── Typography ─── */
--font-display: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
--font-body: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
--font-mono: 'Roboto Mono', 'SF Mono', Menlo, monospace;

/* ─── Border Radius ─── */
--r-xs: 8px;
--r-sm: 12px;
--r-md: 20px;
--r-lg: 28px;
--r-xl: 40px;
--r-pill: 999px;

/* ─── Spacing ─── */
--space-1: 4px;   --space-2: 8px;   --space-3: 12px;  --space-4: 16px;
--space-5: 24px;  --space-6: 32px;  --space-7: 48px;  --space-8: 64px;
--space-9: 96px;

/* ─── Motion ─── */
--ease-out: cubic-bezier(0.16, 1, 0.3, 1);
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
--dur-fast: 0.18s;
--dur-med: 0.3s;
--dur-slow: 0.5s;

/* ─── Neumorphic Shadows ─── */
--neu-raised-xl: -12px -12px 28px var(--shadow-light), 12px 12px 28px var(--shadow-dark);
--neu-raised-lg: -8px -8px 20px var(--shadow-light), 8px 8px 20px var(--shadow-dark);
--neu-raised:    -6px -6px 14px var(--shadow-light),  6px 6px 14px var(--shadow-dark);
--neu-raised-sm: -3px -3px 7px var(--shadow-light),   3px 3px 7px var(--shadow-dark);
--neu-raised-xs: -2px -2px 4px var(--shadow-light),   2px 2px 4px var(--shadow-dark);
--neu-inset:     inset -4px -4px 8px var(--shadow-light), inset 4px 4px 8px var(--shadow-dark);
--neu-inset-sm:  inset -2px -2px 4px var(--shadow-light), inset 2px 2px 4px var(--shadow-dark);
--neu-pressed:   inset -3px -3px 6px var(--shadow-light), inset 3px 3px 6px var(--shadow-dark);
```

---

## Fintech Domain Patterns

### Financial Amount Display

The hierarchy for displaying monetary values:

| Level | Usage | Style |
|-------|-------|-------|
| Hero amount | Budget meter remaining balance | `number` style — 40px/800 PJS/tabular + indigo gradient text fill |
| Card amount | Summary card totals | 24px/800 PJS |
| List amount | Entry row trailing amount | 15px/700 PJS, color by type |
| Inline amount | Text references | 14px/600 PJS or inherit |

**₹ symbol rendering:** Always use the actual ₹ character (U+20B9), not "Rs." or "INR". The rupee prefix in amount inputs uses Plus Jakarta Sans 22px/700 for visual weight parity with the number.

**Negative vs Positive amounts:** No explicit +/- signs. Color alone (via semantic tokens) communicates direction — green for income, red for expenses. Amount values in the DB are always positive (see `docs/tech-overview.md` invariants).

### Status Badge Convention

Every recurring entry that has not been confirmed shows a **Pending** badge (`--saved` amber color). Once confirmed, it shows a **Confirmed** badge (`--income` green). This convention is universal across Income, Expenses, and Investments.

### Upcoming Section

The Upcoming section appears as a visually distinct group between the summary card and the entry list. It uses the same entry row components but is prefixed with a labeled divider (e.g., "Upcoming in 5 days" — `--divider-label` style) to set it apart from confirmed entries.

### Empty States

`.empty-state` pattern: centered, inset-sm container. 80px circular icon container (neumorphic raised). Heading 18px/700 PJS. Body 14px Inter `--text-secondary`. CTA button below (`.btn-primary`).

### Home Screen Hero — "Available to Spend"

**As of v2.1, the Home screen hero is a bare bold accent figure — NOT the budget ring.** The circular progress ring (the budget-ring component) has been replaced by the available-to-spend hero component.

The hero section layout (State 2 / Mid-Cycle, frame `W9558` in `design/hundi_design.pen`):
- **Overline:** "AVAILABLE TO SPEND" — `overline` style, `--text-secondary` color, uppercase
- **Hero figure:** Expense bucket Remaining — `h1`/`display`-scale figure, `--accent` (indigo) color. When over-budget, color switches to `--spent` (red) with a `−` prefix.
- **Context line:** "X days to salary" — `caption` style, `--text-secondary` color. Shows "—" when `salary_day` is not set.
- No card container, no shadow — the figure sits bare on the page background. This is intentional: the neumorphic card was removed to make the number feel more immediate and less boxed-in.

**Over-budget variant:** Hero figure is red (`--spent`), context line changes to "You're over budget · X days to salary", and a banner (danger variant) appears above the hero.

**Component:** the available-to-spend hero (home feature module).

**Data source:** a reactive bucket-balance value, parameterized for the Expense bucket — the running confirmed balance of the Expense bucket, converted from minor units to ₹ for display (÷100).

### Budget Ring / Progress Ring (Reusable Component)

The circular progress ring (the budget-ring component) is retained as a reusable analytics/chart component — it is no longer the Home screen hero. Design rules (applicable wherever the ring is used):
- Outer ring: large neumorphic raised circle (`--neu-raised` or `--neu-raised-lg`)
- Inner well: inset circle (creates depth)
- Arc: indigo gradient stroke, round line caps (`stroke-linecap: round`)
- Center: overline label + amount value + sub-label
- Threshold behavior: when budget hits ~80% spent, the stroke color shifts toward `--warning`; when over budget, shifts to `--danger` (exact implementation TBD in feature planning)

---

## Phone Mockups (In-Context References)

The UI kit includes four fully rendered phone mockups (§41 — "In context: Phone mockups"). Each demonstrates token application in a real screen layout.

| Mockup | Screen | Key patterns shown |
|--------|--------|--------------------|
| Home | Main home screen (Mid-Cycle state) | "AVAILABLE TO SPEND" hero (bare accent figure, no ring), stat tiles row (Daily Budget + Top Category), piggy chip, Recent Activity entry rows, FAB, bottom nav (active state) |
| Income list | Income section | List container with `--neu-raised`, leading icon chips, amount `.in` color, `.badge-confirmed`, tabs |
| Onboarding split | Split setter setup | Stepper progress, split setter component, full-width `.btn-primary` |
| Confirmation popup | Income confirm | Confirmation popup with editable amount input, `.btn-ghost` + `.btn-primary` action row |

**Note on the Home mockup:** The §41 phone mockup in the UI kit still shows the legacy budget ring (it has not been re-rendered). The canonical reference for the redesigned Home screen is `design/hundi_design.pen` frames `pTS7O` (empty), `W9558` (mid-cycle), `W20nqV` (FAB menu), `xeIgV` (over-budget), `G3ow2P` (action-needed), and `docs/planning/04-home-screen.md`. The `.phone-*` sizing classes remain useful for any component that appears inside a phone-frame context.

These mockups are the reference for pixel-accurate implementation. When in doubt about exact sizing inside a phone screen context, check the §41 phone mockup section of the UI kit — it uses slightly smaller values than the full-size component variants.

---

## Implementation Guide (Stack-Neutral)

This section is the primary implementation guide. The token values, ratios, and shadow offsets documented in earlier sections are what you port to your platform's theming mechanism. The source of record for rendered output is always the UI kit reference implementation — run it and view all components rendered at native fidelity.

The guidance below is framework-neutral. Where the reference build uses a specific UI toolkit's theming primitives, this doc describes the *concept* (a theme-resolved design-token set, one set per light/dark theme) so you can map it onto whatever your stack provides — a theme object, a context provider, CSS custom properties, a design-token package, etc. The key principle: **every color, shadow, type, spacing, radius, and motion value resolves through a theme-aware token set so the light/dark switch is a single swap, never a per-widget conditional.**

### Theme System Architecture

The reference implementation groups design tokens into **five theme-resolved token sets** — each is a coherent group of named values that flips as a unit between the light and dark themes. Model these however your stack expresses themed tokens (a theme extension, a token namespace, a set of CSS variables, etc.):

| Token set | What it carries |
|-----------|-----------------|
| **Neu shadows** | Neumorphic raised drop-shadow presets (raised XL→XS) + `insetFill` (a flat color approximation for small ≤40px icon wells) |
| **Neu tints** | 7 alpha-derived tokens that flip with theme mode: `divider`, `dividerStrong`, `tintAccent`, `tintAccentHi`, `focusRing`, `surfaceOverlay`, `info` |
| **Semantic colors** | The 4 finance-domain colors: `spent`, `income`, `invested`, `saved` (plus their gradients, `success`, `accent`, `accentSoft`) |
| **Category palette** | 8-hue category ring for expense category / savings reason / investment type tinting |
| **Text styles** | 15 named kit type styles (display, h1–h4, bodyLg, body, caption, overline, mono, label, labelSm, meta, micro, number) |

These are resolved from the active theme anywhere in the UI tree. Conceptually:

```
shadows  = theme.neuShadows          // shadows.raised → the standard raised preset
semantic = theme.semanticColors      // semantic.spent → #EF4444 light / #F87171 dark
tints    = theme.neuTints            // tints.divider → the faint divider color
text     = theme.textStyles          // text.overline → the overline named style
```

The names above (`raised`, `spent`, `divider`, `overline`, …) are the binding token names; the resolution mechanism (theme lookup, provider, variable read) is yours.

#### Neu shadows token set

Carries the raised drop-shadow presets plus `insetFill` — a flat color shortcut for small recessed icon wells (≤40px tiles) where the full inset rendering would be visual overkill.

**Field inventory:**

| Field | Type | Usage |
|-------|------|-------|
| `raisedXl` | shadow-list | Hero surfaces, phone mockup frames |
| `raisedLg` | shadow-list | Budget ring outer frame, celebration card |
| `raised` | shadow-list | Standard cards, app bar, sidebar |
| `raisedSm` | shadow-list | Entry rows, icon buttons, nav pills |
| `raisedXs` | shadow-list | Chips, badges, tiny elements |
| `insetFill` | color | Small icon tile backgrounds (40×40px wells in list rows / entry rows). Flat color that reads as recessed on a raised card — avoids the full inset rendering on tiny tiles. |

Each `raised*` value is a list of two drop shadows (light top-left + dark bottom-right) — see the Neumorphic Shadow Presets table for exact offsets/blurs. **Inset** surfaces are not expressible as drop shadows on many toolkits; they use the dedicated inset-rendering component (see Implementation Notes). `insetFill` is the lightweight flat-color path for elements too small to benefit from full inset rendering (≤40px tiles).

The four shadow tone constants (`shadowLight`/`shadowDark`, one pair per theme) are the source colors every preset draws from — see the Utility Colors table.

#### Neu tints token set

Carries 7 alpha-derived tokens that flip with theme mode. These exist because most toolkits' built-in color scheme has no slot for "subtle divider" or "accent hover tint", and the alpha-over-base-hue values differ between light and dark (text-secondary changes from `#6B6E82` light to `#A0A4B8` dark — a different base hue). Bake the values as constants for zero runtime allocation.

| Token | Light | Dark | Usage |
|-------|-------|------|-------|
| `divider` | `#6B6E82 @ 12%` | `#A0A4B8 @ 12%` | List dividers, card edges, faint separators |
| `dividerStrong` | `#6B6E82 @ 20%` | `#A0A4B8 @ 20%` | Outlined button borders, focused field rings |
| `tintAccent` | `accent @ 8%` | `accent @ 8%` | Hover wash / selected list-row backdrop |
| `tintAccentHi` | `accent @ 20%` | `accent @ 20%` | Active chip fill, high-emphasis selection |
| `focusRing` | `accent @ 12%` | `accent @ 12%` | Keyboard focus indicator under focused element |
| `surfaceOverlay` | `accentSoft @ 40%` | `accentSoft @ 40%` (same) | Scrim behind modals and bottom sheets |
| `info` | `#3B82F6` (blue) | `#60A5FA` (lighter blue) | Informational banners, tips, neutral notifications |

(`@ N%` = the base hex at N% opacity.) These tints use a **hard swap** between light and dark — they don't interpolate.

#### Semantic colors token set

Carries the finance-domain colors that cycle with dark mode. Conceptually it holds 9 values: `spent` + `spentGradient`, `invested` + `investedGradient`, `saved` + `savedGradient`, `success`, `accent`, `accentSoft`. The values map as:

| Token | Light | Dark | Meaning |
|-------|-------|------|---------|
| `spent` | `#EF4444` | `#F87171` | Red — expense entries, destructive actions |
| `invested` | `#6366F1` | `#8B8FFF` | Indigo — investment entries, active states (= accent; "forward money") |
| `saved` | `#F59E0B` | `#FBBF24` | Amber — savings entries, pending states |
| `success` | `#10B981` | `#34D399` | Green — income confirmed, success states |
| `accent` | `#6366F1` | `#8B8FFF` | Indigo — primary CTA, active nav |
| `accentSoft` | `#A5A9FF` | `#A5A9FF` | Soft indigo — hover/focus highlights (both modes) |

`spentGradient`/`investedGradient`/`savedGradient` are the gradient variants of the three bucket colors. These colors use a **hard swap** between light and dark — brand colors do not animate.

#### Text styles token set

The mirror of the design kit's reusable type-style components — 15 named styles so callers reference `text.overline` instead of re-deriving specs inline. This is the **kit-true** path. If your toolkit ships its own built-in text-style slots, you may additionally fill those for the toolkit's own widgets (see the toolkit-slot mapping table below) — but Hundi-authored components use these 15 named styles.

| Name | Font | Size | Weight | LS | LH | Color |
|------|------|------|--------|----|----|-------|
| `display` | Plus Jakarta Sans | 56 | w800 | -1.0 | 1.15 | primary |
| `h1` | Plus Jakarta Sans | 40 | w700 | -0.8 | 1.15 | primary |
| `h2` | Plus Jakarta Sans | 28 | w700 | -0.5 | 1.15 | primary |
| `h3` | Plus Jakarta Sans | 20 | w600 | -0.2 | 1.15 | primary |
| `h4` | Plus Jakarta Sans | 16 | w700 | -0.2 | 1.15 | primary (later addition — mirrored to .pen) |
| `bodyLg` | Inter | 18 | w400 | 0 | 1.4 | primary |
| `body` | Inter | 15 | w400 | 0 | 1.4 | primary |
| `label` | Inter | 14 | w600 | 0 | 1.4 | primary (later addition) |
| `caption` | Inter | 13 | w500 | 0 | 1.4 | secondary |
| `labelSm` | Inter | 12 | w600 | 0 | 1.4 | secondary (later addition) |
| `overline` | Inter | 11 | w700 | 1.2 | 1.4 | secondary (pre-uppercase strings — does NOT uppercase) |
| `mono` | **Roboto Mono** | 13 | w500 | 0 | 1.4 | accent |
| `meta` | Inter | 10 | w700 | 1.0 | 1.4 | secondary |
| `micro` | Inter | 10 | w500 | 0 | 1.4 | secondary |
| `number` | Plus Jakarta Sans | 40 | w800 | -0.5 | 1.15 | primary (tabular figures) |

**Mono font note:** the `mono` style uses Roboto Mono — the kit-true choice. JetBrains Mono was previously documented as the mono font but was never committed to the codebase. JetBrains Mono remains a valid alternative if the decision is reversed.

**No `amount` style** — the kit has none. Big gradient numbers use the `number` style with a gradient text fill applied by the amount-text component.

Reference styles by name — e.g. `text.overline` for an eyebrow label, `text.number` for a hero amount (the caller adds the gradient fill). All sizes/spacing/heights come from the numeric type tokens below — no raw numeric literals inside the style definitions.

#### Numeric type tokens

Numeric typography constants — font-size, line-height, and letter-spacing scales — that the named text styles are built from. Use these for any inline override that needs a value not covered by a named style.

| Category | Tokens |
|----------|--------|
| Font sizes | `fs10`, `fs11`, `fs12`, `fs13`, `fs14`, `fs15`, `fs16`, `fs18`, `fs20`, `fs26`, `fs28`, `fs40`, `fs44`, `fs56` |
| Line heights | `lhTight` (1.1) · `lhHeadline` (1.15) · `lhBody` (1.4) · `lhLoose` (1.5) · `lhRelaxed` (1.55) |
| Letter spacings | `lsTightest` (-1.0) · `lsTight` (-0.8) · `lsSnug` (-0.5) · `lsBaseTight` (-0.2) · `lsNormal` (0) · `lsSpaced` (0.5) · `lsWide` (1.0) · `lsWidest` (1.2) |

#### Registering the token sets in the theme

Both the light and dark themes register all five token sets so a single theme swap re-resolves every value:

```
buildTheme(brightness):
  return Theme(
    ...standard toolkit color/text properties for `brightness`...,
    tokenSets: [
      neuShadows[brightness],
      neuTints[brightness],
      semanticColors[brightness],
      categoryPalette[brightness],
      textStyles(textPrimary, textSecondary, accent),   // bound to this theme's colors
    ],
  )
```

**Note on background vs surface:** prefer your toolkit's "surface" color slot plus an explicit page/scaffold background color over a deprecated generic "background" slot. The reference build sets the surface slot to `--bg` and the page background directly to `--bg`.

---

### Design Token → Value Mapping (Colors)

Each design-token color resolves to the light/dark hex below. Group these into the appropriate token set from your theme (semantic finance colors → the semantic-colors set; divider/info → the tints set; the rest → a base color namespace). The token names and values are binding.

| Design token | Token name | Light | Dark |
|--------------|-----------|-------|------|
| `--accent` | `accent` | `#6366F1` | `#8B8FFF` |
| `--accent-soft` | `accentSoft` | `#A5A9FF` | `#A5A9FF` |
| `--bg` | `bg` | `#E4E9F2` | `#1E2028` |
| `--bg-elevated` | `bgElevated` | `#ECEFF7` | `#252832` |
| `--text-primary` | `textPrimary` | `#2A2D3E` | `#F5F5FA` |
| `--text-secondary` | `textSecondary` | `#6B6E82` | `#A0A4B8` |
| `--text-muted` | `textMuted` | `#A0A4B8` | `#6B6E82` |
| `--danger` | `danger` (= `spent`) | `#EF4444` | `#F87171` |
| `--success` | `success` | `#10B981` | `#34D399` |
| `--info` | `info` (tints set) | `#3B82F6` | `#60A5FA` |
| `--shadow-dark` | `shadowDark` (per-theme) | `#A3B1C6 @ 55%` | `#000000 @ 50%` |
| `--shadow-light` | `shadowLight` (per-theme) | `#FFFFFF @ 95%` | `#FFFFFF @ 4%` |
| `--divider` | `divider` (tints set) | `#6B6E82 @ 12%` | `#A0A4B8 @ 12%` |
| `--overlay` | `scrim` | `#000000 @ 32%` | same |
| `--entry-allocation` | `entryAllocation` | `#059669` | `#34D399` |
| `--entry-spend` | `entrySpend` | `#EF4444` | `#F87171` |
| `--entry-transfer-out` | `entryTransferOut` | `#C2410C` | `#FB923C` |
| `--entry-transfer-in` | `entryTransferIn` | `#7C3AED` | `#C084FC` |

(`@ N%` = the hex at N% opacity.) Semantic finance colors live in the **semantic-colors token set** (see above); `divider` and `info` live in the **tints set**; the rest live in a base color namespace.

Entry-kind colors are static tokens (not part of the semantic-colors set, which covers only the four finance-domain tokens: spent, income, invested, saved). They are resolved at runtime by the **entry-color resolver** (given an entry + the active theme's brightness, returns the correct light/dark value).

The accent gradient is a top-left → bottom-right linear gradient:

```
accent gradient (light): topLeft #6366F1 → bottomRight #8B8FFF
accent gradient (dark):  topLeft #7C83FD → bottomRight #A5A9FF
```

#### Typography

All three fonts are freely available (OFL-1.1 / Apache 2.0, free for commercial use). Bundle the font files as app assets or load them at runtime from a font-delivery service in your stack and cache to device on first load (offline-friendly after the first run). Each font variant is roughly 250 KB; internet is required only on the first launch (fine — the user installs the app from a store).

A typography builder takes the primary and secondary text colors for the active theme and produces a color-bound set of named styles — the 15 named styles documented in the Type Scale section above.

**Toolkit-slot mapping (optional).** If your UI toolkit provides built-in text-style slots that its own widgets read internally (buttons, inputs, etc.), fill those slots from the same scale. The reference build uses these slot assignments — treat this as a compatibility layer; Hundi-authored components use the 15 named styles instead.

| Toolkit slot | Kit equivalent | Size | Weight | Font | Letter spacing | Notes |
|---------|---------------|------|--------|------|----------------|-------|
| `displayLarge` | hero amount display | 44 | `w800` | Plus Jakarta Sans | `-0.8` | Amount display, hero numerals |
| `displayMedium` | large hero display | 32 | `w700` | Plus Jakarta Sans | `-0.5` | Splash, large greetings |
| `displaySmall` | Kit H2 | 28 | `w700` | Plus Jakarta Sans | `-0.5` | Intro/section titles (height 1.15) |
| `headlineLarge` | Kit Body-LG | 18 | `w400` | Inter | `0` | Lead paragraphs, intro screens (repurposed slot — body style despite the name) |
| `headlineMedium` | | 18 | `w700` | Plus Jakarta Sans | `0` | |
| `headlineSmall` | | 16 | `w600` | Plus Jakarta Sans | `0` | |
| `titleLarge` | | 16 | `w600` | Inter | `0` | UI labels, section headers |
| `titleMedium` | | 14 | `w600` | Inter | `0` | |
| `titleSmall` | | 13 | `w600` | Inter | `0` | |
| `bodyLarge` | Kit Body | 15 | `w400` | Inter | `0` | Standard running text |
| `bodyMedium` | | 14 | `w400` | Inter | `0` | |
| `bodySmall` | Kit Caption | 13 | `w400` | Inter | `0` | Secondary info (secondary color) |
| `labelLarge` | | 14 | `w600` | Inter | `0` | Button labels |
| `labelMedium` | | 12 | `w600` | Inter | `0` | (secondary color) |
| `labelSmall` | Kit Overline | 11 | `w700` | Inter | `0.4` | Overlines, eyebrows (secondary color) |

**Prefer the 15 named styles for new widgets** — they are the kit-true path with cleaner semantic names. The toolkit slots above exist for backward compatibility and for the toolkit's own widget layer.

**Letter spacing units:** if your toolkit expresses letter-spacing in logical pixels rather than `em`, convert: `-0.02em` at 40px = `-0.8`. Use the numeric type tokens rather than raw numbers.

**Hero amount (`number`):** no `amount` style exists — use the `number` style (Plus Jakarta Sans 40px/w800, tabular figures) with the accent gradient applied as a text fill (see Gradient Text under Implementation Notes). Implemented by the amount-text component.

#### Spacing

| Token | Value |
|-------|-------|
| `--space-1` | `4` |
| `--space-2` | `8` |
| `--space-3` | `12` |
| `--space-4` | `16` |
| `--space-5` | `24` |
| `--space-6` | `32` |
| `--space-7` | `48` |
| `--space-8` | `64` |
| `--space-9` | `96` |

#### Border Radius

| Token | Value |
|-------|-------|
| `--r-xs` | `8` |
| `--r-sm` | `12` |
| `--r-md` | `20` |
| `--r-lg` | `28` |
| `--r-xl` | `40` |
| `--r-pill` | `999` (full pill) |

#### Motion

| Token | Value |
|-------|-------|
| `--dur-fast` | `0.18s` (180 ms) |
| `--dur-med` | `0.3s` (300 ms) |
| `--dur-slow` | `0.5s` (500 ms) |
| `--ease-out` | `cubic-bezier(0.16, 1.0, 0.3, 1.0)` |
| `--ease-in-out` | `cubic-bezier(0.65, 0.0, 0.35, 1.0)` |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1.0)` |

Reduced motion: read the OS/platform "reduce/disable animations" accessibility flag — if true, skip all non-essential transitions.

---

### Toolkit Color-Scheme Property Mapping

If your UI toolkit has a built-in color-scheme object that its own widgets read, populate it from these tokens:

| Color-scheme property | Token source |
|-----------------------|--------------|
| `primary` | `--accent` (`#6366F1`) |
| `onPrimary` | `--text-on-accent` (`#FFFFFF`) |
| `surface` | `--bg-elevated` |
| `onSurface` | `--text-primary` |
| `surfaceContainerHighest` | `--bg` (base page background) |
| `error` | `--danger` |
| `onError` | `#FFFFFF` |

The page/scaffold background color is set directly to `--bg` — not derived from the color-scheme object.

---

### Component Registry

Every component in the UI kit has a canonical name. This is the single source of truth — `docs/tech-overview.md` references the same names. The reference build organizes components into modules (a shared/core layer for cross-feature components, and feature modules for feature-local ones). The "shadow technique" column describes *how* the neumorphic look is produced: a **raised** element is a pair of drop shadows (light top-left + dark bottom-right); an **inset** element (text fields, switch/slider tracks, segmented containers, active nav wells, etc.) cannot be a drop shadow on many toolkits, so it uses the dedicated inset-rendering component (Tier 1 = the standard inset renderer; Tier 2 = a low-level 2D-canvas painter reserved for hero visuals like the budget-ring well). See Implementation Notes for both techniques.

#### Actions

| Component (kit ref) | Canonical name | Shadow technique |
|---------------------|----------------|------------------|
| `.btn-primary` | Primary button | raised-sm drop-shadow pair + indigo glow |
| `.btn-secondary` | Secondary button | raised drop-shadow pair |
| `.btn-tonal` | Tonal button | raised-sm drop-shadow pair |
| `.btn-outlined` | Outlined button | Flat (no shadow) — border only |
| `.btn-ghost` | Ghost button | Flat (no shadow) |
| `.btn-danger` | Danger button | raised drop-shadow pair |
| `.btn-icon` | Icon button | raised drop-shadow pair; pressed state: inset render |
| `.fab` (primary) | FAB | raised drop-shadow pair + indigo glow; no inset state |
| `.fab.mini` | FAB (mini variant) | Same as FAB |
| `.fab.extended` | FAB (extended/labeled variant) | Same as FAB |
| Segmented control | Segmented control | Container: inset render; active segment pill: raised-sm drop-shadow pair |

**Naming rationale:** the reference build prefixes bespoke component names with the product name (e.g. a "Hundi-card") to avoid collision with the toolkit's own primitives. Generic primitives (text, icon) stay unprefixed. Apply the equivalent convention in your stack.

#### Input

| Component (kit ref) | Canonical name | Shadow technique |
|---------------------|----------------|------------------|
| `.neu-input` / text fields | Text field | Inset render |
| Amount input (₹ prefix row) | Amount field | **Preset of the text field** — same chassis, same inset render; adds ₹ prefix, tabular digits, minor-unit (paise) conversion, Indian lakh-comma formatting. Never combined with an inline button. |
| Search bar | Search bar | Inset render |
| Date picker | Date picker | raised drop-shadow pair (container); date cells use raised-xs on selection |
| `.slider` | Slider | Track: inset render; thumb: raised-sm drop-shadow pair |
| `.checkbox` | Checkbox | Unselected: inset render; checked: raised-xs + gradient fill |
| `.radio` | Radio | Outer ring: inset render; selected dot: gradient fill (no shadow) |
| `.switch` | Switch | Track: inset render; thumb: raised-sm drop-shadow pair |

#### Containment

| Component (kit ref) | Canonical name |
|---------------------|----------------|
| `.card` (raised) | Card |
| `.card-outlined` | Card (outlined variant) — `divider`-tint border (2px, theme-aware) |
| `.card-filled` | Card (filled variant) — uses the inset render |
| `.card-mini-*` (stat card) | Stat card |
| List item / entry primitive | List item — 1–3 line row with leading icon well (inset render), `selected` tint, `disabled` state |
| Divider (full-width / inset / middle / vertical) | Divider — uses the `divider` tint; pass start/end indent for inset/middle variants; vertical orientation for inline separators |
| Dialog | Dialog |
| Confirmation popup | Confirmation popup |
| Alert popup | Alert dialog |
| Bottom sheet | Bottom sheet |

#### Communication

| Component (kit ref) | Canonical name |
|---------------------|----------------|
| `.banner` | Banner |
| `.snackbar` | Snackbar |
| `.tooltip` | Tooltip |
| `.badge-*` / status badges | Status badge |
| `.badge-notification` | Notification badge |
| `.chip` / `.chip.selected` | Chip |
| Linear progress bar | Linear progress |
| Circular progress ring | Progress ring |
| Circular spinner | Spinner |
| Skeleton loading | Skeleton loader |
| Empty state | Empty state |
| Inline error card (async failure) | Error card |

#### Navigation

| Component (kit ref) | Canonical name | Shadow technique |
|---------------------|----------------|------------------|
| `.app-bar` | App bar | raised drop-shadow pair |
| `.bottom-nav` | Bottom nav | Outer pill: raised drop-shadow pair; active item well: inset render |
| `.tabs` / `.tab` | Tab bar | raised-sm pair (inactive); gradient fill (active tab) |
| `.stepper` | Stepper | Upcoming dots: inset render (inset-sm); active dot: raised-sm + gradient fill |
| `.month-pill` (full-size) | Month pill selector | Inactive: raised-sm pair; active: gradient fill (flat, no shadow) |
| `.phone-month` (compact) | Month pill selector (compact variant) | Same as full-size; no glow on active state (compact omits the glow) |

#### Display

| Component (kit ref) | Canonical name |
|---------------------|----------------|
| `.list` / `.list-item` (generic) | List item |
| `.entry-row` (entry card) | Entry row |
| Section divider / label | Section divider |
| Divider line (hairline) | Divider |
| `.list-leading` icon container | Inset container — used as the leading slot inside list items and entry rows |

#### Hundi Patterns

These are product-specific components with no generic analog. They live in the shared/core layer (not a single feature) because they are used across multiple features (home, onboarding, all entry screens).

| Component (kit ref) | Canonical name | Shadow technique |
|---------------------|----------------|------------------|
| Budget ring (§36) | Budget ring | Hybrid — a pie/donut chart for the arc (2 sections: filled + track); Tier-2 inset render for the inner well; raised-lg drop-shadow pair for the outer frame. See the budget-ring composition pattern below. **Note: no longer the Home screen hero — see the available-to-spend hero below.** |
| Split setter (§37) | Split setter | Container: raised drop-shadow pair; split bar track: inset render |
| Confirmation popup (§38) | Confirmation popup | Container: raised-xl drop-shadow pair; amount input inside: inset render |
| Entry rows (§39) | Entry row | raised-sm drop-shadow pair; leading icon well: inset render (inset-sm); 4px colored kind-bar uses the `entry*` tokens via the entry-color resolver |
| Piggy bank card (§40) | Piggy card | raised drop-shadow pair; progress bar: linear progress with indigo→green gradient fill |
| Celebration card (§41) | Celebration card | Gradient background — flat (no neumorphic shadows on any child) |
| Upcoming section | Upcoming section | Entry rows: raised-sm drop-shadow pair (same as the entry row) |
| Amount text (gradient hero) | Amount text | No shadow — gradient text fill only |
| Universal bucket summary card | Bucket summary card | raised drop-shadow pair (`--neu-raised`); Remaining number color resolved from health thresholds at runtime |

**Home Screen Components (v2.1 redesign — bare hero, no ring):**

| Component | Canonical name | Notes |
|-----------|----------------|-------|
| Home hero (available-to-spend) | Available-to-spend hero | No shadow, no card — bare accent figure on page background. Overline + hero amount + context line. Color: `--accent` (normal) / `--spent` (over-budget). |
| Stat tiles row | Stat tiles | Two inset tiles side by side: Daily Budget + Top Category. Each tile: inset container with `--r-md`. |
| Piggy chip | Piggy chip | Compact inset pill showing total parked across active piggies. Trailing chevron navigates to the Piggy Banks list. Hidden when the active-piggy count is 0. |
| Recent Activity list | Recent activity list | Up to 5 most recent confirmed entries (from a reactive recent-entries value). Each row is an entry row. Empty state: "No entries yet." |
| Empty home hero | Empty home hero | Shown when no income ever confirmed. Accent gradient raised card with icon, copy, and "Add my first income" CTA. |
| Action needed card | Action needed card | Amber stroke raised card for pending recurring confirmations (State 5). One card per pending item. Taps to the confirmation popup. |
| FAB speed-dial menu | FAB menu | FAB overlay (State 3). Speed-dial with scrim. Items: Add Expense / Add Income / Add Investment. Driven by a local open/closed boolean state. |

---

### Implementation Notes (Common Gotchas)

These are things that look straightforward in the UI kit but require care to reproduce — they hold across stacks.

#### Inset wells (neumorphic inputs and active nav)

Many UI toolkits' drop-shadow primitive has no `inset` mode — it only casts shadows outward. CSS expresses an inset shadow with the `inset` keyword; if your stack supports that directly, use it. Where it doesn't, use the two-tier approach below:

- **Tier 1 (primary):** the inset-render component — a gradient (or equivalent) that simulates the recessed look with zero dependencies. Used for all standard inset surfaces (text fields, switch tracks, slider tracks, segmented control container, checkbox/radio unselected, active nav item, stepper upcoming dots).
- **Tier 2 (hero only):** a low-level 2D-canvas painter for the budget ring inner well where visual fidelity is highest priority.

Three external packages were evaluated and rejected (see "Rejected Approaches" below). See the Neumorphism Techniques subsection for both rendering algorithms.

#### Gradient text (hero amounts)

To paint the indigo accent gradient *into* the glyph shapes of a number: clip/mask the gradient to the rendered text. (CSS: `background-clip: text`. Many toolkits: render the text in a solid fill, then mask a gradient onto the text's pixels.) Use the `number` style as the base. Implemented by the amount-text component.

#### Segmented control width (must hug content)

The segmented container must size to its content and left-align — never stretch to fill its row, or the inset pill illusion breaks. Use whatever your layout system offers to force intrinsic (shrink-to-content) width and start-alignment. (CSS: `width: fit-content; align-self: flex-start`.)

#### Dialog sizing (must hug content, not stretch)

The dialog must shrink-wrap its content in BOTH dimensions, then center on screen — otherwise a flex/stack parent stretches it to fill. Force intrinsic width and height on the dialog container. (CSS: `width: fit-content; height: fit-content; align-self: flex-start`.) Note: intrinsic-sizing passes can be expensive — acceptable in dialogs, avoid in list items.

#### FAB spring animation

The spring curve `cubic-bezier(0.34, 1.56, 0.64, 1)` briefly overshoots 1.0 (the bounce). If your stack has only a generic "elastic" curve, it may overshoot more than intended — prefer expressing the exact cubic-bezier. Drive a scale animation on press/hover with it.

#### Budget ring arc renderer

Render the arc as a 2-section donut/pie chart (filled arc + unfilled track) using your stack's chart library, with the center hole sized to leave room for the inner well. Start the arc at 12 o'clock (`-90°` offset). The composition (layered, back to front):

1. Outer circular frame with the raised-lg drop-shadow pair — the neumorphic frame
2. The arc (filled + track) — fills the frame
3. The inner well (Tier-2 inset render)
4. Centered hero amount label

**Arc gradient:** if your chart library only accepts a single color per section, mask a gradient over the whole chart to produce the gradient stroke. Validate visually against the §36 Budget Ring section of the UI kit.

For a 240px ring, a 90px center radius leaves a 180px inner circle — sized to match the inner well.

#### Reduced motion

Read the OS/platform "reduce/disable animations" accessibility flag in your render path — when true, show the final state immediately with no transition.

---

### Neumorphism Techniques — Raised and Inset

This subsection covers the two rendering patterns needed to implement neumorphism: the **raised** pattern (a pair of drop shadows) and the **inset/well** pattern. Both are needed — no single primitive covers both on most toolkits.

#### Two-tier inset strategy

Where a toolkit has no native inset shadow, the inset look is produced one of two ways:

| Tier | Pattern | Applied to |
|------|---------|-----------|
| **Tier 1 — Primary** | Inset render (gradient fake, or a true inset if your stack supports it) | Text fields, switch tracks, slider tracks, segmented control container, checkbox/radio unselected rings, progress track backgrounds, active nav item well, stepper upcoming dots |
| **Tier 2 — Fallback** | Low-level 2D-canvas painter | Budget ring inner well (hero element); potentially other hero visuals where the gradient fake reads as visually less crisp |

**Tier 1** is zero-dependency and renderer-agnostic. Use it everywhere unless the visual output is clearly insufficient. **Tier 2** is reserved for the budget ring inner well — the signature hero element — where pixel-perfect rendering is expected.

(Note: the reference build later upgraded its Tier-1 inset to a true 2D-canvas implementation — see `docs/feature_flow/neumorphism-system.md` for the current technique deep-dive.)

#### Why a single drop shadow is not enough

A single-sided drop shadow reads as Material elevation, not neumorphism. Neumorphism needs two opposite shadows (light + dark) on raised elements, and a recessed *inset* look on wells. The inset tokens (`--neu-inset`, `--neu-inset-sm`, `--neu-pressed`) describe shadows on the *inside* of the shape — which many toolkits' drop-shadow primitive cannot express. A different approach is needed for recessed wells, input tracks, and the active nav item.

#### Pattern 1 — The raised element (two drop shadows)

All raised surfaces use two drop shadows with opposite offsets: a light shadow top-left (the highlight from the simulated light source) and a dark shadow bottom-right (the cast shadow), both with the same blur. For `--neu-raised` (light mode):

```
RAISED element (e.g. standard card):
  fill         = surface       // MUST exactly match the page background
  borderRadius = (per element)
  shadows:
    light shadow:  color #FFFFFF @ 95%,  offset (-6, -6),  blur 14
    dark  shadow:  color #A3B1C6 @ 55%,  offset (+6, +6),  blur 14
```

Resolve the offsets/blurs from the chosen raised preset (see the Neumorphic Shadow Presets table) and the tone colors from the active theme — do not hardcode.

#### Pattern 2 — The inset well

The recessed look places the shadow tone at the top-left (where a top-left light source can't reach a concave dip) and the highlight tone at the bottom-right. If your stack supports true inset shadows, use them directly with the `--neu-inset*` offsets/blurs. If it does not, approximate with a top-left → bottom-right gradient:

```
INSET well (text field / switch track / slider track / segmented container / ring inner well):
  borderRadius = (per element; pill for inputs)
  gradient (topLeft → bottomRight), 3 stops:
    0.0:  shadowDark  @ ~40%   // darker at top-left — no light reaches here
    0.5:  surface              // base surface color in the middle
    1.0:  shadowLight @ ~30%   // lighter at bottom-right — light reflection
```

Opacities and stops are tunable — adjusting the top-left opacity (~0.3–0.5) changes perceived depth; the key is that the gradient runs dark-to-light from top-left to bottom-right. Encapsulate this in one shared **inset-render component** so every inset element shares a single implementation.

#### Pattern 3 — Tier 2: low-level 2D-canvas painter

Used only for hero widgets where the gradient approximation reads as visibly less crisp — currently the budget ring inner well. Algorithm (draw on a 2D canvas, no packages):

```
PAINT inset well on canvas of given size:
  rrect = rounded-rect for (size, borderRadius)
  1. fill rrect with `surface`
  2. clip drawing to rrect (so shadows stay inside the shape)
  3. draw rrect shifted by (+offset, +offset) with color = shadowDark,
        applying a normal blur of `blurRadius`      // dark inset, top-left
  4. draw rrect shifted by (-offset, -offset) with color = shadowLight,
        applying a normal blur of `blurRadius`      // light inset, bottom-right
  5. un-clip
  repaint only when surface / shadow tones / blur / offset change
```

**Tune to match the kit.** Reference inset values for the budget ring inner well are `inset 4px 4px 8px shadowDark` / `inset -4px -4px 8px shadowLight`. Start with `offset: 4, blur: 8` and compare against the §04 Elevation section of the UI kit; adjust until the well depth matches, then record the tuned values as constants so no future session re-tunes from scratch.

#### Tonal shadow derivation

Shadow tones can be derived from the surface color rather than pure black/white — blend the surface toward black for the dark tone and toward white for the light tone:

```
shadowDark(surface)  = blend(surface, black, 0.2)
shadowLight(surface) = blend(surface, white, 0.8)
```

Hundi uses explicit static shadow tone tokens whose values match the §04 Elevation section of the UI kit. The derivation above is useful if new surfaces with a non-`--bg` base color are added later (e.g., a colored onboarding panel). For all current surfaces that share `--bg`, use the static tokens.

Luminance awareness: on darker surfaces, increase the dark-shadow weight and decrease the light-shadow weight. Compute surface luminance to pick proportions if a generalized inset component must support both light and dark base surfaces without a theme switch.

#### Animation pattern — press feedback

For press feedback (e.g., a button's active state), swap the *entire* decoration between two pre-built states rather than animating the blur radius — animating blur in a tight loop is expensive.

```
ON press-state change (animate over ~180ms / `--dur-fast`, ease-out):
  if pressed:  use the INSET decoration  (Pattern 2 gradient on the same shape)
  else:        use the RAISED decoration (two drop shadows, raised-sm)
```

**Performance rule:** never animate a shadow's blur radius in a tight loop or inside a scrolling list. Swap between two pre-built decoration states instead and let the animated-container interpolation handle the transition safely.

---

### Budget Ring Composition Pattern

Use one chart library for ALL chart-shaped widgets in Hundi — bar charts, line charts, pie charts, and the budget ring — for a consistent rendering surface, built-in animation, and a single API to learn.

The budget ring composes three stacked layers. In pseudocode:

```
BudgetRing(spent, total):
  percent = clamp(spent / total, 0, 1)

  RENDER (back to front, all centered in a 240×240 circle):

  # Outer neumorphic frame
  circular container, size 240×240:
    fill   = surface (= page background)
    shadow = raised-lg drop-shadow pair

  # Layer 1 — the arc (2-section donut/pie chart)
  chart:
    startOffset    = -90°        # 12 o'clock start
    centerHole     = 90px radius # leaves a 180px inner circle for the well
    sectionGap     = 0
    sections:
      filled: value = percent,     color = accent,            ringWidth = 8
      track:  value = 1 - percent, color = shadowDark @ 15%,  ringWidth = 8

  # Layer 2 — inner well + amount label
  inner well, size 180×180:
    inset render (Tier 2 painter), borderRadius = 90 (circle)
    centered child = amount label (total − spent), via the amount-text component
```

**Key conventions:**
- `-90°` start offset — arc starts at 12 o'clock (top), matching the UI kit's `rotate(-90°)`.
- 90px center hole — for a 240px ring (120px radius), a 90px hole leaves a 180px inner circle for the well.
- No gap between the filled and track sections.
- Arc gradient: if the chart only accepts a single color per section, mask the accent gradient over the whole chart (size the mask to the full 240×240 container; blend it on top of the arc). Validate visually against the §36 Budget Ring section of the UI kit, then record the final mask bounds.
- Phone mockup size: 170px outer, 125px inner (62.5px center hole) — parameterize the ring's size to support both contexts.

**Dependencies:** a chart library + the Tier-2 inset render. Pick equivalents in your stack.

---

#### Rejected Approaches — Inset Shadow Packages

For the reference build (a Flutter app), three external inset-shadow packages were evaluated and rejected. This is kept as research record; the underlying lesson is **prefer a zero-dependency two-tier inset approach over a third-party styling package that imposes a parallel styling API.** If your stack has a mature, well-maintained inset-shadow primitive with no renderer artifacts, you may use it directly.

| Package (Flutter ecosystem) | Reason rejected |
|------------------------------|-----------------|
| `flutter_inset_shadow` (~32,500 weekly downloads, 150/160 pub points) | An open rendering-artifact issue ("Blocky gradients" under the platform's default GPU renderer) on the launch platform. Shipping rendering artifacts on the primary platform in Phase 1 is unacceptable. Revisit only if the issue closes. Ref: the package's GitHub issue #4. |
| `flutter_neumorphic_plus` | Adopting it would require rebuilding the entire component layer around its parallel styling API, colliding with the locked-in token-set + component-registry architecture. The rewrite cost is not justified when the two-tier approach achieves the same visual result with no dependencies. |
| `animated_styled_widget` (~200 weekly downloads, 60/160 pub points) | Pre-1.0, extremely low adoption, introduces a parallel styling API, low quality score (missing docs/tests/analysis). Confirmed dead end. |

---

### Toolkit Color-Scheme Mapping (complete)

If your toolkit has a built-in color-scheme object its own widgets read, populate it as follows:

| Color-scheme property | Token source | Value (light / dark) |
|-----------------------|--------------|----------------------|
| `primary` | `--accent` | `#6366F1` / `#8B8FFF` |
| `onPrimary` | `--text-on-accent` | `#FFFFFF` |
| `secondary` | Same as `primary` | |
| `error` | `--danger` | `#EF4444` |
| `surface` | `--bg` | `#E4E9F2` / `#1E2028` |
| `onSurface` | `--text-primary` | `#2A2D3E` / `#F5F5FA` |
| `surfaceContainerHighest` | `--bg-elevated` | `#ECEFF7` / `#252832` |
| page/scaffold background | `--bg` | `#E4E9F2` / `#1E2028` |
| built-in text styles | the typography builder | All slots — see Typography section |
| token sets | the 5 token sets | Neu shadows, Neu tints, Semantic colors, Category palette, Text styles |

---

## Source Files / Modules

The reference build (a Flutter app) organizes its code as below. The **module/role** column is the portable part — mirror the *roles* in your stack's own file layout. File paths are the reference build's specifics.

| Module / role | Reference path | Purpose |
|---------------|----------------|---------|
| Visual source of truth | `design/hundi_design.pen` | The live UI kit — all design tokens, components, and rendered examples (41 sections, lazy-rendered at native fidelity) |
| Product context | `docs/overview.md` | User philosophy and feature scope that informs design decisions |
| Technical context | `docs/tech-overview.md` | Architecture — module structure, component map, theme system |
| Theme assembly (core) | `app_theme.dart` | Builds the light/dark themes — registers all 5 token sets, the color-scheme, the text styles, and page-transition config |
| Base colors (core) | `app_colors.dart` | Raw hex color constants + the semantic-colors set (spent/income/invested/saved) |
| Typography builder (core) | `app_typography.dart` | Produces the color-bound built-in text styles (toolkit-slot mapping) |
| Named text styles (core) | `app_text_styles.dart` | The 15 named kit type styles + ergonomic accessor |
| Numeric type tokens (core) | `app_type.dart` | Font-size, line-height, letter-spacing scales |
| Neu tints (core) | `app_tints.dart` | 7 alpha-derived tokens: divider, tintAccent, focusRing, etc. |
| Spacing tokens (core) | `app_spacing.dart` | Spacing scale (s1–s9) |
| Neu shadows (core) | `app_shadows.dart` | Raised XL→XS drop-shadow pairs + `insetFill` color |
| Radius tokens (core) | `app_radius.dart` | Radius scale |
| Motion tokens (core) | `app_motion.dart` | Duration + curve constants |
| Category palette (core) | `app_category_palette.dart` | 8-hue ring; `colorFor(value)` lookup |
| Card component (core) | `neu_card.dart` | Neumorphic card with elevated/outlined/filled variants |
| List item component (core) | `neu_list_item.dart` | Generic 1–3 line list row with inset leading well and selection state |
| Divider component (core) | `neu_divider.dart` | Theme-aware hairline divider (horizontal/vertical) using the `divider` tint |
| Inset render (core) | `neu_inset_container.dart` | True inset shadow (2D-canvas painter). Sizes: xs/sm/md. See `docs/feature_flow/neumorphism-system.md` for technique. |
| Inset painter (legacy, core) | `neu_inset_painter.dart` | Legacy Tier-2 skeleton. Superseded by the inset render above; kept for budget-ring inner-well tuning. |
| Budget ring (home feature) | `budget_ring.dart` | Chart arc + inset-render inner well + raised-lg outer frame |
| Error card (core) | `error_card.dart` | Inline async error display — card with `--danger` left border, message, retry ghost button. Used by all tab screens' error branch. |
| Bucket summary card (core) | `bucket_summary_card.dart` | Allocated / Spent / Remaining 3-line card. Optional `footnote` slot for "₹X in piggies" (Expense screen only). |
| Entry-color resolver (core data) | `bucket_entry_color.dart` | Maps an entry's `kind` to one of the four `entry*` tokens |

---

## Drift Risk: Where Kit and Doc Can Diverge

These are the areas most likely to fall out of sync if the UI kit is updated without updating this doc:

| Risk area | What to check |
|-----------|---------------|
| Home screen hero component | The available-to-spend hero renders a bare accent figure with no card or shadow. If the Home screen hero is ever re-wrapped in a card container, update this section AND `docs/planning/04-home-screen.md`. The budget ring is now a reusable analytics component — if it is reinstated as the Home hero in a future phase, the "Home Screen Hero" subsection in §Fintech Domain Patterns must be updated. |
| Shadow token values | The raw pixel values in `--neu-raised-*` are the source of truth. If shadow offsets change, update the neu-shadows token set (light + dark) and the Neumorphic Shadow Presets table above. |
| Inset shadow implementation | **RESOLVED** — the inset render uses a true 2D-canvas painter (not a gradient fake). The empty `inset`/`insetSm`/`pressed` drop-shadow fields were removed; an `insetFill` color was added for tiny ≤40px wells. The legacy Tier-2 painter skeleton is superseded. Three external packages were evaluated and rejected (see "Rejected Approaches") — still valid. See `docs/feature_flow/neumorphism-system.md` for current technique. |
| Celebration card button types | If the celebration flow changes (e.g., adding a third action), the flat-vs-pill button rule needs re-evaluation. |
| Confirmation popup actions | The kit currently uses Ghost + Primary. If a "Delete this entry" confirmation is added, it should use Danger + Primary instead. |
| Segmented control variants | The kit shows 2-item and 4-item variants. If a new use case adds icons, check the padding math and whether the pill still hugs content. |
| Split setter constraint | The 100% sum rule is a product rule (from `docs/overview.md`), not just a design rule. If the income model changes, the slider behavior may change too. |
| Month selector variants | Two variants exist (`.month-pill` full-size and `.phone-month` compact). Adding a third context risks inconsistency — keep them in sync. |
| Neumorphism on new gradient contexts | Any new screen with a non-`--bg` background (e.g., an onboarding hero panel, a themed section) must use flat styling, not neumorphic shadows. |
| Background vs surface color slot | Prefer your toolkit's "surface" color slot + an explicit page/scaffold background over a deprecated generic "background" slot. The reference build already uses surface + scaffold background directly. |
| Named styles vs built-in text slots | Both the 15 named text styles and the toolkit's built-in text slots define typography. If a size, weight, or font changes in one, check whether the other must change too. The kit-true path is the named styles; the built-in slots are the compatibility layer for the toolkit's own widgets. Keep the two in sync at any type-scale change. |
| `divider` token location | The `--divider` token lives in the **tints token set** (not the base color namespace). Any component referencing a stale static `divider` constant should migrate to the tints set's `divider`. |
| Card component rename | The card component was renamed and gained an `elevated`/`outlined`/`filled` variant enum. Any code importing the old name/path is broken. The Component Registry reflects the current name. |
| `insetFill` vs the inset render | `insetFill` is a flat-color shortcut for ≤40px icon wells. The inset render is the full 2D-canvas approach for standard inset surfaces (text fields, switch tracks, etc.). Do not substitute one for the other without considering element size — `insetFill` is cheaper but reads flat; the inset render is visually accurate. |
| Mono font (Roboto Mono vs JetBrains Mono) | The `mono` style uses Roboto Mono. The legacy doc described JetBrains Mono. If the kit decision changes, update the named style AND this doc AND the typography font-family table. |
| Budget ring arc gradient | If the chart library only accepts a single color per arc section, the gradient requires a mask wrapper. If the library later adds native gradient sections, drop the mask. Final tuned mask bounds must be recorded after visual validation. |
| Chip component naming | The Component Registry shows a single chip component. The kit now distinguishes 4 chip types (Assist/Filter/Input/Suggestion). If the component is split per type, update the registry accordingly — the current chip may need per-type subcomponents or a `chipType` parameter. |
| Flat/outlined chips | The kit explicitly omits the flat/outlined chip style. If future screens need a lower-emphasis chip (e.g., read-only tags, metadata labels), evaluate whether a borderless version of the chip can satisfy that need before reaching for a flat variant. |
| Kit section number drift | Section numbers are locked at §01–41 in the UI kit. If sections are added or reordered, all `§XX` references in this doc must be updated in the same session. |
| Loading indicator coverage | The spinner component currently covers the circular spinner only. The contained-chip loading state and the loading linear bar (§16) may need separate components or a single loading-indicator with a `variant` parameter covering all three. Decide at implementation time. |
| Entry-kind tokens vs finance semantic tokens | Two parallel sets exist: the four semantic tokens (`spent`, `income`, `invested`, `saved`) for general financial meaning, and the four `entry*` tokens for entry-row kind coloring. They intentionally overlap (`entrySpend == spent` exactly). If either set changes, check the other. Specifically: if `--spent` changes, `--entry-spend` must match; if `--income` changes, verify `--entry-allocation` stays visually distinct. |
| Category palette | The 8 hue colors and the preset assignment map must stay in sync across three places: (1) the color values, (2) the assignment map + ring order, (3) the Category Palette table in this doc. If a new preset category is added, add its ring-index assignment and update the preset examples column above. If hue values change (e.g., accessibility tuning), re-verify WCAG 1.4.11 non-text contrast against `--bg` light and `--bg` dark. |
| Entry-color resolver alignment | The Entry-Kind Cross-Reference table in this doc must match the entry-color resolver's actual logic. If the resolver changes (new kind values, different direction rules), update the cross-reference table here. The doc is the spec; the resolver is the implementation — keep them in sync. |
| Remaining health thresholds (Universal Bucket Card) | The 20%-of-Allocated threshold for the Remaining color health indicator is a design decision recorded here. If product changes the threshold (or adds tiers), update the Universal Bucket Card spec above AND the bucket-summary-card implementation. |
| Piggy card progress gradient | The indigo→green gradient on the piggy card progress bar (`--invested` → `--entry-allocation`) is a tuning spec — exact stops and colors are defined here. If the two tokens change, re-validate the gradient reads well at 0%, 50%, and 100% fill. |
| "₹X in piggies" footnote visibility | The footnote hides when the active-piggies total is 0. If that reactive value's logic changes (e.g., includes partially-archived piggies), the footnote may surface unexpectedly. Visibility logic and the value's definition must stay aligned. |

## Open Questions / Drift Risk (Implementation)

**Note:** the inset render was upgraded from the gradient-fake (Tier 1) approach to a true inset 2D-canvas implementation — see `docs/feature_flow/neumorphism-system.md` for the technique deep-dive. The "two-tier" framing above is partially historical: the legacy Tier-2 painter skeleton is superseded by the current inset render. Read `neumorphism-system.md` as the authoritative source for the current inset approach.

Inset render sizes (3 values): `xs` (offset 2 / blur 4), `sm` (offset 3 / blur 6), `md` (offset 4 / blur 8).

No open design questions remain. All implementation questions are resolved.

**Resolved and closed:**
- **Inset shadow implementation** — Resolved. The inset render now uses a true 2D-canvas painter (true inset). The empty `inset`/`insetSm`/`pressed` drop-shadow fields were removed; `insetFill` color added. Three external packages evaluated and rejected (see "Rejected Approaches"). See `docs/feature_flow/neumorphism-system.md` for the current technique.
- **Budget ring rendering** — Resolved. A 2-section donut/pie chart renders the arc (filled + track); the inset render renders the inner well; the raised-lg drop-shadow pair is the outer frame. All chart-shaped widgets — bar, line, pie, and the budget ring — use one chart library for consistency. Arc gradient requires a mask tuning pass (see the Budget Ring Composition Pattern above).
- **Typography fonts** — Resolved. Three fonts: Plus Jakarta Sans (OFL-1.1), Inter (OFL-1.1), Roboto Mono (Apache 2.0), all free for commercial use. Load via your stack's font-delivery mechanism or bundle as assets; cache to device after first load. Mono font was JetBrains Mono in the original doc — changed to Roboto Mono to match the `mono` named style. See the Font Families table and Type Scale above.

---

*Document version: 2.3*
*Updated: 2026-06-02 (v2.3) — Type Scale updated from 10 to 15 named styles. Replaced `.t-amount` (44px) with `number` (40px/800/PJS/tabular figures). Added h4 (PJS 16/700), label (Inter 14/600/primary), labelSm (Inter 12/600/secondary), meta (Inter 10/700/ls 1.0/secondary), micro (Inter 10/500/secondary). Mono corrected to Roboto Mono throughout (Font Families table, CSS token block, Flutter API table, Resolved fonts note, Monospace digits note). Typography Rules updated to Flutter-native names (context.text.overline, context.text.caption, etc.) with correct line-heights. DO/DON'T typography row updated to use context.text.number. Fintech Domain Patterns hero amount row updated. Flutter Implementation hero amount snippet updated to use context.text.number. Gradient Text subheading renamed. Footer version note updated.*
*Updated: 2026-06-02 (v2.2) — Theme system expansion: added NeuTints and AppTextStyles ThemeExtensions (see §Theme System Architecture). Updated NeuShadows field inventory: removed empty inset/insetSm/pressed List<BoxShadow> fields, added insetFill Color field. Updated ThemeData registration to show all 5 extensions. Added AppType token class section. Corrected M3 TextTheme slot table to match app_typography.dart (displayLarge=44px, displaySmall=H2, headlineLarge=Body-LG, etc.). Corrected mono font: Roboto Mono (not JetBrains Mono). Widget Registry: renamed HundiCard→NeuCard with NeuCardVariant enum; added NeuListItem and NeuDivider. Source Files: removed all "To be created" markers; added new theme/widget files. Token→Dart mapping: updated divider/info/overlay to correct extension paths. Added 6 new Drift Risk rows. Corrected SemanticColors code snippet: actual class has 9 fields (spent/spentGradient, invested/investedGradient, saved/savedGradient, success, accent, accentSoft) — old snippet showed stale 4-field version with `income`.*
*Updated: 2026-06-01 — CategoryPalette reconciliation (patched in place). Added CategoryPalette subsection to Color System documenting the 8-hue ThemeExtension in lib/core/theme/app_category_palette.dart: ring of 8 hues (teal/blue/violet/pink/amber/lime/cyan/rose), 29 preset assignments across expense categories + savings reasons + investment types + payment methods, stable hashed fallback for custom entities. Corrected chip category tag fill color: per-category hue from CategoryPalette.colorFor(), not indigo gradient. Added app_category_palette.dart to Source Files. Added CategoryPalette drift risk row.*
*Updated: 2026-06-01 — v2.1 Home screen hero redesign. Budget ring replaced by bare "Available to Spend" statement on Home. Renamed §Progress / Budget Meter section: split into "Home Screen Hero — Available to Spend" (new AvailableToSpendHero widget spec) and "Budget Ring / Progress Ring (Reusable Component)" (ring now analytics-only). Added 7 new Home-screen widgets to Widget Registry Hundi Patterns table: AvailableToSpendHero, StatTiles, PiggyChip, RecentActivityList, EmptyHomeHero, ActionNeededCard, HundiFabMenu. Updated Phone Mockups note to point to design/hundi_design.pen frames as canonical Home reference. Added "Home screen hero widget" to Drift Risk table. Source: docs/planning/04-home-screen.md and commit 2fcf297.*
*Updated: 2026-05-13 — v2.0 major update. Kit restructure to M3 spec parity (41 sections, M3 group taxonomy). Added "UI Kit Structure (41 Sections)" overview table. Updated Chips spec to 4 M3 variants + States + Hundi patterns. Updated Dialogs spec to 3 M3 variants (Basic / Icon-led / Full-screen) + States + Hundi patterns. Added Dividers section (4 M3 variants + Hundi date group + "or" separator). Updated List Items to M3 line-count variants (1/2/3-line) + States + Hundi entry-list distinction. Updated Search bar to 3 M3 states (Idle / Active / Docked search view) + Disabled. Added Indeterminate checkbox state. Added Slider thumb border spec (1.5px accent per-brightness + per-bucket in split setter). Split Progress indicators into §15 (determinate) and §16 (indeterminate) — added full Loading indicator spec (linear / circular / contained chip, S/M/L, Tonal/Raised/Inset). Updated all Hundi-pattern §numbers from §35–40 to §36–41. Updated phone mockups reference from §39 to §41. Added 4 new Drift Risk rows. Logo §09 noted in changelog.*
*Updated: 2026-04-20 — Added `ErrorCard` widget to Widget Registry (Communication section) and Source Files. Sourced from `01-phase1-architecture.md` §8 which names `ErrorCard` as the standard async-error display widget for all tab screens. File path: `lib/core/widgets/feedback/error_card.dart`. Design spec: `HundiCard` with `--danger` left border, error message, and retry `HundiGhostButton`.*
*Updated: 2026-04-18 — Resolved all remaining open questions. (1) Typography fonts: all three fonts (Plus Jakarta Sans, Inter, JetBrains Mono) confirmed OFL-1.1, free commercial use, available via google_fonts v8.x as named accessors (GoogleFonts.plusJakartaSans(), GoogleFonts.inter(), GoogleFonts.jetBrainsMono()). Updated Font Families section with confirmed font table and API names. Added AppTypography code snippet (app_typography.dart) covering all type scale slots plus mono. (2) Budget ring rendering: fl_chart PieChart for arc (2 sections: filled + track) — fl_chart covers ALL chart-shaped widgets including the budget ring for consistency. Updated Widget Registry BudgetRing row, replaced SVG Budget Ring gotcha with fl_chart-based guidance, added fl_chart Composition Pattern subsection (BudgetRing widget code, startDegreeOffset convention, centerSpaceRadius sizing, ShaderMask gradient tuning note). Widget file path: lib/features/home/widgets/budget_ring.dart. All open questions resolved; zero remain.*
*Previous version (1.3): Finalized inset shadow decision: two-tier approach documented (Tier 1 NeuInsetContainer gradient, Tier 2 NeuInsetPainter CustomPainter). Added two-tier strategy overview table at top of "Neumorphism in Flutter" subsection. Added NeuInsetPainter skeleton (Pattern 3) with tuning note. Added "Rejected Approaches" subsection documenting flutter_inset_shadow (Impeller issue #4), flutter_neumorphic_plus (architectural collision), and animated_styled_widget (pre-1.0, low adoption). Updated Widget Registry Tier labels throughout. Removed closed open question #1 from Open Questions table; left resolved note. Updated Drift Risk row for inset shadows. Added neu_inset_painter.dart to Source Files. Decision is final — do not revisit unless flutter_inset_shadow issue #4 closes.*
*Previous version (1.2): Resolved open question #1 (inset shadow): gradient-based fake inset confirmed, no package dependency. Added "Neumorphism in Flutter — shadow and inset techniques" subsection with BoxShadow pair pattern, LinearGradient fake-inset pattern, tonal shadow derivation, animation pattern, and performance note. Added Technique column to all Widget Registry tables.*
*Previous version (1.1): Added Flutter ThemeExtension pattern, full widget registry with canonical names and file paths, complete design token to Dart constant mapping, Flutter-specific gotchas, motion constants.*
*Visual source: `design/hundi_design.pen` — all token values and rendered component examples (41 sections, native Flutter fidelity)*
*Supporting sources: `docs/overview.md` (product context), `docs/tech-overview.md` (Flutter architecture), Flutter official docs (ThemeExtension, ThemeData, BoxShadow.lerpList)*
*Research sources: [Flutter ThemeExtension API](https://api.flutter.dev/flutter/material/ThemeExtension-class.html), [Flutter cookbook: themes](https://docs.flutter.dev/cookbook/design/themes), [Flutter app architecture guide](https://docs.flutter.dev/app-architecture/guide), [codewithandrea.com: feature-first structure](https://codewithandrea.com/articles/flutter-project-structure/), [freecodecamp: Flutter theming handbook](https://www.freecodecamp.org/news/theming-and-customization-in-flutter-a-handbook-for-developers), [Flutter Community — Neumorphic Designs in Flutter](https://medium.com/flutter-community/neumorphic-designs-in-flutter-eab9a4de2059)*
