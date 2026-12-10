# docs/planning/09-savings.md
# Savings tab implementation guide (stack-agnostic) — all 9 designed screens,
# state machine, reactive derived-state tree, data-store reads/writes, and
# edge-case rules for the Savings bucket. Describes logic, data concepts, and
# product rules so the feature can be built in any language/framework.
# References 06-entry-and-confirm-flows.md for shared mechanics; documents
# only what is Savings-specific.

**Type:** Implementation Guide
**Status:** Approved — Ready for Implementation
**Created:** 2026-05-31
**Author:** Devansh Raj

---

## 1. Overview & Relationship to Doc 06

The Savings tab is a passive accumulation bucket. Money arrives automatically via income auto-split and may also arrive via transfers from Expense (Leftover Redistribute or direct planned moves). The user's primary interactions are logging spending from savings (emergencies, planned purchases), initiating a Savings→Expense transfer, and reviewing the entry history. There are no recurring-confirmation popups on the Savings tab — all allocations arrive silently via income confirmation.

This makes the Savings tab simpler than the Expense tab — no Upcoming section, no recurring confirmation popups, no piggy-bank section — but still needs a full Add Spend flow, a complete Edit/Delete path, a Transfer screen, and the Spend Reason (category) overlay.

### What belongs in this doc vs. doc 06

| Topic | Where documented |
|---|---|
| Confirmation principle (nothing auto-logs) | `06 §2` — cite only |
| Add-entry form anatomy (amount field, date picker, note field) | `06 §3.2` — cite only |
| Edit flow (Detail → Edit → Save sequence) | `06 §6` — cite only |
| Delete flow (confirm dialog → hard delete) | `06 §7` — cite only |
| Transfer flow (paired ± entries, data-store write) | `06 §8` — cite only |
| Kit component IDs | `06 §11` — primary reference; Savings additions listed in §12 |
| Data-store write patterns and atomicity rules | `06 §12` — cite only |
| Reactive propagation chain | `06 §13` — cite only |
| Shared validation rules catalog | `06 §14` — cite only |
| Savings vocabulary (Spend vs Withdrawal, Spend Reason) | **This doc — §1.1 and §7** |
| Savings bucket state machine (Empty → Funded → Active) | **This doc — §4** |
| Add Spend flow (Savings-specific fields + data-store write) | **This doc — §5** |
| Spend Reasons (category system) | **This doc — §7** |
| Transfer (Savings → Expense direction) | **This doc — §8** |
| Savings tab module and reactive-state map | **This doc — §9** |
| Savings-specific edge cases | **This doc — §10** |

### Core rules that apply to the Savings tab

All from `docs/overview.md §Key Platform Rules` and `CLAUDE.md §Core Rules`:

1. **Savings can hold a negative balance** — if the user spends more than their savings total (unlikely but allowed), the balance goes negative. The app does not block this.
2. **No "Savings Used" mechanic** — savings withdrawals are single `−entries` (kind=spend) logged directly on the Savings bucket. There is no paired entry on Expense — money came from Savings, it is logged there. See `docs/overview.md §Savings Section`.
3. **Nothing auto-logs** — every spend entry requires explicit user action (the Add Spend CTA). Allocation entries arrive via income confirmation, which the user already confirmed on the Income tab. See `06 §2`.
4. **Savings → Expense transfers shift Allocated** — because this is a main-bucket transfer, both Savings Allocated and Expense Allocated shift. See `06 §8` and `docs/overview.md §The Bucket Model §Inter-bucket transfer math`.
5. **UI language only** — all interactions are buttons, fields, popups, and toggles. Never describe them as conversations or AI chat.

### 1.1 Vocabulary Decision: Withdrawal vs Spend

The 9 designed Savings screens use both terms. This doc resolves the ambiguity definitively:

| UI label seen in designs | Model meaning | Data field |
|---|---|---|
| "Withdrawal" | Any money-out event on the Savings bucket — the umbrella term in the app bar title, delete dialog title, and Detail view app bar | Used as the user-facing noun for any Savings outflow |
| "Spend" / "Spend Reason" | The specific kind of withdrawal entry — a real consumption event logged on Savings (e.g., hospital emergency). `kind = 'spend'` in the data store. "Spend Reason" is the category label for this kind of withdrawal. | `kind = spend`; the `expense_category` field is repurposed as the "reason" selector |
| "Transfer" (Savings → Expense) | A withdrawal that routes money back to Expense first before spending. Two entries: Savings `−entry` + Expense `+entry`, `kind = 'transfer'` | `kind = transfer`, shared `transfer_id` |

**The model is:** A "Withdrawal" in user language = either a Spend (direct, single entry, kind=spend) or a Transfer (paired, goes to Expense first, kind=transfer). The screens use "Add Withdrawal" as the form title for the Spend flow (direct consumption), and "New Transfer" for the Transfer flow. "Spend Reason" is the Savings-tab category field — functionally equivalent to Expense's `expense_category` but with Savings-appropriate preset reasons.

**Why not a separate field?** No `savings_reason` field exists in the `bucket_entries` schema (`docs/planning/02-data-model.md §bucket_entries`). The `expense_category` field is the general-purpose "reason" text column that any bucket type can populate. For Savings entries, it holds the Spend Reason string value. The field name is an artifact of early design — do NOT add a new field. Use `expense_category` for Savings spend reasons, following the same key/value local-preferences pattern as Expense categories. See §7.

---

## 2. Screen Inventory

| # | Frame ID | Screen Name | State Represented |
|---|---|---|---|
| 1 | `kPLXk` | Empty Screen | No income confirmed; Savings bucket has no allocation entries |
| 2 | `Padiu` | Funded, No Spend Yet | Income confirmed; Savings Allocated > 0; no spend entries yet |
| 3 | `vppp3` | Active (with entries) | Income confirmed; spend entries present; full entry history |
| 4 | `CsIBb` | Add Withdrawal | Full-screen form for a new manual spend entry (direct from Savings) |
| 5 | `P93Zv` | Withdrawal Detail (View) | Read-only view of a single confirmed spend entry |
| 6 | `bkBfz` | Delete Withdrawal Popup | Delete confirmation dialog — overlay on Detail or Edit screen |
| 7 | `YV71V` | Edit Spend (from View) | Editable form for an existing confirmed spend entry |
| 8 | `kvMyn` | Add Spend Reason (overlay state) | Bottom-sheet overlay over Add/Edit form for creating a new Spend Reason |
| 9 | `vX2Dy` | New Transfer | Full-screen form for transferring money from Savings → Expense |

---

## 3. Per-Screen Specifications

---

### Screen 1 — Empty Screen (`kPLXk`)

**State & data condition:** No confirmed allocation entry exists for the Savings bucket. The reactive "allocated for Savings" value returns 0. This is the state immediately after onboarding when the user has not yet confirmed any income.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell icon]   [settings icon]  │  ← mfqOl app-bar ref
│                                              │
│  SAVINGS                                     │  ← overline, $accent color
│  Your savings arrive                         │  ← Hx47w H1 ref
│  with income                                 │
│                                              │
│  [savings icon — large, $accent]             │  ← Material Symbols Rounded "savings"
│  Hundi keeps savings in its own bucket.      │  ← mtYN5 body ref, centered
│  Every income you confirm routes a share     │
│  into Savings per your split — automatic,    │
│  no transfers needed.                        │
│                                              │
│  [  Confirm your income first  ]             │  ← u9o94Q primary CTA ref
│                                              │
│  [bottom nav — Savings tab active]           │  ← O51cD nav ref
└──────────────────────────────────────────────┘
```

**Layout sections:**
- `top-wrap` (`dtXvq`) — `mfqOl` app-bar ref; "hundi" wordmark + bell + settings icons; no back arrow (tab root)
- `body` (`UA1pC`) — vertical, `justifyContent: space_between`, `padding: [$s4, $s5]`, `gap: $s5`; three children:
  - `heading` (`c1WF9`) — overline "SAVINGS" in `$accent` + H1 title
  - `auto-save-caption` (`dhDg2`) — savings icon + centered body copy
  - `cta` (`C3SLM`) — primary CTA "Confirm your income first"
- `nav-wrap` (`HNAD7`) — `O51cD` Savings nav ref

**Component composition:**

| Section | Component | Kit ref |
|---|---|---|
| App bar | App-bar component | `mfqOl` |
| Heading overline | Overline label text style, `letterSpacing` from spacing scale, `$accent` color | `msd0v` pattern, `$accent` fill |
| Heading H1 | H1 heading text style | `Hx47w` |
| Illustration icon | Icon (Material Symbols Rounded "savings"), 40×40, `$accent` | inline icon |
| Caption body | Body text style, `$text-secondary` | `mtYN5` |
| Primary CTA | Primary button component | `u9o94Q` |
| Bottom nav | Bottom-nav component (Savings tab active) | `O51cD` |

**Reactive values observed:**
- "Allocated for Savings" — returns 0 in this state
- "Savings screen state" — computes `empty` (see §4)

**Data-store reads:** None specific. State derived from the allocated value being 0.

**Interactions:**
- "Confirm your income first" CTA → navigate to Income tab
- Settings icon → navigate to Settings
- Bell icon → notification center (Phase 1 no-op if not designed)
- Bottom nav tabs → standard tab switch

**Difference from Expense Empty state:** The overline is `$accent` (not plain `$text-secondary`), and the illustration is the "savings" icon (not a piggy bank). The CTA label is the same. The caption copy explains the auto-split mechanic rather than the budget mechanic.

---

### Screen 2 — Funded, No Spend Yet (`Padiu`)

**State & data condition:** Income confirmed; at least one `bucket_entries` row with `bucket_type = 'savings'`, `kind = 'allocation'`, `status = 'confirmed'` exists. No `kind = 'spend'` entries on the Savings bucket yet. The reactive "spent for Savings" value returns 0.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell]  [settings]             │  ← mfqOl app-bar ref
│                                              │
│  ┌──────────────────────────────────────┐    │  ← hero-card (Zbf9m — raised neumorphic)
│  │          ₹4,000                      │    │    U0F1ZR large figure ref
│  │     REMAINING IN SAVINGS             │    │    msd0v overline ref
│  │  ┌─────────────────────────────┐     │    │
│  │  │  ALLOCATED    |   SPENT     │     │    │    stats-row (SjWmm — inset pill)
│  │  │  ₹4,000       |   ₹0        │     │    │
│  │  └─────────────────────────────┘     │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ALL SPEND                                   │  ← msd0v overline "ALL SPEND"
│  ┌──────────────────────────────────────┐    │  ← ezfaq entry-row ref
│  │  [savings icon]  May salary  +₹4,000 │    │    allocation entry ($saved-top color)
│  │                  Auto-split · May 1  │    │
│  └──────────────────────────────────────┘    │
│                                              │
│                         [FAB +]              │  ← lLJ14 FAB ref
│  [bottom nav]                                │
└──────────────────────────────────────────────┘
```

**Hero card anatomy (from `Zbf9m` node):**
- Container: raised neumorphic (`$bg-elevated`, `$r-md`, shadow blur=14 offset=±6), `padding: $s3`, `gap: $s2`
- **Large figure:** `U0F1ZR` ref — Savings Remaining in `$accent` color, centered
- **Overline:** `msd0v` ref — "REMAINING IN SAVINGS", `$text-secondary`, centered, `$ls-wide`
- **Stats row (`SjWmm`):** inset pill (`$inset-fill`, `$r-pill`, `padding: [$s2, $s4]`), horizontal flex, `$divider` 1px vertical separator:
  - Left: `msd0v` "ALLOCATED" + `mtYN5` amount value
  - Right: `msd0v` "SPENT" + `mtYN5` amount value

**Note — "REMAINING IN SAVINGS" vs Expense's "AVAILABLE TO SPEND":** The hero label deliberately differs between tabs. Expense says "AVAILABLE TO SPEND" because it is a daily spend budget. Savings says "REMAINING IN SAVINGS" because it is an accumulation bucket — the user is not meant to "spend" it freely; they are meant to watch it grow. This label difference is intentional product language.

**Component composition:**

| Section | Component | Kit ref |
|---|---|---|
| App bar | App-bar component | `mfqOl` |
| Hero card | Savings hero-card component (savings feature) | `Zbf9m` pattern |
| Large figure | Display text style, `$accent` | `U0F1ZR` |
| Stats row labels | Small-label text style | `msd0v` |
| Stats row values | Title text style, tabular figures | `mtYN5` |
| Section label | Small-label text style | `msd0v` |
| Entry list | Savings entry-list component (savings feature) | `ezfaq` refs per row |
| FAB | FAB component (single "+" action — no speed-dial in this state) | `lLJ14` |
| Bottom nav | Bottom-nav component (Savings tab active) | `O51cD` |

**Reactive values observed:**
```
savings screen state          → fundedNoSpend
allocated for Savings         → hero-card Allocated number
spent for Savings             → hero-card Spent number (0 in this state)
balance (remaining) for Savings → hero-card Remaining figure
savings entries               → entry list (only allocation rows visible)
```

**Data-store reads (conceptual — via the single bucket repository):**
- Watch entries for `bucket_type = savings` — entry list
- Watch Allocated for `bucket_type = savings` — Allocated
- Watch Spent for `bucket_type = savings` — Spent (returns 0)
- Watch Remaining for `bucket_type = savings` — Remaining

**Interactions:**
- FAB "+" tap → `CsIBb` Add Withdrawal (Add Spend form)
- Entry row tap → `P93Zv` Withdrawal Detail (View)
- Settings icon → navigate to Settings

**Allocation entry display:**
The single allocation entry from income auto-split shows with `$saved-top` (amber) icon "savings" and `+₹4,000` in `$saved-top`. Allocation entries are `kind=allocation` — shown with green in Expense but with amber in Savings (per `docs/overview.md §Color-Coded Entry Lists`: allocation is green everywhere, but the Pencil design uses amber `$saved-top` for the savings icon color override to match the Savings semantic color; verify with product before implementation — flag as OQ-S1).

---

### Screen 3 — Active (with entries) (`vppp3`)

**State & data condition:** Income confirmed; spend entries present (the reactive "spent for Savings" value > 0). Full history of mixed entry types: allocation (auto-split), spend (direct withdrawals), and transfer entries.

**Visual:**
```
┌──────────────────────────────────────────────┐
│  hundi        [bell]  [settings]             │
│                                              │
│  ┌──────────────────────────────────────┐    │  ← hero-card (wrLwj — same pattern as Padiu)
│  │          ₹37,000                     │    │    Remaining = Allocated − Spent − Transfers
│  │     REMAINING IN SAVINGS             │    │
│  │  ┌─────────────────────────────┐     │    │
│  │  │  ALLOCATED    |   SPENT     │     │    │    stats-row (xovlt)
│  │  │  ₹52,000      |   ₹15,000   │     │    │    Allocated = 13 months × ₹4,000
│  │  └─────────────────────────────┘     │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ALL SPEND                                   │  ← entries-section (DIF7B)
│  [savings payments icon] May salary  +₹4,000 │  ← green allocation
│  [hospital icon]  Hospital emergency −₹15,000│  ← red spend
│  [payments icon]  Apr salary auto-split +₹4k │  ← green allocation
│  [arrow_forward icon]  Planned → Expense −₹5k│  ← amber/yellow transfer
│  [payments icon]  Mar salary auto-split +₹4k │  ← green allocation
│                                              │
│                         [FAB speed-dial]     │  ← Zu8ch ref (open state with 2 options)
│  ┌──────────────────────────────────────┐    │
│  │  [Transfer icon]  [Add spend icon]   │    │    "Transfer" and "Add spend" labels
│  └──────────────────────────────────────┘    │
│  [bottom nav]                                │
└──────────────────────────────────────────────┘
```

**Layout sections:**
- `top-wrap` (`qQpZQ`) — `mfqOl` app-bar ref
- `body` (`CxvOV`) — vertical, `padding: $s5`, `gap: $s3`:
  - `bucket-summary-card` (`wrLwj`) — hero card (same raised neumorphic pattern)
  - `entries-section` (`DIF7B`) — section label "ALL SPEND" + all entry rows
- `nav-wrap` (`dVaP4`) — `O51cD` nav ref
- `osVVT` — `Zu8ch` speed-dial FAB ref at absolute position (x=200, y=480); two options: "Transfer" (`swap_horiz` icon) and "Add spend" (`trending_down` icon)

**Speed-dial FAB (Zu8ch) options for Savings tab:**
- "Add spend" — label and icon override: `trending_down` icon (money leaving savings)
- "Transfer" — label and icon override: `swap_horiz` icon

This differs from Expense's speed-dial ("Add expense" + `swap_horiz`). The icon `trending_down` reinforces the concept of drawing down savings, not normal spending.

**Entry type coloring in the list (from `vppp3` node data):**
- Allocation entries: `$success` (green) for icon + amount (e.g., `payments` icon, `+₹4,000`)
- Spend entries: `$spent-top` (red) for icon + amount (e.g., `local_hospital`, `−₹15,000`)
- Transfer entries (Savings → Expense): `$saved-top` (amber) for icon + amount (e.g., `arrow_forward`, `−₹5,000`)
  - ⚠ SUPERSEDED in code (2026-07): the transfer glyph is `swap_horiz` on EVERY surface (unified entry-row rule, `src/util/entryRow.ts`); Save's `arrow_forward` was the odd one out. Meta line is now `reason · date` (kind word "Spend" dropped). See build-tracker F-45.

**Component composition:**

| Section | Component | Kit ref |
|---|---|---|
| App bar | App-bar component | `mfqOl` |
| Hero card | Savings hero-card component | `wrLwj` node pattern |
| Entry list | Savings entry-list component | `ezfaq` refs per row |
| Speed-dial FAB | FAB component with speed-dial | `Zu8ch` |
| Bottom nav | Bottom-nav component | `O51cD` |

**Reactive values observed:** Same as Screen 2, plus a "pending savings entries" value (though Savings has no recurring popups, pending entries could exist if created programmatically — flag as OQ-S2).

**Interactions:**
- Speed-dial "Add spend" → `CsIBb` Add Withdrawal
- Speed-dial "Transfer" → `vX2Dy` New Transfer
- Entry row tap → `P93Zv` Withdrawal Detail (View)

---

### Screen 4 — Add Withdrawal (`CsIBb`)

**State & data condition:** User tapped "Add spend" from the speed-dial FAB or the single FAB on Screen 2. Full-screen entry form for a new manual spend.

For the generic form anatomy, validation, and data-store write sequence, see `06 §3`. The Savings-specific differences:

**App bar:** `oAHEc` ref (`nebr2`) — "New savings spend" title; Save button disabled (`eOs4w` / `v8kp2` off) — the CTA is at the bottom.

**Savings-specific fields (between amount field and date picker):**

#### Reason group (`aoHuf`)

```
REASON                                          ← msd0v overline label
[Medical ✓ (active)] [Car repair] [Family help] [+ Add reason]
```

This is the Savings equivalent of Expense's "Expense category" selector. It uses the same chip row pattern (`RF2n2` for active, `c19HY` for inactive, `crKJG` for "+ Add reason"). The selections represent WHY money is leaving savings — they are emergency/planned-spend reasons rather than consumption categories.

**Preset Spend Reason list** (from Pencil screen data — to be formalized in the savings-reasons constants of the shared/core layer):
- Medical (icon: `medical_services`)
- Car repair
- Family help
- Home repair
- Education
- (user-added reasons via Add Spend Reason overlay — see §7)

**Selection rule:** Exactly one reason must be selected. The "Add savings spend" CTA remains disabled until a reason is chosen. The "+" chip triggers the `kvMyn` Add Spend Reason overlay.

**Default selection:** No automatic last-used pre-selection. Chip row opens with no reason selected.

#### Payment group (`yvAmB`)

```
PAID WITH                                       ← msd0v overline label
[Cash ✓ (active)] [UPI] [Debit Card] [Credit Card] [+ Add method]
```

Same payment method selector as Expense. Backed by `useCategories('payment_method')` — `categories` table (taxonomy=`payment_method`). See `08-expense.md §8`.

**Selection rule:** Exactly one payment method must be selected. Tapping the CTA with none selected shows a red "Pick …" under the group (CTA stays tappable — F-52).

**Full field set for Add Withdrawal:**

| Field | Kit ref (node ID) | Type | Required | Notes |
|---|---|---|---|---|
| Title / description | `hTB8b` (`r9VZf`) | string (optional) | No | Placeholder "Hospital emergency at Apollo" |
| Amount | `jZS05` (`o5L7f`) | integer (minor units / paise) | Yes | `a8UPb` helper disabled; placeholder "How much did you spend?" shown in label-wrap area; amount placeholder "15,000" |
| Spend Reason | chip selector (`aoHuf`) | string | Yes | Savings-specific reasons list; "Add reason" → `kvMyn` overlay |
| Paid with | chip selector (`yvAmB`) | string | Yes | Same payment methods as Expense |
| Date of spend | `cx8NX` (`wnwva`) | datetime | Yes (pre-filled today) | Label override: "DATE OF SPEND" |
| Note (optional) | `tZyLt` (`kqXJm`) | string (optional) | No | height: 160 |

**CTA:** `u9o94Q` ref (`EKHQl`) — "Add savings spend" label; disabled until `amount > 0` AND `reason != null` AND `paymentMethod != null`.

**Data-store write (single entry, no transaction — see `06 §12.1`):**

```
addEntry(
  bucket_type      = savings,            // 'savings'
  kind             = spend,              // 'spend'
  amount           = -amountInMinorUnits, // NEGATIVE — money leaving Savings
  date             = selectedDate,
  description      = trimmed(title) or null if empty,
  status           = confirmed,          // manual entry = immediately confirmed
  is_recurring     = false,
  expense_category = selectedReason,     // repurposed as savings reason
  payment_method   = selectedPaymentMethod,
  created_at       = now,
  updated_at       = now,
)
```

**Amount sign:** Savings spend entries are stored as **negative** minor units (`−amountInMinorUnits`). The hero card's Spent figure is computed as `ABS(SUM(amount)) WHERE kind = 'spend' AND amount < 0`. The Remaining balance drops because the negative entry reduces the sum.

**Post-save navigation:** pop back to the Savings tab screen. The data-store change emits → the "savings entries", "spent for Savings", and "balance for Savings" reactive values recompute.

**Dismissal guard:** If `amount > 0` and user taps back arrow or the OS back gesture, show a "Discard changes?" confirm dialog. Per `06 §3.5`.

**No recurring toggle:** Savings spend entries are always one-time. There is no recurring spending pattern in Savings (no SIPs, no monthly bills). The recurring toggle row is omitted from the Savings Add form.

---

### Screen 5 — Withdrawal Detail (View) (`P93Zv`)

**State & data condition:** User tapped an entry row in the Savings entry list. Read-only view of a single bucket entry with `bucket_type = 'savings'` and `kind = 'spend'`.

For the generic Detail layout, see `06 §6.1`. Savings-specific:

**App bar:** `UCeal` ref (`rlW3I`) — "Spend" title, back arrow only. No in-bar actions — overflow menu (three-dot) gives Edit and Delete.

**Hero section (`ihP3A`):**
```
app-bar (UCeal ref — "Spend" title, back arrow only)
body (vertical, padding: $s5, gap: $s5)
  ├── hero (ihP3A — vertical, gap: $s2, padding: [$s3, 0])
  │     Hx47w ref — "Hospital emergency at Apollo" (title/description, centered)
  │     U0F1ZR ref — "− ₹15,000" in $spent-top (red, centered, large)
  │     msd0v ref — "spent on May 24, 2026" (date line, $text-secondary, centered)
  ├── pill-row (kgWYS — horizontal, centered, gap: $s2)
  │     NTQlj ref — "Medical" chip (icon: medical_services)
  │     NTQlj ref — "Cash" chip (icon: payments)
  ├── yg8qY divider-line-h ref (t13J5m)
  └── detail-list (mG546 — vertical, gap: $s4)
        note-row — label "NOTE" + note body text
```

The hero layout differs from Expense Detail: the **title appears ABOVE the amount** (not just the amount centered). Savings entries typically have a meaningful description ("Hospital emergency at Apollo") that warrants prominent placement. The amount beneath it is the financial fact; the title is the narrative context.

**Pill row chips:** `NTQlj` chip-info-inset refs — one for the Spend Reason ("Medical"), one for the payment method ("Cash"). Both use an icon + label format.

**Reactive value:** "single savings entry by id" — an observable that re-emits whenever the underlying entry row changes; delegates to the data-access layer's "watch entry by id".

**Interactions:**
- Overflow menu "Edit" → `YV71V` Edit Spend screen
- Overflow menu "Delete" → `bkBfz` Delete Withdrawal Popup
- Back arrow → pop to Savings tab

**Transfer entries in Detail:** If the tapped entry has `kind = 'transfer'` (e.g., a Savings→Expense transfer entry), the Detail screen shows "Transfer" in the amount color (amber/`$saved-top`), a different subtitle ("transferred to Expense on May 24, 2026"), and the pill row shows the destination bucket instead of a payment method. The overflow "Edit" is disabled for transfer entries (transfers cannot be partially edited — they must be deleted and recreated). See §10.

---

### Screen 6 — Delete Withdrawal Popup (`bkBfz`)

For the generic delete confirm dialog structure and data-store write, see `06 §7`.

**Savings-specific layout:** This is `layout: "none"` (absolute positioning) — the dim-overlay rectangle (`gNnDL`, `#000000B3`, 360×780) sits behind the `rDio8` dialog ref (`vWP7X`, width=320, x=20, y=240). This matches the same pattern as Expense's `K0SI6`.

**Savings-specific copy (from `vWP7X` node descendants):**
- `rDio8` ref — title: "Delete this withdrawal?"
- Body: "Hospital emergency (₹15,000) will be permanently removed. Your Savings bucket will be recalibrated — ₹15,000 returns to your balance. This can't be undone." — dynamically built from the entry's description and `|amount| / 100` (minor units → ₹).

**Transfer-entry delete warning:** If the entry's `transfer_id` is set, the dialog body becomes: "This is a transfer entry. Deleting it will leave the paired entry in Expense. Delete both?" — shows two additional options: "Delete this only" and "Delete both". "Delete both" calls the data-access layer's "delete transfer pair (by transfer_id)".

**Data-store write:** See `06 §7.3`. "delete entry (by id)" for single entries; "delete transfer pair (by transfer_id)" for transfer pairs.

---

### Screen 7 — Edit Spend (from View) (`YV71V`)

**State & data condition:** User tapped "Edit" from the Detail View overflow menu.

For the generic Edit behavior, see `06 §6.2 and §6.3`. Savings-specific:

**App bar:** `oAHEc` ref (`Sc4q7`) — "Edit spend" title; Save button (`eOs4w`) enabled with "Save" label (no explicit save-button-disabled override in the node).

**Pre-populated fields (from `YV71V` node data):**
- `hTB8b` (`RGl8L`) — title: "Hospital emergency at Apollo" (`$text-primary` fill, not muted — field is already populated)
- `jZS05` (`sfm4G`) — amount: "15,000" (`$text-primary` fill); `a8UPb` helper disabled
- Reason group (`GwTgK`) — "Medical" chip pre-selected (`RF2n2` active state)
- Payment group (`l89bkR`) — "Cash" chip pre-selected (`RF2n2` active state)
- `cx8NX` (`s8JbpE`) — date: "24 / 05 / 2026"
- `tZyLt` (`vlkCu`) — note pre-populated: "ER visit for Dad - chest pain. Apollo billed ₹15k in cash, claim filed with insurance — refund pending." (`$text-primary` fill, `height: fill_container`)

**CTA area:** `mmDPy` ref (`xVLGE`) — "Delete spend" danger button at the bottom. No primary CTA button — Save is in the app bar. Same pattern as Expense Edit.

**Save data-store write:** See `06 §6.3`. Uses the data-access layer's "update entry (by id, changed fields)". For Savings-specific fields, `expense_category` (the reason) and `payment_method` are included in the update only if changed.

**Allocation entry protection — READ-ONLY AMOUNT:** If the entry has `kind = 'allocation'` (income auto-split row), the **amount is READ-ONLY** — the user cannot change it from the Savings Edit screen. The ONLY way to change this allocation amount is to edit the source income entry (`07-income.md §8`), which atomically re-splits all 3 sibling entries. Show an info banner: "This amount is set by your income split. To change it, edit the income entry." Amount field is disabled. Only date and description are editable. This matches the rule in `08-expense.md §7`.

**Transfer entry protection:** If the entry has `kind = 'transfer'`, show an info banner: "This is a transfer entry. To change the amount, delete and create a new transfer." Editing transfer entries is not supported — amount field is disabled, reason/payment fields hidden.

---

### Screen 8 — Add Spend Reason (overlay state) (`kvMyn`)

**State & data condition:** User tapped "+ Add reason" in the reason chip selector on the Add Withdrawal or Edit Spend form.

For the generic Add-Sub-Entity overlay structure, see `06 §10`. This is the Savings-specific instance — the overlay is called "Add Spend Reason" rather than "Add Category".

**Overlay anatomy (from `SGwMW` node in `kvMyn`):**
```
dim-overlay (#000000CC, full screen, 360×780, layout: "none")
Savings — Add Spend Reason Bottom Sheet (SGwMW)
  ├── handle-wrap (iECJU) — drag handle pill
  │     cornerRadius: 2, fill: $divider-strong, height: 4, width: 40
  ├── header (m2Y9ch — vertical, gap: $s1)
  │     XlceJ ref — "Add spend category" title (note: Pencil uses "category" in the header label)
  │     msd0v ref — "Create a custom reason for tracking emergency spends" subtitle
  ├── hTB8b ref (mEEPK) — REASON NAME field; placeholder "Dental"
  ├── icon-section (CaHL8 — vertical, gap: $s3)
  │     label-wrap (pOvSx) — "PICK AN ICON" overline + right-side link
  │     icon-scroll-viewport (KyKPt — inset fill, $r-md, clip: true, $s3 padding)
  │         icon grid (rows of Material Symbols Rounded icons)
  ├── helper-banner (r0jROp — $tint-accent fill, $r-md, padding: [$s3, $s4])
  │     info icon (Material Symbols Rounded "info", $accent, 18×18)
  │     msd0v ref — "This reason will be saved to your spend reasons list, you can edit it from settings"
  └── actions (XIITv — horizontal, gap: $s2, alignItems: center)
        y4vrzF ghost ref — "Cancel"
        nnEes primary-sm ref — "Save category"
```

**Vocabulary note:** The Pencil overlay header reads "Add spend category" — this is the internal naming. The chip row label says "REASON" and the CTA says "Add reason". Use "Spend Reason" consistently in app code and UI copy. The helper banner confirms the intent: this is a reason that gets saved to a list.

**Data model:** New reasons are written to the `categories` table via `insertCategory({ taxonomy: 'spend_reason', name, icon, isSeed: false })` (`repository.ts:1462`). `useCategories('spend_reason')` (backed by `useLiveQuery`) re-queries on insert — the new reason appears immediately in the chip selector.

**Validation:** Reason name must be non-empty after trim. "Save category" button disabled until name is valid.

**On "Save category" tap:**
1. Trim the text input value.
2. Call `insertCategory({ taxonomy: 'spend_reason', name: trimmedName, icon: selectedIcon, isSeed: false })`.
3. Dismiss bottom sheet.
4. The `useLiveQuery` backing `useCategories('spend_reason')` re-emits — new reason appears immediately and is pre-selected.

---

### Screen 9 — New Transfer (`vX2Dy`)

**State & data condition:** User tapped "Transfer" from the speed-dial FAB on the Active screen.

For the generic Transfer anatomy, data-store write, and validation, see `06 §8`. The Savings tab's "New Transfer" always has `fromBucket = savings`. The destination is always Expense (Savings→Investment direct transfers are not in scope for Phase 1 — see §10, OQ-S3).

**App bar:** `oAHEc` ref (`UVh08`) — "New transfer" title; Save button disabled (`eOs4w` / `v8kp2` off) — the CTA is at the bottom.

**Screen anatomy (from `vX2Dy` node):**
```
app-bar (oAHEc ref, UVh08) — "New transfer" title; Save button disabled
form-body (REgVo) — vertical, gap: $s4, padding: [$s2, $s5, $s5, $s5]
  ├── from-card (SuBVy) — raised neumorphic ($bg-elevated, $r-md, shadow blur=14 offset=±6)
  │     icon slot (hQwtm — inset fill, $r-sm, 44×44)
  │       icon: Material Symbols Rounded "savings", $accent, 22×22
  │     info-col (AvEo5 — vertical, gap: 2)
  │       msd0v "FROM"
  │       mtYN5 "Savings"
  │     balance-col (qqNZz — vertical, gap: 2, alignItems: end)
  │       msd0v "AVAILABLE"
  │       mtYN5 "₹37,000" ($accent fill)
  ├── jZS05 ref (neBTB) — AMOUNT TO TRANSFER; ₹ prefix; helper disabled (a8UPb off)
  │     placeholder: "5,000"; amount: "5,000" ($text-primary)
  ├── to-group (jiwnT) — vertical, gap: $s2
  │     "TRANSFER TO" overline (UFJy3 → jlOnX)
  │     chip row (n4HfoB):
  │       RF2n2 active chip — "Expense" (icon: shopping_bag)
  │       N3H7y inactive chip — "Investment" (icon: trending_up)
  ├── impact-banner (wyB6j) — raised neumorphic ($bg-elevated, $r-md, $s4 padding)
  │     "AFTER TRANSFER" overline (l4WbE)
  │     impact-row (G7kvz — horizontal, gap: $s3, fill_container)
  │       live balance previews for Savings and Expense
  └── tZyLt ref (CMf5r) — NOTE (OPTIONAL); height: 120
        placeholder: "Pre-loading cash for Goa trip booking"
cta-wrap (fqycB) — u9o94Q primary CTA ref
  "Transfer ₹5,000 to Expense" (dynamic label)
  Disabled until amount > 0 AND destination selected
```

**Destination options (from `n4HfoB` chip row):**
- Expense — `RF2n2` active chip (pre-selected, icon: `shopping_bag`)
- Investment — `N3H7y` inactive chip (icon: `trending_up`)

The Investment chip is visible in the design as an inactive option. This suggests Savings→Investment is a designed destination, even though `docs/overview.md §Inter-Bucket Transfers` only explicitly lists Savings→Expense. Flag as OQ-S3 — pending product decision. **Default behavior for Phase 1:** Support both Savings→Expense and Savings→Investment. If OQ-S3 is resolved as "Expense only", remove the Investment chip.

**Impact banner:** Updates live as user types the amount. Shows:
- `Savings: ₹{current} → ₹{current - amount}`
- `{Destination}: ₹{current} → ₹{current + amount}`

Both values read from the "balance for bucket" reactive value for the respective bucket types.

**Allocated shift:** Savings→Expense and Savings→Investment are main-bucket transfers. Both buckets' Allocated values shift after the write. See `06 §8` and `docs/overview.md §The Bucket Model §Inter-bucket transfer math`.

**Data-store write:** "addTransfer(fromBucket = savings, toBucket = selected, amount, transferId = newUniqueId(), date, description)" — writes a paired set of ± entries inside one atomic transaction. See `06 §8.4`.

**Negative balance warning:** If `transferAmount > Savings.balance`, show inline warning in the impact-banner area: "This exceeds your Savings balance of ₹{balance}. Your Savings bucket will go negative." CTA remains enabled.

---

## 4. Savings State Machine

The Savings tab has three visual states. A "savings screen state" reactive value computes the active state from the underlying balance/allocated/spent values.

```
┌──────────────────────────────────────────────────────────────┐
│                   SavingsScreenState                         │
│                                                              │
│  EMPTY ───────────────────────────────────────────────────►  │
│  (no allocation entries)       income confirmed              │
│         │                           │                        │
│         │ user logs                 ▼                        │
│         │ spend before       FUNDED_NO_SPEND                 │
│         │ income (rare,       (allocation exists,            │
│         │ possible via        no spend entries)              │
│         │ backdating)                │                        │
│         ▼                           │ user logs first spend  │
│  ACTIVE ◄──────────────────────────┘                        │
│  (spend or transfer entries present)                         │
│         │                                                    │
│         │ (no state change on balance going negative —       │
│         │  ACTIVE state covers negative balance display)     │
│         ▼                                                    │
│  ACTIVE (negative balance rendering)                         │
└──────────────────────────────────────────────────────────────┘
```

**State enumeration (conceptual):**

```
SavingsScreenState:
  EMPTY            // allocated for Savings == 0
  FUNDED_NO_SPEND  // allocated > 0 AND spent for Savings == 0
                   //   AND no transfer entries either
  ACTIVE           // allocated > 0 AND (spent > 0 OR transfer entries present)
```

**Computation (the "savings screen state" derived value), in steps:**

```
read allocated = "allocated for Savings"  (default 0)
read balance   = "balance for Savings"    (default 0)
read spent     = "spent for Savings"      (default 0)

if allocated == 0:                       return EMPTY
if spent == 0 AND balance == allocated:  return FUNDED_NO_SPEND
otherwise:                               return ACTIVE
```

This value re-emits automatically whenever any of its three source values change.

**State transition notes:**
- `EMPTY → FUNDED_NO_SPEND`: fires when the first income confirmation writes a `+allocation` entry to Savings.
- `FUNDED_NO_SPEND → ACTIVE`: fires when the user logs the first spend entry OR when a transfer entry arrives (e.g., Leftover Redistribute from Expense).
- There is no `NEGATIVE` sub-state like Expense has — the Active screen handles negative balance rendering inline (hero figure turns red, no blocking).
- `ACTIVE` covers the screen for Screens 2 and 3 in the Pencil inventory; the FAB changes from single (Screen 2) to speed-dial (Screen 3) based on whether any non-allocation entries exist.

**Negative balance rendering (within ACTIVE):**
- Hero card Remaining: `−₹2,000` (red, `$spent-top` semantic color)
- Stats row Allocated unchanged; Spent shows absolute value
- No banner required (Savings negative is less alarming than Expense negative — the money exists in the user's bank account, just improperly tracked)
- Flag as OQ-S4 — product may want a different treatment

---

## 5. Add Spend (Withdrawal) Flow — Summary

The generic mechanics are in `06 §3`. This section summarizes what is Savings-specific:

**Savings-specific required fields:**
- `expense_category` (repurposed as "Spend Reason") — Tapping the CTA with none selected shows a red "Pick …" under the group (CTA stays tappable — F-52). Backed by `useCategories('spend_reason')` — `categories` table (taxonomy=`spend_reason`), seeds: Medical, Car repair, Family help, Home repair, Education. User-added via `insertCategory`. See §7.
- `payment_method` — Tapping the CTA with none selected shows a red "Pick …" under the group (CTA stays tappable — F-52). Backed by `useCategories('payment_method')` — same `categories` table rows as Expense (taxonomy=`payment_method`). See `08-expense.md §8`.

**Amount sign:** Savings spend entries are stored as **negative** minor units. The user types a positive amount; the stored value is `−amountInMinorUnits`.

**Bucket and kind (stored fields):**
```
bucket_type      = savings     // 'savings'
kind             = spend       // 'spend'
amount           = -amountInMinorUnits   // negative
status           = confirmed   // manual = immediately confirmed
expense_category = selectedReason   // the spend reason string
payment_method   = selectedPaymentMethod
```

**No recurring toggle:** Savings spend entries are always one-time. The recurring row is not shown on the Add Withdrawal form.

**Reactive update:** After the entry is added, the data-store change emits → "spent for Savings" and "balance for Savings" recompute → hero card Spent and Remaining update. See `06 §13.2`.

---

## 6. Edit & Delete (Savings-Specific Notes)

For the generic Edit/Delete flows, see `06 §6 and §7`.

**Editable fields for Savings spend entries:** amount, description, spend reason (`expense_category`), payment method, date, note. Structural fields (`bucket_type`, `kind`, `transaction_group_id`, `transfer_id`) are not editable.

**Allocation entry edit:** Auto-split allocation entries (`kind = 'allocation'`) appear in the Savings entry list (e.g., "May salary auto-split +₹4,000"). The Edit screen for allocation entries shows a banner: "This is a salary allocation entry. The amount cannot be edited here — only the date and description." Amount field is disabled. Reason and payment method fields are hidden (they are not applicable to allocation entries). Matches Expense behavior (see `08-expense.md §7`).

**Transfer entry edit:** Transfer entries (`kind = 'transfer'`, e.g., a Savings→Expense transfer) show a banner: "This is a transfer entry. To change the amount, delete and create a new transfer." Amount field is disabled. All Savings-specific fields (reason, payment method) are hidden.

**Delete confirm copy (Savings-specific):**
- Title: "Delete this withdrawal?"
- Body: "{entry label} (₹{amount}) will be permanently removed. Your Savings bucket will be recalibrated — ₹{amount} returns to your balance. This can't be undone."

**Paired-entry delete (transfer entries):** If the user deletes a Savings-side transfer entry (`transfer_id != null`), show the paired-delete dialog: "This is a transfer entry. Deleting it will leave the paired entry in Expense. Delete both?" — "Delete both" calls the data-access layer's "delete transfer pair (by transfer_id)". Per `06 §7.3`.

---

## 7. Spend Reasons (Savings Category System)

Spend Reasons are the Savings tab's equivalent of Expense categories. They answer "why are you withdrawing from savings?" rather than "what kind of expense is this?"

### 7.1 Seed Reasons

Stored in the `categories` table (taxonomy=`spend_reason`, `isSeed=true`). Seeded in `migrate.ts:45–49`:

```
Medical     (medical_services)
Car repair  (car_repair)
Family help (volunteer_activism)
Home repair (home_repair_service)
Education   (school)
```

No compile-time constants module needed — display name and icon come directly from the `categories` row.

### 7.2 User-Added Reasons

New reasons are inserted into the `categories` table via `insertCategory({ taxonomy: 'spend_reason', name, icon, isSeed: false })` (`repository.ts:1462`).

The chip selector is powered by `useCategories('spend_reason')` which calls `getCategories('spend_reason')` — a live query ordered `desc(isSeed), asc(id)` (seeds first, then user-added). Re-emits automatically on insert via `useLiveQuery`.

### 7.3 Add Spend Reason Overlay

Structure: `06 §10` generic overlay pattern. Savings-specific instance: `kvMyn` (frame) / `SGwMW` (bottom sheet). Built using `AddCategorySheet` (`src/components/AddCategorySheet.tsx`) with `taxonomy='spend_reason'`.

Trigger: User taps `crKJG` "+ Add reason" chip in the reason selector. Bottom sheet slides up over the form.

For overlay anatomy, see Screen 8 above. Key differences from Expense Add Category (`S6RjE`):
- Title: "Add spend category" (Pencil label) / "Add spend reason" (app UI copy — use this one)
- Subtitle: "Create a custom reason for tracking emergency spends"
- Name field label: "REASON NAME", placeholder: "Dental"
- Helper banner copy: "This reason will be saved to your spend reasons list, you can edit it from settings"
- CTA label: "Save category" (Pencil) / "Add reason" (app UI copy — use this one for consistency with the chip label)

### 7.4 How the List Feeds the Form

The chip selector in Add Withdrawal and Edit Spend is powered by `useCategories('spend_reason')`. The `name` column is the display label; the `icon` column is the Material Symbols Rounded glyph. The stored value in `bucket_entries.expense_category` is the human-readable name string (e.g., `"Medical"`, `"Dental"`) — not a key code.

---

## 8. Transfer (Savings → Expense)

For the generic transfer flow, see `06 §8`. This section covers the Savings tab's "New Transfer" screen specifics.

**Allowed directions from the Savings tab:**
- Savings → Expense: the primary use case. User is converting saved money into spendable money before a planned purchase.
- Savings → Investment: visible in the design as an inactive chip in the to-group. Treat as supported in Phase 1 pending OQ-S3 resolution.

**When used:** User-initiated at any time. This is the Savings→Expense direction of the transfer that Expense shows as a purple "inbound" entry. On the Savings tab it appears as amber/yellow "outbound".

**Allocated shift:** Savings→Expense and Savings→Investment are main-bucket transfers. After the write:
- "allocated for Savings" decreases
- "allocated for Expense" increases (if destination is Expense)
- The invariant `Σ Allocated = Σ income confirmed` is preserved

**Entry appearance in Savings list:** Transfer entries from Savings show with `$saved-top` (amber) icon `arrow_forward` and `−₹5,000` (⚠ code uses `swap_horiz` since the 2026-07 entry-row unification — see note in §above / build-tracker F-45). They are `kind = 'transfer'` — Spent does not include them (the "spent for Savings" computation filters on `kind = 'spend'`), but Remaining decreases.

**Transfer vs. Spend — critical distinction:**
- A Savings **Spend** (`kind = spend`) = money left for real consumption. Only Savings Remaining and Spent change.
- A Savings **Transfer to Expense** (`kind = transfer`) = money moved to Expense to be spent later. Savings Remaining, Savings Allocated, and Expense Allocated all shift. The money does not disappear from the total system; it is reallocated.

This distinction matters for the user: "Hospital emergency from Savings" = a Spend (direct, single entry). "Moving ₹5k from Savings to cover Goa trip expenses" = a Transfer (money still in the system, just in a different bucket for spending).

**Data-store write:** "addTransfer(fromBucket = savings, toBucket = expense (or investment), amount, transferId = newUniqueId(), date, description)" — paired ± entries in one atomic transaction. See `06 §8.4`.

---

## 9. Module & Reactive-State Map

### Conceptual organization introduced by the Savings feature

Hundi uses a feature-first organization: shared code used by 2+ features lives in the shared/core layer; each feature module owns its screens, components, state, and feature-local data wiring. The Savings feature module owns:

```
savings (feature module)
├── screens
│   ├── Savings tab root screen      # Observes "savings screen state", builds the body
│   ├── Add Withdrawal screen        # CsIBb — full-screen Add Spend form
│   ├── Savings Detail screen        # P93Zv — read-only Detail view
│   ├── Edit Spend screen            # YV71V — Edit form (pre-populated)
│   └── New Transfer screen          # vX2Dy — Savings→Expense/Investment transfer
├── components
│   ├── Savings hero card            # Hero card (Zbf9m/wrLwj node pattern)
│   ├── Savings entry list           # Scrollable list of savings entries
│   └── Reason chip selector         # Chip selector for Spend Reasons + payment methods
│                                    # Reuses the same pattern as the Expense category chip selector
└── state
    └── Savings reactive values      # All savings feature-level derived/observable values
```

### New constants (shared/core layer)

```
shared/core constants
└── savings-reasons constants        # Preset reason keys + display names + icons
```

### Reactive values introduced (feature-level)

```
"savings screen state" (derived):
  Which of EMPTY / FUNDED_NO_SPEND / ACTIVE to render. Computation in §4.

"savings entries" (observable list):
  All confirmed Savings entries, most recent first.
  Source: bucket repository "watch entries for bucket_type = savings".

"single savings entry by id" (observable, parameterized by entry id):
  For the Detail and Edit screens.
  Source: bucket repository "watch entry by id".

"savings reason list" (live query):
  useCategories('spend_reason') → Category[]
  Source: categories table (taxonomy='spend_reason'), ordered seeds-first.
  Re-emits on insert via useLiveQuery. See §7.2.

"payment method list" (live query):
  useCategories('payment_method') → Category[]
  Shared with Expense — same categories table rows (taxonomy='payment_method').
```

### Values consumed from the shared/core layer (read, not introduced)

```
allocated for bucket (parameterized by bucket type)   shared/core data layer
spent for bucket (parameterized by bucket type)       shared/core data layer
balance for bucket (parameterized by bucket type)     shared/core data layer
bucket repository (single repo over the data store)   shared/core data layer
profile                                               shared/core profile
```

### Routing

The Savings tab is a shell tab on the navigation/routing layer at route `savings`. Screens pushed on top:

```
savings           → Savings tab root screen     (tab root)
addWithdrawal     → Add Withdrawal screen
savingsDetail     → Savings Detail screen        (takes :entryId)
editSpend         → Edit Spend screen            (takes :entryId)
savingsTransfer   → New Transfer screen          (fromBucket param = savings)
```

---

## 10. Validation & Edge Cases

For the shared validation rules catalog, see `06 §14`. Savings-specific rules are below.

### Savings-specific validation

| Field | Rule | Error copy |
|---|---|---|
| `expense_category` (as spend reason) | Required on all savings spend entries | CTA disabled; reason chips are always visible |
| `payment_method` | Required on all savings spend entries | CTA disabled |
| Reason name (Add Spend Reason overlay) | Non-empty after trim; max 64 chars | "Reason name is required" |
| Payment method name (Add Payment Method overlay) | Non-empty after trim; max 64 chars | "Method name is required" |
| Transfer amount | `amount > source balance` → **CTA DISABLED** (blocked) | Inline warning in impact-banner: "This exceeds your Savings balance of ₹{balance}." CTA stays disabled until amount ≤ balance. Balance guard lives in `TransferScreen.tsx`. |
| Withdrawal amount | `amount > Savings.balance` → warn but allow | Inline warning in impact-banner: "This exceeds your Savings balance of ₹{balance}." CTA **stays enabled** — withdrawals are not blocked (the money exists in the user's bank account). |

### Edge cases

**1. Spending more than saved balance**
The user logs a `−₹15,000` spend when Savings balance is only `₹10,000`. The balance goes to `−₹5,000`. The app does not block this. The hero card shows `−₹5,000` in `$spent-top` (red). No banner needed (OQ-S4 — product decision). The underlying money exists in the user's bank account; the negative is an accounting artifact of logging the spend before a pending income confirmation fires.

**2. Deleting an income allocation entry in the Savings list**
If the user taps a `+₹4,000 May salary auto-split` entry and chooses Delete, the confirmation dialog shows the standard "Delete this entry?" copy. After deletion, the `transaction_group_id` group is now missing one of its 4 entries. Per `06 §7.3` "No cascade delete" rule — the other 3 entries (Income, Expense, Investment) remain. The Savings Allocated figure drops by ₹4,000. The user may need to manually delete the corresponding Investment and Expense allocation entries if they want full cleanup. Flag this as a potential UX issue — the confirmation dialog should mention the `transaction_group_id` asymmetry: "This entry is part of a salary auto-split. Deleting it will affect only the Savings bucket — your Income, Expense, and Investment records are unchanged." See `docs/planning/06-entry-and-confirm-flows.md §7.3`.

**3. Transfer when Savings balance is negative**
If the Savings balance is already negative, any transfer amount > 0 exceeds it — the transfer CTA is disabled. Transfers are blocked when `amount > source balance` (balance guard in `TransferScreen.tsx`). The user must first withdraw (which is warn-allow) or receive income allocation before a transfer is possible.

**4. Viewing a transfer entry in the Detail screen**
A Savings→Expense transfer entry has `kind = 'transfer'` and a non-null `transfer_id`. The Detail screen shows "Transfer" in the amount area and uses amber color (`$saved-top`). The overflow "Edit" item is disabled — a banner inside the Edit screen (if the user somehow navigates there) reads: "This is a transfer entry. To change the amount, delete and create a new transfer."

**5. No recurring entries in Savings**
Unlike Expense and Investment, Savings has no recurring patterns. The "Mark as recurring" toggle row is omitted from the Add Withdrawal form. If the data store ever contains a row with `bucket_type = 'savings'` and `is_recurring = true`, it is a data integrity issue — the Savings entry list should display it normally but never create one through the UI.

**6. Add Spend Reason — duplicate name**
The `categories` table has a unique index on `(taxonomy, name)`. If the user attempts to add a reason that already exists, the `insertCategory` call will fail on the unique constraint. The overlay should catch this and show: "A reason with this name already exists." Do not let the constraint error propagate to a crash.

**7. App killed during transfer write**
If the app is killed mid-way through the "addTransfer" atomic transaction, the transaction is rolled back automatically by the data store. No partial paired entry is written. On next app open, the transfer did not happen — the user can retry.

**8. Reason not found in categories table (post-import)**
If `bucket_entries.expense_category` holds a name that no longer exists in the `categories` table (taxonomy=`spend_reason`) — possible after the user deletes a custom reason or after data restore — display the raw string value as-is. Do not crash.

---

## 11. Open Questions

**OQ-S1: Allocation entry color in Savings list**
The Pencil design (`vppp3` active screen) shows allocation entries with `$success` (green) icon and amount color for the May/Apr/Mar salary entries. However, `docs/overview.md §Color-Coded Entry Lists` says allocation is green everywhere. The savings icon (`savings`, amber) is used in the empty state illustration but the allocation entry rows use `payments` icon in green. Confirm whether allocation rows in the Savings list use the same green as Expense allocation rows, or a Savings-specific amber color.

**OQ-S2: Pending entries in Savings**
The Savings tab has no designed recurring confirmation popup. However, `bucket_entries` allows `status = 'pending'` for any `bucket_type`. If a pending savings entry ever exists (programmatic creation, import, etc.), should the Savings screen show an "Action Required" banner similar to Expense? This is not designed and likely never occurs in Phase 1 — confirm and document as explicitly out of scope if so.

**OQ-S3: Savings → Investment transfer direction**
The `vX2Dy` New Transfer screen shows an "Investment" chip in the to-group as an inactive option. `docs/overview.md §Inter-Bucket Transfers` does not list Savings→Investment as a supported direction. Confirm:
- Should the Investment chip be removed from the Savings transfer screen?
- Or is Savings→Investment a valid transfer that was omitted from the overview doc?

Until resolved: keep the chip visible but disabled in Phase 1 with a tooltip "Coming soon" (or remove it). If the answer is "supported", implement the same "addTransfer(fromBucket = savings, toBucket = investment, ...)" call.

**OQ-S4: Negative Savings balance treatment**
When Savings balance goes negative, the Expense tab shows a red hero card tint and a danger-variant banner. Should the Savings tab show the same red tint / banner? The docs do not specify a negative-Savings-balance visual. Recommend: show the figure in red (`$spent-top`) but no banner — Savings negative is less urgent than Expense negative.

**OQ-S5: payment method list — shared or per-feature?**
Currently the "payment method list" value is defined in the Expense feature module. The Savings Add Withdrawal form also needs it (same payment method list). Options:
- Promote it to the shared/core layer (preferred — avoids cross-feature dependency)
- Import from the Expense feature module (acceptable but architecturally messy)
Resolve before implementing Savings — whichever is chosen should also be applied retroactively to Expense.

---

## Related Docs

| Document | What it covers relative to this doc |
|---|---|
| [`docs/planning/06-entry-and-confirm-flows.md`](06-entry-and-confirm-flows.md) | Shared foundation: Confirmation Principle (§2), Add-Entry Form (§3), Edit Flow (§6), Delete Flow (§7), Transfer Flow (§8), Add-Sub-Entity Overlays (§10), Kit Component Mapping (§11), Data-Store Write Patterns (§12), Reactive Propagation (§13), Validation Rules Catalog (§14) |
| [`docs/planning/08-expense.md`](08-expense.md) | Structural model for this doc; category/payment method patterns, hero card pattern, state machine shape, module layout conventions |
| [`docs/overview.md`](../overview.md) | Savings section behavior (§Savings Section), bucket model, transfer math, inter-bucket transfers, key platform rules |
| [`docs/tech-overview.md`](../tech-overview.md) | Reactive state hierarchy, bucket repository method signatures, ADR-005 (polymorphic entity) |
| [`docs/planning/01-phase1-architecture.md`](01-phase1-architecture.md) | State conventions, routing, async/error patterns, module layout |
| [`docs/planning/02-data-model.md`](02-data-model.md) | `bucket_entries` field specs (including `expense_category` field usage for savings reasons), data-access method signatures, data invariants |
| `design/hundi_design.pen` | All 9 Savings screens referenced by Pencil frame IDs throughout this doc |
| `design/CLAUDE.md` | Pencil rendering rules, token vocabulary — required reading before any `.pen` work |

---

*Created: 2026-05-31*
