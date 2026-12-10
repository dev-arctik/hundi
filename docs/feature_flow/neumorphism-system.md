# docs/feature_flow/neumorphism-system.md
# Documents how Hundi's neumorphic UI system works as rendering principles (stack-agnostic):
# the two-tier model (raised dual-shadow token set + true inner-shadow drawing technique),
# the inner-shadow "ring/donut" algorithm, the token/color tables, and discarded approaches.

# Flow: Neumorphic UI System

**Last Updated:** 2026-05-13
**Status:** Active
**Type:** End-to-End Flow

---

## Overview

Hundi uses a soft neumorphic visual system — surfaces appear raised out of or pressed into a shared background hue using dual-shadow pairs (one light highlight, one dark shadow). The rendering is split into two tiers:

1. **Raised surfaces** — drawn via a **dual-shadow token set** (a light highlight offset toward the top-left and a dark shadow offset toward the bottom-right). Both shadows come from a theme-resolved design-token set, with one full set per light/dark theme. These map cleanly onto any platform's standard drop-shadow / box-shadow API.
2. **Inset / pressed wells** — drawn via a **true inner-shadow technique**. Most simple box-shadow APIs only support *outer* (drop) shadows, so insets must be produced with low-level 2D canvas drawing (described in [The Inner-Shadow Technique](#the-inner-shadow-technique) below). Inset wells reverse the shadow direction: dark shadow top-left, light highlight bottom-right.

The reference target is a mobile app (Android); the system is cross-platform-capable. The whole layer is pure presentation — it persists nothing and makes no network calls.

---

## Architecture Diagram

```
                          Theme (root)
                              │
                    ┌─────────┴─────────┐
                Light theme         Dark theme
                    │                   │
       Raised shadow tokens     Raised shadow tokens   ← one design-token set per theme
       Semantic color tokens    Semantic color tokens
                    │
         ┌──────────┴────────────────────────────────┐
         │                                            │
   resolve raised                          resolve background
   shadow token set                        + inner-shadow params
   .raised / .raisedSm / …                          │
         │                                           │
   surface with box-shadow            inner-shadow drawing component
   ─── raised surfaces ───            ─── inset wells ───
   cards, banners, buttons            inputs, icon tiles, pressed states
```

---

## User Flow

1. App boots → root entry point starts the application inside a reactive-state container
2. The root UI element listens to a global **theme-mode** observable (system → light → dark)
3. The root provides both a `light` and a `dark` theme to the UI
4. Both themes carry the **raised shadow token set** and the **semantic color token set** — available anywhere by resolving the active theme's token sets
5. UI element renders — raised surfaces read a shadow token (e.g. `raised` or `raisedSm`) into their box-shadow / drop-shadow property
6. Inset surfaces render via the **inner-shadow drawing component**, which runs its paint routine on each render
7. User taps a button → pressed state toggles on → the element **scales down / dims** to give tactile "pressed into surface" feedback
8. A theme toggle cycles the theme-mode observable (system → light → dark → system) → the listening root re-renders → the new theme (and its token sets) applies everywhere

---

## Technical Flow

### Theme Registration

| Concept | Role |
|---------|------|
| Light / dark theme builders | Build both theme objects and attach the correct raised-shadow + semantic-color token sets to each |
| Theme assembly | Assembles the theme and registers the token sets as theme-attached extensions so any element can resolve them from context |
| Root app element | Wires the light/dark themes into the app and listens to the theme-mode observable |
| Theme-mode observable | A global lightweight observable holding `system / light / dark` — the single source of truth for theme selection |

The token sets live in a **shared/core theme layer**; everything else resolves them from the active theme rather than hardcoding shadow or color values.

### Raised Shadow Tokens

A single token set carries **five raised shadow levels** plus a flat `insetFill` color (a fallback described below). There is one set of values for light mode and one for dark mode. Each "level" is actually a *pair* of shadows: a light highlight (offset top-left) and a dark shadow (offset bottom-right).

**Shadow token mapping (raised):**

| Token | Offset | Blur | CSS-var equivalent |
|-------|--------|------|----------------|
| `raisedXl` | ±12px | 28px | `--neu-raised-xl` |
| `raisedLg` | ±8px | 20px | `--neu-raised-lg` |
| `raised` | ±6px | 14px | `--neu-raised` |
| `raisedSm` | ±3px | 7px | `--neu-raised-sm` |
| `raisedXs` | ±2px | 4px | `--neu-raised-xs` |

`insetFill` is a flat color (not a shadow). Because many box-shadow APIs cannot draw *inner* shadows, very small tiles (≤ ~40px) that can't fit a readable inner shadow instead get a flat darker-than-background fill that approximates a recessed well. Larger wells use the real inner-shadow technique below.

### Inset Shadow Component

A reusable **inset-well component** wraps any child and renders it inside a recessed surface. Its public API takes a size preset, a corner radius, explicit width/height, padding, and a fill color. Internally it delegates to a **low-level 2D canvas painter** that implements the inner-shadow drawing technique. The painter only re-runs when its shadow parameters actually change, so it avoids unnecessary repaints.

**Paint pipeline (conceptual):** base surface → clip to the rounded rect → dark shadow → light highlight.

**Inset size mapping:**

| Inset size | Offset | Blur | CSS-var equivalent |
|----------------|--------|------|----------------|
| `xs` | 2px | 4px | `--neu-inset-sm` (2/4) |
| `sm` | 3px | 6px | `--neu-pressed` (3/6) |
| `md` | 4px | 8px | `--neu-inset` (4/8) |

### Color Tokens

| Token | Value | Mode | Usage |
|----------|-------|------|-------|
| `shadowLightOnBg` | `0xF2FFFFFF` (95% white) | Light | Highlight (top-left) for raised surfaces |
| `shadowDarkOnBg` | `0x8CA3B1C6` (55% cool grey) | Light | Shadow (bottom-right) for raised surfaces |
| `shadowLightOnBgDark` | `0x0AFFFFFF` (4% white) | Dark | Subtle highlight for raised surfaces |
| `shadowDarkOnBgDark` | `0x80000000` (50% black) | Dark | Deep shadow for raised surfaces |
| `insetFill` light | `0x26A3B1C6` (15% cool grey) | Light | Flat-color well approximation for small tiles |
| `insetFill` dark | `0x4D000000` (30% black) | Dark | Flat-color well approximation for small tiles |

Colors are `0xAARRGGBB` (alpha-first). These values live in the shared/core theme layer and match the Elevation section of the canonical UI kit.

### Press Feedback

| Element | Mechanism |
|--------|-----------|
| Primary button | **Scale down** to `0.97` while pressed |
| Ghost button | **Dim** (opacity to `0.55`) while pressed |
| Press detection | Pointer-down / pointer-up / pointer-cancel events drive the pressed state |

Both use the **fast** motion duration (150ms) with an **ease-out** curve. Every tappable element must have a raised→inset (or scale/dim) press response — no static, unresponsive tap targets.

### API Routes

N/A — this is a purely local rendering system. No network calls.

### Controllers / Business Logic

N/A — the neumorphic system is a pure presentation layer. No business state involved.

### Database

N/A — shadow tokens are compile-time constants. Nothing persisted.

### Real-time Events

N/A

### State Management

| Store | Actions | Notes |
|-------|---------|-------|
| Theme-mode observable | `cycleThemeMode()` — cycles system→light→dark→system | Global lightweight observable. Intentionally kept outside the main reactive-state graph since theme mode is pure presentation state |

---

## The Inner-Shadow Technique

Most standard box-shadow / drop-shadow APIs only draw *outer* shadows — there is no native "inset" mode. Hundi produces a true inner shadow with low-level 2D canvas drawing, using a **ring (donut) fill**: a shape that fills the area between an outer rounded rect and an inner rounded rect (an outer rect with a rounded "hole" cut out). Blurring that ring along the inside edge of the surface reads as light recessed into the well.

**Pipeline per shadow (run twice — dark shadow first, then light highlight):**

```
1. Base surface:  draw the rounded rect, filled with the surface color
2. Clip:          clip subsequent drawing to that same rounded rect
                  ← shadows must not bleed outside the surface
3. For each shadow (dark, then light):
   a. innerRRect   = rounded rect SHIFTED by the shadow's offset (direction-dependent)
                     ← this is the "hole"
   b. inflated     = the rect ENLARGED by the blur amount
                     ← big enough to cover the blur spread
   c. offsetBounds = the inflated rect also shifted by the offset
   d. outerRect    = the union of (inflated, offsetBounds)
                     ← bounds covering the full ring
   e. paint with:
        - the shadow color at FULL intensity (force the source color so the blur
          does not fade toward transparent)
        - a Gaussian blur of radius = the shadow's blur
   f. draw the ring (donut): fill between a sharp-cornered outerRect and innerRRect
      ← the rounded-rect "hole" gives correct corner blending automatically
```

**Why full-intensity color matters:** A plain Gaussian blur blends the shadow color toward transparent at its edges, which loses most of the visual intensity and produces a washed-out fade. Forcing the source color to stay at full intensity (drawing it as the pure source, ignoring blending against what's underneath) keeps the blurred edge clean and dense rather than faded.

**Why dark shadow before light:** In an inset well the dark shadow lands on the **top-left** and the light highlight on the **bottom-right** — the reverse of a raised surface. Painting dark first, then light, mirrors the inset direction semantics (the opposite ordering/offset of the raised tier).

The technique is adapted from the rendering logic of a community inner-shadow package, reimplemented directly rather than pulled in as a dependency (see Discarded Approaches). It lives in the shared/core inset-well component.

---

## Discarded Approaches

| Approach | Why Rejected |
|----------|-------------|
| Depending on a third-party inner-shadow package | The technique was studied and reimplemented directly to avoid an external dependency for a core rendering primitive |
| Linear-gradient fake-inset | Gives a convincing visual at small sizes but doesn't track the rounded-rect curvature correctly at larger radii; replaced by the ring/donut technique for all inset use cases |
| Box-shadow with negative spread | The platform's standard box-shadow has no spread parameter; there is no way to fake an inset with it |
| Backdrop / image blur filters | Blurs the child *content*, not the surface boundary — the wrong rendering model entirely |
| Flat `insetFill` color only | Still used as a fallback for tiles ≤ ~20px where the shadow would be too tight to render correctly, but not viable as the primary technique for inputs and larger wells |

---

## Authentication & Authorization

N/A — the neumorphic system is a presentation-only layer. No auth requirements.

---

## Error Handling

- If an element tries to resolve a token set that was never registered on the theme, the lookup fails loudly at runtime rather than silently falling back. This is intentional — it surfaces a misconfigured theme (token sets not attached) immediately instead of rendering a broken surface.
- The inset-well component defaults to an `8px` corner radius if none is provided.
- The inner-shadow painter is conservative: it re-runs on any parameter change, so stale renders are not possible.

---

## Edge Cases

- **Small tiles (≤ ~20px):** The ring/donut inner shadow becomes too narrow to read at very small sizes. For icon tiles at ~20px, the flat `insetFill` color is the correct fallback instead of the full inner-shadow component.
- **Dark mode highlight:** The dark-mode highlight is only 4% white (`0x0A`) — nearly invisible. This is intentional per the design system: dark-mode neumorphism uses a very subtle highlight so the surface doesn't glow.
- **Theme transitions are a hard swap:** Both the shadow token set and the semantic color set do a **threshold swap at the 50% transition point** rather than interpolating values. This prevents shadow colors animating through intermediate values during theme transitions (which looks wrong for neumorphic surfaces).
- **Portrait-only:** Orientation is locked to portrait-up. Neumorphic shadow offsets are designed for the portrait viewing angle.
- **Text-direction dependency:** The inset-well component resolves its corner radius against the ambient text direction (LTR/RTL), so it must render inside a context that provides a text direction (normally supplied by the app root).

---

## Key Snippets (pseudocode)

**Consuming raised shadows on a surface:**
```
neu = resolveShadowTokens(activeTheme)

surface(
  color = theme.backgroundColor,
  cornerRadius = radius.md,
  boxShadow = neu.raisedSm        // ← the highlight+shadow pair from the token set
)
```

**Wrapping a child in an inset well:**
```
insetWell(
  size = sm,
  cornerRadius = 999,             // pill / fully rounded
  width = 32, height = 32,
  child = centered( icon(size = 18, color = iconColor) )
)
```

**The core ring/donut draw (the inner-shadow primitive):**
```
drawRing(
  outer = sharpCornered(outerRect),   // outer bounds, square corners
  innerHole = innerRRect,             // the rounded "hole"
  paint = fullIntensityColor + gaussianBlur(sigma)
)
```

---

## Related Flows

- `docs/design-overview.md` §Elevation — design-side specification of all shadow tokens and inset sizes that this system implements
- `docs/planning/01-phase1-architecture.md` — architecture plan that introduced the theme-attached token-set pattern for design tokens
- The canonical UI kit — the implementation reference; its Elevation and Hundi Patterns sections are the canonical rendered reference for all shadow tokens and neumorphic components
