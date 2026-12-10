# design/CLAUDE.md
# Notes for working with Hundi's Pencil design file (`hundi_design.pen`).
# Captures Pencil-specific gotchas, kit structure, token conventions, and
# parity rules with the Flutter UI kit. Read before touching the .pen file.

---

## What lives here

- **`hundi_design.pen`** — Encrypted Pencil document. Holds the canonical visual reference for every Hundi component.

`.pen` files are **encrypted** — never use `Read`, `Grep`, or `cat` on them. All access goes through the **Pencil MCP server** (`mcp__pencil__*` tools).

---

## Hard rules (read first, no exceptions)

### Rule 1 — Always use variables, never raw hex

The .pen has a full token vocabulary (see Tokens section). Every `fill`, `textColor`, and `stroke.fill` MUST use a `$variable` reference. The only exception is `#00000000` (fully transparent), which is fine when intentional.

If a value you need doesn't have a variable yet, **add a variable** via `set_variables` first, then reference it. Don't paste a hex literal "just for this one node" — it always grows.

### Rule 1b — Spacing and radius numbers also use variables

Pencil's `padding`, `gap`, `cornerRadius`, etc. accept variable refs as values — not just numbers. Use `$s1`–`$s8` (4/8/12/16/24/32/48/64) and `$r-xs`–`$r-pill` (8/12/20/28/40/999) wherever the value matches the scale. Mix is allowed: `padding: ["$s1", 10]` works.

```js
// Correct — uses scale variables
U("card", {padding: "$s4", gap: "$s2"})
U("section", {padding: ["$s3", "$s5", "$s8", "$s5"]})

// Wrong — raw numbers freeze the value, can't re-tune the scale globally
U("card", {padding: 16, gap: 8})
```

Custom one-off values (`gap: 6`, `padding: 10`, height `56`) that don't match the scale stay raw — the scale should expand only when a value is reused across the kit.

### Rule 2 — Reuse components, don't redraw

When a primitive already exists (button pill, swatch chip, badge, neumorphic card), **clone or reference it via `C()` / `M()` / a Pencil component instance**. Don't recreate the same structure with `I()` again — every duplicate is a place future fixes can drift.

If the kit needs a new shared building block, build it once at the right scope (group-level frame), then reference it from each usage site.

### Rule 3 — Bake layout into the initial `I()`

Frames need `layout: "horizontal"` or `layout: "vertical"` set in the **initial create call**. Pencil silently drops `layout` set later via `U()`, leaving children at a mysterious y=50 offset. If you find a non-flex frame after the fact, **delete and recreate it** with layout from the start.

### Rule 4 — Never `replace_all_matching_properties` for hex → variable

The tool (a) escapes `$` to `\$` (breaks the ref) and (b) cascades rules so each replacement feeds the next match (e.g. `#1E2028 → $bg-light` then `$bg-light → $emerald-bottom` collapses everything to the last `to:` value). **Always bake variable refs into the initial `I()` create call.** If hex slipped in after the fact, fix node-by-node via `U()`.

---

## Source-of-truth hierarchy

The Pencil file is **downstream** of the React Native app:

1. **`hundi-reactnative/src/app/kit.tsx`** + **`hundi-reactnative/src/components/`** + **`hundi-reactnative/src/theme/`** — the live kit + components + tokens. Source of truth for sizing, structure, semantics, state behavior.
2. **`hundi_design.pen`** — visual mockups matching the above.

If Pencil doesn't match the RN code, **fix Pencil, not the code** (unless the user explicitly requests the reverse).

> Note: the design system was originally authored in Flutter (since removed). Older notes below may reference Flutter widgets/`drawDRRect`/`Color(0xAARRGGBB)` — read those for the *concept*; the live mechanics now live in `hundi-reactnative/src/`.

---

## Current .pen state (as of 2026-05-16)

The .pen file was wiped and is being rebuilt from scratch, line-by-line from Dart, in **dark mode default**. Single root frame:

| Frame ID | Name | Contents | Status |
|---|---|---|---|
| `r5iujT` | **Hundi UI Kit** (root, 1280 wide) | Hero header + §01 Design philosophy + §02 Color | In progress |

No outer card chrome on sections — Dart's `_KitSection` is a transparent vertical stack of eyebrow / title / desc / child. Mirror that.

### Sections to build (per Dart kit)

| # | Group | Title |
|---|---|---|
| 01 | Foundations | Design philosophy ✓ |
| 02 | Foundations | Color ✓ |
| 03 | Foundations | Typography |
| 04 | Foundations | Elevation |
| 05 | Foundations | Shape |
| 06 | Foundations | Spacing scale |
| 07 | Foundations | Motion |
| 08 | Foundations | Iconography — Material Symbols Rounded |
| 09 | Foundations | Logo |
| 10–13 | Actions | Buttons / Icon buttons / FAB / Segmented |
| 14 | Date & time | Date picker |
| 15–16 | Loading & progress | Progress / Loading |
| 17 | Navigation | Bottom nav |
| 18 | Sheets | Bottom sheet |
| 19–32 | All other | App bar, Badges & avatars, Cards, Checkbox & Radio, Chips, Dialogs, Dividers, List items, Search, Slider, Snackbar, Switch, Tabs, Text fields |
| 33–35 | Not in M3 | Banners, Skeleton loading, Stepper |
| 36–41 | Hundi patterns | Budget ring, Split setter, Confirm popup, Entry rows, Piggy bank, Celebration |

---

## Tokens (variables)

Every fill/text/stroke uses these. Never hardcode hex outside `set_variables`.

### Theme-active (resolve to current mode — currently dark-only single value)

| Token | Value | Use |
|---|---|---|
| `$bg-light` | #1E2028 | Page bg |
| `$bg-elevated` | #252832 | Card/raised surface bg |
| `$inset-fill` | #161821 | Inset/pressed surfaces (flat — see gotcha 1) |
| `$text-primary` | #F5F5FA | Primary text |
| `$text-secondary` | #A0A4B8 | Muted/eyebrow text |
| `$accent` | → `$indigo-bottom` (#8B8FFF) | Indigo accent — **alias** of the indigo primitive |
| `$accent-soft` | → `$indigo-light` (#A5A9FF) | Lighter accent stop — **alias** of the indigo primitive |
| `$shadow-light` | #FFFFFF0A | Outer top-left highlight |
| `$shadow-dark` | #00000080 | Outer bottom-right cast |
| `$divider`, `$divider-strong` | alpha greys | Borders, dividers |
| `$tint-accent`, `$tint-accent-hi`, `$focus-ring`, `$surface-overlay` | alpha accent | Hovers, focus rings, overlays |
| `$emerald-bottom`, `$blue` | #34D399, #60A5FA | State semantics (success / info) |
| `$dark-pill` | #0F1117 | Dark pill bg |

### Constant (one hex regardless of theme)

Color tokens are named by **hue**, not by use-case. Semantic meaning (invested/spent/saved/income) lives in the consuming component, not the token name. This keeps the palette reusable and matches the React Native app's token table 1:1.

| Token | Value | Use |
|---|---|---|
| `$indigo-top` | #6366F1 | Indigo top (income/CTA gradient start) |
| `$indigo-bottom` | #8B8FFF | Indigo bottom (gradient end) — `$accent` aliases this |
| `$indigo-light` | #A5A9FF | Indigo light stop — `$accent-soft` aliases this |
| `$red-top`, `$red-bottom` | #EF4444, #F87171 | Red gradient (spent) |
| `$amber-top`, `$amber-bottom` | #F59E0B, #FBBF24 | Amber gradient (saved) |
| `$emerald-top`, `$emerald-bottom` | #10B981, #34D399 | Emerald gradient (income / success) |
| `$blue` | #60A5FA | Blue (info) |
| `$white`, `$white-soft` | #FFFFFF, #FFFFFFE6 | Pure neutrals |

**Two-tier accent:** `$accent` and `$accent-soft` are kept as semantic aliases that point at the indigo primitives (`$accent` → `$indigo-bottom`, `$accent-soft` → `$indigo-light`). Reference `$accent` for "the app's accent" intent; reference `$indigo-*` directly when you specifically mean the indigo hue. Edit the primitive once and both update.

### Palette-demo only (for §02 Color side-by-side scopes)

These mirror light-mode and dark-mode literal values so the Color section can show both palettes simultaneously without theme-flipping the rest of the kit.

| Light scope | Dark scope (extras) |
|---|---|
| `$light-bg`, `$light-bg-elevated` | `$dark-text-muted` (#6B6E82) |
| `$light-text-primary`, `$light-text-secondary` | `$dark-text-muted-soft` (#A0A4B8B3) |
| `$light-text-muted`, `$light-text-muted-soft` | `$dark-border`, `$dark-border-soft` |
| `$light-border`, `$light-border-soft` | |
| `$light-red`, `$light-amber`, `$light-emerald`, `$light-blue` | |

### Scale tokens (numeric variables)

| Spacing | Radius | Font size |
|---|---|---|
| `$s1`=4, `$s2`=8, `$s3`=12, `$s4`=16 | `$r-xs`=8, `$r-sm`=12, `$r-md`=20 | `$fs-10`, `$fs-11`, `$fs-12`, `$fs-13`, `$fs-14`, `$fs-15`, `$fs-16`, `$fs-18` |
| `$s5`=24, `$s6`=32, `$s7`=48, `$s8`=64 | `$r-lg`=28, `$r-xl`=40, `$r-pill`=999 | `$fs-20`, `$fs-26`, `$fs-28`, `$fs-40`, `$fs-44`, `$fs-56` |

### Line-height tokens

| Token | Value | Use |
|---|---|---|
| `$lh-tight` | 1.1 | Hero title — most condensed |
| `$lh-headline` | 1.15 | Display / H1 / H2 / H3 |
| `$lh-body` | 1.4 | Body text base |
| `$lh-loose` | 1.5 | Section leads, principle bodies |
| `$lh-relaxed` | 1.55 | Hero subtitle |

### Letter-spacing tokens

| Token | Value | Use |
|---|---|---|
| `$ls-tightest` | -1.0 | Display (56px) |
| `$ls-tight` | -0.8 | H1, hero |
| `$ls-snug` | -0.5 | H2 (28px) |
| `$ls-base-tight` | -0.2 | H3, section titles |
| `$ls-normal` | 0 | Default body |
| `$ls-spaced` | 0.5 | Badge labels |
| `$ls-wide` | 1.0 | Meta / sub-group labels |
| `$ls-widest` | 1.2 | Section eyebrows |

**Rule:** Numeric properties (`fontSize`, `lineHeight`, `letterSpacing`, `padding`, `gap`, `cornerRadius`) accept variable refs as STRING values. Use them. One-off values that aren't on a scale (e.g., a swatch's `gap: 6` or chip horizontal padding `10`) stay raw — the scale should expand only when a value recurs.

---

## Critical Pencil renderer gotchas

### 1. Inner shadows don't work — silently rewritten to outer

The schema lists `shadowType: "inner" | "outer"`. **The renderer ignores `"inner"`** and rewrites it as `"outer"`. No error, no warning.

**Convention for inset surfaces in `.pen`:** flat `$inset-fill`, no shadow effects. Real inner-shadow neumorphism only renders in **Flutter** (via `NeuInsetContainer`'s `drawDRRect` technique — see `docs/feature_flow/neumorphism-system.md`).

### 2. 2-element padding is `[vertical, horizontal]` (NOT `[horizontal, vertical]`)

The schema docs claim `[horizontal, vertical]` but the renderer treats it as `[vertical, horizontal]` — matching Flutter's `EdgeInsets.symmetric(vertical:, horizontal:)` mental order.

Example: pill button with `padding: [12, 24]` → `[12 top/bottom, 24 left/right]` = wide pill.

**Rule:** bigger value usually second (horizontal) on pills/chips/buttons.

### 3. 4-element padding IS `[top, right, bottom, left]` (CSS order)

`padding: [28, 0, 0, 0]` = 28px **top** padding.

### 4. Flex defaults to NONE — set layout explicitly

Frames default to `layout: "none"` (free positioning). Without an explicit `layout: "horizontal"` or `layout: "vertical"`, children fall to a mysterious y=50 offset and rows don't sit side-by-side.

**Always set layout in the initial `I()` call** — Pencil silently drops `layout` set later via `U()`.

### 5. Flex doesn't auto-wrap

There's no `wrap` option. If children overflow, manually split into multiple `layout: "horizontal"` rows inside a `layout: "vertical"` parent.

### 6. `replace_all_matching_properties` is dangerous

(a) Escapes `$` to `\$` → breaks variable refs.
(b) Cascades rules → each rename's output feeds the next match.

**Never use it for hex → variable swaps.** Bake variable refs into the initial create.

### 7. Raised neumorphism — light first, dark second

```js
effect: [
  {type:"shadow", shadowType:"outer", blur:N, color:"$shadow-light", offset:{x:-N/2, y:-N/2}},
  {type:"shadow", shadowType:"outer", blur:N, color:"$shadow-dark",  offset:{x:+N/2, y:+N/2}},
]
```

Standard blur/offset scale: xs=4/2 · sm=7/3 · md=14/6 · lg=20/8 · xl=28/12. List order matters — Pencil renders in declared order, flipping produces subtly wrong results.

### 8. Icons → use `icon_font` type, not text glyphs or SVG paths

Pencil doesn't load Material Symbols Rounded font for text nodes, and the `path` type doesn't accept SVG `d` strings via MCP. The supported approach:

```js
I(parent, {
  type: "icon_font",
  iconFontFamily: "Material Symbols Rounded",
  iconFontName: "sunny",        // or "bedtime", "light_mode", "dark_mode", etc.
  fill: "$indigo-top",           // always variable
  height: "fill_container",
  width: 24,
  weight: 500,
})
```

### 9. Stroke schema is `{fill, thickness}` (NOT `weight`, `width`, or `position`)

```js
stroke: {fill: "$light-border", thickness: 1}
```

### 10b. After mass delete+reinsert, force layout recompute with a no-op `padding` set

When you delete several children of a flex frame and insert replacements (e.g., converting hardcoded text nodes to refs), Pencil sometimes leaves children at a stale y=50/66 offset — the frame's layout cache wasn't invalidated. Touch the parent's `padding` (set it to its current value via `U()`) and the layout recomputes correctly.

```js
// after a big delete+reinsert sweep that left children offset
U("parentFrameId", {padding: 16})  // even setting same value triggers recompute
```

Verify via `snapshot_layout` that children moved to expected y positions.

### 10. Color hex format is `#RRGGBBAA` (alpha LAST), NOT `#AARRGGBB`

Pencil parses 8-digit hex in CSS order. `#A0A4B81A` = text-secondary at 10% alpha. Writing `#1AA0A4B8` is parsed as `RGB=#1AA0A4` (teal) at 72% alpha — wrong color entirely.

**Verify before saving any alpha-tinted variable:** the last 2 chars are alpha. To convert from Flutter `Color(0xAARRGGBB)`, reorder the last two pairs to the front in CSS.

| Need | Flutter literal | Pencil hex |
|---|---|---|
| divider @ 10% | `0x1AA0A4B8` | `#A0A4B81A` |
| accent @ 8% | `0x148B8FFF` | `#8B8FFF14` |
| shadow @ 50% | `0x80000000` | `#00000080` |

---

## Working with the file

### Read flow

1. `mcp__pencil__open_document` (if not open).
2. `mcp__pencil__get_editor_state` to confirm root + selection state.
3. `mcp__pencil__batch_get({nodeIds, readDepth})` — keep `readDepth ≤ 4`.
4. `mcp__pencil__snapshot_layout` for the resolved x/y/width/height.
5. `mcp__pencil__get_screenshot({nodeId})` for visual verification. Screenshot the **smallest meaningful node** — full-kit screenshots are huge and obscure detail.

### Write flow

`mcp__pencil__batch_design` with a JS-like operation string. Each line is one op:

```js
U("nodeId", {prop: newValue})                         // Update properties
binding = I("parentId", {type:"frame", layout:"vertical", ...})  // Insert
binding = C("sourceId", "targetParent", {overrides})  // Copy
M("nodeId", "newParent", insertIndex)                 // Move
D("nodeId")                                            // Delete
R("nodeId", {replacement})                            // Replace
```

**Always set `layout` on frames in the initial `I()`** (see Rule 3).

After any write, `batch_get` the node to verify Pencil didn't silently mutate.

### Verification cadence

Write a logical unit → screenshot a representative node → continue. Don't batch 50+ writes without spot-checking — silent rewrites mean some changes won't behave as expected.

---

## Kit ↔ code parity contract

Cross-reference the React Native source for every component (`hundi-reactnative/src/`):

| Property | RN source of truth |
|---|---|
| Sizing | `width` / `height` in the component's styles |
| Inset/raised | `<Surface elevation="inset…\|raised…">` (`src/components/Surface.tsx`) |
| Padding | `spacing.*` values (`src/theme/spacing.ts`) |
| Corner radius | `radius.xs/sm/md/lg/pill` (`src/theme/radius.ts`) |
| Text style | a named `typography.<name>` style (`src/theme/typography.ts`) |
| Colors | `useTheme()` (`theme.accent`/`theme.text*`) + `brandGradients.*` (`src/theme/colors.ts`) |
| Eyebrow text | `"$number — $group".toUpperCase()` — group varies per section, NOT always "FOUNDATIONS" |

The RN component files carry inline comments explaining **why** a value was chosen. Preserve their intent when translating to Pencil.

---

## Quick reference — common operations

**Add a raised neumorphic card:**
```js
card = I(parent, {
  type: "frame", name: "card",
  layout: "vertical", gap: 6, padding: 16,
  fill: "$bg-elevated", cornerRadius: "$r-md",
  effect: [
    {type:"shadow", shadowType:"outer", blur:7, color:"$shadow-light", offset:{x:-3,y:-3}},
    {type:"shadow", shadowType:"outer", blur:7, color:"$shadow-dark",  offset:{x:3,y:3}},
  ],
  width: "fill_container",
})
```

**Add an inset pill:**
```js
U("nodeId", {fill: "$inset-fill", cornerRadius: "$r-pill", effect: []})
```

**Add an icon + text badge:**
```js
badge = I(parent, {
  type: "frame", name: "badge",
  layout: "horizontal", alignItems: "center", gap: 4,
  padding: [4, 10], cornerRadius: "$r-pill",
  fill: "$bg-elevated",
})
I(badge, {type:"icon_font", iconFontFamily:"Material Symbols Rounded", iconFontName:"bedtime", fill:"$accent", width:24, height:"fill_container", weight:500})
I(badge, {type:"text", content:"Night", fontFamily:"Inter", fontSize:11, fontWeight:"700", letterSpacing:0.5, fill:"$accent"})
```

**Add a gradient fill:**
```js
fill: {
  type: "gradient", gradientType: "linear", rotation: 180,
  colors: [{color:"$indigo-top", position:0}, {color:"$indigo-bottom", position:1}],
  size: {height: 1}, enabled: true,
}
```

**Make a reusable component — the in-kit instance IS the source:**

The first usage in the kit IS the component (flag it `reusable: true`); subsequent usages `ref` it. Don't author components off-canvas in a separate "Components" frame — the kit IS the library.

```js
// 1. The first place the style is shown in the kit IS the component.
//    Build it inline in its kit row/section, with `reusable: true`.
displaySrc = I(row1Parent, {
  type: "text", name: "TypeStyle / Display", reusable: true,
  content: "Hundi",  // live sample text — also the default content for refs
  fontFamily: "Plus Jakarta Sans", fontSize: 56, fontWeight: "800",
  letterSpacing: -1.0, lineHeight: 1.15, fill: "$text-primary",
})

// 2. Other places that need the same style ref it inline.
I(otherParent, {type: "ref", ref: displaySrc, content: "Profile"})
```

**Why in-kit, not off-canvas:**
- The kit becomes self-documenting — you SEE the source in its showcase row.
- No hidden component library to discover or maintain.
- Edit the source → every ref updates, and the kit's own example updates too.

**Retargeting an existing ref isn't possible via `U()`** — the `ref:` field is immutable. To repoint a ref at a different component, delete it and re-insert with the new ref target.

**Component rules:**
- `reusable: true` lives on the component, never on the ref.
- Refs are `type: "ref"` with a `ref: "<componentId>"` field. NOT `componentId`.
- Refs override props inline (`content`, `fill`, etc.) — overrides take precedence over component defaults.
- Components can be ANY node type (frame, text, icon_font, rectangle). Most useful as text styles, badges, swatch chips, button pills.
- Group components inside a "Components / <Group>" frame at negative x/y (off-canvas) so they live in one organized place.
- `alignItems` is `"start" | "center" | "end"` ONLY — no `"baseline"` or `"stretch"` (use those names → schema error).

**When to make a component:**
- Every reusable text style → component (typography scale, eyebrow labels, body, caption, mono).
- Every neumorphic primitive → component (raised card, inset pill, swatch chip, badge, button).
- Anything you'd copy-paste twice → make it a component first.

If you create a component for the second instance, also retroactively replace the first instance with a ref so both stay in sync.

---

## When in doubt

- **Component sizing/structure** → read the RN component in `hundi-reactnative/src/components/` (or `src/app/kit.tsx` for the showcase).
- **Token meaning** → check `hundi-reactnative/src/theme/` (`colors.ts`, `radius.ts`, `shadows.ts`, `spacing.ts`, `motion.ts`, `typography.ts`).
- **Neumorphism technique** → `docs/feature_flow/neumorphism-system.md`.
