# 05 — Design System Extraction (Phase 1 + Phase 2)

> **Role:** Stack-agnostic plan for consolidating Hundi's design system into a reusable component library backed by shared design tokens. Describes the extraction strategy, naming conventions, token discipline, and the per-component recipe — independent of any one UI framework. Code samples are pseudocode; token values are exact.

**Status:** ✅ **Phase 2 complete** — all ~26 components extracted. Open follow-ups remain (design-file sync, onboarding typography sweep) but the component library itself is done.
**Owner:** Devansh
**Started:** 2026-05-15
**Last update:** 2026-05-16 (Phase 2 closed)
**Goal:** Consolidate Hundi's design system into a clean, reusable component library — `Neu*` style primitives and `Hundi*` product components — backed by shared color, typography, and shadow tokens.

---

## Why this work exists

Before this effort, the UI kit lived as a 10,537-line dev screen with ~25 inlined private components (`_NeuButton`, `_FilterChip`, `_IconBtn`, etc.). Features could not import them; they'd have to reimplement the same neumorphic press behavior every time. Raw hex colors leaked across 14+ sites — including a missing `info` semantic token that the design system docs claimed existed. The design file referenced variables (`$accent`, `$divider`, etc.) that didn't exist in either the app's token set or the design file, so design and code drifted silently.

**The fix is two phases:**

1. **Phase 1 — Lock the token foundation.** Every visual value (color, alpha, shadow, type, spacing) comes from a centralized token module. Raw color literals and raw inline text-style declarations are banned outside the token modules. Light/dark mode flips automatically because every value resolves through a theme-scoped **design-token set** (one set per theme), not a hardcoded literal.
2. **Phase 2 — Extract the component library.** Each inlined `_*` component in the kit becomes a public, prop-driven component under the style-primitives module (`neu/`) or the product-component module (`hundi/`). The kit's section blocks become token-driven matrices (loop over every variant × every size) so adding a variant or size auto-extends the kit display.

---

## Conventions locked

### Naming

| Prefix | Use when | Examples |
|--------|----------|----------|
| `Neu*` | Generic neumorphic style primitive — could ship in any neumorphic app | `NeuButton`, `NeuTextField`, `NeuChip`, `NeuStepper`, `NeuBanner` |
| `Hundi*` | Encodes Hundi-specific business logic or brand identity | `HundiLogo`, `HundiSplitSetter`, `HundiBudgetRing` (planned) |
| No prefix | Domain-data containers that aren't strictly Hundi-only | `CelebrationCard` |

### API pattern (every Neu* component follows this)

Each component exposes a `variant` enum (visual style) and, where it makes sense, a `size` enum. Required params carry the primary content and the primary callback; everything else is optional with sensible defaults. In pseudocode:

```
enum NeuFooVariant { variantA, variantB, variantC }
enum NeuFooSize    { sm, md, lg }   // optional, depending on component

component NeuFoo:
  required label        // primary content
  required onPressed    // or onChanged / onTap / onSelectedChanged
  variant = variantA
  size    = md
  ...variant-specific optional params
```

**Press-feedback dispatching** — different variants use different press techniques (scale vs raised-↔-inset crossfade vs opacity step). The variant enum selects the technique inside the component; the public API stays uniform.

### Theme token discipline (enforced in `CLAUDE.md`)

| Token type | Source of truth | How to read |
|-----------|-----------------|-------------|
| Color (base) | base color constants (`AppColors.*`) | Direct constants — only inside token modules or for static brand gradients |
| Color (theme-flipping) | the semantic-color token set (`SemanticColors`) | Finance buckets: `.spent`, `.invested`, `.saved`, `.accent` |
| Color (alpha tints) | the tint token set (`NeuTints`) | `divider`, `tintAccent`, `focusRing`, `info`, `surfaceOverlay` |
| Shadow | the shadow token set (`NeuShadows`) | `raisedXs/Sm/Md/Lg/Xl`, `insetFill` |
| Typography | the named type scale (`textTheme.<slot>`) | `displayLarge` → `labelSmall` (the named slots) |
| Spacing | `AppSpacing.s1..s9` | 4px grid |
| Radius | `AppRadius.xs/sm/md/lg/xl/pill` (+ `brXs..brPill`) | |
| Motion | `AppMotion.fast/standard/slow` + curves | |

**Hard rules:**
- No raw color literals outside the token modules. True neutrals (white/black) are framework constants and acceptable; prefer a theme token where one exists.
- No raw inline text-style declarations outside the typography module. Feature code reads a named type slot then applies a one-off recolor (`.copyWith`-style override) only.
- No raw pixel paddings/radii. Use the `AppSpacing` and `AppRadius` constants.
- Add new tokens to the token module. Never inline. Mirror into the design file's variables block (see `design/CLAUDE.md`).

### Module structure (final)

A **shared/core layer** holds the design tokens and the cross-feature component library. The same layering works in any stack — the file extensions and exact paths are an implementation detail; the conceptual organization is what matters.

```
core/
├── theme/                  # token modules (9)
│   ├── app_colors          # base color constants + the semantic-color token set
│   ├── app_tints           # alpha-derived tint token set
│   ├── app_shadows         # shadow token set (5 raised levels + insetFill)
│   ├── app_typography      # the named type scale (Plus Jakarta Sans + Inter)
│   ├── app_spacing         # AppSpacing.s1..s9
│   ├── app_radius          # AppRadius.xs..pill + brXs..brPill
│   ├── app_motion          # durations + curves
│   ├── app_theme           # root theme builder (assembles all token sets per mode)
│   └── theme_controller    # light/dark mode controller
└── widgets/
    ├── neu/                # style primitives (22 modules)
    │   ├── buttons/        neu_button, neu_icon_button, neu_fab, neu_segmented
    │   ├── inputs/         neu_text_field, neu_dropdown,
    │   │                   neu_calendar (+NeuRangeCalendar +NeuDateInputFormatter),
    │   │                   neu_date_field (+NeuDatePicker.show)
    │   ├── selection/      neu_chip (+NeuChipDot), neu_checkbox, neu_radio,
    │   │                   neu_switch, neu_slider (+NeuSliderThumbShape)
    │   ├── feedback/       neu_snackbar, neu_skeleton, neu_progress_bar,
    │   │                   neu_progress_ring (+NeuProgressRingPainter),
    │   │                   neu_loading_indicator
    │   ├── nav/            neu_stepper, neu_app_bar, neu_tabs, neu_bottom_nav,
    │   │                   neu_bottom_sheet
    │   └── surface/        neu_banner, neu_inset_container, neu_card,
    │                       neu_avatar, neu_badge, neu_list_item, neu_dialog
    └── hundi/              # product components (6 modules)
        ├── brand/          hundi_logo
        └── domain/         celebration_card, hundi_split_setter,
                            hundi_budget_ring, hundi_confirm_popup,
                            hundi_entry_row, hundi_piggy_bank
```

**Principle:** feature-first within features, layer-shared in core. Code used by 2+ features lives in `core`; everything feature-local stays inside the feature module. Module names (onboarding, home, …) are conceptual and stack-independent.

---

## What's done

### Phase 1 — Token foundation (complete)

1. **Added `info` color token** to the base color constants (`infoLight #3B82F6` / `infoDark #60A5FA`). Was referenced by `docs/design-overview.md` but not defined in the token set; now exists.
2. **Created the tint token set** (`app_tints` → `NeuTints`) — holds 7 alpha-derived tokens that flip with theme mode:
   - `divider` (text-secondary @ 12%)
   - `dividerStrong` (text-secondary @ 20%)
   - `tintAccent` (accent @ 8%)
   - `tintAccentHi` (accent @ 20%)
   - `focusRing` (accent @ 12%)
   - `surfaceOverlay` (accent-soft @ 40%)
   - `info` (infoLight/infoDark)
3. **Wired the tint set into the root theme builder** — both light and dark register it alongside the shadow set and the semantic-color set.
4. **Replaced 14 raw-hex sites** in the UI kit reference and `onboarding_illustrations` with token references.
5. **Added shared-tokens rule to `CLAUDE.md`** — bans raw color literals / raw inline text styles outside token modules.
6. **Exposed `AppColors.shadowDarkBase`** — un-alpha'd base of `shadowDarkOnBg` so the budget-ring track can render with the blue-grey tint at a custom alpha.

### Phase 2 — Component library (all ~26 components done)

**Actions group — complete:**

| Component | Module | Variants | Sizes | Replaced |
|--------|------|----------|-------|----------|
| `NeuButton` | `neu/buttons/neu_button` | primary / secondary / danger / ghost | sm / md / lg | `HundiPrimaryButton`, `HundiGhostButton`, inlined `_NeuButton` |
| `NeuIconButton` | `neu/buttons/neu_icon_button` | standard / filled / toggle | xxs / xs / sm / md / lg | `_IconBtn`, `_IconBtnFilled`, `_IconBtnToggle` |
| `NeuFab` | `neu/buttons/neu_fab` | regular / extended | sm / md / lg | `_PressableFab`, `_PressableExtendedFab` |
| `NeuSegmented<T>` | `neu/buttons/neu_segmented` | single (generic over T) | — | `_SegControl` |

**Selection group — complete:**

| Component | Module | Variants / API | Replaced |
|--------|------|----------------|----------|
| `NeuChip` + `NeuChipDot` helper | `neu/selection/neu_chip` | filter / assist / suggestion / input | 7 components: `_FilterChip`, `_CategoryChip`, `_InputChipTile`, `_AssistChip`, `_FilterChipVariant`, `_InputChipVariant`, `_SuggestionChip` |
| `NeuCheckbox` | `neu/selection/neu_checkbox` | tri-state (true/false/null=indeterminate) | `_CheckRow` |
| `NeuRadio` | `neu/selection/neu_radio` | simple single-select | `_RadioRow` |
| `NeuSwitch` | `neu/selection/neu_switch` | M3-style toggle | `_NeuSwitch` |
| `NeuSlider` + `NeuSliderThumbShape` | `neu/selection/neu_slider` | custom slider + reusable thumb shape | `_NeuSlider`, `_BorderedThumbShape` (×2 — kit + split setter) |

**Surface group — complete:**

| Component | Module | Variants / API | Replaced |
|--------|------|----------------|----------|
| `NeuCard` | `neu/surface/neu_card` | elevated / outlined / filled | inline container patterns in `_CardsBlock` + `_ListItemsBlock` |
| `NeuAvatar` | `neu/surface/neu_avatar` | sm / md / lg (32 / 40 / 64 px) | inline `avatar()` in `_BadgesBlock` |
| `NeuBadge` | `neu/surface/neu_badge` | status / notification | inline `badge()` + `notifDot()` |
| `NeuListItem` | `neu/surface/neu_list_item` | 1 / 2 / 3-line + selected / disabled states | inline `listRow()` helper |
| `NeuDialog` (+ `.show()` static) | `neu/surface/neu_dialog` | optional icon, optional divider, custom content slot | `_basicDialog`, `_iconLedDialog` |

**Feedback group — complete:**

| Component | Module | API | Replaced |
|--------|------|-----|----------|
| `NeuSnackbar` (+ `.show()`) | `neu/feedback/neu_snackbar` | text + optional action | inline `snackbar()` helper |
| `NeuSkeleton` | `neu/feedback/neu_skeleton` | width + height + radius | inline `bar()` helper |
| `NeuProgressBar` | `neu/feedback/neu_progress_bar` | value 0–1 + optional gradient | inline progress pills |
| `NeuProgressRing` + `NeuProgressRingPainter` | `neu/feedback/neu_progress_ring` | value + size + colors + child slot | `_ThresholdRing`, `_ProgressRingPainter` (also reused by Budget Ring) |
| `NeuLoadingIndicator` | `neu/feedback/neu_loading_indicator` | variant: bar / spinner + size + strokeWidth | `_buildLinearBar`, `_buildCircularWithLabel` |

**Nav group — complete:**

| Component | Module | API | Replaced |
|--------|------|-----|----------|
| `NeuAppBar` | `neu/nav/neu_app_bar` | title + leading + actions | inline `shell()` helper in `_AppBarBlock` |
| `NeuTabs<T>` | `neu/nav/neu_tabs` | primary / secondary, generic over T | inline `tabRow()` helper |
| `NeuBottomNav<T>` + `NeuBottomNavItem<T>` | `neu/nav/neu_bottom_nav` | N items, inset on active | inline `navItem()` helper |
| `NeuBottomSheet` (+ `.show()`) | `neu/nav/neu_bottom_sheet` | top-rounded raised + drag handle | inline shell in `_BottomSheetBlock` |

**Hundi domain group — complete:**

| Component | Module | API | Replaced |
|--------|------|-----|----------|
| `HundiBudgetRing` | `hundi/domain/hundi_budget_ring` | overline + amount + supporting + value + gradient. Composes `NeuProgressRing` with auto-scaled hero font. | `_BudgetRingBlock`'s inline stack |
| `HundiConfirmPopup` (+ `.show()`) | `hundi/domain/hundi_confirm_popup` | payer + amount + helper + Deny/Confirm callbacks. Income-confirmation modal. | `_ConfirmPopupBlock` |
| `HundiEntryRow` | `hundi/domain/hundi_entry_row` | icon + title + meta + amount + bucketColor + onTap. Each row is its own raised card so entries can animate independently. | inline `entry()` helper in `_EntryRowsBlock` |
| `HundiPiggyBank` | `hundi/domain/hundi_piggy_bank` | emoji + name + goal + percent + value + timeline + onTopUp/onWithdraw. Composes `NeuCard` + `NeuProgressBar` + `NeuButton`. | private `_PiggyCard` |

**Date picker group — complete:**

| Component | Module | API | Replaced |
|--------|------|-----|----------|
| `NeuCalendar` | `neu/inputs/neu_calendar` | single-day select, internal cursor, `embedded: bool` for standalone-vs-inside-dialog | `_CalendarGrid` + `_CalendarGridInner` (consolidated; ~90% deduplication) |
| `NeuRangeCalendar` | `neu/inputs/neu_calendar` | parent-driven cursor + range start/end | `_RangeCalendarGrid` |
| `NeuDateInputFormatter` | `neu/inputs/neu_calendar` | public input formatter for `dd / mm / yyyy` | `_DateInputFormatter` |
| `NeuDateField` | `neu/inputs/neu_date_field` | inset pill + label + trailing calendar icon | `_DateInputField` |
| `NeuDatePicker.show()` | `neu/inputs/neu_date_field` | static modal helper returning a future date-or-null | `_DatePickerDialog` + the kit's local `_openModal()` |

### Reorganization done in passing

- **Module reshape** — `core/widgets/` split into `neu/{buttons,inputs,nav,surface,selection}` and `hundi/{brand,domain}` tiers.
- **Renames** — `HundiBanner` → `NeuBanner`, `HundiStepper` → `NeuStepper`, `SplitSetter` → `HundiSplitSetter`. All ~96 call sites swept.
- **`HundiPrimaryButton` + `HundiGhostButton` modules deleted** — replaced by `NeuButton(variant: primary|ghost)`.
- **`_BorderedThumbShape` deduplicated** — was defined twice (kit + split setter). Now lives once as `NeuSliderThumbShape` in `neu/selection/neu_slider`.

### Cumulative metrics (final)

| Metric | Initial | Final | Total Delta |
|--------|---------|-------|-------------|
| UI kit reference lines | 10,537 | 6,779 | **−3,758** (−36%) |
| Inlined `_*` component classes | ~25 | ~3 (foundation-only helpers) | ~22 extracted |
| Modules in `core/widgets/neu/` | 4 | 22 | +18 |
| Modules in `core/widgets/hundi/` | 3 | 6 | +3 (Hundi domain group landed) |
| Raw hex outside token modules | 14 | 0 | — |
| Static analysis (linter) | clean | clean | — |

---

## Phase 2 closed

All 7 component groups extracted. The kit shed 3,758 lines (−36%) and the remaining inlined `_*` classes are foundation-only helpers (`_SubsectionLabel`, `_PaletteScope`, `_FabMenuDemo`, etc.) plus the section-display blocks themselves. None of those need to be promoted to public components.

### What remains in the kit (intentionally inlined)

| Class | Why it stays | Notes |
|-------|--------------|-------|
| `_SubsectionLabel`, `_TileGrid`, `_PaletteScope`, `_Swatch`, etc. | Foundation-display helpers — kit-internal scaffolding for the §02–§08 token-overview sections. | Not primitives — they only exist to render the kit's color/type/space/motion demo tiles. |
| `_FabMenuDemo` | Composite demo (FAB trigger + 3 staggered action items). | Could become `NeuFabMenu` if a feature wants it; deferred until then. |
| All `_FooBlock` classes (`_ButtonsBlock`, `_DatePickerBlock`, etc.) | Kit display blocks themselves. Each composes the public components to show variants/states/sizes. | Live in the kit by design — they're the kit, not part of the design system. |

---

## Adding new components (post Phase 2)

The component library is locked but not frozen. When you need a new primitive (a new chart type, a new gauge, etc.) or a new Hundi-product component, follow the same recipe that built Phase 2. It's preserved below so the next contributor has the contract.

### When adding a new component

1. **Re-read this doc and `CLAUDE.md`'s "Theme & Design Tokens — Shared Only" section.** Both lock the conventions.
2. **Decide tier first** — `Neu*` (style primitive, lives in `neu/<group>/`) or `Hundi*` (encodes product logic, lives in `hundi/domain/`). Borderline cases: if it's a layout shell with slots, it's almost always `Neu*`; if it has business-rule constants baked in (bucket types, income/expense semantics), it's `Hundi*`.
3. **Follow the canonical extraction recipe:**

   #### Canonical extraction recipe (per component)

   1. **Locate the inlined `_*` class(es)** in the UI kit reference. Search for the class declaration `_<Name>`.
   2. **Read the implementation** — pay attention to press behavior, theme reads, raw constants.
   3. **Design the public API** — variant enum, size enum (if applicable), required vs optional params. Reuse press techniques from existing Neu* components (scale / raised-↔-inset / opacity).
   4. **Write the new component** at `neu/<group>/neu_<name>`:
      - First line: relative-path header comment
      - Next 1–2 lines: short purpose
      - All colors via theme tokens (no raw color literals)
      - All text via named type-scale slots (one-off recolor only)
      - Variant-dispatched press behavior inside the render path
   5. **Add the import** to the UI kit reference (group it alphabetically with the other `neu/<group>/` imports).
   6. **Migrate kit call sites** to use the new public component. If args were positional in the old API and named in the new, edit per site; otherwise a bulk find/replace can rename.
   7. **Delete the inlined `_*` class(es)** from the UI kit reference using a safe line-range deletion.
   8. **Refactor the kit's display block** (`_FooBlock`) to a token-driven matrix that loops over every variant × every size, rendering the component plus a small label for each cell. Pseudocode:
      ```
      for variant in NeuFooVariant.values:
        for size in NeuFooSize.values:
          column:
            NeuFoo(variant, size, ...)
            spacer(6)
            variantLabel(sizeName(size))
      ```
   9. **Run static analysis (the linter).** Must be clean before moving to the next component.
   10. **Migrate any feature call sites** (e.g. onboarding step modules) via bulk find/replace or per-file edit.
   11. **If a Hundi product component shares code with the new primitive** (e.g. a duplicated thumb shape), deduplicate now — import the primitive from `core/widgets/neu/`.

### Verify the work

- Static analysis (the linter) must report no issues after each component.
- A grep for raw color literals (`Color(0x........)`-style, 8-hex) across the source, excluding the token modules, must return empty.
- The kit screen still renders all sections in light + dark mode without overflow.

### Token additions

If a new component needs a token that doesn't exist:

1. Add to the base color constants (base hex) or the tint set (alpha variant) or a new token set if it's a new category.
2. Wire it into the root theme builder if it's a new token set.
3. Mirror into the design file's variables block (see `design/CLAUDE.md`).
4. Document the addition in this planning doc's "Token additions during Phase 2" section (create if not present).

---

## Open follow-ups (post Phase 2)

- **Design-file sync** — the design file still uses raw hex bound to old (incomplete) variables. Now that the token set is locked, sync the design file's variables block to mirror it (add `info`, `divider`, `dividerStrong`, `tintAccent`, `tintAccentHi`, `focusRing`, `surfaceOverlay`). Use the design tooling. Doesn't block code work — design and code can drift safely until you're ready to publish updated mocks.
- **Onboarding typography sweep** — `onboarding_illustrations` and a handful of other feature modules still use raw inline text styles (`fontFamily: 'Inter', fontSize: …`). Migrate to named type-scale slots with one-off recolors per the CLAUDE.md token rule. Not blocking; lump into a "feature typography sweep" change.
- **`NeuFabMenu`** — the kit has `_FabMenuDemo` (composite: FAB trigger + 3 staggered action items). Promote to a public component if/when a feature screen wants it (e.g. home screen's "+ entry" trigger).
- **Real-screen wiring** — the home screen, expense entry flow, income confirmation flow, etc. can now be built entirely on Neu + Hundi components. No primitive work blocks any of those features.

---

## Reference files

| File | Why it matters |
|------|----------------|
| The base color token module (`app_colors`) | All base color tokens |
| The tint token module (`app_tints`) | Alpha-derived theme-flipping colors |
| The canonical `NeuButton` module (`neu/buttons/neu_button`) | **Canonical pattern** — the first component extracted. Every Neu* component follows this structure. Read this before extracting anything new. |
| The UI kit reference (`ui_kit_screen`) | The source. Contains the remaining inlined `_*` components. |
| `CLAUDE.md` (project root, "Theme & Design Tokens — Shared Only" section) | Enforces no-raw-hex / no-raw-inline-text-style |
| `design/CLAUDE.md` | Design-file conventions and the design↔code parity contract |
| `docs/feature_flow/neumorphism-system.md` | Deep-dive on the inset-shadow rendering technique (the layered double-rounded-rect draw) |
