# docs/planning/12-settings.md
# Settings area implementation guide (stack-agnostic) — all 8 screens, navigation map,
# per-screen specs, reactive-state tree, persistence targets, and cross-references to
# Income Split (07), recurring templates (08/10), notifications (13), and shared flows (06).

**Type:** Implementation Guide
**Status:** Approved — Ready for Implementation
**Created:** 2026-05-31
**Author:** Devansh Raj

---

## 1. Overview & Relationship to Other Docs

Settings is the configuration hub of Hundi. It is not a tab — it is a shell-level route (`/settings`) accessed via the settings icon on the Income screen app bar (and Home screen app bar). The shell keeps the bottom nav visible while Settings is open, consistent with `docs/planning/01-phase1-architecture.md §1`.

Settings touches three concerns:

| Concern | Where the real logic lives | Settings role |
|---|---|---|
| Income split percentages | `app_settings` entity (local data store) | Settings → Income Split is the post-onboarding editor; identical underlying write to the app-settings upsert operation. See §7 for the shared-component question. |
| Recurring templates | `recurring_templates` entity (local data store) | Settings → Manage Recurrings is the list/edit/pause/delete interface for all recurring entries across Income, Expenses, Investments, and Piggy Banks. The Add/Confirm flows live in the per-tab docs. |
| Notification toggles | `app_settings` entity (local data store) | All reminder on/off flags, expense-alert threshold, and quiet-hours window are fields on `app_settings` (v3 migration). Full notification architecture is in `docs/planning/13-notifications.md`. Settings writes via the app-settings upsert operation; the notification scheduler service reads the same row. |

**What this doc does NOT repeat:**

- Generic form anatomy (amount field, date picker, note) → `docs/planning/06-entry-and-confirm-flows.md §3`
- Edit/Delete flow mechanics → `docs/planning/06-entry-and-confirm-flows.md §6–7`
- Recurring template Add/Confirm flows for expenses → `docs/planning/08-expense.md`
- Recurring template Add/Confirm flows for investments (SIPs) → future `docs/planning/10-investment.md`
- Income Split slider mechanics → `docs/planning/07-income.md §7` (Settings → Income Split reuses the same `VIaFc` split-setter component with the same behavior)
- Onboarding Profile field origin → `docs/planning/03-onboarding-flow.md §Step 2`

---

## 2. Screen Inventory

| # | Frame ID | Screen Name | Entry Point |
|---|---|---|---|
| 1 | `kHapz` | Settings — Main | Settings icon on Income / Home app bar |
| 2 | `wbFbo` | Settings — Profile | Row tap: "Profile" card in Main |
| 3 | `GlC82` | Settings — Income Split | Row tap: "Income Split" row in MONEY group |
| 4 | `Fybxj` | Settings — Notifications | Row tap: "Notifications & Reminders" row in NOTIFICATIONS group |
| 5 | `h5DCSF` | Settings — Import & Export | Row tap: "Import & Export" row in DATA group |
| 6 | `u34Ib2` | Settings — About | Row tap: "About Hundi" row in ABOUT group |
| 7 | `MdpFU` | Settings — Manage Recurrings | Row tap: "Manage Recurrings" row in MONEY group |
| 8 | `uSPWu` | Settings — Currency | Row tap: "Currency" row in MONEY group |

**Recurring-management subsystem screens** (part of Settings cluster — Settings row y=7655 in `design/hundi_design.pen`):

| Frame ID | Screen Name | Entry Point |
|---|---|---|
| `se1D6` | Income — Edit Recurring | Row tap on an income recurring in `MdpFU` |
| `rN4Zb` | Expense — Edit Recurring | Row tap on an expense recurring in `MdpFU` |
| `gbwC9` | Investment — Edit Recurring | Row tap on an investment recurring in `MdpFU` |
| `Q9IXaB` | Edit-Recurring Confirm Popup (shared) | "Save" on any Edit Recurring form (`se1D6`, `rN4Zb`, `gbwC9`) |
| `n0Ag4e` | New Recurring — Type Picker (bottom sheet) | "+" app-bar button on `MdpFU` |

The per-tab Edit Recurring forms (`se1D6`, `rN4Zb`, `gbwC9`) are push-navigated from `MdpFU`. Full per-screen specs are in §9.x below and cross-referenced in `07-income.md`, `08-expense.md`, and `10-investment.md`.

All 8 screens are inside the shell (bottom nav always visible). Each child screen is push-navigated from the Main screen — they are pushed onto the navigation stack, not tab-switched.

---

## 3. Settings Main Navigation Map (`kHapz`)

### Layout

```
Settings — Main (kHapz)
  top-wrap (Y6W8YS)
    UCeal app-bar ref (vmTub) — "Settings" title, no back arrow (root), no save btn
  content (BQGUy) — vertical, gap: $s5, padding: $s5
    profile-card (zBClV) — raised neumorphic, $bg-elevated, $r-md
      W6nDK 3-line list ref (D7GEg): icon=person, name, work+age, tap→wbFbo
    group-MONEY (KXB2N) — vertical, gap: $s3
      label-wrap (P11CY): "MONEY" overline
      card (e3o8H1) — raised neumorphic
        W6nDK row: Income Split (pie_chart icon, "60 · 30 · 10" value) → GlC82
        DqLm2 divider
        W6nDK row: Currency (currency_rupee icon, "₹ INR" value) → uSPWu
        DqLm2 divider
        ACcIQ row: Manage Recurrings (event_repeat icon) → MdpFU
    group-NOTIFICATIONS (KXB2N child via yDpFt)
      label-wrap (yDpFt): "NOTIFICATIONS" overline
      card (LOOFO) — raised neumorphic
        ACcIQ row: Notifications & Reminders (notifications icon) → Fybxj
        DqLm2 divider
        W6nDK row: Quiet Hours (bedtime icon, "10pm – 7am" value) → Fybxj (scrolls to quiet hours)
    group-DATA (r58tF)
      label-wrap (umIRr): "DATA" overline
      card (BbvsJ) — raised neumorphic
        ACcIQ row: Import & Export (swap_vert icon) → h5DCSF
    group-ABOUT (F5omY child via cfCML)
      label-wrap (cfCML): "ABOUT" overline
      card (b820e8) — raised neumorphic
        ACcIQ row: Privacy Policy (privacy_tip icon) → external URL
        DqLm2 divider
        ACcIQ row: About Hundi (info icon) → u34Ib2
        DqLm2 divider
        W6nDK row: Version (sell icon, "1.0.0" value) — non-tappable display row
    footer (DknEN): "Hundi — free forever · made in India" (msd0v centered)
```

### Navigation routing

| Row label | Destination | Route constant |
|---|---|---|
| Profile card | Settings — Profile | `Routes.settingsProfile` |
| Income Split | Settings — Income Split | `Routes.settingsIncomeSplit` |
| Currency | Settings — Currency | `Routes.settingsCurrency` |
| Manage Recurrings | Settings — Manage Recurrings | `Routes.settingsRecurrings` |
| Notifications & Reminders | Settings — Notifications | `Routes.settingsNotifications` |
| Quiet Hours | Settings — Notifications | `Routes.settingsNotifications` (same screen, scroll to quiet hours section) |
| Import & Export | Settings — Import & Export | `Routes.settingsImportExport` |
| Privacy Policy | Open external URL `https://hundi.app/privacy` | — |
| About Hundi | Settings — About | `Routes.settingsAbout` |
| Version | No action | Static display-only row |

**Component composition (Main screen):**

| Section | Component | Kit ref |
|---|---|---|
| App bar | App-bar component (no back arrow — root of sub-tree) | `UCeal` |
| Profile card | `ProfileSummaryCard` (settings feature component) | `zGUiV` 3-line list ref |
| Section overline | Text in the `labelSm` kit type style, with overline letter-spacing | `oEGUm` overline ref |
| Section card | Raised neumorphic container (`$bg-elevated`, `$r-md`, blur=14 offset=±6) | inline neumorphic card |
| 2-line nav row | `HundiListTile2` — wraps `W6nDK` | `W6nDK` |
| 1-line nav row | `HundiListTile1` — wraps `ACcIQ` | `ACcIQ` |
| Inset divider | `HundiDivider` | `DqLm2` |
| Footer | Text in the `labelSm` kit type style, `$text-secondary`, centered | `msd0v` ref |

**Reactive state watched (Main):**

- `profileState` — a reactive value over the profile row; populates the profile-card (name, work profile, age)
- `appSettingsState` — a reactive value over the app-settings row; shows the "60 · 30 · 10" split value on the Income Split row and "₹ INR" on the Currency row
- `quietHoursState` — a reactive value derived from app-settings; shows the "10pm – 7am" value on the Quiet Hours row

**Persistence targets of display values in Main:**

| Display value | Source |
|---|---|
| Name, work profile, age | `profile` entity → `profileState` |
| Split pct value "60 · 30 · 10" | `app_settings.expenses_pct / investments_pct / savings_pct` |
| Currency "₹ INR" | Lightweight key-value prefs, key `currency_code`; exposed via `currencyState` |
| Quiet hours "10pm – 7am" | `app_settings.quiet_hours_start / quiet_hours_end` |
| Version "1.0.0" | App build metadata (platform package/version API) or a constant |

---

## 4. Screen 2 — Settings — Profile (`wbFbo`)

### Purpose

Post-onboarding editor for the four profile fields collected in onboarding Step 1 (`docs/planning/03-onboarding-flow.md §Step 2`). Writes to the `profile` entity (id=1 singleton). The profile-update operation is the write path.

### Layout

```
Settings — Profile (wbFbo)
  top-wrap (lGe4c)
    oAHEc app-bar ref (eHf8n) — "Edit Profile" title, back arrow, no save btn (save is inline CTA)
  content (Syq3L) — vertical, gap: $s5, padding: $s5
    profile-header (JomdG) — vertical, gap: $s3, centered
      DIOTx avatar ref (h6CQa) — large avatar with initials ("AK")
      XlceJ H3 ref (jxltf) — name
      msd0v caption ref (Ccukr) — "Salaried · Age 28" meta
    form (mcChW) — vertical, gap: $s5
      tGOxe filled-textfield ref (U3hHGD) — FULL NAME field
      tGOxe filled-textfield ref (tw38A) — AGE field
      Qi4MU trailing-icon textfield ref (P1Iby) — WORK PROFILE dropdown
      Qi4MU trailing-icon textfield ref (i0wpk2) — HOW YOU HEARD ABOUT HUNDI dropdown
```

**No explicit Save CTA button is shown in the Pencil design** — the form uses the `oAHEc` app-bar, which implies the Save action is in the app-bar's action button (`eOs4w`). The save button should be enabled once any field changes from its pre-populated value.

### Fields

| Field | Kit ref | Stored field | Type | Validation |
|---|---|---|---|---|
| Full Name | `tGOxe` (U3hHGD) | `profile.name` | text/string | Non-empty after trim |
| Age | `tGOxe` (tw38A) | `profile.age` | integer (nullable) | 1–100 or nullable (optional) |
| Work Profile | `Qi4MU` (P1Iby) | `profile.work_profile` | text/string (nullable) | One of: 'salaried', 'freelancer', 'business', 'student', 'other' |
| How Heard | `Qi4MU` (i0wpk2) | `profile.how_heard` | text/string (nullable) | Free text or preset — optional |

**Avatar initials:** Derived from `profile.name` at display time — first letter of each word, up to 2 letters (e.g., "Aarav Kumar" → "AK"). Not stored.

### Write Sequence

```
On Save tap (app-bar eOs4w button):
  updateProfile(
    name        = trim(nameInput),
    age         = parseIntOrNull(trim(ageInput)),
    workProfile = selectedWorkProfile,
    howHeard    = trim(howHeardInput),
    updatedAt   = now(),
  )
  // Pop back to Settings Main. profileState re-emits — Settings Main profile-card re-renders.
  log("profile_updated")
```

**Reactive state:**

- Reads: `profileState` (to pre-fill all fields)
- Writes: profile-update operation → `profileState` re-emits

**Persistence target:** `profile` entity (local data store, id=1 singleton).

**Navigation:** Back arrow or system back → pop. If any field changed and the user navigates back without saving, show a "Discard changes?" confirmation dialog. On save → pop back to Main.

---

## 5. Screen 3 — Settings — Income Split (`GlC82`)

### Purpose

Post-onboarding equivalent of the Income tab's Edit Split screen (`Grbzm` from `docs/planning/07-income.md §4`). Both screens:

- Use the same `VIaFc` split-setter component ref
- Write the three pct values via the app-settings upsert operation
- Show the same `K1n91` "Applies from your next income" info banner
- Are forward-only: existing entries are NOT recalculated

The two screens differ only in their **entry point and app-bar title**:

| | Settings → Income Split (`GlC82`) | Income tab → Edit Split (`Grbzm`) |
|---|---|---|
| Entry point | Settings Main → MONEY card | Income screen → "Edit split" tap |
| App-bar | `oAHEc` "Income Split", back arrow, save disabled initially | `oAHEc` "Edit split", back arrow, save disabled initially |
| Behavior | Identical | Identical |
| Component | Same split-setter screen component, parameterized by entry point | Same component |

**Shared component decision:** Both entry points SHOULD render the same component. Create one income-split screen component (conceptually `settings/screens/income-split`) which is also navigated to from the Income tab. This avoids duplicating the split-setter logic. The `Routes.settingsIncomeSplit` and `Routes.incomeEditSplit` routes both push this same screen.

### Layout (from Pencil `GlC82`)

```
Settings — Income Split (GlC82)
  top-wrap (lV1Uy)
    oAHEc app-bar ref (C6V6e) — "Income Split" title, back arrow, eOs4w save (disabled initially)
  body (HX6cY) — vertical, fill_container, gap: $s4, padding: $s5, justifyContent: space_between
    P4W8W Body LG instruction (H6ESr3) — "Drag the sliders to adjust how each income event splits across your buckets."
    VIaFc split-setter ref (o8Nnfb) — slider trio for Expenses/Investments/Savings
    K1n91 info-banner ref (Wn1om) — "Applies from your next income · Existing entries won't be recalculated."
    cta-wrap (RBmvW)
      u9o94Q primary CTA (hp9aB) — "Update split"
```

### Validation & Save (identical to `07-income.md §7`)

- Three sliders. Sum must equal 100 at all times.
- `VIaFc` component auto-adjusts the third value when the other two change.
- CTA enabled only when sum = 100 AND at least one value differs from the current persisted split.
- Save: app-settings upsert operation — same code path as Income tab Edit Split.

### Persistence target

`app_settings` entity (local data store, id=1 singleton). Fields: `expenses_pct`, `investments_pct`, `savings_pct`, `updated_at`.

### Reactive state

- Reads: `appSettingsState` (pre-fill sliders with current values)
- Writes: app-settings upsert operation → `appSettingsState` re-emits → split-bar-legend on Income screen, Settings Main MONEY row, and the Expense/Investment/Savings hero cards all re-render reactively.

---

## 6. Screen 4 — Settings — Notifications (`Fybxj`)

### Purpose

Notification preference editor. Controls which reminder categories are enabled and sets the quiet-hours window. The actual notification scheduling logic is in the notification scheduler service — Settings only stores/updates the preference values.

Full notification architecture is documented in `docs/planning/13-notifications.md`. This section covers only the Settings UI and persistence targets.

### Layout (from Pencil `Fybxj`)

```
Settings — Notifications (Fybxj)
  top-wrap (m0RQ8)
    UCeal app-bar ref (c32Rb) — "Notifications" title, no back arrow shown in design (← inferred from shell nav)
  content (T2D0t3) — vertical, gap: $s5, padding: $s5
    K1n91 info-banner (IQEb6) — "How reminders work: Salary gets a heads-up the day before. Every due item is reminded on its date, then daily until you confirm."
    group-RECURRING REMINDERS (d6obW) — vertical, gap: $s3
      label-wrap (JPNzO): "RECURRING REMINDERS" overline
      card (boKjW) — raised neumorphic
        W6nDK toggle row: Recurring salary — Pde3w switch (K2j9z)
        DqLm2 divider
        W6nDK toggle row: Recurring expenses — Pde3w switch (Bz092)
        DqLm2 divider
        W6nDK toggle row: Recurring SIPs — Pde3w switch (GJOgl)
        DqLm2 divider
        W6nDK toggle row: Piggy bank contributions — Pde3w switch (ZNfUS)
    group-ALERTS (G34pb) — vertical, gap: $s3
      label-wrap (b2N7Oq): "ALERTS" overline
      card (kC3EA) — raised neumorphic
        W6nDK toggle row: Budget running low — Pde3w switch (z5VLD)
          threshold-wrap (XCUQ0): jZS05 textfield "ALERT WHEN EXPENSE DROPS BELOW" — amount input, pre-filled ₹5,000
          (threshold-wrap is inline below the Budget running low row — shown/hidden based on toggle state)
        DqLm2 divider
        W6nDK toggle row: Month-end leftover — T350iE switch (l0yOiG) — OFF by default
    group-QUIET HOURS (hHjA0) — vertical, gap: $s3
      label-wrap (dowBe): "QUIET HOURS" overline
      card (cBftM) — raised neumorphic
        W6nDK toggle row: Silence overnight — Pde3w switch (rjwsv)
        DqLm2 divider
        W6nDK display row: Window — "10 PM – 7 AM" (p1qHeg) — enabled=false when toggle is off
        window-times-wrap (RkTLm): two Qi4MU time picker fields (STARTS / ENDS)
          nsNhl — STARTS field (10:00, AM/PM selector)
          Y7xd7c — ENDS field (07:00, AM/PM selector)
          (window-times-wrap is shown/hidden based on Silence overnight toggle state)
```

### Toggle Rows — Full Inventory

| Toggle | Row node | Stored field | Default | Effect |
|---|---|---|---|---|
| Recurring salary | K2j9z | `app_settings.notify_salary_reminders` | ON | Enables/disables salary reminder notifications |
| Recurring expenses | Bz092 | `app_settings.notify_recurring_reminders` | ON | Enables/disables recurring expense reminder notifications |
| Recurring SIPs | GJOgl | `app_settings.notify_recurring_reminders` | ON | Enables/disables SIP reminder notifications |
| Piggy bank contributions | ZNfUS | `app_settings.notify_piggy_reminders` | ON | Enables/disables custom-date piggy contribution notifications |
| Budget running low | z5VLD | `app_settings.notify_budget_alerts` | ON | Enables Expense balance warning notification |
| Budget threshold amount | vWFdk (jZS05) | `app_settings.expense_alert_threshold_paise` | 500000 (₹5,000) | Amount below which low-balance alert fires |
| Month-end leftover | l0yOiG | `app_settings.notify_cycle_nudges` | ON | Enables the end-of-cycle Leftover Redistribute prompt |
| Silence overnight | rjwsv | `app_settings.quiet_hours_start` + `quiet_hours_end` | OFF | Quiet hours window |
| Window (STARTS) | nsNhl | `app_settings.quiet_hours_start` | "22:00" (default when toggled on) | Quiet hours start time (HH:MM) |
| Window (ENDS) | Y7xd7c | `app_settings.quiet_hours_end` | "07:00" (default when toggled on) | Quiet hours end time (HH:MM) |

### Persistence targets

| Setting | Storage | Reason |
|---|---|---|
| All notification toggles (`notify_salary_reminders`, `notify_recurring_reminders`, `notify_piggy_reminders`, `notify_budget_alerts`, `notify_cycle_nudges`, `notify_app_updates`) | `app_settings` entity (local data store) | Added in v3 migration. Stored in the data store so they participate in JSON backup/restore. The notification scheduler service reads them before scheduling any alarm. See `docs/planning/02-data-model.md §app_settings` and `§Migration Plan §v3`. |
| Budget-low threshold (`expense_alert_threshold_paise`) | `app_settings` entity (local data store) | Same — added v3. Default 500000 paise (₹5,000). |
| Quiet hours start/end | `app_settings` entity (local data store) | Stored as HH:MM strings in `app_settings.quiet_hours_start` / `quiet_hours_end`. Null = quiet hours disabled. |
| Theme mode | Lightweight key-value prefs | Display-only; no financial meaning; does not need to participate in JSON backup. Per `docs/planning/02-data-model.md §Design Decision #9`. |

### Interaction rules

**Budget running low threshold:** The `jZS05` threshold amount field is only visible/active when the "Budget running low" toggle is ON. When the toggle is turned off, the threshold-wrap is hidden (disabled or collapsed). The threshold value is persisted immediately on field change (debounced 500ms) — no explicit save button.

**Quiet hours window:** The STARTS/ENDS time picker fields are only active when "Silence overnight" toggle is ON. When the toggle is turned on for the first time, default values "22:00" and "07:00" are written to `app_settings`. When turned off, the `quiet_hours_start` and `quiet_hours_end` fields are set to NULL.

**Auto-save pattern:** Every toggle change on this screen is persisted immediately — no "Save" button needed. Each toggle's change handler calls the app-settings upsert operation with the updated field value.

**Reactive state:**

- Reads: `appSettingsState` (all notification toggles, threshold, quiet hours — all fields on `app_settings`)
- Writes: app-settings upsert operation for all notification settings, threshold, and quiet hours

**Component composition:**

| Section | Component | Kit ref |
|---|---|---|
| Info banner | `HundiBanner` info variant | `K1n91` |
| Toggle row | `HundiListTileSwitch` (settings feature component) | `W6nDK` + `Pde3w`/`T350iE` |
| Threshold field | `AmountField` — same as `06 §11` | `jZS05` |
| Time picker | `HundiTimePicker` — component wrapping a time input row | `Qi4MU` trailing-icon |
| Section card | Raised neumorphic container | inline |

---

## 7. Screen 5 — Settings — Import & Export (`h5DCSF`)

### Purpose

Manual data backup and restore. Hundi is offline-only in Phase 1 — there is no cloud sync. The user is responsible for their own backup. See `docs/overview.md §Data Strategy` and `docs/tech-overview.md` (data export section).

### Layout (from Pencil `h5DCSF`)

```
Settings — Import & Export (h5DCSF)
  top-wrap (h7n5VI)
    UCeal app-bar ref (vu7Za) — "Import & Export" title, no back arrow shown (← shell nav)
  content (ztKYL) — vertical, gap: $s5, padding: $s5
    B0U8yp warn-banner (h46QYR) — "Your data lives only on this phone · Hundi has no cloud account. Export regularly — if you uninstall or lose your device without exporting, your records can't be recovered."
    group-EXPORT (CEBxy) — vertical, gap: $s3
      label-wrap (Ix6UQ): "EXPORT" overline
      card (u5mxYz) — raised neumorphic
        ACcIQ row: Export as JSON (data_object icon) — tappable action
        DqLm2 divider
        ACcIQ row: Export as CSV (table_view icon) — tappable action
    group-IMPORT (f6n0m) — vertical, gap: $s3
      label-wrap (iiD1T): "IMPORT" overline
      card (A99zpj) — raised neumorphic
        ACcIQ row: Merge (skip duplicates) (merge icon) — non-destructive, no confirm
        ACcIQ row: Restore (replace everything) (restore_page icon) — destructive, danger confirm
    footer (dxEjN): "Last exported · 12 May 2026" (msd0v, centered)
      (date is dynamic from the lightweight key-value pref `last_export_date`)
```

### Export as JSON

**Trigger:** User taps "Export as JSON" row.

**Flow:**
1. Show a loading toast/snackbar: "Preparing export…"
2. Query all 5 entities (full dumps): `profile`, `app_settings`, `bucket_entries`, `piggy_banks`, `recurring_templates`.
3. Serialize to a JSON object. Format:

```json
{
  "hundi_version": "1.0.0",
  "exported_at": "2026-05-12T14:32:00.000Z",
  "schema_version": 1,
  "profile": { ... },
  "app_settings": { ... },
  "bucket_entries": [ ... ],
  "piggy_banks": [ ... ],
  "recurring_templates": [ ... ]
}
```

4. Write the JSON string to a file using the platform's file APIs. Filename: `hundi-export-YYYY-MM-DD.json`.
5. Use the platform's native share sheet to let the user save it to cloud drive, messaging apps, email, etc.
6. On success: write `last_export_date` to the lightweight key-value prefs. Footer text updates.
7. Show success toast/snackbar: "Exported hundi-export-2026-05-12.json".

**Security note:** Amounts are stored as paise integers — the exported JSON contains financial records. The user is responsible for its safe handling. No encryption in Phase 1.

### Export as CSV

**Trigger:** User taps "Export as CSV" row.

**Flow:** Same as JSON export but serializes `bucket_entries` only as a human-readable ledger report. Filename: `hundi-export-YYYY-MM-DD.csv`.

**CSV is a report, not a backup** — it is not re-importable. The JSON export is the lossless backup. CSV is designed for spreadsheet (Excel/Sheets) analysis: friendly display labels (not raw stored keys), rupee decimals (not raw paise), and date-only stamps.

**Columns (in order):**

| Column | Description |
|--------|-------------|
| `Date` | `YYYY-MM-DD` (date only — time is noise in a ledger) |
| `Type` | Title-case bucket label: `Income`, `Expense`, `Savings`, `Investment`, `Piggy` |
| `Category/Source` | Display label: income → source name, expense/piggy → category name, investment → type name, savings → blank |
| `Payment Method` | Display label (e.g., "GPay", "Cash") — blank for non-expense types |
| `Description` | `bucket_entries.description` as-is (nullable → empty string) |
| `Amount` | Bare rupee decimal, exactly 2 places, negative for outflows (e.g., `40000.00`, `-450.00`). No ₹ symbol, no grouping comma — parseable by a spreadsheet. |
| `Status` | `Confirmed` or `Pending` |

**What is intentionally omitted:** `id`, `kind`, `amount_paise`, `is_recurring`, `uid`, `transaction_group_id`, `transfer_id` — internal noise not useful in a human ledger. The JSON export carries those fields.

### Import — Two Modes

The IMPORT section surfaces two distinct rows (separate list-item components):

| Row | Label | Icon | Behavior |
|-----|-------|------|----------|
| 1 | Merge (skip duplicates) | `merge` | Non-destructive, idempotent — adds only what is missing |
| 2 | Restore (replace everything) | `restore_page` | Destructive full-replace — wipe + re-insert |

Both modes accept only `.json` files (the lossless backup format). CSV is not importable.

#### Mode 1 — Merge (skip duplicates)

**Trigger:** User taps "Merge (skip duplicates)" row.

**Flow:**
1. Open the platform's file picker — filter to `.json`.
2. Parse the JSON. Validate envelope keys and schema version. If invalid, show error toast/snackbar.
3. **No confirm dialog** — merge is non-destructive; it can only add missing rows, never delete.
4. For the three entry-bearing entities (`bucket_entries`, `piggy_banks`, `recurring_templates`): insert only rows whose `uid` is absent from the data store (skip-by-uid). Re-importing the same file inserts zero rows (idempotent).
5. Singletons (`profile`, `app_settings`): overwrite in place (one row each — wipe + re-insert the backup row).
6. All writes inside a single atomic transaction. On success: toast/snackbar "Backup merged — duplicates skipped." Navigate to `Routes.home`.
7. On error: toast/snackbar with message. Data store untouched if error was pre-write (validation). If mid-write error: the transaction rolls back automatically.

**Merge is idempotent** — re-importing the same backup file always results in zero new rows being added after the first import.

#### Mode 2 — Restore (replace everything)

**Trigger:** User taps "Restore (replace everything)" row.

**Flow:**
1. Open the platform's file picker — filter to `.json`.
2. Parse the JSON. Validate envelope keys and schema version. If invalid, show error toast/snackbar: "Invalid backup file. Please use a Hundi JSON export."
3. Show a confirmation dialog:

```
Confirmation dialog
title: "Replace all data?"
body: "Importing will delete all current records and replace them with this backup.
       This can't be undone. Make sure you export your current data first."
actions: [Cancel]  [Replace]  (danger button)
```

4. On confirm: wipe all entities in FK-safe order (`notification_records` → `bucket_entries` → `recurring_templates` → `piggy_banks` → `app_settings` → `profile`). Write the backup data via the data-access layer (`profile` → `app_settings` → `piggy_banks` → `recurring_templates` → `bucket_entries` → `notification_records`).
5. On success: toast/snackbar "Data restored from backup." Navigate to `Routes.home` (re-bootstrap via a `profileState` re-read).
6. On parse/write error: toast/snackbar with message. Entire wipe+write sequence is inside a single atomic transaction — a mid-write error rolls back, leaving the data store untouched.

**Restore is destructive** — this is why the confirmation dialog uses the danger button style and explicit "can't be undone" copy.

### Persistence targets

| Value | Storage |
|---|---|
| `last_export_date` | Lightweight key-value prefs, key `last_export_date` (ISO string) |
| Exported JSON file | Device storage via the platform's file APIs (temp cache for share, not persisted) |

**Reactive state:**

- Reads: lightweight key-value prefs directly for `last_export_date` (footer display)
- Writes: all entities via full data-access-layer dump+replace on import; lightweight key-value prefs for `last_export_date`

---

## 8. Screen 6 — Settings — About (`u34Ib2`)

### Purpose

Static informational screen. No data-store reads or writes. Shows the app version, brand, legal links, and support actions.

### Layout (from Pencil `u34Ib2`)

```
Settings — About (u34Ib2)
  top-wrap (UJPnM)
    UCeal app-bar ref (rViNq) — "About" title
  content (r0LDb) — vertical, gap: $s5, padding: $s5
    hero (wTuCf) — vertical, gap: $s3, padding: [$s4, 0]
      H2ohSb logo ref (fLJpp) — Hundi logo (large)
      F7fMA H2 ref (X6mZf) — "Hundi" wordmark
      msd0v ref (ZUo0n) — "Personal Finance Manager" tagline, $text-secondary
      QBOvd micro ref (PEg3c) — "Version 1.0.0", $text-secondary
    kriwK success-banner (wAbBB) — "Free, forever · No ads, no subscriptions, no selling your data. Hundi stays free."
    group-LEGAL (UMxIs) — vertical, gap: $s3
      label-wrap (qcma8): "LEGAL" overline
      card (HKzjl) — raised neumorphic
        ACcIQ row: Privacy Policy (privacy_tip icon) — opens external URL
        DqLm2 divider
        ACcIQ row: Terms of Use (description icon) — opens external URL
    group-SUPPORT (vlfIa) — vertical, gap: $s3
      label-wrap (UlcWc): "SUPPORT" overline
      card (CybHC) — raised neumorphic
        ACcIQ row: Rate Hundi (star icon) — opens app-store listing
        DqLm2 divider
        ACcIQ row: Share with a friend (share icon) — opens platform share sheet
    origin-wrap (RkTAp)
      msd0v ref (O7Rrz) — '"Hundi" — named after the medieval Indian bill of exchange, and the temple collection box that inspired the Piggy Bank.' (centered, $text-secondary, fixed-width)
    footer (uIYhX): QBOvd "Made with care in India" (micro, $text-secondary, centered)
```

### Interactions

| Row | Action |
|---|---|
| Privacy Policy | Open external URL `https://hundi.app/privacy` |
| Terms of Use | Open external URL `https://hundi.app/terms` |
| Rate Hundi | Open the app-store listing for this app (deep-link to the store, falling back to its web URL) |
| Share with a friend | Open the platform share sheet with: "Check out Hundi — a free personal finance manager for Android. https://hundi.app" |

**Version number:** Read from the app build metadata at runtime (platform package/version API). Exposed as a reactive value or constant.

**No data-store reads. No reactive state watched.** The About screen is fully static.

---

## 9. Screen 7 — Settings — Manage Recurrings (`MdpFU`)

### Purpose

Central list of all `recurring_templates` rows, grouped by bucket type. The user can view, edit, pause (toggle `is_active`), or delete any recurring template. Editing a template opens the per-tab Edit Recurring form: `se1D6` (Income), `rN4Zb` (Expense), `gbwC9` (Investment), or the existing Piggy Edit screen `ZewoL` (Piggy). Creating a new recurring from here opens the type-picker `n0Ag4e`.

**Reference:** `docs/planning/06-entry-and-confirm-flows.md §7` (Delete Flow) for the `rDio8` delete-confirm dialog.

### Layout (from Pencil `MdpFU`)

```
Settings — Manage Recurrings (MdpFU)
  top-wrap (kpOJY)
    UCeal app-bar ref (m3lY6Y) — "Recurring Items" title, no back arrow shown (← inferred), tI6oV enabled with add icon (add)
  content (rTWxk) — vertical, gap: $s5, padding: $s5
    group-INCOME (Y7EHG1) — vertical, gap: $s3
      label-wrap (P5w24): "INCOME" overline
      card (Gp55X) — raised neumorphic
        W6nDK row: Salary — Gradscaler (payments icon, ₹45,000, "Monthly · 25th") — tappable
    group-EXPENSES (v1QRB) — vertical, gap: $s3
      label-wrap (r02Hbh): "EXPENSES" overline
      card (xJzSE) — raised neumorphic
        W6nDK row: House Rent (home icon, ₹15,000, "Monthly · 5th")
        DqLm2 divider
        W6nDK row: Phone Recharge (sim_card icon, ₹399, "Monthly · 1st")
        DqLm2 divider
        W6nDK row: Electricity (bolt icon, ₹2,400, "Monthly · 18th")
    group-INVESTMENTS (TNocv) — vertical, gap: $s3
      label-wrap (giTZ8): "INVESTMENTS" overline
      card (EDt4G) — raised neumorphic
        W6nDK row: SIP — Index Fund (trending_up icon, ₹10,000, "Monthly · 3rd")
        DqLm2 divider
        W6nDK row: SIP — SmallCase (savings icon, ₹5,000, "Monthly · 7th")
    group-PIGGY BANKS (fuopY) — vertical, gap: $s3
      label-wrap (NqpEk): "PIGGY BANKS" overline
      card (edcgO) — raised neumorphic
        W6nDK row: Trip to Japan (savings icon, ₹5,000, "Direct cut · with salary")
        DqLm2 divider
        W6nDK row: Emergency Fund (savings icon, ₹2,500, "Monthly · 5th")
```

**App-bar action:** The `tI6oV` icon on the `UCeal` app-bar is enabled with `icon: add`. Tapping it opens `n0Ag4e` — the New Recurring type-picker bottom sheet (header: "New recurring" / "Pick what repeats"). The sheet has 4 rows (Income / Expense / Investment / Piggy Bank), each routing to that tab's Add form pre-loaded in recurring mode (the "Mark as recurring" toggle enabled). This is the central creation path; the per-tab in-context path (the toggle on the Add form itself) remains the primary creation point.

**Active/paused status display:** List rows show the recurring's live `is_active` state. Active rows render normally (schedule line as `$text-secondary`, icon and amount at full opacity). Paused rows render the schedule line as `"Paused · Monthly · Nth"` in amber (`$warning` token), with the leading icon and trailing amount at reduced opacity (`$text-disabled`). Paused state is set via the Active toggle on the Edit Recurring form — not via a separate row action.

### Row data mapping

Each `W6nDK` row in Manage Recurrings maps to one `recurring_templates` row:

| Row field | Maps to |
|---|---|
| Main label (title) | `recurring_templates.description` |
| Sub-label (schedule) | Computed: `"Monthly · {scheduled_day}th"` or `"Direct cut · with salary"` (for piggy `trigger_type = after_income_split`) |
| Trailing value | `recurring_templates.default_amount_paise / 100` formatted with currency symbol |
| Leading icon | Per `bucket_type`: `payments` (income), `home`/`receipt_long` (expense), `trending_up` (investment), `savings` (piggy) |

### Interactions

**Row tap:** Opens the per-tab Edit Recurring form. Navigation:

| `bucket_type` | Pencil frame | Route constant | Notes |
|---|---|---|---|
| `income` | `se1D6` | `Routes.incomeEditRecurring` | Full spec in `07-income.md §15` |
| `expense` | `rN4Zb` | `Routes.expenseEditRecurring` | Full spec in `08-expense.md §15` |
| `investment` | `gbwC9` | `Routes.investmentEditRecurring` | Full spec in `10-investment.md §13` |
| `piggy` | `ZewoL` | `Routes.piggyEdit` | Reuses existing Piggy Edit screen — no new frame needed |

Each edit form receives the `recurring_template_id` as a route parameter and pre-fills from the matching `recurring_templates` row.

**Long-press or swipe-to-delete (Phase 1 simplification):** Show a context action or the `rDio8` delete-confirm dialog. On confirm: delete the recurring template by id. No cascade — deletion of the template does NOT delete already-confirmed or pending entries spawned from it. Only future pending entries will no longer be created.

**Pause / Resume (toggle `is_active`):** Controlled via the **Active toggle** on the Edit Recurring form (not a swipe or overflow action on the list row). The user taps a row → opens the Edit Recurring form → flips the Active toggle → saves through `Q9IXaB` confirm popup → set-active(id, isActive: false/true) on the template. The list row reflects the new state immediately via the recurring-templates reactive value.

**Empty state:** If a group has no templates (e.g., user never set up any SIPs), hide that group entirely. If ALL groups are empty, show a centered empty-state illustration with copy: "No recurring items yet. Set them up in the Income, Expenses, or Investments tab."

### Reactive state

- Reads: `recurringTemplatesState` — a reactive list value over the recurring-templates entity (re-emits whenever templates change), grouped by `bucket_type` in the UI layer.

**Persistence target:** `recurring_templates` entity (local data store). Writes via delete-template or set-active operations.

---

## 9.1 Recurring-Management Architecture Decision

This section is the source of truth for how the recurring-management subsystem is structured across tabs.

### Core model

A recurring item = one `recurring_templates` row. Two operations exist: **CREATE** (add a new template) and **MANAGE** (edit / pause / delete an existing template).

### Architecture decisions (LOCKED)

**1. Editing is per-tab.** Each bucket's Edit Recurring form (`se1D6` Income, `rN4Zb` Expense, `gbwC9` Investment) is a clone of that tab's Add form, showing the bucket-appropriate fields:
- Income: income-source chips, default-amount field labeled "Default amount added each month", REPEATS ON, Active toggle, NOTE, Delete recurring button.
- Expense: category selector, paid-with selector, REPEATS ON, Active toggle, Delete recurring button.
- Investment: buy-type selector (SIP framing), REPEATS ON, Active toggle ("pause future SIPs"), Delete recurring button.
- Piggy auto-contribution: edited in the existing Piggy Edit screen `ZewoL` — no new form.

**2. Creation is dual-path.**
- *In-context:* The "Mark as recurring" toggle on each tab's Add form — creates a template when the entry is confirmed.
- *Central:* The "+" app-bar button on `MdpFU` → opens `n0Ag4e` type-picker → routes to the relevant tab's Add form in recurring mode. This is the entry point for users who want to set up a recurring without going through the individual tab.

**3. Edit-save uses a shared confirm popup.** Every Edit Recurring form routes through `Q9IXaB` on save:
- Title: "Update this recurring?"
- Body: "Your changes apply from the next occurrence. Already-confirmed entries stay unchanged."
- Buttons: Cancel / Update

**4. Active/paused status** is set via the Active toggle on the Edit Recurring form (writes `is_active` on the `recurring_templates` row). The list in `MdpFU` surfaces paused items with amber "Paused · Monthly · Nth" schedule text and reduced-opacity icon/amount.

**5. Edit Recurring forms operate on `recurring_templates` rows only** — they never read or write `bucket_entries`. "REPEATS ON" maps to `scheduled_day`; the Active toggle maps to `is_active`.

**6. Delete recurring** uses the existing `rDio8` delete-confirm dialog (no new frame). The "Delete recurring" button on each Edit Recurring form triggers `rDio8`. On confirm: delete the recurring template by id. Cascade rule: already-confirmed entries from this template are NOT deleted — only future pending entries are stopped.

---

## 9.2 Screen — Income Edit Recurring (`se1D6`)

**Entry point:** Row tap on an income recurring row in `MdpFU`. Route: `Routes.incomeEditRecurring` with `recurring_template_id`.

**Pencil frame:** `se1D6` — designed as a clone of Add Income (`dADrZ`) with the following adaptations:
- App bar: "Edit recurring" title + Save action button (disabled until a field changes)
- AMOUNT field helper text: "Default amount added each month" (not "Amount of income")
- Income-source chips (same as Add Income)
- REPEATS ON row: "Monthly · 25th" (reads `scheduled_day` from the template)
- Active toggle: "Active" — maps to `is_active`; flipping to off = paused
- NOTE field (optional)
- "Delete recurring" danger button at bottom of form (triggers `rDio8`)

**Data source:** `recurring_templates` row where `id = recurring_template_id` AND `bucket_type = 'income'`.

**On Save:** Show `Q9IXaB` confirm popup → on confirm: update the template by id → pop back to `MdpFU`.

**Full spec cross-reference:** `docs/planning/07-income.md §13`.

---

## 9.3 Screen — Expense Edit Recurring (`rN4Zb`)

**Entry point:** Row tap on an expense recurring row in `MdpFU`. Route: `Routes.expenseEditRecurring` with `recurring_template_id`.

**Pencil frame:** `rN4Zb` — designed as a clone of Add Expense (`wcHGn`) with the following adaptations:
- App bar: "Edit recurring" title + Save action button
- Category selector (pre-populated from template's `expense_category`)
- Payment-method (paid-with) selector (pre-populated from template's `payment_method`)
- REPEATS ON row: reads `scheduled_day`
- Active toggle: maps to `is_active`
- "Delete recurring" danger button (triggers `rDio8`)

**Data source:** `recurring_templates` row where `bucket_type = 'expense'`.

**On Save:** Show `Q9IXaB` → on confirm: update the template by id → pop to `MdpFU`.

**Full spec cross-reference:** `docs/planning/08-expense.md §14`.

---

## 9.4 Screen — Investment Edit Recurring (`gbwC9`)

**Entry point:** Row tap on an investment recurring row in `MdpFU`. Route: `Routes.investmentEditRecurring` with `recurring_template_id`.

**Pencil frame:** `gbwC9` — designed as a clone of Add Buy (`l84MUT`) with the following adaptations:
- App bar: "Edit recurring" title + Save action button
- Buy-type selector (pre-populated from template's `investment_type`)
- REPEATS ON row: reads `scheduled_day`
- Active toggle: labeled "Pause future SIPs" (semantics clarify that pausing stops future confirmations, not the underlying investment)
- "Delete recurring" danger button (triggers `rDio8`)

**Data source:** `recurring_templates` row where `bucket_type = 'investment'`.

**On Save:** Show `Q9IXaB` → on confirm: update the template by id → pop to `MdpFU`.

**Full spec cross-reference:** `docs/planning/10-investment.md §12`.

---

## 9.5 Shared — Edit-Recurring Confirm Popup (`Q9IXaB`)

**Trigger:** "Save" button on any of `se1D6`, `rN4Zb`, `gbwC9`.

**Pencil frame:** `Q9IXaB` — non-destructive confirmation dialog.

| Element | Value |
|---|---|
| Title | "Update this recurring?" |
| Body | "Your changes apply from the next occurrence. Already-confirmed entries stay unchanged." |
| Primary button | "Update" — executes the update-template-by-id operation |
| Secondary button | "Cancel" — dismisses popup, returns to edit form with changes preserved |

This popup is shared across all three Edit Recurring forms. It is a non-destructive action (unlike `rDio8` which is a destructive delete dialog).

---

## 9.6 Screen — New Recurring Type Picker (`n0Ag4e`)

**Entry point:** "+" app-bar button on `MdpFU`.

**Pencil frame:** `n0Ag4e` — bottom sheet.

| Element | Value |
|---|---|
| Header title | "New recurring" |
| Header subtitle | "Pick what repeats" |
| Row 1 | Income — routes to Income Add form (`dADrZ`) in recurring mode |
| Row 2 | Expense — routes to Expense Add form (`wcHGn`) in recurring mode |
| Row 3 | Investment — routes to Investment Add form (`l84MUT`) in recurring mode |
| Row 4 | Piggy Bank — routes to Piggy Edit screen (`ZewoL`) |

"Recurring mode" means the Add form is opened with the "Mark as recurring" toggle pre-enabled. The user fills in the form and confirms — the template is created on confirmation, same as the in-context creation path.

---

## 10. Screen 8 — Settings — Currency (`uSPWu`)

### Purpose

Lets the user change the currency symbol displayed app-wide. This is a **display-only preference** — amounts in the data store remain as integer paise (Indian Rupees by default). Changing the currency changes only the symbol shown next to amounts; it does NOT convert the stored values.

**Key rule:** The Currency setting affects the display symbol only. All amounts in `bucket_entries`, `piggy_banks`, and `recurring_templates` remain in paise. The `profile.currency_code` field (ISO 4217) and the lightweight key-value pref `currency_code` store the selected code. Display formatting reads `currencyState` to prepend the correct symbol.

### Layout (from Pencil `uSPWu`)

```
Settings — Currency (uSPWu)
  top-wrap (yzptV)
    UCeal app-bar ref (TEFM6) — "Currency" title
  content (rSuzm) — vertical, gap: $s5, padding: $s5
    K1n91 info-banner (RKAdG) — "Display symbol only · Hundi changes the currency symbol shown across the app. Your amounts are not converted."
    currency-card (WfEom) — raised neumorphic, $bg-elevated, $r-md
      W6nDK row: INR — Indian Rupee (currency_rupee icon, IV3YT selected-radio — WWTul)
      DqLm2 divider
      W6nDK row: USD — US Dollar (attach_money icon, L23G2u unselected-radio — m2VtH)
      DqLm2 divider
      W6nDK row: EUR — Euro (euro icon, L23G2u unselected-radio — rZt8J)
      DqLm2 divider
      W6nDK row: GBP — British Pound (currency_pound icon, L23G2u unselected-radio — LuoTI)
      DqLm2 divider
      W6nDK row: JPY — Japanese Yen (currency_yen icon, L23G2u unselected-radio — vTSXB)
      DqLm2 divider
      W6nDK row: AED — UAE Dirham (currency_exchange icon, L23G2u unselected-radio — W2O8n)
```

### Currency options

| Code | Name | Symbol | Icon |
|---|---|---|---|
| INR | Indian Rupee | ₹ | `currency_rupee` |
| USD | US Dollar | $ | `attach_money` |
| EUR | Euro | € | `euro` |
| GBP | British Pound | £ | `currency_pound` |
| JPY | Japanese Yen | ¥ | `currency_yen` |
| AED | UAE Dirham | د.إ | `currency_exchange` |

### Interaction

**Selection:** Radio button single-select. Tapping any row immediately selects it (the radio ref switches from `L23G2u` unselected to `IV3YT` selected). No Save button needed — selection is auto-saved.

**On selection change:**

```
prefs.set("currency_code", selectedCode)   // lightweight key-value prefs

// If profile.currency_code should also be updated (for JSON export consistency):
updateProfile(
  currencyCode = selectedCode,
  updatedAt    = now(),
)

// currencyState re-emits → all amount-displaying components re-render with new symbol.
```

### Currency propagation

`currencyState` is a reactive value that reads the lightweight key-value pref `currency_code` and returns a currency-config object with:

```
CurrencyConfig:
  code:         text   // 'INR', 'USD', etc.
  symbol:       text   // '₹', '$', etc.
  symbolBefore: boolean  // true for most currencies
```

All amount-formatting helpers read `currencyState`. A locale-aware number-formatting utility handles the locale-specific formatting. Every amount component observes `currencyState`, so they all re-render when the currency changes.

### Persistence targets

| Value | Storage | Reason |
|---|---|---|
| Currency code selection | Lightweight key-value prefs, key `currency_code` (primary) | Fast read on every format call — avoids a data-store query for a display-only preference |
| `profile.currency_code` | `profile` entity (local data store) | Included in JSON export for portability — so restoring a backup restores the currency preference |

**Reactive state:**

- Reads: `currencyState` (derives from the lightweight key-value prefs)
- Writes: lightweight key-value prefs directly + profile-update for the `currency_code` field

---

## 11. Settings Navigation Integration

### Route constants (add to the navigation/routing layer's route registry)

```
Routes:
  // ... existing routes ...
  settings              = '/settings'
  settingsProfile       = '/settings/profile'
  settingsIncomeSplit   = '/settings/income-split'
  settingsNotifications = '/settings/notifications'
  settingsImportExport  = '/settings/import-export'
  settingsAbout         = '/settings/about'
  settingsRecurrings    = '/settings/recurrings'
  settingsCurrency      = '/settings/currency'
```

**Note on Income Split route sharing:** `Routes.settingsIncomeSplit` and `Routes.incomeEditSplit` (from `07-income.md`) BOTH push the same income-split screen component. The route tree should register them as aliases pointing to the same screen.

### Settings entry points in the app

Settings icon (gear/settings icon) appears on:
- Income screen app bar (mfqOl → settings icon → `Routes.settings`)
- Home screen app bar (same pattern)

Tapping always pushes `Routes.settings` (the Main screen). Deep-link directly to sub-screens is not needed in Phase 1.

---

## 12. State & Module Map

### Settings feature module

The Settings feature owns its screens, feature-local reactive state, and feature-specific components. Conceptual organization (mirror in your stack's idioms; module/folder names are conceptual):

```
features/settings/
├── screens/
│   ├── settings           # Main (kHapz) — navigation hub
│   ├── profile            # Profile editor (wbFbo)
│   ├── income-split       # Income Split editor (GlC82) — shared with Income tab
│   ├── notifications      # Notifications (Fybxj)
│   ├── import-export      # Import & Export (h5DCSF)
│   ├── about              # About (u34Ib2)
│   ├── manage-recurrings  # Manage Recurrings (MdpFU)
│   └── currency           # Currency (uSPWu)
├── state/
│   ├── settings-state     # currencyState, quietHoursState, notifPrefsState
│   └── recurrings-state   # recurringTemplatesState (grouped by bucket_type)
└── components/
    ├── profile-summary-card    # Profile card on Main — avatar initials + name + meta
    ├── hundi-list-tile-switch  # W6nDK row with a switch as the trailing element
    ├── settings-section-card   # Raised neumorphic section card wrapper
    └── recurring-template-row  # W6nDK row populated from a recurring-template row
```

### App-wide (core/shared) state additions

State used by 2+ features lives in the shared/core layer, not inside the Settings feature.

| Reactive value | Conceptual location | What it provides |
|---|---|---|
| `currencyState` | shared/core | `CurrencyConfig` (code + symbol) from the lightweight key-value prefs |
| `notifPreferencesState` | shared/core | A notification-preferences model (all 6 boolean toggles + threshold amount) derived from `appSettingsState` — all values live in `app_settings` (data store) |
| `quietHoursState` | shared/core | Derived from `appSettingsState` — returns start/end time strings or null |
| `recurringTemplatesState` | settings feature state | A reactive map value: all active templates grouped by `bucket_type` |
| `appVersionState` | shared/core | An async reactive value reading the version from the app build metadata |

**Note on `currencyState` scope:** This reactive value is app-wide (not scoped to Settings). Every screen that formats amounts reads it. It lives in the shared/core layer, not the Settings feature module.

---

## 13. Shared Component: Income Split Screen

The income-split screen component (conceptually `settings/screens/income-split`) is navigated to from two places:

1. Settings Main → Income Split row → `Routes.settingsIncomeSplit`
2. Income tab → "Edit split" action → `Routes.incomeEditSplit`

Both routes push the same screen. The screen title can be parameterized via a screen/route argument if the title needs to differ ("Income Split" vs. "Edit split"), but the behavior is identical.

**This removes the duplication described in `07-income.md §7`** — the Income tab no longer needs its own separate Edit-Split screen. The Income tab's split card "Edit split" button simply pushes `Routes.settingsIncomeSplit`.

---

## 14. Validation & Edge Cases

### Profile Edit

| Rule | Behavior |
|---|---|
| Name cannot be empty | Save button disabled; inline error under Name field |
| Age must be a positive integer if provided | "Age must be a number between 1 and 100." If blank, save as null |
| Work profile must be one of the preset values | Dropdown enforces this — no free text |
| No unsaved change guard on dropdowns | Only the text fields trigger the "Discard changes?" dialog — dropdown selections apply immediately to the local form state, not the data store, until Save |

### Income Split

See `docs/planning/06-entry-and-confirm-flows.md §14` for the `expenses_pct + investments_pct + savings_pct = 100` rule.

### Notifications — Quiet Hours

| Rule | Behavior |
|---|---|
| Start time must be a valid HH:MM | The time picker enforces valid time input — no free text entry |
| End time must be a valid HH:MM | Same |
| Start == End | Allow (effectively means "always quiet" — user's choice). No error. |
| End < Start (e.g., 22:00–07:00 crosses midnight) | Allowed — the notification scheduler service interprets this as a cross-midnight window |
| Quiet hours toggled off → data store | Set `app_settings.quiet_hours_start = null` + `quiet_hours_end = null` |

### Currency

| Rule | Behavior |
|---|---|
| Only one currency can be selected at a time | Radio group enforces single selection |
| Changing currency does NOT convert existing paise values | Informational banner on the screen makes this explicit. No conversion logic needed. |

### Import & Export

| Rule | Behavior |
|---|---|
| JSON import schema version mismatch | Show error toast/snackbar: "This backup is from a different version of Hundi and can't be imported." Do not wipe data. |
| Import file is invalid JSON | Parse error → toast/snackbar: "Invalid file. Please select a Hundi JSON export." |
| Merge re-imports same file | Zero rows inserted — `uid` skip logic is idempotent. Success toast/snackbar still shown: "Backup merged — duplicates skipped." |
| Export fails (storage permission denied) | Toast/snackbar: "Export failed — please grant storage permission in your device settings." |
| No templates in a group (Manage Recurrings) | Hide the entire group (label + card). If all groups empty, show empty-state. |

### Manage Recurrings — Delete

Deleting a `recurring_templates` row removes ONLY the template. Any `bucket_entries` rows that were already spawned from it (confirmed or pending) remain untouched. Future pending entries will no longer be auto-created. This is intentional — confirmed historical entries are immutable records. See `docs/planning/06-entry-and-confirm-flows.md §7.3` (No cascade delete rule).

---

## 15. Open Questions

### OQ-1: Income Split route alias

**Question:** Should `Routes.incomeEditSplit` (used in the Income tab) be removed as a separate constant in favor of `Routes.settingsIncomeSplit`? Or should both exist as separate constants pointing to the same screen?

**Recommendation:** Alias both to the same screen. Whether they share a route constant or are separate constants pointing to the same screen is a readability preference — two constants with the same destination screen is harmless and makes the Income tab's navigation intent clearer.

### OQ-2: Manage Recurrings — Edit flow routing

**Question:** When the user taps a recurring template row in Manage Recurrings, which screen do they land on? The per-tab full Add/Edit form (pre-filled from the template), or a Settings-specific "Edit Template" screen?

**Recommendation:** Route to the per-tab full form (e.g., `Routes.expenseEditRecurring`). This avoids building a parallel Settings-specific edit screen. The tab form should accept an optional `recurringTemplateId` parameter that pre-fills all fields from the template row.

**Blocker:** The route registry does not yet have `Routes.expenseEditRecurring` or `Routes.investmentEditRecurring`. These must be added when the Expense and Investment tab planning docs are finalized.

### OQ-3: Manage Recurrings — Add recurring entry point

**Question:** The `UCeal` app-bar in `MdpFU` has a visible "+" (add) icon button. Tapping it needs to route somewhere. A bucket-type selection bottom sheet is proposed above (§9) — but this may feel redundant since the user can add recurring entries from within each tab's FAB flow.

**Recommendation:** Show a bottom sheet with four options (Income recurring / Expense recurring / Investment recurring / Piggy Bank contribution). Each option pushes the relevant tab's Add form with `isRecurring: true` pre-selected. If this is too complex for Phase 1, remove the "+" icon from the app bar and let users only add recurring entries from their respective tab screens.

**Decision needed from user before implementing.**

### OQ-4: Notification preferences — participation in JSON export — RESOLVED

**Resolution:** Notification toggles, the expense-alert threshold, and quiet hours are all fields on the `app_settings` entity (added in the v3 migration — see `docs/planning/02-data-model.md §Migration Plan §v3`). `app_settings` is included in the JSON export (§7 Export sequence step 2). Restore imports the row back via the data-access layer. No `"preferences"` sidecar key or lightweight-prefs round-trip is needed.

### OQ-5: Currency — paise are always INR-denominated

**Question:** Since all stored amounts are in Indian Rupees paise (₹1 = 100 paise), does changing the currency setting to USD mean the user is telling Hundi "I think of my amounts as USD"? Or is it a pure cosmetic symbol swap?

**Current design decision:** Pure cosmetic symbol swap. The banner on the Currency screen ("Your amounts are not converted") makes this explicit. A user who sets USD is saying "show me the dollar sign" but their entries are still rupee-denominated values. This is a deliberate Phase 1 simplification.

**If the user changes the product intent** (e.g., to support real multi-currency tracking), the schema would need a `currency_code` field per `bucket_entries` row and a conversion-rate table. That is Phase 2+ scope.

---

## Related Docs

| Document | What it covers relative to this doc |
|---|---|
| [`docs/planning/06-entry-and-confirm-flows.md`](06-entry-and-confirm-flows.md) | Generic form anatomy (`§3`), Edit flow (`§6`), Delete flow (`§7`), shared kit components (`§11`), data-store write patterns (`§12`), reactive-state chain (`§13`), validation catalog (`§14`) |
| [`docs/planning/07-income.md`](07-income.md) | Income Split screen (§7, `Grbzm`) — same component as Settings → Income Split (`GlC82`); Edit amount re-split behavior; app-settings upsert write sequence |
| [`docs/planning/08-expense.md`](08-expense.md) | Recurring expense templates — the edit/delete flows for expense entries in Manage Recurrings reference this doc's recurring mechanics |
| [`docs/planning/02-data-model.md`](02-data-model.md) | `profile` entity schema (`§1`), `app_settings` entity schema (`§2`), `recurring_templates` entity schema — all Settings persistence targets live here |
| [`docs/planning/03-onboarding-flow.md`](03-onboarding-flow.md) | Profile fields origin — Step 2 (Name, Age, Work Profile, How Heard) are the same fields Settings → Profile edits |
| [`docs/planning/01-phase1-architecture.md`](01-phase1-architecture.md) | Route graph (`§1`), Settings placement inside shell, route-constants registry |
| [`docs/planning/10-investment.md`](10-investment.md) | SIP/recurring investment templates — Investment Edit Recurring `gbwC9` full spec lives in §13 of that doc |
| [`docs/planning/13-notifications.md`](13-notifications.md) | Full notification architecture — Settings → Notifications (§6) stores preferences; the notification scheduler service reads them |
| [`docs/overview.md`](../overview.md) | Data strategy (`§Data Strategy`) — import/export rationale; Monetization — "free forever" message in About screen; Notification types table |
| [`docs/tech-overview.md`](../tech-overview.md) | Tech stack — lightweight key-value prefs, platform file APIs, app build metadata, locale-aware currency formatting |

---

*Created: 2026-05-31*
