# docs/planning/10-investment.md
# Investment tab implementation guide (framework-agnostic) — all screens (designed + recurring edit),
# state machine, SIP / recurring flow, buy types, transfer, reactive state tree, data reads/writes,
# and edge-case rules for the Investment bucket.
# Describes logic, data concepts, and product rules — buildable in any language/stack.
# References 06-entry-and-confirm-flows.md for shared mechanics; documents
# only what is Investment-specific. Mirrors the structure of 08-expense.md.

**Type:** Implementation Guide
**Status:** Approved — Ready for Implementation
**Created:** 2026-05-31
**Author:** Devansh Raj

---

## 1. Overview & Relationship to Doc 06

The Investment tab is the ledger where every rupee the user routes into actual investments lives. Unlike the Expense tab — which is touched every day — the Investment tab is a review-and-confirm tab. The user visits it to:

- See how much cash the income split has routed here (Allocated)
- Confirm upcoming SIPs when they fire (Recurring Confirm Popup)
- Log a one-time manual buy (stocks, lump-sum MF, SmallCase)
- View the history of deployed cash and still-available cash

**Cash flow model (from `docs/overview.md §Investment Section`):**

| Event | Entry on Investment bucket | Kind |
|---|---|---|
| Income confirmation (auto-split) | `+₹investmentsPct × income` | `allocation` |
| SIP confirmed | `−₹SIP amount` | `spend` |
| Manual buy logged | `−₹buy amount` | `spend` |
| Transfer to Expense | `−₹transfer amount` | `transfer` |
| Transfer to Savings (not supported in designed screens — out of scope Phase 1) | — | — |

**The three numbers on the hero card:**

```
  Allocated   ₹X  (income-split allocations + net main-bucket transfers)
  Invested    ₹Y  (ABS SUM of kind=spend entries — actual cash deployed)
  Remaining   ₹Z  (true balance — all entries; "cash ready to invest")
```

"Invested" is the Investment tab's equivalent of Expense's "Spent" — it counts real cash deployed, not the Allocated reserve. "Remaining" is cash the income split has reserved here but has not yet been deployed into actual investments.

### What belongs in this doc vs. doc 06

| Topic | Where documented |
|---|---|
| Confirmation principle (nothing auto-logs) | `06 §2` — cite only |
| Add-entry form anatomy (amount, date, note fields) | `06 §3.2` — cite only; Investment-specific fields here (§6) |
| Recurring Confirm Popup component composition | `06 §4.3` — cite only; Investment-specific overrides in §7 |
| Edit flow (Detail → Edit → Save sequence) | `06 §6` — cite only |
| Delete flow (confirm dialog → hard delete) | `06 §7` — cite only |
| Transfer flow (paired ± entries, data write) | `06 §8` — cite only |
| Shared component IDs (design refs) | `06 §11` — primary reference; Investment-specific IDs listed in §11 |
| Data-store write patterns and atomicity rules | `06 §12` — cite only |
| Reactive state propagation chain | `06 §13` — cite only |
| Shared validation rules catalog | `06 §14` — cite only |
| Investment-specific fields (investment_type, SIP toggle) | **This doc — §6, §7, §8** |
| Investment bucket state machine (Empty → Active) | **This doc — §5** |
| Hero card layout (Allocated, Invested, Remaining) | **This doc — §3 per-screen specs** |
| Recurring / SIP flow (recurring_templates + Confirm Recurring Popup) | **This doc — §7** |
| Buy Types / categories (Investment category overlay) | **This doc — §8** |
| Investment tab module and state map | **This doc — §10** |
| Investment-specific edge cases | **This doc — §11** |
| Edit Recurring form (`gbwC9`) | **This doc — §13** |

### Core rules that apply to the Investment tab

All from `docs/overview.md §Key Platform Rules` and `CLAUDE.md §Core Rules`:

1. **Nothing auto-logs** — every SIP and manual buy requires explicit user confirmation. See `06 §2`.
2. **Sells are not tracked** — Investment entries are always cash outflows (kind=spend). Cash returned from a sell is a manual Income entry triggering a new auto-split. See `docs/overview.md §Investment Section`.
3. **`investment_type` is required** on every buy entry — the primary action stays disabled until selected.
4. **Remaining can be ₹0 or negative** — if the user deploys more than their allocation (rare but allowed), the balance goes negative. The app never blocks this.
5. **Investment → Expense is the only designed transfer direction** in Phase 1. Investment → Savings is out of scope.

---

## 2. Screen Inventory

| # | Frame ID | Screen Name | State Represented |
|---|---|---|---|
| 1 | `KLsJd` | Empty Screen | No income confirmed; Investment bucket has no allocation entries |
| 2 | `mdtur` | Funded, No Buys Yet | Income confirmed; Investment Allocated > 0; no spend entries yet |
| 3 | `x7fie` | Active (with entries) | Income confirmed; buy entries (spend) present; speed-dial FAB visible |
| 4 | `Kdx9o` | Investment — Action Needed (SIP Due) | Active screen (`x7fie`) with an amber "ACTION NEEDED" block; a pending SIP row signals the user to confirm |
| 5 | `CxqiZ` | Investment — Confirm Recurring (SIP) Popup | Overlay popup for confirming a pending SIP; Investment-specific variant of the expense Confirm Recurring Popup |
| 6 | `l84MUT` | Add Manual Buy | Full-screen entry form for a new manual investment buy |
| 7 | `YRxrA` | Buy Detail (View) | Read-only view of a single confirmed buy entry |
| 8 | `XDDUa` | Edit Buy (from View) | Editable form for an existing confirmed buy entry |
| 9 | `J0ltU` | Add Buy Type (overlay state) | Bottom-sheet overlay over Add/Edit form for creating a new investment category |
| 10 | `Y1OYx` | Delete Buy Popup | Delete confirmation dialog — overlay on Detail or Edit screen |
| 11 | `C7i3KR` | New Transfer | Full-screen form for transferring from Investment → Expense |
| 12 | `gbwC9` | Investment — Edit Recurring | Edit form for an existing `recurring_templates` row (investment/SIP type) |

---

## 3. Per-Screen Specifications

---

### Screen 1 — Empty Screen (`KLsJd`)

**State & data condition:** No confirmed allocation entry exists for the Investment bucket. The reactive Allocated value for the Investment bucket returns 0. This is the initial state after onboarding when the user has not yet confirmed income.

**Visual:**

```
┌──────────────────────────────────────────────┐
│  hundi        [bell icon]   [settings icon]  │  ← mfqOl app-bar ref
│                                              │
│  INVESTMENTS                                 │  ← overline, $invested-top fill
│  Your investments arrive                     │  ← h1-scale heading (Hx47w ref)
│  with income                                 │
│                                              │
│  [trending_up icon — large, $invested-top]   │  ← illustration placeholder
│                                              │
│  Hundi keeps investment cash in its own      │  ← caption body (mtYN5 ref), centered
│  bucket. Every income you confirm routes a   │    $text-secondary, $lh-loose
│  share into Investment per your split —      │
│  ready when you confirm a SIP or log a       │
│  manual buy.                                 │
│                                              │
│  [  Confirm your income first  ]             │  ← u9o94Q primary CTA ref (fill_container)
│                                              │
│  [bottom nav]                                │  ← kLjRa nav ref
└──────────────────────────────────────────────┘
```

**Layout sections (from design frame `KLsJd`):**

- `top-wrap` (`kUfx2`) — `mfqOl` app-bar ref; "hundi" wordmark + bell + settings icons; no back arrow (tab root)
- `body` (`TC6og`) — vertical, `justifyContent: space_between`, `padding: [$s4, $s5]`, `height: fill_container`, `gap: $s5`; three children:
  - `heading` (`vNAHA`) — `msd0v` "INVESTMENTS" overline (`$invested-top` fill, `$ls-widest`, `fontWeight: 700`) + `Hx47w` h1 title "Your investments arrive with income"
  - `caption-card` (`baOQW`) — `alignItems: center`, `trending_up` icon (`$invested-top`, 40×40) + `mtYN5` body copy, `$text-secondary`, `$lh-loose`, `textAlign: center`, `padding: $s4`
  - `cta` (`Z2MDd2`) — `u9o94Q` primary CTA ref, `fill_container`; label "Confirm your income first" (`C9k1X` descendant)
- `nav-wrap` (`pKAUE`) — `kLjRa` bottom nav ref, `padding: [$s2, $s4, $s4, $s4]`

**Component composition:**

| Section | Component | Design ref |
|---|---|---|
| App bar | App-bar component (navigation shared component) | `mfqOl` |
| Heading overline | Text using the `overline`/`labelSmall` token, `invested` semantic color, wide letter-spacing | `msd0v` pattern |
| Icon illustration | `trending_up` icon, `invested` semantic color, size 40 | inline |
| Caption body | Text using the `body` token, `$text-secondary`, loose line-height | `mtYN5` |
| Primary CTA | Primary button component | `u9o94Q` |
| Bottom nav | Bottom-nav component (driven by the navigation/routing layer) | `kLjRa` |

**Reactive state watched:**
- Investment-bucket Allocated value — to determine this state (returns 0)
- Investment screen-state value — computes `empty`

**Data reads:** None specific to this screen. State derived from the Allocated value returning 0.

**Interactions:**
- "Confirm your income first" CTA → navigate to the Income tab route
- Settings icon → navigate to the Settings route (push)
- Bell icon → notification center (no-op Phase 1)
- Bottom nav tabs → standard tab switch

---

### Screen 2 — Funded, No Buys Yet (`mdtur`)

**State & data condition:** Income confirmed; at least one entry exists in the bucket-entries store with `bucket_type = 'investment'`, `kind = 'allocation'`, `status = 'confirmed'`. No `kind = 'spend'` entries yet. The Investment-bucket Spent value returns 0.

**Visual:**

```
┌──────────────────────────────────────────────┐
│  hundi        [bell]  [settings]             │  ← mfqOl app-bar ref
│                                              │
│  ┌──────────────────────────────────────┐    │  ← hero-card (XyYD4)
│  │          ₹12,000                     │    │    raised neumorphic ($bg-elevated, $r-md)
│  │      READY TO BE INVESTED            │    │    shadow: blur=14 offset=±6
│  │  ┌──────────────────────────────┐    │    │
│  │  │  ALLOCATED  |   INVESTED     │    │    │    stats-row (OAApA — inset pill, $r-pill)
│  │  │  ₹12,000    |   ₹0           │    │    │    msd0v labels + mtYN5 values
│  │  └──────────────────────────────┘    │    │    ₹ divider: $divider 1px × 32px tall
│  └──────────────────────────────────────┘    │
│                                              │
│  RECENT                                      │  ← recent-section (R22cd)
│  ┌──────────────────────────────────────┐    │
│  │  [trending_up]  May salary  +₹12,000 │    │  ← ezfaq entry-row ref
│  │                 Auto-split · May 1   │    │    $saved-top fill on amount + icon
│  └──────────────────────────────────────┘    │
│                                              │
│                         [FAB +]              │  ← lLJ14 FAB ref (x=280, y=620)
│  [bottom nav]                                │
└──────────────────────────────────────────────┘
```

**Hero card anatomy (from design frame `XyYD4`):**

- Container: raised neumorphic (`$bg-elevated`, `$r-md`, shadow blur=14 offset=±6), `padding: $s3`, `gap: $s2`, `justifyContent: center`, `alignItems: center`, `layout: vertical`
- **Large figure:** `U0F1ZR` ref (`Q8z3H2`) — Remaining (balance) in `$accent` color, `textAlign: center`
- **Overline:** `msd0v` ref (`Q1W0d`) — "READY TO BE INVESTED", `$text-secondary`, `fontWeight: 700`, `$ls-wide`, `textAlign: center`
- **Stats row (`OAApA`):** Inset pill (`$inset-fill`, `$r-pill`, `padding: [$s2, $s4]`), `gap: $s2`, `alignItems: center`:
  - Left column (`FI655`): `msd0v` "ALLOCATED" + `mtYN5` ₹12,000
  - Divider (`Vi7U1`): `$divider` rectangle, 1px wide × 32px tall
  - Right column (`xVrOB`): `msd0v` "INVESTED" + `mtYN5` ₹0

**Note on label difference from Expense:** The Expense tab uses "SPENT" in the stats row; the Investment tab uses "INVESTED" — correctly reflecting that deploying cash into investments is distinct from expense spending. The stats-row component is the same shared component, with the right-column label configurable.

**Component composition:**

| Section | Component | Design ref |
|---|---|---|
| App bar | App-bar component | `mfqOl` |
| Hero card | Investment hero-card component | `XyYD4` node pattern |
| Large figure | Text using the `display` token, `accent` semantic color | `U0F1ZR` |
| Stats label | Text using the `labelSmall` token | `msd0v` |
| Stats value | Text using the `titleMedium` token, tabular figures | `mtYN5` |
| Entry list | Investment entry-list component | `ezfaq` rows |
| FAB | FAB component (single, no speed-dial in this state) | `lLJ14` |
| Bottom nav | Bottom-nav component | `kLjRa` |

**Reactive state watched:**

```
investmentScreenState                   (derives the active Investment screen state)
investment-bucket Allocated             → hero-card Allocated
investment-bucket Spent                 → hero-card Invested
investment-bucket Balance               → hero-card Remaining ("READY TO BE INVESTED")
investmentEntries                       → entry list
```

**Data reads (from the single bucket repository):**
- watchEntries(Investment) — entry list
- watchAllocated(Investment) — Allocated
- watchSpent(Investment) — Invested
- watchBalance(Investment) — Remaining

Each of these is an observable read that re-emits whenever the underlying entries change.

**Interactions:**
- FAB "+" tap → `l84MUT` Add Manual Buy screen
- Entry row tap → `YRxrA` Buy Detail (View)

---

### Screen 3 — Active (with entries) (`x7fie`)

**State & data condition:** Income confirmed; spend entries present (the Investment-bucket Spent value > 0). This is the mid-cycle state: some cash deployed, some still ready.

**Visual:**

```
┌──────────────────────────────────────────────┐
│  hundi        [bell]  [settings]             │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← hero-card (iq6oe)
│  │          ₹6,000                      │    │    same structure as Screen 2
│  │      READY TO BE INVESTED            │    │    Remaining = Allocated − Invested
│  │  ┌──────────────────────────────┐    │    │
│  │  │  ALLOCATED  |   INVESTED     │    │    │
│  │  │  ₹36,000    |   ₹30,000      │    │    │
│  │  └──────────────────────────────┘    │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ALL ACTIVITY                                │  ← entries-section (x4GCce)
│  ┌──────────────────────────────────────┐    │
│  │  [trending_up]  May salary  +₹12,000 │    │    allocation row — $saved-top
│  │  [trending_up]  Axis Bluechip SIP    │    │
│  │               − ₹10,000  MF SIP · May 5 │    spend row — $spent-top
│  │  [trending_up]  Apr salary  +₹12,000 │    │    allocation row — $saved-top
│  │  [trending_up]  Axis Bluechip SIP    │    │
│  │               − ₹10,000  MF SIP · Apr 5 │    spend row — $spent-top
│  │  [candlestick]  TATA stock − ₹5,000  │    │    spend row — $spent-top
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────┐  ┌──────────────┐  │  ← Zu8ch speed-dial FAB (l1oVS)
│  │ Transfer  [swap icon]│  │ Add invest.  │  │    two-option speed-dial
│  └──────────────────────┘  └──────────────┘  │
│                              [FAB ×]          │
│  [bottom nav]                                │
└──────────────────────────────────────────────┘
```

**Layout sections (from design frame `x7fie`):**

- `top-wrap` (`XtQzY`) — `mfqOl` app-bar ref
- `body` (`HTtSm`) — vertical, `padding: $s5`, `gap: $s3`, `height: fill_container`
  - `hero-card` (`iq6oe`) — raised neumorphic; same pattern as Screen 2 but with live cumulative values (Allocated ₹36k, Invested ₹30k, Remaining ₹6k)
  - `entries-section` (`x4GCce`) — vertical, `gap: $s2`; section header "ALL ACTIVITY" (`msd0v`, `$ls-widest`) + `ezfaq` entry rows
- `nav-wrap` (`Dazzu`) — `kLjRa` nav ref
- Speed-dial FAB (`l1oVS`) — `Zu8ch` ref, `layoutPosition: absolute`, `x=167, y=480`, `alignItems: end`; two expanded options: "Transfer" (`wKDLC`) with `swap_horiz` icon (`FCIBn`) and "Add investment" (`u4ywss`) with `trending_up` icon (`c0rJV9`)

**Entry row color conventions:**

| Entry kind | Icon | Amount color | Example |
|---|---|---|---|
| `allocation` | `trending_up` (`$saved-top`) | `$saved-top` (green) | May salary +₹12,000 |
| `spend` (SIP) | `trending_up` (`$spent-top`) | `$spent-top` (red) | Axis Bluechip SIP −₹10,000 |
| `spend` (stocks) | `candlestick_chart` (`$spent-top`) | `$spent-top` (red) | TATA stock −₹5,000 |
| `transfer` (to Expense) | `swap_horiz` | yellow/orange | Investment −₹5,000 |

**Component composition:**

| Section | Component | Design ref |
|---|---|---|
| App bar | App-bar component | `mfqOl` |
| Hero card | Investment hero-card component | `iq6oe` node pattern |
| Entry list | Investment entry-list component | `ezfaq` refs per row |
| Speed-dial FAB | FAB component with speed-dial | `Zu8ch` |
| Bottom nav | Bottom-nav component | `kLjRa` |

**Reactive state watched:** Same as Screen 2, plus:
- Pending-investment-entries value — detects `status = 'pending'` entries; if any exist, an Action Required banner appears above the entry list (same Action-Required banner pattern as Expense tab Screen 3)

**Speed-dial FAB (`Zu8ch`) behavior:**
- Closed: single "+" FAB (accent gradient, raised)
- Open: expands to "Transfer" (left, `swap_horiz`) and "Add investment" (right, `trending_up`)
- "Add investment" → pushes `l84MUT`
- "Transfer" → pushes `C7i3KR`
- "×" on open FAB → collapses speed-dial

---

### Screen 4 — Add Manual Buy (`l84MUT`)

**State & data condition:** User tapped "Add investment" from the FAB speed-dial. Full-screen form for logging a one-time buy or setting up a new SIP.

For the generic form anatomy, validation, and data-write sequence, see `06 §3`. Investment-specific differences are documented below.

**Visual:**

```
┌──────────────────────────────────────────────┐
│  ← New investment                            │  ← oAHEc app-bar (AkYp1); save button
│                                              │    disabled (eOs4w off, v8kp2 off)
│                                              │
│  TITLE                                       │  ← hTB8b ref (FE6Qt); placeholder
│  [TATA Motors share purchase    ]            │    "TATA Motors share purchase"
│                                              │
│  AMOUNT                                      │  ← jZS05 ref (NN3XT); a8UPb disabled
│  ₹  [5,000                      ]            │    helper row off (context clear from title)
│                                              │
│  INVESTMENT CATEGORY                         │  ← type-group (vUQi2)
│  [● Stocks]  [Mutual Fund]  [SmallCase]      │    RF2n2 chip (selected) + c19HY chips
│  [ETF]  [Bonds]  [Other]  [+ Add category]  │    crKJG add-chip; wraps to row2
│                                              │
│  DATE OF BUY                                 │  ← cx8NX ref (IjEQs); "DATE OF BUY"
│  [24 / 05 / 2026          [calendar]]        │
│                                              │
│  Recurring (SIP)                             │  ← recurring-row (wk47K); T350iE switch
│  Repeats every month on this date     [○]    │    off by default
│                                              │
│  NOTE (OPTIONAL)                             │  ← tZyLt ref (O7YxZ); height: 160
│  [Bought 12 shares at ₹417 avg via Zerodha ] │
│  [                                         ] │
│                                              │
│  [       Add investment        ]             │  ← u9o94Q primary CTA (W4TTmV)
└──────────────────────────────────────────────┘
```

**Investment-specific fields:**

#### Investment Category group (`vUQi2`)

```
INVESTMENT CATEGORY                         ← msd0v overline (HEdyU), $ls-wide
[● Stocks]  [Mutual Fund]  [SmallCase]      ← row1 (O72WM): RF2n2 selected chip + c19HY chips
[ETF]  [Bonds]  [Other]  [+ Add category]   ← row2 (I9mUry): c19HY chips + crKJG add-chip
```

**Investment type source:** Backed by the `categories` table (taxonomy=`investment_type`) via `useCategories('investment_type')`. Seed rows (`migrate.ts:50–55`):

| Display label | Icon |
|---|---|
| Stocks | `candlestick_chart` |
| Mutual Fund | `trending_up` |
| SmallCase | `auto_graph` |
| ETF | `bar_chart` |
| Bonds | `receipt_long` |
| Other | `more_horiz` |

No compile-time constants module needed — all 6 are seeded as `isSeed=true` rows.

**Selection rule:** Exactly one category must be selected. The primary action stays disabled until selected. In the design, Row 1 and Row 2 are separate horizontal rows (the design tool has no auto-wrap — see `design/CLAUDE.md §Rule 3`). In the app, chips wrap naturally via the platform's wrapping layout.

**Default selection:** No automatic last-used pre-selection. Chip row opens with no type selected.

#### Recurring (SIP) row (`wk47K`)

```
┌─────────────────────────────────────────────────┐
│  Recurring (SIP)                        [toggle] │  ← T350iE switch ref (XbNMw)
│  Repeats every month on this date               │    mtYN5 label + msd0v sub-label
└─────────────────────────────────────────────────┘
```

- Container: `fill_container` width, `padding: [$s2, 0]`, `gap: $s3`, `alignItems: center`
- Left column (`X57Ar`): `mtYN5` "Recurring (SIP)" (`fontWeight: 600`, `$text-primary`) + `msd0v` "Repeats every month on this date" (`$text-secondary`)
- Right: `T350iE` switch ref (`XbNMw`) — off by default

**When toggle turns ON:** A `scheduled_day` field appears below the recurring row (same `cx8NX` date-picker pattern reduced to a day picker, or a simple numeric text field for day **1–31**; clamped at runtime by `clampDayToMonth` in `src/core/date.ts` to handle short months). The form creates a `recurring_templates` row with `bucket_type = 'investment'` alongside the entry. See §7 for the full SIP flow.

**Full field set for Add Manual Buy:**

| Field | Design ref (node) | Type | Required | Notes |
|---|---|---|---|---|
| Title / description | `hTB8b` (`FE6Qt`) | text (nullable) | No | `WMTPD` label "TITLE"; `bnY7X` placeholder "TATA Motors share purchase" (`$dark-text-muted`) |
| Amount | `jZS05` (`NN3XT`) | integer (paise / minor units) | Yes | `a8UPb` helper disabled; placeholder "5,000" |
| Investment category | chip selector (`vUQi2`) | text | Yes | Backed by `categories` table (taxonomy=`investment_type`); `useCategories('investment_type')` |
| Date of buy | `cx8NX` (`IjEQs`) | datetime | Yes (pre-filled today) | Label: "DATE OF BUY" |
| Recurring (SIP) toggle | `T350iE` switch (`XbNMw`) | boolean | No | Off by default; when on, reveals `scheduled_day` field |
| Note (optional) | `tZyLt` (`O7YxZ`) | text (nullable) | No | height: 160, placeholder "Bought 12 shares at ₹417 avg via Zerodha" |

**Primary action:** `u9o94Q` ref (`W4TTmV`) — "Add investment"; disabled until `amount > 0` AND `investmentType` is selected.

**Data write — one-time buy (no transaction needed — see `06 §12.1`):**

```
// Manual buy (recurring toggle OFF)
addEntry(
  bucketType      = Investment           // 'investment'
  kind            = spend                // 'spend'
  amountPaise     = -amountInPaise       // NEGATIVE — cash deployed
  date            = selectedDate
  description     = trimmed title, or null if empty
  status          = confirmed            // manual = immediately confirmed
  isRecurring     = false
  investmentType  = selectedInvestmentType   // required
  createdAt       = now
  updatedAt       = now
)
```

**Amount sign:** Investment buy entries are stored as **negative** minor units (cash leaving the bucket). The hero card "Invested" uses `ABS(SUM) WHERE kind = 'spend' AND amount_paise < 0`.

**If recurring (SIP) toggle is ON:** Additionally insert a recurring template with `bucketType = 'investment'`, `scheduledDay`, `defaultAmountPaise = amountInPaise`, `description`, `isActive = true`. These two writes are NOT in the same transaction — see `06 §3.4` step 4 and §7 below.

**Post-save navigation:** Pop back to the Investment tab screen.

**Dismissal guard:** If `amount > 0` and the user navigates back, show a "Discard changes?" confirm dialog. See `06 §3.5`.

---

### Screen 5 — Buy Detail (View) (`YRxrA`)

**State & data condition:** User tapped an entry row in the Investment entry list. Read-only view of a single bucket entry with `bucket_type = 'investment'`.

For the generic Detail layout, see `06 §6.1`. Investment-specific:

**App bar (`REREm`):** `UCeal` ref — "Investment" title (`Sl5Da`), back arrow only; overflow menu (three-dot) gives Edit and Delete.

**Hero section (`eVCoJ`):**

```
TATA Motors share purchase                ← Hx47w ref (OXmA6) — entry description
             − ₹5,000                     ← U0F1ZR ref (K5LvsG) — $spent-top (red), large
          deployed on May 24, 2026        ← msd0v ref (cKkiV) — $text-secondary, centered
```

**Pill row (`nxN8a`, `alignItems: center`, `justifyContent: center`):**

```
[calendar_today  24 May, 2026]  [candlestick_chart  Stocks]
```

- Left pill: `NTQlj` ref (`AEmpX`) — date pill with `calendar_today` icon
- Right pill: `NTQlj` ref (`tAwbN`) — investment type pill with matching icon

**Divider row (`bjurS`):** `yg8qY` ref — detail divider row (full width)

**Detail list (`TEpfS`):**

- Recurring row (`VQenb`): `msd0v` "RECURRING" label + `mtYN5` "Off" (or "SIP — day 5 of each month" when is_recurring = true)
- Detail list (`g4lOjk`): note row (`QqgoG`) — `msd0v` "NOTE" label + `mtYN5` note text ("Bought 12 shares at ₹417 avg via Zerodha. Long-term hold, monitoring quarterly results.")

**Interactions:**
- Overflow menu "Edit" → `XDDUa` Edit Buy screen
- Overflow menu "Delete" → `Y1OYx` Delete Buy Popup
- Back arrow → pop to Investment tab

**Reactive state:** A single-investment-entry observable, parameterized by entry id — re-emits the entry (or null) whenever it changes; delegates to the store's watch-by-id read.

---

### Screen 6 — Edit Buy (from View) (`XDDUa`)

**State & data condition:** User tapped "Edit" from the Detail View overflow menu.

For the generic Edit behavior, see `06 §6.2 and §6.3`. Investment-specific:

**App bar (`J7cIT1`):** `oAHEc` ref — "Edit investment" title (`E75ah`), `eOs4w` Save button ENABLED with "Save" label (`NkLJ5`). The Save button is in the app bar — no primary CTA at the bottom.

**Pre-populated fields:**

```
hTB8b (si66P) — title "TATA Motors share purchase" ($text-primary — not muted)
jZS05 (KT4cl) — amount "5,000" ($text-primary); a8UPb helper: disabled
type-group (rgF4k) — "Stocks" pre-selected (RF2n2 selected chip: ta7IV)
cx8NX (AXqKm) — date "20 / 05 / 2026"; label "DATE OF BUY"
recurring-row (r7ps6) — T350iE switch (x1gE2) reflects current is_recurring state
tZyLt (fs1xu) — note "Bought 12 shares at ₹417 avg via Zerodha" ($text-primary)
```

**CTA area:** `mmDPy` ref (`m60e4q`) — "Delete investment" danger button at bottom; `justifyContent: center`, `alignItems: center`, `fill_container`. No u9o94Q primary button — Save is in the app bar.

**Editable fields:** All fields editable. `bucket_type`, `kind`, `transaction_group_id`, `transfer_id` are structural and not surfaced.

**Recurring entry banner:** If `entry.isRecurring == true`, show an info banner: "This is a recurring entry. Editing affects only this occurrence — your SIP schedule is unchanged." The template's `default_amount_paise` is NOT updated when editing a spawned entry.

**Allocation entry on Edit screen — READ-ONLY AMOUNT:** Auto-split allocation entries (kind=allocation) appear in the Investment list. The amount is read-only on edit for these (the amount is set by the income split and can only be changed by editing the source income entry — see `07-income.md §8`). Show an info banner: "This amount is set by your income split. To change it, edit the income entry." Amount field: disabled.

**Save data write:** `06 §6.3`. Update the entry by id, applying only the changed fields (a partial update — unchanged fields are left as-is).

---

### Screen 7 — Add Buy Type (overlay state) (`J0ltU`)

**State & data condition:** User tapped "+ Add category" inside the investment category selector on Screen 4 (Add Manual Buy) or Screen 6 (Edit Buy). A bottom sheet slides up over the form.

For the generic bottom-sheet overlay pattern, see `06 §10`.

**Overlay anatomy (from design frame `J0ltU`):**

```
dim-overlay (x9IbJS, #000000CC, full screen)
└── bottom-sheet (rq3e6)
      cornerRadius: [$r-lg, $r-lg, 0, 0]
      fill: $bg-light
      gap: $s4, padding: $s5
      shadow: blur=20 offset=±8
      layoutPosition: absolute, y=244
      width: 360 (fill_container within frame)

    ├── handle-wrap (PpqvY) — drag handle (div pill: $divider-strong, 4×40, cornerRadius 2)
    ├── header (GNCLU) — vertical, gap: $s1
    │     XlceJ ref (R75Ah) — "Add investment category" ($text-primary, fontWeight: 600)
    │     msd0v ref (HtjFK) — "Create a custom investment category" ($text-secondary)
    ├── hTB8b ref (AWw7B) — CATEGORY NAME field; placeholder "Crypto" ($dark-text-muted)
    ├── icon-section (gqhJC) — vertical, gap: $s3
    │     label-wrap (pYOlr) — "PICK AN ICON" label + (optional) edit action
    │     icon-scroll-viewport (mhNZy) — $inset-fill, $r-md, clip: true, padding: $s3
    │       icon grid (scrollable vertically)
    ├── helper-banner (QbV3f) — $tint-accent fill, $r-md, padding: [$s3, $s4], gap: $s2
    │     info icon (m6Xg4n) — $accent, 18×18
    │     msd0v ref (eijwe) — "This category will be saved to your investment categories
    │                           list, you can edit it from settings" ($text-secondary)
    └── actions (hFFBC) — horizontal, gap: $s2, alignItems: center
          y4vrzF ref (Bele0) — "Cancel" ghost button
          nnEes ref (iL3EO) — "Save category" primary (fill_container)
```

**Data model:** New investment types are written to the `categories` table via `insertCategory({ taxonomy: 'investment_type', name, icon, isSeed: false })` (`repository.ts:1462`). `useCategories('investment_type')` re-queries live via `useLiveQuery`.

**Validation:** Category name must be non-empty after trim. "Save category" button disabled until name is valid.

**On "Save category" tap:** Call `insertCategory(...)` → close bottom sheet → `useLiveQuery` re-emits → new chip appears in the selector, pre-selected.

**On "Cancel" tap:** Close bottom sheet without writing. Return focus to the form.

---

### Screen 8 — Delete Buy Popup (`Y1OYx`)

For the generic delete confirm dialog structure and data write, see `06 §7`.

**Overlay anatomy (from design frame `Y1OYx`):**

```
dim-overlay (DAHS5, #000000B3, full screen)
└── rDio8 ref (b08u6) — dialog-confirm-delete component
      width: 320, x=20, y=240
      title (JGieB): "Delete this investment?" ($text-primary, fill_container, textGrowth: fixed-width)
      body (NUQ5Y): "TATA Motors share purchase (₹5,000) will be permanently removed.
                     Your Investment bucket will be recalibrated — ₹5,000 returns to your
                     balance. This can't be undone."
```

**Investment-specific body copy (dynamic):**

```
"{entry.description, or 'This investment' if empty} (₹{ABS(entry.amount) / 100}) will be
permanently removed. Your Investment bucket will be recalibrated — ₹{amount} returns to your
balance. This can't be undone."
```

**Transfer-entry delete warning:** If `entry.transferId != null` (this entry is the Investment side of a paired transfer), show the orphaned-pair warning per `06 §7.3`: "This is a transfer entry. Deleting it will leave the paired entry in [Expense/Savings]. Delete both?" Options: "Delete this only" / "Delete both" (deletes the transfer pair by `transferId`).

**Allocation entry delete:** Auto-split allocation entries (kind=allocation) in the Investment list can be deleted (per `docs/overview.md §Investment Section` — "any entry can be deleted"). Show the standard delete dialog with body copy: "This is an income allocation entry. Deleting it will reduce your Investment Allocated total. The other 3 entries from this income event will remain. This can't be undone." No cascade delete per `06 §7.3`.

**Data delete sequence:** See `06 §7.3`. Single call: delete the entry by id. Pop dialog → pop Detail/Edit screen. The store's observable reads re-emit → reactive values recompute.

---

### Screen 9 — New Transfer (`C7i3KR`)

For the generic Transfer anatomy, data write, and validation, see `06 §8`.

**Investment-specific context:** From the Investment tab, the "New Transfer" screen always has `fromBucket = Investment`. The designed destination options are **Expense** and **Savings** (from design frame `q4qVTY` — `RF2n2` "Expense" chip + `N3H7y` "Savings" chip). This is the "uninvested cash returning to the spending hub" flow.

**Screen anatomy (from design frame `C7i3KR`):**

```
app-bar (oAHEc ref, CwDht) — "New transfer" title; Save button disabled (eOs4w off, v8kp2 off)
form-body (YbRxp) — vertical, gap: $s4, padding: [$s2, $s5, $s5, $s5]
  ├── from-card (Yhs5C) — raised neumorphic ($bg-elevated, $r-md, shadow blur=14 offset=±6)
  │     icon-badge (vMWyj) — $inset-fill, $r-sm, 44×44; candlestick_chart icon ($accent, 22×22)
  │     label-col (AnGJG) — "FROM" (msd0v, $ls-wide) + "Investment" (mtYN5, fontWeight:600)
  │     balance-col (FaQyU) — "AVAILABLE" (msd0v, $ls-wide) + "₹6,000" (mtYN5, $accent)
  │                             alignItems: end
  ├── jZS05 ref (Cya44) — AMOUNT TO TRANSFER / ₹ prefix
  │     a8UPb helper: disabled; placeholder "5,000"
  ├── to-group (BIxd2) — vertical, gap: $s2
  │     label-wrap (xEDLz) — "TRANSFER TO" (msd0v, $ls-wide)
  │     chip-row (q4qVTY) — horizontal, gap: $s2
  │       RF2n2 chip (D9dk9v) — shopping_bag icon + "Expense" (selected)
  │       N3H7y chip (Y1A99) — savings icon + "Savings"
  ├── impact-banner (me0f0) — raised neumorphic ($bg-elevated, $r-md, shadow blur=14 offset=±6)
  │     "AFTER TRANSFER" overline (A5nLLZ — msd0v, $ls-wide)
  │     impact-row (dPJva) — horizontal, alignItems: center, gap: $s3
  │       left-col (H6uVV) — "Investment" label + current balance (₹1,000) + "− ₹5,000" ($saved-top)
  │       arrow icon (cAIEO) — arrow_forward, $accent, 20×20
  │       right-col (z9nkml) — "Expense" label + result balance (₹21,800) + "+ ₹5,000" ($accent)
  └── tZyLt ref (OY52y) — NOTE (OPTIONAL); height: 120
        placeholder: "Uninvested cash — returning to spendable budget"
cta-wrap (nQLKD) — u9o94Q primary CTA (DvVEo)
  label (C9k1X): "Transfer ₹5,000 to Expense" — dynamic label from form state
  Disabled until amount > 0 AND destination selected
```

**Destination options (from design frame `q4qVTY`):**
- `RF2n2` chip — **Expense** (`shopping_bag` icon) — default / pre-selected in the design
- `N3H7y` chip — **Savings** (`savings` icon)

**Impact banner live preview:** Updates as user types amount. Shows both bucket balances before and after. Reads from the Investment-bucket Balance value and the selected destination's Balance value.

**Allocated shift:** Investment → Expense and Investment → Savings are both main-bucket transfers. After the write:
- The Investment-bucket Allocated value decreases
- The destination bucket's Allocated value increases
- Invariant `Σ Allocated across main buckets = Σ income confirmed` is preserved. See `06 §8`.

**Negative balance warning:** If `transferAmount > Investment.balance`, show inline in the impact banner: "This exceeds your Investment balance of ₹{balance}. Your Investment bucket will go negative." CTA remains enabled.

**Data write:** Add a transfer (fromBucket=Investment, toBucket=selectedDestination, amountPaise, a fresh transferId, date, description). This writes a paired ± set of entries. See `06 §8.4`.

---

## 4. Investment State Machine

The Investment tab has three visual states. The Investment screen-state value computes the active state.

```
┌──────────────────────────────────────────────────────────────────┐
│                   InvestmentScreenState                          │
│                                                                  │
│  EMPTY ───────────────────────────────────────────────────────►  │
│  (no allocation entries)    income confirmed                     │
│         │                        │                              │
│         │ user logs              ▼                              │
│         │ buy before     FUNDED_NO_BUYS                         │
│         │ income         (allocation exists,                     │
│         │                 no spend entries)                     │
│         ▼                        │                              │
│  NEGATIVE ◄───── user logs       │ user logs first buy           │
│  (balance < 0)   buy when        ▼                              │
│         │        negative    ACTIVE                              │
│         │                    (spend entries present)             │
│         └──── income confirmed ──►                              │
│               (adds +allocation)                                │
└──────────────────────────────────────────────────────────────────┘
```

**Screen states (an enumerated set):**

- `empty` — Investment Allocated == 0 AND balance == 0
- `fundedNoBuys` — allocated > 0 AND Investment Spent == 0
- `active` — allocated > 0 AND spent > 0 AND balance >= 0
- `negative` — balance < 0 (rare — over-deployed)

**Derivation logic** (a computed value that re-emits when Allocated, Spent, or Balance change):

```
allocated = Investment Allocated value (default 0)
spent     = Investment Spent value (default 0)
balance   = Investment Balance value (default 0)

if balance < 0:                       return negative
if allocated == 0 and balance == 0:   return empty
if allocated > 0 and spent == 0:      return fundedNoBuys
return active
```

**Negative balance rendering:**

When `balance < 0` (user deployed more than their allocation — rare):
- Hero "READY TO BE INVESTED" overline changes to "OVER-DEPLOYED"
- Remaining figure: `−₹X` in red (`spent` semantic color)
- A danger-variant banner appears above the entry list: "You've deployed more cash than your Investment allocation. This resolves when your next income split arrives."
- No logging is blocked.

**Note:** Unlike the Expense tab, there is no "Upcoming" section in the designed Investment screens (no upcoming-section component). Pending SIP entries are surfaced only via the Action Required banner (same Action-Required banner pattern used in Expense Screen 3) when the pending-investment-entries value is non-empty. See also OQ-I2 in §12.

---

## 5. Add Manual Buy Flow (Summary)

The generic mechanics are in `06 §3`. This section summarizes what is Investment-specific.

**Investment-specific required field:** `investment_type` (primary action disabled until selected). Backed by `useCategories('investment_type')` — `categories` table (taxonomy=`investment_type`). See §8.

**Amount sign:** Investment buy entries are stored as **negative** minor units. The UI input is always positive (user types ₹5,000 → the persisted record stores `−500000`).

**Bucket and kind:**

```
bucketType     = Investment      // 'investment'
kind           = spend           // 'spend'
amountPaise    = -amountInPaise  // negative — cash deployed
status         = confirmed       // manual = immediately confirmed
investmentType = selectedInvestmentType   // required
```

**Reactive update:** After the entry is added, the store's observable reads re-emit → the Investment Spent and Balance values recompute → hero card Invested and Remaining update. See `06 §13.2`.

---

## 6. Recurring / SIP Flow

SIPs (Systematic Investment Plans) are recurring investment entries. In Hundi's data model they are identical to recurring expenses — they create a `recurring_templates` row with `bucket_type = 'investment'`, and on `scheduled_day` of each month the notification scheduler materializes a `status = 'pending'` entry that the user must confirm.

### 6.1 Setting Up a SIP (Recurring Toggle ON)

When the user enables "Recurring (SIP)" on the Add Manual Buy form (`wk47K` recurring row, `T350iE` switch turned on):

1. A `scheduled_day` field appears (day picker 1–31; clamped to the actual month length at runtime by `clampDayToMonth`).
2. The label updates to confirm: "This SIP will repeat every month on day [scheduled_day]."
3. On "Add investment" CTA tap, two writes happen (NOT in the same transaction — see `06 §3.4` step 4):
   - **Write 1:** Add the first confirmed buy entry (status=confirmed, is_recurring=true, recurring_template_id set once the template exists).
   - **Write 2:** Insert a recurring template (`bucketType: 'investment'`, `scheduledDay: selectedDay`, `defaultAmountPaise: amountInPaise`, `description: title`, `isActive: true`).
   - If Write 2 fails: show a transient message "SIP schedule could not be saved — the buy was logged as a one-time entry." Do NOT roll back Write 1.

### 6.2 SIP Materialization (Scheduler → Pending Entry)

On `scheduled_day` of each subsequent month, the notification scheduler creates a pending entry:

```
addEntry(
  bucketType         = Investment              // 'investment'
  kind               = spend                   // 'spend'
  amountPaise        = -template.defaultAmountPaise   // negative
  date               = scheduledDate
  description        = template.description
  status             = pending                 // awaiting confirmation
  isRecurring        = true
  recurringTemplateId = template.id
  investmentType     = (copied from template metadata — see OQ-I3)
)
```

**Idempotency:** Before creating a new pending entry, check whether a pending entry already exists for this template — conceptually: count bucket entries where `recurring_template_id = template.id AND status = 'pending'` (e.g., in SQL: `SELECT COUNT(*) FROM bucket_entries WHERE recurring_template_id = ? AND status = 'pending'`). If count > 0, skip creation. This prevents duplicate pending entries if the scheduler fires multiple times in a month.

### 6.3 Confirm Recurring Popup (SIP Confirmation)

**Design frame:** `CxqiZ` — "Investment — Confirm Recurring (SIP) Popup". Cloned from the Expense `VmDPA` (Confirm Recurring Popup) and adapted for Investment-specific copy and fields.

**Pop-up anatomy (from design frame `CxqiZ`):**

```
dim-overlay (#000000CC)
└── confirm-modal ($bg-light, $r-lg, raised-xl shadow, width: fill_container(320))
    ├── modal-header
    │     title: "Confirm SIP"
    │     overline: "RECURRING INVESTMENT"
    ├── name-row — "HDFC Midcap SIP" ($text-primary, fontWeight: 600)
    ├── chip-row — "Mutual Fund" chip with trending_up icon
    ├── context-row — amber: "Monthly SIP · confirm to log this investment"
    ├── jZS05 ref — AMOUNT field
    │     Pre-filled: recurring_templates.default_amount_paise (₹5,000)
    │     Helper: "Pre-filled with your usual SIP amount · edit if it changed this month"
    │     a8UPb helper row: ENABLED (unlike the Add Manual Buy form where it is disabled)
    └── actions row
          [Skip]   [Confirm]
```

> ⚠ **SUPERSEDED in code (2026-07):** the built popup diverges from this `.pen` spec — no title row (header = overline + ✕), name in h2 over ONE dot-joined meta line ("Mutual Fund · Repeats monthly · 5th" — the chip was dropped and the context is DERIVED from the template's real `scheduledDay`, never the asserted "Monthly SIP"), amount digits in h2, muted Skip, no card shadow, amber reserved for overdue only. See build-tracker F-27/F-48.

**No "Paid with" (payment-method) selector:** Unlike the Expense recurring popup (`VmDPA`, `06 §4.3`), `CxqiZ` intentionally omits the payment-method selector. SIPs auto-debit from the user's broker account — there is no meaningful "Paid with" choice to present.

### 6.4 Action-Needed State (SIP Due)

**Design frame:** `Kdx9o` — "Investment — Action Needed (SIP Due)". This is the Investment Active screen (`x7fie`) with an amber "ACTION NEEDED" block inserted below the hero card, signaling that a pending SIP entry is waiting for the user's confirmation. It is the Investment-tab parallel to the Income tab's action-needed screens (`WaUoq`/`yoglO`).

**What differs from `x7fie`:**

- An amber banner/block appears between the hero card and the entry list: "ACTION NEEDED" overline (amber, `priority_high` icon) with one amber-stroked SIP row: `"SIP · HDFC Midcap · Due today · Tap to confirm · ₹5,000"`.
- The SIP row uses the `priority_high` icon in amber and an amber stroke on the row container.
- Tapping the amber SIP row opens the `CxqiZ` Confirm Recurring (SIP) Popup.
- All other elements (hero card, entry list, speed-dial FAB, app bar) are unchanged from `x7fie`.

**When `Kdx9o` renders:** The pending-investment-entries value returns ≥ 1 pending entry (i.e., `status = 'pending'` Investment entries exist). The same screen renders the action-needed block conditionally — no separate route is needed. This mirrors the Expense tab's Action-Required banner pattern (see `08-expense.md §3`).

**On Confirm tap:** See `06 §4.3` for the generic data-write sequence. Investment-specific:
- Confirm the pending entry by id, applying the (possibly edited) final amount as an override — sets `status = 'confirmed'`.
- The store's observable reads re-emit → the Investment Spent and Balance values recompute.
- Log the event `sip_confirmed` with `{entry_id, amount, template_id}`.

**On Delete tap:** Hard-delete the pending entry. The recurring template is NOT deleted — future cycles will spawn new pending entries. Log the event `sip_denied` with `{entry_id}`.

### 6.5 Editing or Stopping a SIP

**Editing this occurrence only (via Edit Buy screen):** See `06 §6.2`. The template's `default_amount_paise` is NOT updated. The info banner on the Edit screen reads: "This is a recurring entry. Editing affects only this occurrence — your SIP schedule is unchanged."

**Stopping the SIP entirely:** User navigates to Settings → Recurring (or a future "Manage SIP" option on the recurring entry's Detail view). Deactivate the template — sets `is_active = false`. Future cycles produce no pending entries. The template is not deleted; the user can reactivate it later.

**Deleting the SIP template:** Hard-delete the template AND clean up any `status = 'pending'` entries spawned by this template (a follow-up delete query in the data-access layer). Confirmed entries from past cycles are NOT deleted.

---

## 7. Edit & Delete (Investment-Specific Notes)

For the generic Edit/Delete flows, see `06 §6 and §7`.

**Editable fields for Investment entries:** title/description, amount, `investment_type`, date, note, recurring toggle. `bucket_type`, `kind`, `transaction_group_id`, `transfer_id` are structural and not surfaced.

**Allocation entry edit — READ-ONLY AMOUNT:** Auto-split allocation entries (kind=allocation) in the Investment list have a **read-only amount** — the user cannot change it from the Investment Edit screen. The ONLY way to change this allocation amount is to edit the source income entry (`07-income.md §8`), which atomically re-splits all 3 sibling entries. Show an info banner: "This amount is set by your income split. To change it, edit the income entry." Amount field: disabled. Only date and description are editable. Matches the rule in `08-expense.md §7` and `09-savings.md §6`.

**Deleting a confirmed buy:** Standard single-entry hard delete (delete the entry by id). The Investment bucket balance increases by the deleted amount (negative entry is gone — the sum becomes less negative).

**Deleting an allocation entry:** Permitted (no cascade). Balance and Allocated both decrease. The three paired entries from the same `transaction_group_id` (Income, Expense, Savings) remain untouched per `06 §7.3`.

**Transfer-entry delete:** If `entry.transferId != null`, offer paired-delete dialog per `06 §7.3`.

---

## 8. Buy Types / Investment Categories

### 8.1 Category Chip Selector

The investment category chip selector (`vUQi2` type-group) uses the same horizontal-chip-row pattern as the Expense category selector in `08-expense.md §8`. In the design, chips are arranged in two rows (the design tool has no auto-wrap); in the app, the platform's wrapping layout handles overflow.

**Category list (live query):** `useCategories('investment_type')` → `Category[]`. Backed by `getCategories('investment_type')` (`repository.ts:1450`) — queries `categories` table ordered `desc(isSeed), asc(id)`. Re-emits automatically via `useLiveQuery` when a new row is inserted.

### 8.2 Add Buy Type Overlay

For the generic bottom-sheet overlay pattern, see `06 §10.3`. The Investment-specific instance is Screen 7 (`J0ltU`) above. Built using `AddCategorySheet` (`src/components/AddCategorySheet.tsx`) with `taxonomy='investment_type'`.

Key difference from the Expense Add Category overlay (`06 §10.1`): The Investment overlay title is "Add investment category" and the helper banner copy reads: "This category will be saved to your investment categories list, you can edit it from settings." The CTA is labeled "Save category" (not "Add category").

### 8.3 Investment Type Seeds

All 6 investment types are seeded as `isSeed=true` rows in the `categories` table (`migrate.ts:50–55`). No compile-time constants module is needed — display name and icon come from the DB row.

| Name | Icon (Material Symbols Rounded) |
|---|---|
| Stocks | `candlestick_chart` |
| Mutual Fund | `trending_up` |
| SmallCase | `auto_graph` |
| ETF | `bar_chart` |
| Bonds | `receipt_long` |
| Other | `more_horiz` |

---

## 9. Transfer (Investment → Expense / Savings)

For the generic transfer flow, see `06 §8`. This section covers the Investment tab's "New Transfer" screen specifics.

**When used:** User-initiated at any time. The flow is the same add-transfer operation used by the Expense tab — the only difference is the direction.

**Available destinations from Investment tab:**
- Investment → Expense
- Investment → Savings

(Investment → Piggy is not a designed or documented flow. Piggy banks are sub-buckets of Expense. Out of scope.)

**Allocated shift:** Both Investment→Expense and Investment→Savings are main-bucket transfers. The Investment Allocated value decreases; the destination bucket's Allocated value increases. Invariant `Σ Allocated = Σ income confirmed` is preserved. See `06 §8` and `docs/overview.md §The Bucket Model`.

**Transfer when Investment balance is negative:** Not possible — the CTA is disabled whenever `transferAmount > Investment.balance`. If the balance is already negative, any amount > 0 exceeds it. Balance guard lives in `TransferScreen.tsx`.

**Data write:**

```
addTransfer(
  fromBucket  = Investment
  toBucket    = selectedDestination   // Expense or Savings
  amountPaise = amountInPaise
  transferId  = fresh unique id
  date        = now
  description = trimmed note, or null if empty
)
```

This writes a paired ± set of entries sharing the `transferId`. See `06 §8.4`.

---

## 10. State & Module Map

### Module organization introduced by the Investment feature

Following feature-first organization, the Investment feature owns its screens, components, and reactive state. Shared code (the bucket repository, semantic colors, shared banners) lives in the core layer and is reused, not duplicated.

```
investment feature module
├── screens
│   ├── investment screen        — Root Investment tab screen; watches the
│   │                              Investment screen-state value
│   ├── add investment screen     — l84MUT — full-screen Add Buy form
│   ├── investment detail screen  — YRxrA — read-only Detail view
│   ├── edit investment screen    — XDDUa — Edit form (pre-populated)
│   └── new investment transfer    — C7i3KR — Investment → Expense/Savings transfer
├── components
│   ├── investment hero card       — Hero card (XyYD4/iq6oe pattern)
│   ├── investment entry list      — Scrollable list of investment entries
│   ├── investment type chip       — Multi-chip selector for investment categories
│   │   selector
│   └── action required banner     — Reused from the shared core layer (shared with Expense)
└── reactive state
    └── investment state           — All investment feature-level reactive values
```

### Reactive state introduced (feature-level)

All defined in the investment feature's reactive-state module:

| Reactive value | What it is | Source |
|---|---|---|
| `investmentScreenState` | Computed enum — which Investment screen state to render | derives from Allocated / Spent / Balance |
| `investmentEntries` | Observable list of confirmed Investment entries, most recent first | bucket repository `watchEntries(Investment)` |
| `pendingInvestmentEntries` | Observable list of pending entries (SIPs awaiting confirmation) | bucket repository `watchPending(bucketType: Investment)` |
| `singleInvestmentEntry(id)` | Observable single entry (nullable), parameterized by id — for Detail/Edit | bucket repository `watchById(id)` |
| `investmentTypeList` | Live Category[] from categories table (taxonomy=`investment_type`) | `useCategories('investment_type')` → `getCategories()` |

### Reactive state consumed from core (read, not introduced)

These are shared, parameterized values resolved from the core data layer:

```
Investment Allocated value         core data layer (bucket reactive values)
Investment Spent value             core data layer (bucket reactive values)
Investment Balance value           core data layer (bucket reactive values)
bucket repository                  core data layer (single repository over the store)
profile value                      core profile layer
```

### Routing

The Investment tab is a shell tab at the investments route. Screens pushed on top of it:

```
Routes.investments              → investment screen          (tab root)
Routes.addInvestment            → add investment screen
Routes.investmentDetail         → investment detail screen        (takes :entryId)
Routes.editInvestment           → edit investment screen          (takes :entryId)
Routes.investmentTransfer       → new investment transfer screen
```

Add these to the central route constants alongside the existing route definitions.

---

## 11. Validation & Edge Cases

For the shared validation rules catalog, see `06 §14`. Investment-specific rules are below.

### Investment-specific validation

| Field | Rule | Error copy |
|---|---|---|
| `investment_type` | Required on all investment entries | primary action disabled; no inline error (chips always visible) |
| Investment category name (Add overlay) | Non-empty after trim; max 64 chars | "Category name is required" |
| `scheduled_day` (SIP) | 1–31 (CHECK constraint in DB); clamped to actual month length at runtime via `clampDayToMonth` | "Day must be between 1 and 31." |
| Transfer amount vs balance | `amount > Investment.balance` → **CTA DISABLED** (blocked) | Inline warning in impact-banner: "This exceeds your Investment balance of ₹{balance}." CTA stays disabled. Balance guard in `TransferScreen.tsx`. |
| Buy amount vs balance | `amount > Investment.balance` → warn but allow | Inline impact-banner shows projected negative balance. CTA **stays enabled** — buys (deployments) are not blocked. |

### Edge cases

**1. First SIP cycle logic**
If the user creates a SIP with `scheduled_day = 5` on May 12, the template is active but no pending entry is created for May (May 5 has already passed). The first pending entry fires on June 5. If they enable the SIP on May 3 (before the 5th), the first pending entry fires on May 5. The scheduler checks whether `today ≤ scheduled_day` in the current month before deciding whether to fire this month or next month.

**2. SIP confirm popup when Investment balance is zero**
The user's Investment balance could be zero (all allocated cash already deployed) when a SIP confirm popup fires. The pending entry confirmation would push the balance negative. This is valid — show the confirm popup normally. After confirmation, the hero card shows negative Remaining. No blocking.

**3. SIP amount changed by user on the confirm popup**
User edits the pre-filled amount before tapping Confirm. The confirm-pending-entry operation accepts an amount override and applies it. The template's `default_amount_paise` is NOT updated — it remains unchanged for future cycles. If the user wants to change the SIP amount permanently, they must edit the recurring template (via Settings → Recurring).

**4. Multiple pending SIPs in the same cycle**
If the user has two active SIP templates (e.g., Axis Bluechip on day 5 and HDFC Top 100 on day 10), two separate pending entries will exist. The Investment tab shows an Action Required banner for the first; after the user confirms it, the banner disappears. If the second SIP's due date has also passed, a new Action Required banner appears for the second pending entry. One banner at a time, in order of `date ASC` on pending entries.

**5. Editing an auto-split allocation entry amount**
Investment allocation entries (kind=allocation, from income auto-split) have the amount field disabled on the Edit screen. A banner explains: "This is an income allocation entry. Only date and description can be edited here." Attempting to edit via the store directly is guarded at the data-access layer — no business logic should bypass the service layer.

**6. Deleting the only allocation entry**
If the user deletes all allocation entries, the Investment Allocated value returns 0. The state machine transitions back to `empty`. The screen renders Screen 1 (Empty). This is correct — if there's no income confirmed, Investment shows the empty state.

**7. Investment type name not found in categories table**
If `bucket_entries.investment_type` holds a name that no longer exists in the `categories` table (taxonomy=`investment_type`) — possible after the user deletes a custom type or after data restore — display the raw string value as-is. Do not crash.

**8. App killed during SIP Confirm Popup**
The pending entry remains with `status = 'pending'`. On next app open, the pending-investment-entries value re-detects it and the Action Required banner reappears. No data lost.

---

## 12. Open Questions

### OQ-I1: ETF and Bonds — RESOLVED

**Resolution:** The `categories` table (migration 0004) replaced compile-time constants entirely. All 6 investment types (Stocks, Mutual Fund, SmallCase, ETF, Bonds, Other) are seeded as `isSeed=true` rows (`migrate.ts:50–55`). No separate constants module or migration extension needed.

### OQ-I2: Upcoming Section for Investment

**Observation:** The designed Investment screens (`KLsJd`, `mdtur`, `x7fie`) do NOT include an "Upcoming" section (unlike the Expense tab's Screen 3 which shows upcoming recurring expenses in a 5-day window). This means pending SIPs are surfaced only via the Action Required banner when `status = 'pending'` already exists.

**Question:** Should the Investment tab include an Upcoming section (visible when a SIP is within 5 days of its scheduled_day, even before the pending entry is materialized)? The Income and Expense tabs have this. If yes, a design-screen update is needed, and an `upcomingInvestmentEvents` reactive value (with `windowDays: 5`) would be added alongside `pendingInvestmentEntries`.

**Default for Phase 1:** Omit the Upcoming section (follow the designed screens). Surface pending SIPs only via the Action Required banner after materialization. Document this as a known asymmetry with Income and Expense tabs.

### OQ-I3: Investment Type stored on recurring_templates — RESOLVED

**Resolution:** A nullable `investment_type` text column was added to `recurring_templates` via migration v3 (schema version = 3). The column is null for income and expense templates; SIP creation sets it; the notification scheduler copies it onto spawned pending `bucket_entries` rows. See `docs/planning/02-data-model.md §Table Definitions §5 (recurring_templates)` and `§Migration Plan §v3`.

### OQ-I4: Investment → Savings Transfer Direction

**Observation:** The design Transfer screen (`C7i3KR`) shows two destination options — Expense and Savings. Investment → Savings is shown in the design but NOT documented in `docs/overview.md §Inter-Bucket Transfers` which only lists Investment → Expense as a valid transfer direction.

**Question:** Is Investment → Savings a supported transfer direction? The `docs/overview.md §Inter-Bucket Transfers` table does not include it. The design does.

**Default:** Include Investment → Savings in the implementation (follow the design). Flag for product owner confirmation. The add-transfer operation already supports any `fromBucket` / `toBucket` pair — no logic change needed, just a routing/UX decision.

---

## 13. Edit Recurring Flow — Screen `gbwC9`

### Purpose

`gbwC9` is the Investment tab's form for editing an existing `recurring_templates` row where `bucket_type = 'investment'`. It operates on template rows only — never on `bucket_entries`.

**Entry point:** Row tap on an investment recurring row in Settings → Manage Recurrings (`MdpFU`). Route: the investment edit-recurring route with `recurring_template_id`.

### Form fields (from design frame `gbwC9`)

| Field | Maps to | Notes |
|---|---|---|
| AMOUNT | `recurring_templates.default_amount_paise` | Pre-populated from template |
| Buy-type selector | `recurring_templates.investment_type` | Same chip/selector as Add Buy (`l84MUT`) |
| REPEATS ON | `recurring_templates.scheduled_day` | Displayed as "Monthly · 3rd" etc. |
| Active toggle | `recurring_templates.is_active` | Labeled "Pause future SIPs" — semantics clarify that pausing stops future confirmation prompts, not the underlying SIP mandate |
| Delete recurring button | — | Danger button; triggers `rDio8` delete dialog |

### Save flow

1. User edits one or more fields → Save button enables.
2. Tap Save → show `Q9IXaB` confirm popup ("Update this recurring?").
3. On "Update": update the recurring template by id → pop to `MdpFU`.

### Delete flow

"Delete recurring" button triggers `rDio8`. On confirm: hard-delete the recurring template by id. Already-confirmed entries are NOT deleted.

**Full architecture context:** `docs/planning/12-settings.md §9.1`.

---

## Related Docs

| Document | What it covers relative to this doc |
|---|---|
| [`docs/planning/06-entry-and-confirm-flows.md`](06-entry-and-confirm-flows.md) | Shared foundation: Confirmation Principle (§2), Add-Entry Form (§3), Recurring Confirm Popup (§4.3), Edit Flow (§6), Delete Flow (§7), Transfer Flow (§8), Add-Sub-Entity Overlays (§10), Component Mapping (§11), Data-Store Patterns (§12), Reactive Propagation (§13), Validation Catalog (§14) |
| [`docs/planning/08-expense.md`](08-expense.md) | Structural model for this doc. Recurring template creation and materialization pattern (§6). Category chip selector pattern (§8). Transfer screen anatomy (§9). Module & state map (§12) |
| [`docs/overview.md`](../overview.md) | Investment section behavior (§Investment Section), cash flow model, sells-not-tracked rule, investment types, inter-bucket transfers, key platform rules |
| [`docs/tech-overview.md`](../tech-overview.md) | Reactive state hierarchy, bucket repository method signatures, ADR-005 (polymorphic table), ADR-015 (transaction group) |
| [`docs/planning/01-phase1-architecture.md`](01-phase1-architecture.md) | Reactive-state conventions, routing constants, async/error patterns, module layout |
| [`docs/planning/02-data-model.md`](02-data-model.md) | `bucket_entries` table columns (including `investment_type`), `recurring_templates` table (see OQ-I3), bucket-entries data-access method signatures, recurring-template data-access method signatures, bucket repository interface, data invariants |
| [`docs/planning/12-settings.md §9.1`](12-settings.md) | Recurring-management architecture decision; `gbwC9` full spec mirrored in §9.4 of that doc |
| `design/hundi_design.pen` | All Investment screens referenced by design frame IDs throughout this doc |
| `design/CLAUDE.md` | Design-tool rendering rules, token vocabulary — required reading before any `.pen` work |

---

*Created: 2026-05-31*
