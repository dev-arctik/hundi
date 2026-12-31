<!-- docs/build-tracker.md -->
<!-- Whole-app build state + flaw tracker for the Hundi React Native codebase. -->
<!-- Primary readers: AI coding sessions + the developer. -->
<!-- Keep this a BUILD STATE + FLAW doc — do NOT re-spec features here. -->
<!-- Source specs live in docs/planning/; architecture in docs/tech-overview.md. -->
<!-- No version bumps or changelogs — git history is the audit trail. -->

---

**Type:** Implementation Guide
**Status:** Living — update in place each session
**Last updated:** 2026-09-29
**Codebase root:** `hundi-reactnative/`

---

## §0 — RESUME HERE

**Active app path:** `hundi-reactnative/src/` · Expo SDK 56 · React Native 0.85 · Android-first
**Stack one-liner:** Expo Router (file-based nav) + Drizzle ORM + expo-sqlite (offline SQLite) + Zustand (state not yet needed — plain React state still) + Reanimated 4

**Feature areas:** Onboarding → Home → Income → Spend/Expense → Savings → Investment → Piggy Bank (feature-complete, entry unwired) → Categories & Tags (hub + Manage List + Add + Edit + delete/archive built — ONE parametrized template for all 5 taxonomies; removal = ARCHIVE-not-reassign, `VMIhJ` superseded) → Settings (Main + Profile + Currency + Manage Recurrings + Categories + Notifications + Import/Export + About built; gear + bell wired on all 5 tabs) → Notifications (settings screen + local scheduler + Notification Center `iydGo` built; bell wired; persisted notification-log ✅ built — migration `0011` `notifications` table, real Dismiss/EARLIER history, F-29 closed)

**Overall build state:** **All 4 main money buckets + Piggy Bank are functionally complete.** Onboarding ✅ complete. Home ✅ 4/4 states + real ConfirmModal popups on ACTION-NEEDED rows (the interim `Alert.alert` is gone) + tappable recent-activity rows. Income ✅ ~13/13 designed screens built (add, detail, edit, early confirm, confirm popup, edit-split). Spend ✅ all core views built (empty + filled + add + detail + edit + transfer + redistribute; piggy rings section). Savings ✅ add withdrawal, detail, edit, transfer built. Investment ✅ add buy, detail, edit, transfer, SIP confirm built. Piggy ✅ 15/15 designed screens built + fully wired (Spend `ExpensePiggySection` entry, Home chip, Income FAB) + `after_income_split` contributions spawn as PENDING action-required on salary confirm (user confirms/denies — Core Rule #1) (F-01/F-03/F-05/F-08/F-11 all ✅). Categories & Tags ✅ hub + Manage List (`wld9g`) + Add (`mxwxE`) + Edit (`o1fD9E`) + delete/archive built as ONE parametrized template for all 5 taxonomies; removal = ARCHIVE-not-reassign (used → archive, unused → delete; `VMIhJ` reassign superseded). Settings ✅ all leaf screens built (Main `kHapz`, Profile `wbFbo`, Currency `uSPWu`, Manage Recurrings `MdpFU`, Categories & Tags, Notifications `Fybxj`, Import/Export `h5DCSF`, About `u34Ib2`); Income Split reuses `/edit-split`; gear + bell wired on all 5 tabs (F-09 closed); NO more "Soon" rows. Notifications ✅ settings screen + local scheduler + Notification Center + persisted log (migration `0011`, F-29 closed); remaining gaps are tap-to-deep-link (F-30), permission-denied toggles (F-31), budget-alert channel/quiet-hours (F-32), and reminders firing for early-skipped cycles (F-39). Manage Recurrings ✅ built (list + parametrized income/expense/investment editor + picker + confirm; piggy recurrings edited via `/piggy/[id]/edit`, so `rCEW6` is designed-but-intentionally-uncoded).

**2026-07 polish pass (commits `f276077`, `9dfb943`, `aa2b7ba`):** entry LIST ROWS unified across all 5 surfaces via `src/util/entryRow.ts` + `useEntryRowLookup` + `useSplitIncomeByGroup` (real DB category icons, `category · paid-with · date` element-wrapping meta via `ListItem.supportingParts`, split-share rows read "Income split (For X) · Auto-split · N% · date" with the group's REAL historical percent); all money inputs live-group Indian commas (`groupIndianDigits`, shared `parseRupeesText` in `util/money.ts`); confirm popups reworked (no title row, h2 name + dot-joined meta, h2 amount digits via `TextField.inputTextStyle`, muted Skip, honest copy — "RECURRING INCOME", "Repeats monthly · Nth", piggy trigger labels); UPCOMING Skip is a real early-skip (`skipUpcomingRecurringEarly`); **confirms are dated TODAY** with `occurrence_date` (migration `0012`) pinning the cycle; overlay cards lost their neumorphic glow (scrim provides separation); BottomSheet pan is direction-gated so horizontal scrollables inside work.

**2026-09 on-device test pass (debug 1.0.2 on a Redmi Note 10 Pro; commits `0ef8e84`…`a4c50dc`):** negative balances render signed + red everywhere (`BucketSummaryCard` owns sign/colour — F-50); every recurring + entry write requires a category, legacy uncategorised templates are asked ONCE in the confirm popup and back-filled (F-51); required-pill forms explain an invalid tap instead of silently disabling the CTA, and Spend add warns over balance (F-52); Home hero + Daily Budget follow the balance sign (F-53); early confirm/skip deletes are scoped to their cycle (F-54). Open from this pass: F-57…F-62. F-55 (piggy transfers out of an empty/negative Expense) was fixed in 2026-12: Top Up and contribution confirms block like `TransferScreen`, with a repo-side guard. F-56 (Fabric `addViewAt` crash on going back) was fixed in 2026-12: press-feedback wrappers are `collapsable={false}` so a press never reparents native views mid-pop.

**2026-12 Batch B (piggy + money correctness, commits `583bd8a`…`328cd49`):** piggy screens show real pending rows (F-06); goal-reached piggies stop spawning (F-66); no duplicate pending when a recurring entry is logged on its due day (F-67) or its day changes (F-59); a deleted template's pendings are KEPT (F-57, user decision); trigger switches ask before skipping (F-58); confirm popups show category + saved payment (F-60); money is exact to the paisa everywhere — 2-decimal input and display (F-61, user decision); negative stats signed (F-70); transfer edit links and the empty redistribute screen are guarded (F-69, F-62).

**2026-12 Batch C (notifications + GitHub #5, commits `5a0e736`…`788f24d`):** category can no longer be cleared on any update path (GitHub #5b; legacy uncategorized rows predate F-51 and age out); the month-end "You saved ₹X" box shows on Home too and "Keep in Expense" dismisses it everywhere for the cycle (#5c), and the OS nudge honours that (F-71); reminder taps deep-link, including cold start (F-30); toggles stay OFF without permission (F-31); the budget alert uses its channel and quiet hours (F-32); day 29–31 nudges land the day before payday (F-38); skipped/confirmed cycles get no push (F-39); threshold > ₹0 (F-33); no same-time quiet hours (F-34); dated reminders roll forward daily (F-35); signed over-budget card (F-72); reconciles serialized so nothing double-posts (F-73); migration 0014 removes old F-67 duplicate pendings. Open: permission revoked later (F-31 follow-up); dated triggers can be up to ~1 h late (inexact alarms); editing a template's amount/description doesn't reschedule its notification text.

**2026-12 Batch D (onboarding, Home, copy, commits `dae011e`…`61073e2`):** stepper labels fit (F-75); Home's day-1 empty state shows the pending salary (F-76); the intro receipt is formatted and the transfer-block copy is neutral (F-77); the block reason shows once, the Withdraw error is fixed, and the TOP CATEGORY caption no longer truncates (F-78). The salary digit cap was already covered by F-61 (F-74). Not reproduced: Split "Back under the gesture bar" (needs the original device). Noticed, not fixed: `STEPS` duplicated across 6 onboarding files; intro slides 2–3 hand-type "₹ 5,500"-style amounts (design-styled).

**2026-12 notification follow-ups (commits `60eead7`…`411d75f`):** permission re-checked on foreground with an honest settings screen (F-79); template, currency and piggy changes refresh reminders (F-80, F-82, F-81); a budget alert isn't lost while permission is denied (F-83). **Parked for the user (both since decided: F-85, F-84):** (1) what redeeming or deleting a piggy should do to its recurring template (today it stays active, lists in Manage Recurrings, and a deleted piggy's row opens a blank edit screen); (2) whether onboarding should ask for notification permission (Android 13+ schedules nothing until the notification settings screen is opened).

**2026-12 Batch E (hygiene + user decisions, commits `8034d16`…`e49306b`):** token, button and type-scale fixes (F-40, F-41, F-43), shared `useModalEntrance` / `DetailRow` / onboarding-steps (F-42, F-18, F-86), the first-Home permission prompt (F-84), piggy delete removes its recurring plus an orphan cleanup (F-85), the splash defers to the gate (F-16), dead code deleted (F-12, F-21, F-87), and lint 19/15 → 0/0. The piggy-template and permission questions parked earlier are now decided (see F-84, F-85).

**2026-12 distribution (commits `a9b6990`…`cc14296`):** release APKs are signed with the user's own upload key (F-91), installed copies check GitHub Releases for updates (F-92), and the app is at 1.0.3 / versionCode 4, ready for the v1.0.3 GitHub Release (not yet published). **Parked for the user (QA pass 2):** F-88 a cold-start tap on Android's *collapsed* notification group opens Home, because Android passes no response (tapping the reminder itself works cold and warm), with options accept-and-document / patch expo-notifications grouping / post fewer reminders; F-89 an income template on the salary day gets no own reminder, because nothing marks which template is the salary, with options category marker / explicit salary flag (migration) / drop the salary-day block; F-90 a dev-only expo-router "state update before mount" LogBox from its own NavigationContainer linking, not reproducible, upstream.

**2026-12 v1.0.4 (commits `4a02b20`…`734c0c3`, released and confirmed updating in place on a real phone):** salary flag (F-89), the banner remembering a found update (F-92b), `scripts/release.sh` with arm64-only 55 MB APKs (F-93), and Download-link hardening (F-94). F-88 and F-90 were closed as documented-only (user decision). The version is 1.0.4 / versionCode 5. `scripts/release.sh --dry-run` passed: signer `72e08178…e51846`, arm64-v8a only, 55 MB.

**2026-12 v1.0.5 (commits `c8d14f2`…`1d9f4b6`, released):** the salary flag is restored when importing pre-1.0.4 backups (F-95), and Download links get a strict parsed validator (F-96). The version is 1.0.5 / versionCode 6.

**2026-12 v1.0.6 — in-app update (F-97):** Hundi downloads a new release itself and opens Android's install screen, instead of sending the user to the browser. The notice lives in the Notification Center with a bell badge, not on Home. 1.0.6 itself is still installed through the browser; in-app updating works from the release after it. The version is 1.0.6 / versionCode 7.

**2026-12 v1.0.7:** the salary cycle runs until the next salary is confirmed (F-98), and 179 searchable icons (F-99). The version is 1.0.7 / versionCode 8. It is the first release that installed apps (1.0.6) can download inside Hundi.

**9 things every agent must know before touching anything:**

1. **All reactive state goes through Drizzle `useLiveQuery`** — never call repo fns directly from render. Writes re-emit all live queries automatically (Drizzle change listener in `src/db/client.ts`).
2. **Money is always integer paise** — ₹1 = 100 paise. `formatRupees()` / `formatCompactRupees()` in `src/util/money.ts` do the display conversion. Never store or compute in rupees.
3. **Every confirmation requires explicit user action** (Core Rule #1). Nothing auto-posts. Income confirm → atomic 4-entry split (Core Rule #2). EVERY confirm surface uses the shared `ConfirmModal` (Income/Spend/Invest tabs, Home's type-switched pending popups, `PiggyContributionModal`) — no `Alert.alert` placeholders remain.
4. **Transfers and leftover-redistribute are BLOCKED when the source is ≤ 0 or amount > source balance** (product decision locked 2026-06-10; reaffirmed 2026-09-29 — see rule 9). `TransferScreen.tsx:73–76` disables the CTA when `sourceBalance <= 0` or `amountPaise > sourceBalance`. Spends, withdrawals, and buys still WARN-but-allow going negative (recording reality).
5. **Categories are seed-data-backed DB rows, not code constants.** The `categories` table (migration `0004`, `src/db/schema.ts:192`) stores all 5 taxonomies (`income`, `expense`, `payment_method`, `spend_reason`, `investment_type`). Seeds live in `src/db/migrate.ts:34–55`. `getCategories(taxonomy)` and `insertCategory(...)` are in `repository.ts:1450+`. The old kv-prefs pattern is superseded.
6. **Confirms are dated TODAY; `occurrence_date` pins the cycle** (product decision 2026-07, migration `0012`). The ledger `date` of any recurring confirm is the day the user acted (early OR overdue); which scheduled occurrence it settles lives in `occurrence_date`. ALL per-cycle logic (materializer dedup, UPCOMING-hide, after-split piggy dedup) must key on `coalesce(occurrence_date, date)` — keying on `date` alone re-spawns duplicates for overdue confirms.
7. **Entry list rows render through `src/util/entryRow.ts` only** (+ `useEntryRowLookup` for DB icons, `useSplitIncomeByGroup` for split percents, `entryVisual` for color/sign). Never re-derive icon/headline/meta per-screen — that's how the 5 tabs drifted apart before 2026-07.
8. **Every income / expense / investment row and template carries a category** (F-51). `assertCategory` guards the repo write fns; the confirm popup asks (`askCategory`) only when the ROW has none, and the pick back-fills the template + its other pending rows in one transaction. Use `entryCategory` / `templateCategory` (repository.ts) — never re-map bucket → column by hand. `confirmRecurringEntry(entryId, { amountPaise, paymentMethod, category })`.
9. **Never transfer out of a bucket that is ≤ 0** (user rule, 2026-09-29). Transfers, redistribute, piggy Top Up and piggy contribution confirms all block (one shared reason helper, `util/transferGuard.ts`; repo guard `assertExpenseCanFund` in `addPiggyCredit`, the `confirmRecurringEntry` piggy branch and `redistributeLeftover` — F-55). Skip, Withdraw, Redeem and Delete stay available at any balance. Spends, withdrawals and buys still warn-but-allow.

---

## §1 — Feature / Area Inventory

> **Build reality:** All 4 money buckets + Piggy Bank are functionally complete — users can add, view, edit, and delete entries across all tabs. Income, Spend, Savings, and Investment each have their full entry form / detail / edit / delete / transfer flows built. Recurring-edit screens (`se1D6`/`rN4Zb`/`gbwC9`/`Q9IXaB`) are deferred to Manage Recurrings. The N-of-M counts below are verified against actual code.
>
> **Path note (tabs migration):** the five TAB screens live under the `(tabs)` route group — `src/app/(tabs)/{home,income,spend,save,invest}.tsx` (custom tabBar in `(tabs)/_layout.tsx`). Sub-routes (add / `[id]` detail / edit / transfer) remain under `src/app/income/`, `src/app/spend/`, etc. Any stray `xyz/index.tsx` reference in this doc means the corresponding `(tabs)/xyz.tsx`.

| Feature Area | Screens under | Purpose | Build status |
|---|---|---|---|
| Onboarding | `src/app/onboarding/` | 3 intro slides + 4 user-data steps + done screen; writes profile + settings + initial auto-split on completion | ✅ Complete |
| Home | `src/app/(tabs)/home.tsx` | 4-state dashboard: empty / mid-cycle / over-budget / action-needed; quick-add FAB; recent activity | ✅ Complete |
| Income | `src/app/income/` | 5-state income bucket: empty / salary-pending / action-needed-day1 / action-needed / active; UPCOMING + RECENT; confirm salary popup; add manual income; entry detail; edit; early confirm | ✅ **~13/13 designed screens built** (`index.tsx`, `add.tsx`, `[id]/index.tsx`, `[id]/edit.tsx`) |
| Expense / Spend | `src/app/spend/` | Budget tracking: manual expenses, categories, payment methods, recurring confirm, detail views, piggy rings section, redistribute, transfer | ✅ **Core views built** (`index.tsx`, `add.tsx`, `[id]/index.tsx`, `[id]/edit.tsx`, `transfer.tsx`, `redistribute.tsx`); Recurring-edit (`rN4Zb`/`Q9IXaB`) deferred to Manage Recurrings |
| Savings | `src/app/save/` | 3-state savings: empty / funded-no-spend / active; add withdrawal; entry detail; edit; transfer to Expense | ✅ **Core flows built** (`index.tsx`, `add.tsx`, `[id]/index.tsx`, `[id]/edit.tsx`, `transfer.tsx`) |
| Investment | `src/app/invest/` | 3-state investment bucket: empty / active / action-needed; add buy; SIP confirm popup (ConfirmModal); entry detail; edit; transfer to Expense | ✅ **Core flows built** (`index.tsx`, `add.tsx`, `[id]/index.tsx`, `[id]/edit.tsx`, `transfer.tsx`); Recurring-edit (`gbwC9`) deferred |
| Piggy Bank | `src/app/piggy/` | Full goal-savings slice: list / create / detail / edit / top-up / withdraw / redeem / archived; discard guards on all dirty forms | ✅ Built + wired — entry from Spend tab (`ExpensePiggySection`, F-01 ✅), Home chip → `/piggy` (F-05 ✅), Income FAB "New Piggy" → `/piggy/create` (F-08 ✅); `after_income_split` contributions spawn PENDING action-required on salary confirm (F-03 ✅) |
| Edit Split | `src/app/edit-split.tsx` | Post-onboarding split editor; saves to `app_settings`; reachable from Income split card | ✅ Complete |
| Categories & Tags | `src/app/settings/categories/[taxonomy]/` | Taxonomy management: hub (5 rows w/ live counts) → Manage List → Add / Edit / delete-or-archive. ONE parametrized template for all 5 taxonomies | ✅ **Hub + Manage List + Add + Edit + delete/archive built**; removal = ARCHIVE-not-reassign (`VMIhJ` superseded) |
| Settings | `src/app/settings/` | Config hub: profile, income split, currency, manage recurrings, categories & tags, notifications, import/export, about | ✅ **All leaf screens built** (`index.tsx` Main + `profile.tsx` + `currency.tsx` + `recurrings/` + `categories/` + `notifications.tsx` + `import-export.tsx` + `about.tsx`); Income Split reuses `/edit-split`; no "Soon" rows remain |
| Notifications | `src/app/notifications.tsx` + `src/app/settings/notifications.tsx` + `src/notifications/scheduler.ts` | Settings screen (toggles/threshold/quiet hours) + local scheduling engine + Notification Center (`/notifications`, derived feed) | 🟡 **Settings + scheduler + Center built; bell wired** (`Fybxj` + `iydGo`). Gap: no PERSISTED notification-log — Center history + real dismiss/mark-read are derived from live state, not stored |
| Manage Recurrings | `src/app/settings/recurrings/` | List + add/edit/pause/delete recurring templates (salary, expense, SIPs); piggy rows → `/piggy/[id]/edit` | ✅ **Built** — list (`index.tsx`) + ONE parametrized income/expense/investment editor (`edit.tsx`); New Recurring picker + Q9IXaB confirm; wired from Settings (piggy recurrings edited via the piggy's own Edit screen) |
| Dev / Kit | `src/app/kit.tsx` | On-device UI kit showcase; dogfoods shared components | ✅ Maintained alongside feature work |

---

## §2 — Screen Inventory + Navigation Reachability

### Status Legend
- ✅ Built + wired (reachable by user via normal navigation)
- 🟡 Built but partially wired (reachable via workaround or missing one entry point)
- 🔴 Not built / designed only in `.pen`
- ❌ Edge = missing navigation link (documented in the graph below)

### Screen Table

| Route / File | .pen Frame | Purpose | Status | Notes |
|---|---|---|---|---|
| `/` · `src/app/index.tsx` | `JXXHo` (Splash) | Branded splash; routes to `/onboarding/intro1` | ✅ | Splash hardcodes `/onboarding/intro1`; OnboardingGate immediately redirects completed users to `/home` |
| `/onboarding/intro1` · `intro1.tsx` | `lLr5j` | Intro slide 1 — Pain | ✅ | |
| `/onboarding/intro2` · `intro2.tsx` | `bcBO2` | Intro slide 2 — Bank trap | ✅ | |
| `/onboarding/intro3` · `intro3.tsx` | `o0lG5` | Intro slide 3 — Pay yourself first | ✅ | |
| `/onboarding/personal-info` · `personal-info.tsx` | `EeZ1b` | Step 1.1 — Name + Age | ✅ | |
| `/onboarding/work-profile` · `work-profile.tsx` | `iRhKu` | Step 1.2 — Work Profile | ✅ | |
| `/onboarding/how-heard` · `how-heard.tsx` | `dbkvK` | Step 1.3 — How Heard | ✅ | |
| `/onboarding/salary` · `salary.tsx` | `ldton` | Step 2 — Salary | ✅ | Days 29–31 month-clamp TODO at `salary.tsx:21` |
| `/onboarding/split` · `split.tsx` | `MFDds` | Step 3 — Split | ✅ | |
| `/onboarding/done` · `done.tsx` | `YTkXf` / `kCx6M` | Step 4 — Done (celebrate + inform / skipped salary) | ✅ | |
| `/home` · `home.tsx` | `pTS7O` / `W9558` / `xeIgV` / `G3ow2P` | 4-state dashboard | ✅ | `notifications` + `settings` AppBar actions are no-ops (`home.tsx:175–177`) |
| `/income` · `(tabs)/income.tsx` | `NEueh` / `DhA8r` / `kkjwX` / `WaUoq` / `yoglO` | 5-state income tab; ConfirmModal salary popup | ✅ | Confirm salary popup wired; FAB "New Piggy" → `/piggy/create` (F-08 ✅) |
| `/income/add` · `income/add.tsx` | `dADrZ` | Add Manual Income | ✅ | `IncomeForm`, `AddCategorySheet`, `DateField`, `Switch`, `useDiscardGuard` |
| `/income/[id]` · `income/[id]/index.tsx` | `sfcTj` | Income Detail (View) — split breakdown card, edit+trash appbar | ✅ | |
| `/income/[id]/edit` · `income/[id]/edit.tsx` | `XWCYC` | Income Edit — atomic group re-split; recurring-OFF → pause dialog | ✅ | |
| `/spend` · `(tabs)/spend.tsx` | `Cx0fW` / `MvqRu` / `VeH8N` / `w82WP` | Expense tab — all 4 states; piggy rings section; redistribute tile | ✅ | Recurring-edit (`rN4Zb`) deferred to Manage Recurrings; piggy entry WIRED via `ExpensePiggySection` (F-01 ✅) |
| `/spend/add` · `spend/add.tsx` | `wcHGn` | Add Manual Expense | ✅ | `ExpenseForm`, `AddCategorySheet`, `useDiscardGuard` |
| `/spend/[id]` · `spend/[id]/index.tsx` | `Qsk8N` | Expense Detail (View) | ✅ | |
| `/spend/[id]/edit` · `spend/[id]/edit.tsx` | `VgDbp` | Expense Edit | ✅ | |
| `/spend/transfer` · `spend/transfer.tsx` | `c7R8RX` | Expense → Savings/Investment transfer; BLOCKED over balance | ✅ | |
| `/spend/redistribute` · `spend/redistribute.tsx` | `DneUi` | Leftover Redistribute; BLOCKED over balance | ✅ | |
| `/save` · `(tabs)/save.tsx` | `kPLXk` / `Padiu` / `vppp3` | 3-state savings tab | ✅ | |
| `/save/add` · `save/add.tsx` | `CsIBb` | Add Withdrawal | ✅ | `ExpenseForm` (taxonomy=spend_reason), `useDiscardGuard` |
| `/save/[id]` · `save/[id]/index.tsx` | `P93Zv` | Withdrawal Detail (View) | ✅ | |
| `/save/[id]/edit` · `save/[id]/edit.tsx` | `YV71V` | Edit Spend | ✅ | |
| `/save/transfer` · `save/transfer.tsx` | `vX2Dy` | Savings → Expense transfer; BLOCKED over balance | ✅ | |
| `/invest` · `(tabs)/invest.tsx` | `KLsJd` / `mdtur` / `x7fie` / `Kdx9o` | 4-state investment tab; SIP confirm (ConfirmModal) | ✅ | |
| `/invest/add` · `invest/add.tsx` | `l84MUT` | Add Manual Buy + SIP confirm popup | ✅ | `ExpenseForm` (taxonomy=investment_type, no payment method), NO payment selector in SIP confirm |
| `/invest/[id]` · `invest/[id]/index.tsx` | `YRxrA` | Buy Detail (View) | ✅ | |
| `/invest/[id]/edit` · `invest/[id]/edit.tsx` | `XDDUa` | Edit Buy | ✅ | |
| `/invest/transfer` · `invest/transfer.tsx` | `C7i3KR` | Investment → Expense/Savings transfer; BLOCKED over balance | ✅ | |
| `/edit-split` · `edit-split.tsx` | `Grbzm` / `GlC82` | Edit split (post-onboarding); ALSO the Settings → Income Split target (`GlC82` is structurally identical — reused, not duplicated) | ✅ | |
| `/settings` · `settings/index.tsx` | `kHapz` | Settings Main config hub; reached from the gear on all 5 tabs | ✅ | Built rows nav (Profile, Income Split→`/edit-split`, Currency); unbuilt rows (Notifications, Manage Recurrings, Import/Export, About, Categories hub) render disabled with a "Soon" pill |
| `/settings/profile` · `settings/profile.tsx` | `wbFbo` | Edit profile — name / age / work / how-heard; Save in appbar; discard guard | ✅ | `updateProfile` repo fn; work + how-heard use a BottomSheet radio picker |
| `/settings/currency` · `settings/currency.tsx` | `uSPWu` | Currency symbol picker — PREFIX SWAP ONLY (₹/$/€/£/¥/د.إ); persists on tap | ✅ | `setCurrencySymbol` → `app_settings.currency_symbol`; money formatters read it via `setMoneyPrefix` on boot |
| `/settings/recurrings` · `settings/recurrings/index.tsx` | `MdpFU` | Manage Recurrings list — templates grouped by bucket (income/expense/investment/piggy); paused rows amber; appbar + opens picker; rows → editor | ✅ | `useGroupedRecurringTemplates`; piggy rows → dedicated `/settings/recurrings/piggy`; New Recurring picker (n0Ag4e) is a BottomSheet here |
| `/settings/recurrings/edit` · `settings/recurrings/edit.tsx` | `se1D6` / `rN4Zb` / `gbwC9` | ONE parametrized add/edit recurring (`?bucket=&id=`); TITLE/AMOUNT/CATEGORY chips/PAID-WITH (expense)/REPEATS-ON/Active/NOTE/Delete; Q9IXaB confirm on save | ✅ | TEMPLATE-ONLY CRUD (no bucket_entry written); discard guard; default category/payment/note persisted (migration 0007) + pre-filled onto the spawned entry (F-26 fixed) |
| `/settings/categories/[taxonomy]` · `categories/[taxonomy]/index.tsx` | `wld9g` | Taxonomy Manage List — ONE screen for all 5; ACTIVE group (edit + delete/archive) + ARCHIVED group (un-archive) + archive note + add FAB | ✅ | Trash → confirm Dialog: usage 0 → `deleteCategory`, used → `archiveCategory`; `useCategories(tax, true)` split into active/archived |
| `/settings/categories/[taxonomy]/add` · `categories/[taxonomy]/add.tsx` | `mxwxE` | Taxonomy Add Entry — name + inline `CategoryIconGrid` + "Add …" CTA; `insertCategory`; discard guard | ✅ | Duplicate-name blocked (case-insensitive within taxonomy) |
| `/settings/categories/[taxonomy]/[id]/edit` · `categories/[taxonomy]/[id]/edit.tsx` | `o1fD9E` | Taxonomy Edit Entry — filled name + selected icon + "Save …"; `updateCategory` (rename cascades to entries+templates); NO delete button | ✅ | Rename cascade PROVISIONAL (F-22/F-23); discard guard |
| `/settings/notifications` · `settings/notifications.tsx` | `Fybxj` | Notification toggles (salary/expense/SIP/piggy) + budget-low toggle + threshold + month-end + quiet hours; permission prompt | ✅ | Bound to `app_settings` notify_* cols; reschedules via `NotificationSync`→`scheduler.ts`; quiet-hours custom times deferred |
| `/settings/import-export` · `settings/import-export.tsx` | `h5DCSF` | Export JSON (full backup) + CSV (entry ledger); Import JSON (validate → destructive confirm → atomic restore) | ✅ | `exportAllData`/`importAllData` repo ops; import is single-TX (no half-wipe); live queries re-emit after restore |
| `/settings/about` · `settings/about.tsx` | `u34Ib2` | Brand hero (Logo + version via expo-constants) + Free-forever banner + LEGAL/SUPPORT links + origin note | ✅ | Static; outbound via `Linking`/`Share` |
| `/piggy` · `piggy/index.tsx` | `MXtVf` / `FlEkX` / `ESVnK` | Piggy list (empty + active + action-required) | ✅ | Reached from Spend `ExpensePiggySection` "See all →" (F-01 ✅), Home `PiggyChip` (F-05 ✅), Income FAB → `/piggy/create` (F-08 ✅) |
| `/piggy/create` · `piggy/create.tsx` | `JxPQv` | Create new piggy | ✅ | No discard guard when form dirty (`create.tsx:39` TODO) |
| `/piggy/[id]` · `piggy/[id]/index.tsx` | `grXNu` / `E5FOS` / `Izpyz` | Detail: active / action-needed / goal-reached | ✅ | `action_required` column never updated — action-needed badge is always false unless set manually |
| `/piggy/[id]/edit` · `piggy/[id]/edit.tsx` | `ZewoL` | Edit piggy goal | ✅ | |
| `/piggy/[id]/topup` · `piggy/[id]/topup.tsx` | `A5i6Fg` | Top Up (Expense → Piggy transfer) | ✅ | |
| `/piggy/[id]/withdraw` · `piggy/[id]/withdraw.tsx` | `Gs9Pq` | Partial Withdraw (Piggy → Expense) | ✅ | |
| `/piggy/[id]/redeem` · `piggy/[id]/redeem.tsx` | `kdyr8` | Redeem celebration (archives piggy) | ✅ | |
| `/piggy/[id]/archived` · `piggy/[id]/archived.tsx` | `TGvoR` | Archived (read-only) detail | ✅ | |
| `/kit` · `kit.tsx` | `r5iujT` | Dev-only UI kit showcase | ✅ | Accessible via `router.replace('/kit')` in `index.tsx` (commented out) |

### Designed in .pen — NOT built in code

The following frames exist in `design/hundi_design.pen` but have no corresponding route or screen in `src/app/`. They represent future work:

**Expense — Recurring edit (deferred to Manage Recurrings):**
- `rN4Zb` Expense — Edit Recurring
- `Q9IXaB` Edit-Recurring Confirm Popup

**Income — Recurring edit (deferred to Manage Recurrings):**
- `se1D6` Income — Edit Recurring

**Investment — Recurring edit (deferred to Manage Recurrings):**
- `gbwC9` Investment — Edit Recurring

**Categories & Tags (built — ONE parametrized template; removal = archive/delete):**
- `ylxaR` Categories & Tags Hub Card — ✅ built into `settings/index.tsx` (5 rows, live counts via `useCategories(tax).length`, → Manage List per taxonomy)
- `wld9g` — **Taxonomy — Manage List** — ✅ `settings/categories/[taxonomy]/index.tsx`
- `mxwxE` — **Taxonomy — Add Entry** — ✅ `settings/categories/[taxonomy]/add.tsx`
- `o1fD9E` — **Taxonomy — Edit Entry** — ✅ `settings/categories/[taxonomy]/[id]/edit.tsx`
- `VMIhJ` — **Taxonomy — Delete → Reassign** — ⚪ NOT USED (superseded by the ARCHIVE model: a confirm Dialog deletes unused / archives used; an ARCHIVED group with un-archive). The reassign-merge sheet was intentionally not built.

> **Design decision:** built as a **single parametrized template** serving all 5 taxonomies (taxonomy param), NOT 5 copies — driven by `src/core/taxonomies.ts` (label/icon/copy/note + the rename-cascade entry-column map). `ApSaa` (Income — Add Category quick-add bottom sheet from the Add Income form) is separate — not conflated.

**Settings (entire section):**
- `kHapz` Settings — Main
- `wbFbo` Settings — Profile
- `GlC82` Settings — Income Split
- `Fybxj` Settings — Notifications
- `MdpFU` Settings — Manage Recurrings
- `uSPWu` Settings — Currency
- `h5DCSF` Settings — Import & Export
- `u34Ib2` Settings — About

**Other:**
- `n0Ag4e` Manage Recurrings — New Recurring Picker
- `iydGo` Notifications — Center
- `ms2BO` EXPORT — Stagger Rise sprite strip (animation asset)
- `Y6mLK3` Splash Logo Animation — Spritesheet Lab
- `PKfGP` Stat Tile Candidates (design exploration)

### Navigation Graph — Broken / Missing Edges ❌

| From | To (route) | Type | Status | Fix location |
|---|---|---|---|---|
| `(tabs)/spend.tsx` `ExpensePiggySection` | `/piggy` (See all) · `/piggy/[id]` (ring) · `/piggy/create` (Start one) | Entry-point push | ✅ Wired (F-01 ✅) |
| `home.tsx` PiggyChip `onPress` | `/piggy` | Navigate | ✅ Wired (F-05 ✅) |
| `(tabs)/income.tsx` FAB "New Piggy" | `/piggy/create` | Navigate | ✅ Wired (F-08 ✅) |
| Settings `kHapz` Categories & Tags row (×5) | `/settings/categories/[taxonomy]` (`wld9g`) | Navigate | ✅ Wired — each of the 5 hub rows → its Manage List |
| Taxonomy Manage List `wld9g` FAB | `/settings/categories/[taxonomy]/add` (`mxwxE`) | Navigate | ✅ Wired |
| Taxonomy Manage List `wld9g` row edit icon | `/settings/categories/[taxonomy]/[id]/edit` (`o1fD9E`) | Navigate | ✅ Wired |
| Taxonomy Manage List `wld9g` row trash icon | Delete-vs-archive confirm `Dialog` | Dialog open | ✅ Wired — ARCHIVE model (not `VMIhJ` reassign): usage 0 → delete, used → archive. `VMIhJ` reassign sheet intentionally NOT built |
| Manage List ARCHIVED row un-archive icon | (restores to active) | Action | ✅ Wired — `unarchiveCategory` |
| AppBar notifications BELL (all 5 tabs) | Notifications Center `iydGo` (`/notifications`) | Navigate | ✅ **Wired** | `router.push('/notifications')` on all 5 tabs → `src/app/notifications.tsx`. F-09 bell half DONE — F-09 fully resolved. |
| Settings `kHapz` Notifications + Quiet Hours rows | `/settings/notifications` (`Fybxj`) | Navigate | ✅ Wired |
| Settings `kHapz` Import & Export row | `/settings/import-export` (`h5DCSF`) | Navigate | ✅ Wired |
| Settings `kHapz` About Hundi row | `/settings/about` (`u34Ib2`) | Navigate | ✅ Wired |
| AppBar settings gear (all 5 tabs) | Settings `/settings` (`kHapz`) | Navigate | ✅ **Wired** — `router.push('/settings')` in `home.tsx`, `(tabs)/income.tsx`, `(tabs)/spend.tsx`, `(tabs)/save.tsx`, `(tabs)/invest.tsx` (F-09 settings half done) |
| Settings `kHapz` Profile row | `/settings/profile` (`wbFbo`) | Navigate | ✅ Wired |
| Settings `kHapz` Income Split row | `/edit-split` (`GlC82`≡`Grbzm`) | Navigate | ✅ Wired — reuses the existing split editor |
| Settings `kHapz` Currency row | `/settings/currency` (`uSPWu`) | Navigate | ✅ Wired |
| Settings `kHapz` Manage Recurrings row | `/settings/recurrings` (`MdpFU`) | Navigate | ✅ Wired |
| Manage Recurrings `MdpFU` appbar + | New Recurring picker (`n0Ag4e`) | Bottom sheet open | ✅ Wired — sheet on the list screen |
| New Recurring picker income/expense/investment row | `/settings/recurrings/edit?bucket=…` | Navigate (create) | ✅ Wired |
| New Recurring picker Piggy row | `/piggy/create` | Navigate | ✅ Wired — piggy uses its own create flow, not the generic editor |
| Manage Recurrings `MdpFU` income/expense/investment row | `/settings/recurrings/edit?bucket=…&id=…` | Navigate (edit) | ✅ Wired |
| Manage Recurrings `MdpFU` piggy row | `/piggy/[id]/edit` (`ZewoL`) | Navigate | ✅ Wired — the piggy's own Edit screen already edits the recurring template (`updatePiggyBank` → `syncPiggyTemplate`); no dedicated settings editor |
| Settings `kHapz` rows | (all wired) | Navigate | ✅ Every Settings row now navigates — no "Soon" rows remain (Version is the only static row) |
| `(tabs)/income.tsx` UPCOMING row tap | Confirm Salary Popup (`Sg5xn`) | Modal open | ✅ Wired — `ConfirmModal` in `(tabs)/income.tsx` |
| `(tabs)/income.tsx` RECENT entry tap | Income Detail `/income/[id]` | Navigate | ✅ Wired |
| `(tabs)/income.tsx` FAB "Add Income" | `/income/add` | Navigate | ✅ Wired |
| `(tabs)/save.tsx` FAB "Transfer" | `/save/transfer` | Navigate | ✅ Wired |
| `(tabs)/save.tsx` FAB "Add spend" | `/save/add` | Navigate | ✅ Wired |
| `(tabs)/save.tsx` Entry tap | `/save/[id]` | Navigate | ✅ Wired |
| `(tabs)/invest.tsx` FAB "Transfer" | `/invest/transfer` | Navigate | ✅ Wired |
| `(tabs)/invest.tsx` FAB "Add investment" | `/invest/add` | Navigate | ✅ Wired |
| `piggy/[id]/index.tsx` Edit button | `/piggy/[id]/edit` | Navigate | ✅ Wired |
| `piggy/[id]/index.tsx` Redeem button | `/piggy/[id]/redeem` | Navigate | ✅ Wired |

---

## §3 — .pen Design Screen ↔ Code Mapping

All 94 top-level frames in `design/hundi_design.pen`. Grouped by section.

### UI Kit + System Frames (not screens)
| Frame ID | Frame Name | RN Equivalent | Status |
|---|---|---|---|
| `r5iujT` | Hundi UI Kit | `src/app/kit.tsx` (dogfoods) | ✅ |
| `ms2BO` | EXPORT — Stagger Rise sprite strip | Animation asset | 🔴 Not integrated |
| `Y6mLK3` | Splash Logo Animation — Spritesheet Lab | Design exploration | 🔴 Not integrated |
| `PKfGP` | Stat Tile Candidates | Design exploration | 🔴 Not integrated |

### Splash + Onboarding
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `JXXHo` | Splash — full | `src/app/index.tsx` + `src/components/Splash.tsx` | ✅ |
| `lLr5j` | Onboarding / Intro 1 — Pain | `src/app/onboarding/intro1.tsx` | ✅ |
| `bcBO2` | Onboarding / Intro 2 — Bank trap | `src/app/onboarding/intro2.tsx` | ✅ |
| `o0lG5` | Onboarding / Intro 3 — Pay yourself first | `src/app/onboarding/intro3.tsx` | ✅ |
| `EeZ1b` | Onboarding / Step 1.1 — Name + Age | `src/app/onboarding/personal-info.tsx` | ✅ |
| `iRhKu` | Onboarding / Step 1.2 — Work Profile | `src/app/onboarding/work-profile.tsx` | ✅ |
| `dbkvK` | Onboarding / Step 1.3 — How Heard | `src/app/onboarding/how-heard.tsx` | ✅ |
| `ldton` | Onboarding / Step 2 — Salary | `src/app/onboarding/salary.tsx` | ✅ |
| `MFDds` | Onboarding / Step 3 — Split | `src/app/onboarding/split.tsx` | ✅ |
| `YTkXf` | Onboarding / Step 4 — Done · Alt H | `src/app/onboarding/done.tsx` | ✅ |
| `kCx6M` | Onboarding / Step 4 — Done · Skipped Salary | `src/app/onboarding/done.tsx` (same file, data-driven) | ✅ |

### Home
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `pTS7O` | Home — Empty (No Income Yet) | `src/app/(tabs)/home.tsx` (branch: `!hasIncome`) | ✅ |
| `W9558` | Home — Mid-Cycle (Active User) | `src/app/(tabs)/home.tsx` (branch: `midCycle`) | ✅ |
| `xeIgV` | Home — Over Budget | `src/app/(tabs)/home.tsx` (branch: `overBudget`) | ✅ |
| `G3ow2P` | Home — Action Needed | `src/app/(tabs)/home.tsx` (branch: `actionNeeded`) | ✅ |
| `W20nqV` | Home — FAB Menu Open | `src/app/(tabs)/home.tsx` (local `fabOpen` state) | ✅ |

### Income
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `NEueh` | Income — Empty Screen | `src/app/(tabs)/income.tsx` (branch: `empty`) | ✅ |
| `DhA8r` | Income — Empty Screen: Salary Pending | `src/app/(tabs)/income.tsx` (branch: `salaryPending`) | ✅ |
| `kkjwX` | Income — Active (with entries) | `src/app/(tabs)/income.tsx` (branch: `active`) | ✅ |
| `WaUoq` | Income — Action Needed (Salary Due Today) | `src/app/(tabs)/income.tsx` (branch: `actionNeeded`) | ✅ |
| `yoglO` | Income — Action Needed (Day 1, Salary Due Today) | `src/app/(tabs)/income.tsx` (branch: `actionNeededDay1`) | ✅ |
| `Grbzm` | Income — Edit Split | `src/app/edit-split.tsx` | ✅ |
| `dADrZ` | Income — Add Manual Income | `src/app/income/add.tsx` | ✅ |
| `Sg5xn` | Income — Confirm Salary Popup | `src/components/ConfirmModal.tsx` (used in `(tabs)/income.tsx`) | ✅ |
| `sfcTj` | Income — Detail (View) | `src/app/income/[id]/index.tsx` | ✅ |
| `XWCYC` | Income — Edit (from View) | `src/app/income/[id]/edit.tsx` | ✅ |
| `se1D6` | Income — Edit Recurring | `src/app/settings/recurrings/edit.tsx` (`?bucket=income`) | ✅ Built (parametrized Manage Recurrings editor) |
| `eePLx` | Income — Delete Confirm Popup | `src/components/ConfirmModal.tsx` (composed in `[id]/index.tsx`) | ✅ |
| `ApSaa` | Income — Add Category (overlay) | `src/components/AddCategorySheet.tsx` (used in `income/add.tsx`) | ✅ |

### Expense / Spend
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `Cx0fW` | Expense — Empty Screen | `src/app/(tabs)/spend.tsx` (branch: `empty`) | ✅ |
| `VeH8N` | Expense — Active, Mid-Cycle | `src/app/(tabs)/spend.tsx` (branch: `active`) | ✅ |
| `w82WP` | Expense — Active (Single Piggy) | `src/app/(tabs)/spend.tsx` (branch: `active`, 1-piggy renders card via `ExpensePiggySection`) | ✅ |
| `MvqRu` | Expense — Funded, No Spend Yet | `src/app/(tabs)/spend.tsx` (branch: `funded`) | ✅ |
| `wcHGn` | Expense — Add Manual Expense | `src/app/spend/add.tsx` | ✅ |
| `Qsk8N` | Expense — Detail (View) | `src/app/spend/[id]/index.tsx` | ✅ |
| `VgDbp` | Expense — Edit (from View) | `src/app/spend/[id]/edit.tsx` | ✅ |
| `rN4Zb` | Expense — Edit Recurring | `src/app/settings/recurrings/edit.tsx` (`?bucket=expense`) | ✅ Built (parametrized Manage Recurrings editor) |
| `Q9IXaB` | Edit-Recurring Confirm Popup | `src/components/Dialog.tsx` (composed in `recurrings/edit.tsx`) | ✅ Built |
| `VmDPA` | Expense — Confirm Recurring Popup | `src/components/ConfirmModal.tsx` (used in `(tabs)/spend.tsx`) | ✅ |
| `K0SI6` | Expense — Delete Confirm Popup | `src/components/ConfirmModal.tsx` (composed in `spend/[id]/index.tsx`) | ✅ |
| `S6RjE` | Expense — Add Category (overlay) | `src/components/AddCategorySheet.tsx` (used in `spend/add.tsx`) | ✅ |
| `u1KM0` | Expense — Add Payment Method (overlay) | `src/components/AddCategorySheet.tsx` (taxonomy=payment_method) | ✅ |
| `DneUi` | Expense — Leftover Redistribute | `src/app/spend/redistribute.tsx` | ✅ |
| `c7R8RX` | Expense — New Transfer | `src/app/spend/transfer.tsx` | ✅ |

### Savings
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `kPLXk` | Savings — Empty Screen | `src/app/(tabs)/save.tsx` (branch: `empty`) | ✅ |
| `Padiu` | Savings — Funded, No Spend Yet | `src/app/(tabs)/save.tsx` (branch: `fundedNoSpend`) | ✅ |
| `vppp3` | Savings — Active (with entries) | `src/app/(tabs)/save.tsx` (branch: `active`) | ✅ |
| `CsIBb` | Savings — Add Withdrawal | `src/app/save/add.tsx` | ✅ |
| `P93Zv` | Savings — Withdrawal Detail (View) | `src/app/save/[id]/index.tsx` | ✅ |
| `YV71V` | Savings — Edit Spend (from View) | `src/app/save/[id]/edit.tsx` | ✅ |
| `bkBfz` | Savings — Delete Withdrawal Popup | `src/components/ConfirmModal.tsx` (composed in `save/[id]/index.tsx`) | ✅ |
| `kvMyn` | Savings — Add Spend Reason (overlay) | `src/components/AddCategorySheet.tsx` (taxonomy=spend_reason) | ✅ |
| `vX2Dy` | Savings — New Transfer | `src/app/save/transfer.tsx` | ✅ |

### Investment
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `KLsJd` | Investment — Empty Screen | `src/app/(tabs)/invest.tsx` (branch: `empty`) | ✅ |
| `mdtur` | Investment — Funded, No Buys Yet | `src/app/(tabs)/invest.tsx` (branch: `active`, short ledger) | ✅ |
| `x7fie` | Investment — Active (with entries) | `src/app/(tabs)/invest.tsx` (branch: `active`) | ✅ |
| `Kdx9o` | Investment — Action Needed (SIP Due) | `src/app/(tabs)/invest.tsx` (branch: `actionNeeded`) | ✅ |
| `l84MUT` | Investment — Add Manual Buy | `src/app/invest/add.tsx` | ✅ |
| `YRxrA` | Investment — Buy Detail (View) | `src/app/invest/[id]/index.tsx` | ✅ |
| `XDDUa` | Investment — Edit Buy (from View) | `src/app/invest/[id]/edit.tsx` | ✅ |
| `CxqiZ` | Investment — Confirm Recurring (SIP) Popup | `src/components/ConfirmModal.tsx` (used in `invest/add.tsx`; NO payment selector) | ✅ |
| `Y1OYx` | Investment — Delete Buy Popup | `src/components/ConfirmModal.tsx` (composed in `invest/[id]/index.tsx`) | ✅ |
| `gbwC9` | Investment — Edit Recurring | `src/app/settings/recurrings/edit.tsx` (`?bucket=investment`) | ✅ Built (parametrized Manage Recurrings editor) |
| `J0ltU` | Investment — Add Buy Type (overlay) | `src/components/AddCategorySheet.tsx` (taxonomy=investment_type) | ✅ |
| `C7i3KR` | Investment — New Transfer | `src/app/invest/transfer.tsx` | ✅ |

### Piggy Bank
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `MXtVf` | Piggy Bank — Empty | `src/app/piggy/index.tsx` (branch: `empty`) | ✅ |
| `FlEkX` | Piggy Bank — Active (with goals) | `src/app/piggy/index.tsx` (branch: `active`) | ✅ |
| `ESVnK` | Piggy Bank — Active (Action Required) | `src/app/piggy/index.tsx` (data-driven, per-card flag) | 🟡 Built; `action_required` column never updated — effectively unreachable |
| `JxPQv` | Piggy Bank — Create New | `src/app/piggy/create.tsx` | ✅ |
| `grXNu` | Piggy Bank — Active Detail | `src/app/piggy/[id]/index.tsx` | ✅ |
| `E5FOS` | Piggy Bank — Detail (Action Required) | `src/app/piggy/[id]/index.tsx` (same file, data-driven) | 🟡 See `action_required` note above |
| `Izpyz` | Piggy Bank — Goal Reached (Detail) | `src/app/piggy/[id]/index.tsx` (same file; triggers when balance ≥ goal) | ✅ |
| `ZewoL` | Piggy Bank — Edit | `src/app/piggy/[id]/edit.tsx` | ✅ |
| `A5i6Fg` | Piggy Bank — Top Up | `src/app/piggy/[id]/topup.tsx` | ✅ |
| `Gs9Pq` | Piggy Bank — Withdraw | `src/app/piggy/[id]/withdraw.tsx` | ✅ |
| `kdyr8` | Piggy Bank — Redeem (Celebration) | `src/app/piggy/[id]/redeem.tsx` | ✅ |
| `TGvoR` | Piggy Bank — Archived (Read-only) | `src/app/piggy/[id]/archived.tsx` | ✅ |
| `U9BoS` | Piggy Bank — Contribution Confirm Popup | `src/components/PiggyContributionModal.tsx` | ✅ |
| `ag0y0` | Piggy Bank — Delete Confirmation | `src/components/Dialog.tsx` (composed in `[id]/index.tsx`) | ✅ |
| `qeDG7` | Piggy Bank — Icon Picker (overlay) | `src/components/IconPickerSheet.tsx` | ✅ |

### Categories & Tags (built — ONE parametrized template; removal = archive/delete)

> ONE parametrized screen set for all 5 taxonomies (taxonomy route param), driven by `src/core/taxonomies.ts`. NOT 5 copies.

| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `ylxaR` | Categories & Tags Hub Card | `src/app/settings/index.tsx` (5 rows) | ✅ Built — live counts, → Manage List per taxonomy |
| `wld9g` | Taxonomy — Manage List | `src/app/settings/categories/[taxonomy]/index.tsx` | ✅ Built — active + ARCHIVED groups; trash → delete-or-archive (`VMIhJ` superseded) |
| `mxwxE` | Taxonomy — Add Entry | `src/app/settings/categories/[taxonomy]/add.tsx` | ✅ Built — `insertCategory` + inline `CategoryIconGrid` |
| `o1fD9E` | Taxonomy — Edit Entry | `src/app/settings/categories/[taxonomy]/[id]/edit.tsx` | ✅ Built — `updateCategory` w/ rename cascade (provisional) |
| `VMIhJ` | Taxonomy — Delete → Reassign | No file (superseded) | ⚪ NOT USED — removal model is ARCHIVE, not reassign-merge (locked). Delete-vs-archive handled by a confirm `Dialog` in the Manage List + an ARCHIVED group; the reassign sheet is intentionally not built |

### Settings (4/8 built)
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `kHapz` | Settings — Main | `src/app/settings/index.tsx` | ✅ Built — config hub; built rows nav, unbuilt rows disabled "Soon" |
| `wbFbo` | Settings — Profile | `src/app/settings/profile.tsx` | ✅ Built — name/age/work/how-heard; `updateProfile`; discard guard |
| `GlC82` | Settings — Income Split | `src/app/edit-split.tsx` (reused) | ✅ Structurally identical to `Grbzm`/`/edit-split` — reused, no second editor |
| `Fybxj` | Settings — Notifications | `src/app/settings/notifications.tsx` | ✅ Built — toggles + threshold + quiet hours; scheduler in `src/notifications/scheduler.ts` |
| `MdpFU` | Settings — Manage Recurrings | `src/app/settings/recurrings/index.tsx` | ✅ Built — templates grouped by bucket; piggy rows → dedicated editor |
| `uSPWu` | Settings — Currency | `src/app/settings/currency.tsx` | ✅ Built — symbol prefix swap (no conversion); `setCurrencySymbol` |
| `h5DCSF` | Settings — Import & Export | `src/app/settings/import-export.tsx` | ✅ Built — JSON/CSV export + atomic JSON import (`exportAllData`/`importAllData`) |
| `u34Ib2` | Settings — About | `src/app/settings/about.tsx` | ✅ Built — brand/legal/support; version via expo-constants |

### Manage Recurrings (built)
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `MdpFU` | Manage Recurrings — List | `src/app/settings/recurrings/index.tsx` | ✅ Built — grouped list (income/expense/investment/piggy); paused rows amber |
| `se1D6` | Income — Edit Recurring | `src/app/settings/recurrings/edit.tsx` (`?bucket=income`) | ✅ ONE parametrized screen |
| `rN4Zb` | Expense — Edit Recurring | `src/app/settings/recurrings/edit.tsx` (`?bucket=expense`) | ✅ Same screen, bucket param |
| `gbwC9` | Investment — Edit Recurring | `src/app/settings/recurrings/edit.tsx` (`?bucket=investment`) | ✅ Same screen; investment TYPE chips → `investment_type` col |
| `rCEW6` | Piggy — Edit Recurring | No file (intentional) | 🟢 Designed; intentionally NOT coded — piggy recurrings are edited via `/piggy/[id]/edit` (`ZewoL`), which already edits the template (`updatePiggyBank` → `syncPiggyTemplate`). A dedicated settings editor was built then reverted as redundant. |
| `Q9IXaB` | Edit-Recurring Confirm Popup | `src/components/Dialog.tsx` (composed in `edit.tsx` + `piggy.tsx`) | ✅ "Update this recurring?" on save |
| `n0Ag4e` | New Recurring Picker | `src/components/BottomSheet.tsx` (composed in `recurrings/index.tsx`) | ✅ Bucket picker; income/expense/investment → editor, piggy → `/piggy/create` |

### Other Designed but Unbuilt
| Frame ID | Frame Name | RN File | Status |
|---|---|---|---|
| `iydGo` | Notifications — Center | `src/app/notifications.tsx` + `src/state/useNotificationFeed.ts` + `src/state/useNotificationLog.ts` | ✅ Built — live actionable feed (`usePendingConfirmations`+`useExpenseData`+`usePiggyData`) MERGED with the persisted `notifications` log (migration `0011`): real Dismiss (sticks while cause holds), EARLIER = stored history; bell-wired from all 5 tabs. F-29 closed |

---

## §4 — Data Layer Reference

### Tables (schema.ts)

| Table | Singleton? | Key columns | Migration |
|---|---|---|---|
| `profile` | Yes (id=1) | `name`, `age`, `work_profile`, `monthly_expected_income` (paise), `salary_day` (1–31), `onboarding_completed` (bool) | `0000` |
| `app_settings` | Yes (id=1) | `expenses_pct`, `investments_pct`, `savings_pct` (must sum to 100); notification toggles (`notify_salary_reminders`, `notify_expense_reminders` + `notify_investment_reminders` added migration `0009`, `notify_piggy_reminders`, `notify_budget_alerts`, `notify_cycle_nudges`); `quiet_hours_start`/`end` (`'HH:MM'` or null); `expense_alert_threshold_paise`; `currency_symbol` (migration `0006`) | `0000` + `0006` + `0008` (categories.archived) + `0009` |
| `bucket_entries` | No (ledger) | `bucket_type` (income\|expense\|savings\|investment\|piggy), `kind` (allocation\|spend\|transfer), `amount_paise` (signed), `status` (confirmed\|pending\|skipped), `piggy_bank_id` nullable, `recurring_template_id` nullable, `transaction_group_id` (UUID for 2–4 row income split), `transfer_id` (UUID for paired ±transfers), `note` (nullable TEXT — free-text note field, added migration `0005`), `occurrence_date` (nullable TEXT, migration `0012` — which recurring OCCURRENCE a template-spawned row settles; `date` = the day the user ACTED since confirms are dated TODAY. All per-cycle logic — materializer dedup, UPCOMING-hide, after-split piggy dedup — keys on `coalesce(occurrence_date, date)`; legacy rows were dated at the occurrence so the fallback is exact) | `0000` + `0005` + `0012` |
| `recurring_templates` | No | `bucket_type` (income\|expense\|investment\|piggy), `default_amount_paise`, `scheduled_day` (1–31), `is_active` (bool), `piggy_bank_id` nullable (for piggy-type templates), `investment_type` nullable; **default-prefill cols (migration `0007`, all nullable): `default_category` (income source / expense category), `default_payment_method` (income/expense), `note`** — seeded onto the spawned pending entry, never written at template-save time | `0001` + `0007` |
| `piggy_banks` | No | `name`, `icon` (Material Symbols glyph), `goal_amount_paise`, `monthly_amount_paise` nullable, `trigger_type` (after_income_split\|specific_date\|manual), `trigger_day` nullable, `status` (active\|completed), `action_required` (bool — see §5 flaw), `pending_action_count` | `0003` |
| `categories` | No (one row per taxonomy+name) | `taxonomy` (`income`\|`expense`\|`payment_method`\|`spend_reason`\|`investment_type`), `name` (TEXT), `icon` (Material Symbols glyph), `isSeed` (bool), `archived` (bool, default false — removal model is ARCHIVE-not-reassign; migration `0008`), UNIQUE(`taxonomy`,`name`); seeded at boot via `migrate.ts` | `0004` + `0008` |

### Repository Operations (src/db/repository.ts)

| Function | Line | Reads / Writes | Used by |
|---|---|---|---|
| `upsertProfile` (internal) | ~45 | Writes `profile` id=1 | `runOnboardingTransaction` |
| `upsertSettings` (internal) | ~77 | Writes `app_settings` id=1 | `runOnboardingTransaction` |
| `saveSplit` | 95 | Writes `app_settings` split cols | `edit-split.tsx` |
| `updateProfile` | ~110 | Updates `profile` id=1 user fields (name/age/work/how-heard); leaves onboarding-owned fields untouched | `settings/profile.tsx` |
| `setCurrencySymbol` | ~133 | Writes `app_settings.currency_symbol` (display symbol; no conversion) | `settings/currency.tsx` |
| `updateNotificationSettings` | ~145 | Patches the notify_* toggles / threshold / quiet-hours on `app_settings` (id=1) | `settings/notifications.tsx` |
| `getActiveRecurringTemplates` | ~445 | All active `recurring_templates` (for the notification scheduler) | `scheduler.ts` |
| `exportAllData` / `validateImportPayload` / `importAllData` | ~1645 | Serialize all 6 tables → versioned JSON; validate a parsed payload; ATOMIC restore (clear+insert in one TX — no half-wipe) | `settings/import-export.tsx` |
| `addAutoSplit` (internal) | 129 | Writes 2–4 `bucket_entries` (income + receivers) in one TX | `runOnboardingTransaction`, `confirmRecurringEntry` (income branch) |
| `runOnboardingTransaction` | 184 | Writes settings → entries → profile atomically | `onboarding/done.tsx` |
| `getProfile` | 235 | Reads `profile` id=1 | smoke test |
| `getSettings` | 240 | Reads `app_settings` id=1 | smoke test; `confirmRecurringEntry` |
| `getAutoSplitGroup` | 245 | Reads entries by `transaction_group_id` | smoke test |
| `addRecurringTemplate` | 316 | Inserts `recurring_templates` | (management UI not built) |
| `updateRecurringTemplate` | 342 | Updates `recurring_templates` | `syncPiggyTemplate` (internal) |
| `deleteRecurringTemplate` | 356 | Hard-deletes `recurring_templates` row | (management UI not built) |
| `setRecurringActive` | 361 | Sets `is_active` flag | (management UI not built) |
| `materializePendingRecurring` | 408 | Idempotent: spawns `status='pending'` entries for due active templates | `usePendingConfirmations`, `usePiggyDetail` (on mount) |
| `getPendingConfirmations` | 488 | Reads pending entries joined to templates | `usePendingConfirmations` |
| `confirmRecurringEntry` | 504 | Income → atomic split; expense/invest → flip in place; piggy → paired transfer + delete placeholder | `home.tsx`, `income.tsx`, `invest.tsx`, `piggy/[id]/index.tsx` |
| `insertPiggyBank` | 698 | Inserts `piggy_banks`; calls `syncPiggyTemplate` | `piggy/create.tsx` |
| `updatePiggyBank` | 761 | Updates `piggy_banks`; calls `syncPiggyTemplate` (this is ALSO how piggy recurrings are edited — via `/piggy/[id]/edit`) | `piggy/[id]/edit.tsx` |
| `getPiggyBalance` | — | Σ confirmed piggy entries for one piggy (internal since F-87) | `deletePiggyBank`, `redeemPiggy`, contribution guards |
| `getPiggyBankById` | 866 | Single piggy by id (or null) | `topup.tsx`, `withdraw.tsx`, `addPiggyPartialWithdrawal` |
| `deletePiggyBank` | 901 | Return balance to Expense via transfer; delete entries + row | `piggy/[id]/index.tsx` |
| `redeemPiggy` | 976 | Return balance to Expense; mark `completed` + `completed_at`; keep history | `piggy/[id]/redeem.tsx` |
| `getExpenseBalance` | 1064 | Σ confirmed Expense entries | `piggy/[id]/topup.tsx` (one-shot read) |
| `writePiggyCreditRows` (internal) | 1083 | Shared: writes Expense−/Piggy+ paired transfer | `addPiggyCredit`, `confirmRecurringEntry` (piggy branch — incl. confirming an after-split pending), `redistributeLeftover` |
| `spawnAfterIncomeSplitPendings` (internal) | ~1304 | F-03: on a confirmed SALARY income, spawns a PENDING action-required piggy contribution (single piggy-side row, `kind='allocation'`, `recurring_template_id=NULL`) for each active `after_income_split` piggy (non-null monthly), once per cycle (any-status dedup on cycle window). Writes NO credit — the user confirms/denies. Salary-only: called from `confirmRecurringEntry` (income) + `confirmUpcomingIncomeEarly`, NOT `addManualIncome`. | `confirmRecurringEntry` (income), `confirmUpcomingIncomeEarly` |
| `addPiggyCredit` | 1138 | Manual Top Up: Expense−/Piggy+ transfer | `piggy/[id]/topup.tsx` |
| `addPiggyPartialWithdrawal` | 1152 | Partial Withdraw: Piggy−/Expense+ transfer; bounded by balance | `piggy/[id]/withdraw.tsx` |
| `skipRecurringEntry` | 1206 | Sets `status='skipped'` on a pending entry | `home.tsx`, `(tabs)/income.tsx`, `(tabs)/invest.tsx`, `piggy/[id]/index.tsx` |
| `addManualIncome` | 1255 | Writes income entry + atomic 4-entry split via `addAutoSplit` | `income/add.tsx` |
| `updateAutoSplitGroup` | 1311 | Atomic update of all 4 group rows; re-splits by CURRENT percentages | `income/[id]/edit.tsx` |
| `deleteAutoSplitGroup` | 1379 | Atomic cascade-delete all entries sharing `transaction_group_id` | `income/[id]/index.tsx` |
| `deleteEntryById` | 1390 | Hard-delete a single entry (fallback for legacy groupless entries) | `income/[id]/index.tsx`, `spend/[id]/index.tsx` |
| `confirmUpcomingIncomeEarly` | 1402 | Early-confirm a pending income template; dates the entry TODAY; dedup via cycle-window check | `(tabs)/income.tsx` |
| `confirmUpcomingExpenseEarly` | 1753 | Early-confirm a pending expense template; dates TODAY; same dedup logic | `(tabs)/spend.tsx` |
| `getCategories` | 1450 | Returns `categories` rows for a taxonomy. **`includeArchived=false` default = ACTIVE only** (pickers); pass `true` for lookups + Manage List | `useCategories` hook |
| `getCategoryUsageCount` | ~1540 | Counts referencing `bucket_entries` + `recurring_templates` for a category name, using the verified taxonomy→column + bucket scope. Drives delete-vs-archive (0 → delete, >0 → archive) | `categories/[taxonomy]/index.tsx` |
| `deleteCategory` | ~1615 | Hard-deletes a category row (only called when usage is 0) | `categories/[taxonomy]/index.tsx` |
| `archiveCategory` / `unarchiveCategory` | ~1625 | Flip `archived` — non-destructive, reversible; NO cascade (history preserved) | `categories/[taxonomy]/index.tsx` |
| `insertCategory` | 1462 | Inserts a new category row (idempotent via unique index) | `AddCategorySheet.tsx`, `categories/[taxonomy]/add.tsx` |
| `updateCategory` | ~1530 | Updates a category's name + icon; a RENAME CASCADES (atomically) to referencing `bucket_entries` + `recurring_templates` via `cascadeEntryRename`/`cascadeTemplateRename`. Duplicate-name guarded. **Cascade PROVISIONAL** (F-22/F-23). | `categories/[taxonomy]/[id]/edit.tsx` |
| `addManualExpense` | 1491 | Writes a single confirmed expense entry | `spend/add.tsx` |
| `addManualInvestment` | 1532 | Writes a single confirmed investment entry | `invest/add.tsx` |
| `updateExpenseEntry` | 1592 | Bucket-agnostic update (works for expense/savings/investment entries) | `spend/[id]/edit.tsx`, `save/[id]/edit.tsx`, `invest/[id]/edit.tsx` |
| `deleteTransferPair` | 1615 | Hard-deletes both entries sharing a `transfer_id` | `spend/[id]/index.tsx`, `save/[id]/index.tsx` |
| `addTransfer` | 1635 | Writes paired ± transfer entries; shifts Allocated; BLOCKED over source balance in `TransferScreen.tsx` | `spend/transfer.tsx`, `save/transfer.tsx`, `invest/transfer.tsx` |
| `addSavingsWithdrawal` | 1681 | Writes a single confirmed savings withdrawal (kind=spend) | `save/add.tsx` |
| `redistributeLeftover` | 1716 | Writes N transfer pairs (one per destination); BLOCKED over Expense balance | `spend/redistribute.tsx` |

### State Hooks (src/state/)

| Hook | File | Live queries | Returns |
|---|---|---|---|
| `useProfile` | `useProfile.ts` | `profile` id=1 | `Profile \| null` |
| `useSettings` | `useSettings.ts` | `app_settings` id=1 | `AppSettings \| null` |
| `usePendingConfirmations` | `usePendingConfirmations.ts` | Active templates + pending entries joined to templates; also calls `materializePendingRecurring` on mount | `PendingConfirmation[]` |
| `useHomeData` | `useHomeData.ts` | Expense entries (balance), income entries (hasIncome), 5 recent entries; uses `useProfile` + `usePendingConfirmations` | `HomeData` (screenState + derived fields) |
| `useIncomeData` | `useIncomeData.ts` | Income entries, active income templates; uses `usePendingConfirmations` | `IncomeData` (5 screenStates) |
| `useSavingsData` | `useSavingsData.ts` | Savings entries | `SavingsData` (3 screenStates + sums) |
| `useInvestmentData` | `useInvestmentData.ts` | Investment entries; uses `usePendingConfirmations` | `InvestmentData` (3 screenStates + sums) |
| `usePiggyData` | `usePiggyData.ts` | `piggy_banks` + confirmed piggy entries (for balances) | `PiggyData` (active + completed lists + screenState) |
| `usePiggyDetail` | `usePiggyDetail.ts` | Single piggy + confirmed history + pending entries; also calls `materializePendingRecurring` on mount | `PiggyDetail` (piggy + history + pending + balance + percent + isGoalReached) |
| `useRecurringIncomeTotal` | `useRecurringIncomeTotal.ts` | Active income templates | Total paise of active recurring income (for Edit Split salary basis) |
| `useRecurringTemplates` | `useRecurringIncomeTotal.ts` | `recurring_templates` (optionally by bucket — now incl. piggy) | `RecurringTemplate[]` (active + paused) |
| `useGroupedRecurringTemplates` | `useRecurringIncomeTotal.ts` | All `recurring_templates` | `{ income, expense, investment, piggy }` grouped — Manage Recurrings list |
| `useExpenseData` | `useExpenseData.ts` | Expense entries (4-state machine: empty/funded/active/overBudget); Allocated/Spent/Balance derived EXCLUDING piggy-tagged transfer pairs; `redistributeDue` flag | `ExpenseData` (screenState + derived fields) |
| `useExpenseEntry` | `useExpenseEntry.ts` | Single expense entry by id | `ExpenseEntryData` |
| `useIncomeEntry` | `useIncomeEntry.ts` | Single income entry by id + auto-split group | `IncomeEntryData` |
| `useCategories` | `useCategories.ts` | `categories` for a taxonomy (live). `useCategories(tax)` = ACTIVE only (pickers); `useCategories(tax, true)` = incl. archived (lookups + Manage List + dup-checks) | `Category[]` |
| `useCategory` | `useCategories.ts` | Single category by id (live) | `Category \| null` — seeds the Edit Entry form |
| `useNotificationFeed` | `useNotificationFeed.ts` | Composes `usePendingConfirmations` + `useExpenseData` + `usePiggyData`, MERGED with `useNotificationLog` (the persisted `notifications` table) | `{ items, actionableCount, toLog, unreadCount }` — drives the Notification Center `/notifications`. Live actionable cards + persisted-log-backed Dismiss/EARLIER history (F-29 closed) |
| `useNotificationLog` | `useNotificationLog.ts` | Live-queries the `notifications` table (migration `0011`) | `{ rows, dismissedKeys, unreadCount }` — backs Dismiss persistence + EARLIER history in the feed |
| `useBucketBalance` | `useBucketBalance.ts` | Live confirmed balance for expense/savings/investment bucket | `number` (paise) |
| `onboardingStore` | `onboardingStore.ts` | Zustand store (in-memory only — not persisted) | Multi-step form state for onboarding |

### Data-Flow Diagram

```
User action (confirm income, top up piggy, etc.)
        │
        ▼
  repository fn (src/db/repository.ts)
  — atomic SQLite TX for multi-row writes
  — all money in INTEGER PAISE (₹1 = 100p)
        │
        ▼
  expo-sqlite DB (Drizzle client, src/db/client.ts)
  — change listener fires on every write
        │
        ▼
  Drizzle useLiveQuery (all state hooks)
  — re-runs query, emits new data
        │
        ▼
  State hook (useHomeData / useIncomeData / etc.)
  — derives screenState + computed fields from raw rows
        │
        ▼
  Screen component re-renders
  — branches on screenState to select the correct layout
```

### Data Invariants

| Invariant | Enforcement |
|---|---|
| Money = integer paise; never stored as float | No CHECK (JS layer must ensure) — `amountPaise` is integer but SQLite won't reject a float write |
| `amountPaise != 0` | `CHECK entry_amount_nonzero` (`schema.ts:99`) |
| Income entries always positive | `CHECK entry_income_positive_allocation` (`schema.ts:100–103`) |
| Transfer entries always carry a `transfer_id` | `CHECK entry_transfer_has_id` (`schema.ts:104`) |
| Split must total 100 | `CHECK settings_pct_sum` (`schema.ts:58`) |
| Split values non-negative | `CHECK settings_pct_nonneg` (`schema.ts:60–64`) |
| Piggy balance = Σ confirmed piggy entries scoped to it | Derived at read time — never stored |
| Income auto-split sum = income amount (floor/remainder rounding) | Enforced by `addAutoSplit` logic (`repository.ts:131–133`): expense=floor, investment=floor, savings=remainder |
| Paired ±transfers share a `transfer_id` UUID | Enforced by the paired-write helpers; readable for auditing |
| `salaryDay` 1–31 | `CHECK profile_salary_day` (`schema.ts:32`); recurring template has same |
| Profile singleton id=1 | `CHECK profile_singleton` (`schema.ts:31`) |
| Settings singleton id=1 | `CHECK settings_singleton` (`schema.ts:57`) |

---

### Piggy Bank — Database & Data Flow

> Cross-references: `docs/planning/11-piggy-bank.md §4` (spec) · `docs/planning/02-data-model.md` (full schema)

#### `piggy_banks` table

Source: `src/db/migrations/0003_worried_mother_askani.sql` · Drizzle definition: `src/db/schema.ts:151–177`

| Column | Type | Nullable | CHECK | Meaning |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | PK, AUTOINCREMENT | Stable piggy identity used in all related `bucket_entries` |
| `name` | TEXT | NOT NULL | — | User-entered display name |
| `icon` | TEXT | NOT NULL | — | Material Symbols Rounded glyph name (e.g. `flight`, `home_filled`) |
| `goal_amount_paise` | INTEGER | NOT NULL | `> 0` (`piggy_goal_positive`) | Target goal in paise. Changing this via Edit updates the progress ring % |
| `monthly_amount_paise` | INTEGER | NULL | `IS NULL OR > 0` (`piggy_monthly_positive`) | Expected periodic contribution; NULL = manual / no fixed amount |
| `trigger_type` | TEXT | NOT NULL | — | `after_income_split` · `specific_date` · `manual` — determines contribution scheduling |
| `trigger_day` | INTEGER | NULL | `IS NULL OR BETWEEN 1 AND 31` (`piggy_trigger_day`) | Day of month for `specific_date` piggies; NULL for the other two types |
| `action_required` | INTEGER (bool) | NOT NULL | — | Seeded `false`; **never updated** — see F-06 in §5 |
| `pending_action_count` | INTEGER | NOT NULL | `>= 0` (`piggy_pending_nonneg`) | Seeded `0`; **never updated** — see F-06 |
| `status` | TEXT | NOT NULL | — | `active` (in progress) · `completed` (redeemed, archived) |
| `created_at` | TEXT | NOT NULL | — | ISO-8601 timestamp string |
| `completed_at` | TEXT | NULL | — | Set by `redeemPiggy`; NULL for active piggies |

Index: `idx_piggy_status ON piggy_banks(status)` — used by the live piggy reads in `usePiggyData`.

#### `recurring_templates` usage for `specific_date` piggies

When a piggy is created or edited with `trigger_type='specific_date'`, `syncPiggyTemplate` (`repository.ts:630`) creates or reactivates a `recurring_templates` row:

- `bucket_type = 'piggy'`
- `scheduled_day = piggy.triggerDay`
- `default_amount_paise = piggy.monthlyAmountPaise`
- `piggy_bank_id = piggy.id`
- `is_active = true`

When `trigger_type` changes to `manual` or `after_income_split`, `syncPiggyTemplate` calls `setRecurringActive(existingTemplateId, false)` — deactivating any existing template so `materializePendingRecurring` no longer fires for it.

`materializePendingRecurring` (`repository.ts:408`) is called on every render of `usePendingConfirmations` and `usePiggyDetail`. It finds all active templates whose `scheduled_day` is on or before today in the current cycle, and whose piggy does not already have a pending `bucket_entries` row for this cycle — then inserts a `status='pending'` entry. This is idempotent (the duplicate check prevents double-spawn).

`after_income_split` piggies: `syncPiggyTemplate` deactivates any template for these, so `materializePendingRecurring` never fires for them. Instead, a confirmed SALARY income spawns a PENDING action-required contribution — `spawnAfterIncomeSplitPendings(tx, incomeDate, now)` runs inside the salary-confirm TX in `confirmRecurringEntry` (income branch) + `confirmUpcomingIncomeEarly` (NOT `addManualIncome` — manual/freelance income doesn't trigger piggy contributions). It inserts a single PENDING piggy-side row (template-less) for each active after-split piggy (non-null monthly), once per cycle (any-status dedup on the cycle window anchored to `profile.salary_day`, else calendar month). The user then confirms it (→ `confirmRecurringEntry` piggy branch writes the Expense−/Piggy+ paired transfer) or denies it (→ `skipRecurringEntry`). NO credit is auto-written (Core Rule #1). F-03 ✅. Integration: `getPendingConfirmations` / `usePendingConfirmations` use a LEFT join (template nullable) so these template-less pendings flow through the action-required machinery (Home, piggy detail, Notification Center).

#### Paired ±transfer write pattern

Every Piggy Bank operation that moves money between Expense and a piggy writes exactly **two** `bucket_entries` rows in one SQLite TX, sharing a `transfer_id` UUID. Money is always conserved — the Expense side and Piggy side amounts are equal in magnitude, opposite in sign.

| Operation | Expense row | Piggy row | `kind` | `transfer_id` | Where |
|---|---|---|---|---|---|
| **Top Up** (manual) | `bucket_type='expense'`, `amount_paise=−N`, `status='confirmed'` | `bucket_type='piggy'`, `amount_paise=+N`, `status='confirmed'`, `piggy_bank_id=id` | both `'transfer'` | shared UUID | `writePiggyCreditRows` via `addPiggyCredit` (`repository.ts:1083`, `1138`) |
| **Pending contribution confirm** (specific_date piggy) | `bucket_type='expense'`, `amount_paise=−N`, `status='confirmed'` | existing pending `bucket_entries` row flipped to `status='confirmed'`; Expense side inserted fresh | both `'transfer'` | shared UUID | `confirmRecurringEntry` piggy branch (`repository.ts:557–601`) |
| **Partial Withdraw** | `bucket_type='piggy'`, `amount_paise=−N`, `status='confirmed'`, `piggy_bank_id=id` | `bucket_type='expense'`, `amount_paise=+N`, `status='confirmed'` | both `'transfer'` | shared UUID | `addPiggyPartialWithdrawal` (`repository.ts:1152`) |
| **Redeem** (full) | All confirmed piggy entries for this piggy effectively netted to 0 by the Expense+ row: `bucket_type='expense'`, `amount_paise=+balance`, `status='confirmed'` | `piggy_banks.status` set to `'completed'`; `completed_at` set; existing entries preserved for history | `'transfer'` (Expense row) | shared UUID | `redeemPiggy` (`repository.ts:976`) |
| **Delete** (return to Expense) | `bucket_type='expense'`, `amount_paise=+balance` if balance > 0; otherwise no Expense row written | All `bucket_entries` with `piggy_bank_id=id` deleted; `piggy_banks` row deleted | `'transfer'` if > 0 | shared UUID if > 0 | `deletePiggyBank` (`repository.ts:901`) |

**Custom-date pending contributions**: when `materializePendingRecurring` spawns a `status='pending'` entry for a `specific_date` piggy, it writes only the Piggy side row (`bucket_type='piggy'`, `status='pending'`). The Expense side is written at confirm time by `confirmRecurringEntry` — which inserts the Expense− row and updates the Piggy row to `'confirmed'` in one TX.

#### Balance derivation — `getPiggyBalance`

`repository.ts:837`:

```
balance = Σ amount_paise
          WHERE piggy_bank_id = id
            AND status = 'confirmed'
```

Pending entries are excluded from balance. After redeem: the Expense+ row is in the `expense` bucket, not the piggy bucket — so the sum of all confirmed piggy-bucket entries for that piggy nets to 0 after redeem (all are positive credits; the redeem doesn't write a negative piggy-side row). The completed piggy shows 0 balance by design.

#### Piggy Bank invariants

| Invariant | Enforcement |
|---|---|
| Piggy balance ≥ 0 at all times | `addPiggyPartialWithdrawal` bounds withdrawal to `getPiggyBalance()` (`repository.ts:1168–1173`) |
| Expense Allocated total unaffected by piggy ops | Piggy transfers move between `expense` and `piggy` bucket types — `allocation` entries (from income split) are never touched |
| Money conserved across transfer | Every Expense−N creates a Piggy+N (or vice versa) in the same TX sharing a `transfer_id` |
| Completed piggy balance = 0 (derived) | Redeem writes Expense+balance; all confirmed piggy-side entries sum to balance; the +balance lands in Expense not in piggy — so piggy sum stays at pre-redeem value visually. Actually the piggy entries are kept for history; balance is the pre-redeem total. The archived screen shows the history correctly. |
| `goal_amount_paise > 0` | `CHECK piggy_goal_positive` in migration `0003` |
| `monthly_amount_paise > 0` if set | `CHECK piggy_monthly_positive` in migration `0003` |
| `trigger_day` 1–31 if set | `CHECK piggy_trigger_day` in migration `0003` |
| `pending_action_count >= 0` | `CHECK piggy_pending_nonneg` in migration `0003` |

#### Repo ops index (piggy-specific)

| Function | Line | One-liner |
|---|---|---|
| `assertPiggyBank` (internal) | `repository.ts:605` | Reads piggy by id; throws if not found — guard used by all write ops |
| `syncPiggyTemplate` (internal) | `repository.ts:630` | Creates / updates / deactivates the `recurring_templates` row for a piggy based on its `trigger_type` |
| `insertPiggyBank` | `repository.ts:698` | Creates a new piggy row; calls `syncPiggyTemplate`; returns the new id |
| `updatePiggyBank` | `repository.ts:761` | Updates `name`, `icon`, `goal`, `monthly`, `trigger_type`, `trigger_day`; calls `syncPiggyTemplate` |
| `getPiggyBalance` | `repository.ts` (internal) | Σ confirmed piggy-bucket entries for one piggy |
| `getPiggyBankById` | `repository.ts` (internal) | Single piggy row by id; returns null if missing |
| `deletePiggyBank` | `repository.ts:901` | Returns balance to Expense via transfer; deletes all entries + the piggy row |
| `redeemPiggy` | `repository.ts:976` | Returns balance to Expense; marks piggy `completed`; preserves entry history |
| `writePiggyCreditRows` (internal) | `repository.ts:1083` | Shared helper that writes the Expense−/Piggy+ paired rows |
| `addPiggyCredit` | `repository.ts:1138` | Manual Top Up: calls `writePiggyCreditRows` |
| `addPiggyPartialWithdrawal` | `repository.ts:1152` | Partial Withdraw: Piggy−/Expense+ transfer, bounded by current balance |

#### Piggy data-flow diagram

```
User taps "Top Up" (or "Withdraw", "Redeem", "Delete", "Confirm contribution")
        │
        ▼
  Screen (topup.tsx / withdraw.tsx / redeem.tsx / [id]/index.tsx)
  — calls repo fn with amount in PAISE (integer)
        │
        ▼
  repository fn (addPiggyCredit / addPiggyPartialWithdrawal / redeemPiggy / deletePiggyBank / confirmRecurringEntry)
  — opens SQLite TX
  — generates transfer_id UUID
  — writes Expense bucket_entry (−N or +N, kind='transfer')
  — writes Piggy bucket_entry (+N or −N, kind='transfer', piggy_bank_id=id)
  — for redeem/delete: also updates piggy_banks.status / completed_at / deletes rows
  — commits TX atomically
        │
        ▼
  Drizzle change listener fires
        │
        ▼
  usePiggyDetail / usePiggyData / useHomeData re-run live queries
  — getPiggyBalance re-sums confirmed entries → new balance
  — progress % = balance / goal_amount_paise
  — screenState re-evaluated (active / goalReached / etc.)
        │
        ▼
  Screen re-renders with new balance + state
```

---

## §5 — Data-Flow Gaps & Flaw / Risk Tracker

### 🔴 Critical

| # | Severity | What's wrong | Where | Fix |
|---|---|---|---|---|

### ✅ Fixed This Session

| # | Was | Fix applied |
|---|---|---|
| F-02 | Spend tab empty-state only | All Expense views built: `(tabs)/spend.tsx` (4 states), `spend/add.tsx`, `spend/[id]/index.tsx`, `spend/[id]/edit.tsx`, `spend/transfer.tsx`, `spend/redistribute.tsx` |
| F-04 | `Alert.alert` placeholder in 3 places | All 3 replaced by real `ConfirmModal` in `(tabs)/income.tsx`, `home.tsx`, and `(tabs)/invest.tsx` |
| F-07 | "Add Income" CTAs were no-ops | `income/add.tsx` built; FAB + all CTAs wired |
| F-01 | Spend tab had no entry to Piggy | `(tabs)/spend.tsx` renders `ExpensePiggySection` (08-expense.md §11): "Start one" → `/piggy/create`, "See all →" header → `/piggy`, each ring/card → `/piggy/[id]`. (Was already wired; flag was stale — verified.) |
| F-03 | `after_income_split` piggies never contributed | **CONFIRMATION model (Core Rule #1 — no silent auto-credit).** A confirmed SALARY income spawns a PENDING action-required piggy contribution per active after-split piggy (non-null monthly), via new `spawnAfterIncomeSplitPendings(tx, …)` in `confirmRecurringEntry` (income) + `confirmUpcomingIncomeEarly` — NOT `addManualIncome` (salary-only). The pending is a template-less piggy-side `kind='allocation'` row (mirrors the specific_date piggy placeholder); the user CONFIRMS it (→ existing piggy branch writes the Expense−/Piggy+ transfer) or DENIES it (→ `skipRecurringEntry`). Once per cycle, any-status dedup. `getPendingConfirmations`/`usePendingConfirmations` switched to LEFT join (template nullable) so these flow through the action-required surfaces (Home / piggy detail / Notification Center). |
| F-05 | Home `PiggyChip` routed to `/spend` | Now `router.push('/piggy')` (`home.tsx`). |
| F-08 | FAB "New Piggy" stale-disabled | Already re-enabled in a prior session — `(tabs)/income.tsx` FAB pushes `/piggy/create`, no `disabled`. (Flag was stale; only a comment was fixed.) |
| F-11 | Home piggy summary hardcoded `{0,0}` | `useHomeData` now derives it live via `usePiggyData`: `count` = active piggies, `totalPaise` = Σ their balances. The Home chip (F-05) shows real numbers + routes to `/piggy`. |
| F-10 | Savings FAB + entry taps no-ops | All wired: `save/add.tsx`, `save/transfer.tsx`, `save/[id]/index.tsx` |
| F-14 | Piggy create had no discard guard | `useDiscardGuard` + `DiscardDialog` added to `piggy/create.tsx`, `piggy/[id]/edit.tsx`, `piggy/[id]/topup.tsx`, `piggy/[id]/withdraw.tsx` |
| F-24 | Amount-entry input wells hardcoded `prefix="₹"` (didn't follow the chosen currency symbol) | All 9 production input wells now `prefix={getMoneyPrefix()}`: `onboarding/salary.tsx`, `ConfirmModal.tsx`, `IncomeForm.tsx`, `ExpenseForm.tsx`, `PiggyForm.tsx` (×2), `PiggyAmountForm.tsx`, `TransferScreen.tsx`, `DestinationAmountCard.tsx`. Read-once-at-render is correct (symbol only changes from the Currency screen, a separate route; forms mount fresh on nav). `kit.tsx` intentionally keeps the literal (static showcase). |
| F-44 | Home ACTION-NEEDED rows confirmed via interim `Alert.alert` (the `@placeholder` at old `home.tsx:162`) — amount NOT editable, no PAID WITH, and it silently posted the TEMPLATE DEFAULT amount (`confirmRecurringEntry(id)` with no override) | Replaced with the shared popups, type-switched per pending bucket: income → salary popup (editable amount + split banner + Deny), expense → PAID WITH chips + overdue context, investment → SIP popup, piggy → `PiggyContributionModal` (live goal progress; generic fallback if the piggy row is unresolvable). The edited amount + payment method are now always passed. |
| F-45 | Entry LIST ROWS diverged across the 5 surfaces — 5 icon strategies (only Spend read the DB category icon; Home/Save/Invest keyword-guessed), Save's transfer glyph was `arrow_forward` (everywhere else `swap_horiz`), Save's spend fallback used the piggy-reserved `savings` glyph, Home rows were DEAD TAPS, Home split-share rows titled with the bare bucket name, meta wording/format drifted ("Auto-split" vs "Allocation", relative time vs dates) | ONE shared derivation: `src/util/entryRow.ts` (icon/headline/metaParts/detail-route, composing `entryVisual` color/sign) + `useEntryRowLookup` (4 archived-inclusive taxonomy lookups) + `ListItem.supportingParts` (element-wrapping `category · paid-with · date` meta). All 5 screens consume it; the 5 per-tab helper sets were deleted. Home rows tap → entry detail (piggy rows → their piggy). Split-share rows read "Income split (For X)" + the group's REAL historical percent via `useSplitIncomeByGroup` (`transactionGroupId` → income row; never current settings). |
| F-46 | UPCOMING Skip was a silent no-op (dismiss-only) on Spend AND Income — an already-paid bill's preview was un-dismissable; early-CONFIRM also left the UPCOMING row visible; day-29–31 templates showed an unclamped due date | Real early-skip: `skipUpcomingRecurringEarly(templateId)` writes a `status='skipped'` placeholder at the clamped next occurrence (shared `placeholderValuesForTemplate` builder — one row shape for materializer + skip). UPCOMING selectors hide occurrences whose cycle already has ANY templated row. Shared clamped cycle math in `core/date.ts` (`nextScheduledOccurrence`, `isInOccurrenceCycle`). Popup ✕ stays dismiss-only. |
| F-47 | Confirming a materialized pending recorded the entry on the OCCURRENCE date — confirming early wrote a FUTURE-dated ledger entry (and diverged from the early-confirm fns, which date today) | Product decision: confirm date = TODAY on every path. `occurrence_date` column (migration `0012`) pins which cycle a row settles; dedup/UPCOMING-hide key on `coalesce(occurrence_date, date)` (overdue confirms neither re-spawn nor eat next cycle). Bonus: after-split piggy dedup's empty on-day window fixed via inclusive `salaryCycleWindow` (multi-job double-spawn). |
| F-48 | Confirm popups asserted user vocabulary — "Monthly SIP", "SALARY FROM" (wrong for multi-job/rent/freelance income templates), piggy chip hardcoded "Goal piggy" + `savings` glyph | Copy is structural or data-derived: "RECURRING INCOME" overline, context = "Repeats monthly · Nth" from the template's real `scheduledDay` (`ordinal`), piggy category line = real trigger ("After salary" / "Monthly · 5th" / "Manual"). Amber reserved for genuine attention (overdue) only. |
| F-50 | Negative Investment "Ready" hero rendered as a POSITIVE accent figure — ₹20,000 buy vs ₹13,508.50 ready showed "₹6,492" purple (DB −₹6,491.50); `(tabs)/invest.tsx` fed `formatRupees` (abs) + hard-wired accent. Same unsigned rendering lurked in transfer previews, redistribute balances, piggy Top Up banner, budget-low notification | `BucketSummaryCard` takes raw `remainingPaise` and OWNS sign + colour (`formatSignedRupees`, `theme.red` < 0) — `accentColor` prop removed, so no tab can repeat it. 6 other sites signed; invest/save/piggy warnings get an "already negative" wording. Commit `0ef8e84`. Verified on device. |
| F-51 | Legacy recurring templates with NO category (saved before it was required — shipped to testers) kept spawning uncategorised pendings; `ConfirmModal` only DISPLAYED a category, never asked. Four more writers produced category-less data (manual add/edit with Recurring ON, early expense confirm never wrote `expense_category`, early income hard-coded `'Salary'`, pending income fell back to `'salary'`) | Popup asks (`askCategory`) when the ROW has none; Confirm blocked with red "Pick a category" until picked; ONE transaction confirms the row, the template adopts the pick (if still null) and the template's other uncategorised PENDING rows get it (never asked twice; confirmed history untouched). `assertCategory` guard on 8 repo write fns; recurring editor requires a category for income/expense/investment. `confirmRecurringEntry(entryId, { amountPaise, paymentMethod, category })`. Commit `7634691`. Verified on device (Krishna → House Expenses; sibling pending back-filled). |
| F-52 | Required-pill forms silently DISABLED their CTA — no reason shown (the `showError` path was unreachable); Spend add had no over-balance warning (Savings/Invest/Piggy did) | CTA always tappable; invalid tap shows a red reason under each missing group (shared `ChipGroup` error caption) on all Spend/Save/Invest/Income add + edit screens. `util/overBalance.ts` warning (incl. "already negative") on spend/save add + spend edit (delta); warn-only. Commit `7634691`. |
| F-53 | Home hero read "− ₹7,619" in ACCENT PURPLE while pending confirms existed (`actionNeeded` pre-empts `overBudget`); Daily Budget read "− ₹7,619 per day · 1d to salary" in plain text | Hero AND Daily Budget key on the balance SIGN in every state (`isOverspent`): hero `theme.red`; tile "₹0" red + "over by ₹X" + red icon. Banner / "You're over budget" context still key on `screenState`. User decision — overrides 04-home-screen.md's "hero stays normal". Commits `bfad34d`, `a132204`. Verified on device. |
| F-54 | Early confirm/skip (`confirmUpcoming{Income,Expense}Early`, `skipUpcomingRecurringEarly`) deleted EVERY pending row of the template — would wipe an older overdue cycle. Latent: UPCOMING hides templates that already have a pending, so not user-reachable today | Delete scoped to the target cycle via `inCycleWindow` (repository) built on the new single cycle definition `occurrenceCycleBounds` (`core/date.ts`), which the materializer + `isInOccurrenceCycle` now share. Commit `a4c50dc`. Reload verified no duplicate pendings. |
| F-49 | Assorted input/overlay bugs: BottomSheet's bare `Gesture.Pan()` stole horizontal swipes (icon-picker grid unscrollable); Switch OFF-thumb invisible in dark mode (bg-on-bg); notification threshold committed `Number(text)` → `NaN` on comma text; big `inputTextStyle` fonts clipped descenders (₹22,000 read "22.000"); `Chip variant="inset"` had NO inset shadow (flat tint only) | Pan direction-gated (`.activeOffsetY(10)` + `.failOffsetX(±10)`); thumb fills `theme.textMuted` (gray→accent crossfade); threshold parses via shared `parseRupeesText`; named input styles REPLACE `typography.body` instead of layering (body's 21px lineHeight was the clipper); inset chips get surround fill + `insetSm` (one-material rule). |
| F-56 | Fabric crash on going back (🔴 after the 2026-12 emulator QA reproduced it; GitHub #5(c)): `addViewAt: failed to insert view … The specified child already has a parent` (`SurfaceMountingManager`) on "Keep all in Expense" (3/3), piggy Create (2/2) and Top Up after picking an amount — red box in debug, app closes in release. The data write always succeeded. Root cause: press-feedback styles flipped Fabric view flattening. expo-linear-gradient renders a plain wrapper `View` around its gradient + children, and the ghost Button is a plain `View`; with `transform: []` / `opacity: 1` Fabric flattens them away, with the pressed `scale`/`opacity` it materializes them. So a press REPARENTS the label natively, and when that mutation lands in the same mount batch as `router.back()`, react-native-screens is still holding the popped screen's views for its exit transition (removed children keep their parent), so the INSERT throws. Timing-dependent, which is why spend/add and Withdraw seemed safe. | `collapsable={false}` on every press-feedback wrapper inside a `Pressable` render function, so press state only changes props, never the native hierarchy: `Button` (primary `LinearGradient` + ghost `View`), `IconButton`, `Chip` (selected), `Fab`, `FabMenu` (pill + trigger), `Radio`, `Checkbox`, `SplitSetter` Edit link, `BottomNav` tab. No dependency change. Emulator-verified at dev@0c78ce7+fix: piggy Create 3/3, Top Up (fresh ₹0 piggy, chip amount) 2/2, Keep-all 3/3, plus Withdraw and spend/add, all with zero `already has a parent` in logcat (before the fix: Create crashed 1/1 on the same script). |
| F-63 | GitHub #6 — orphan transfer rows left by a deleted piggy could be deleted on their own, creating or destroying money. `deletePiggyBank` writes the return pair and then hard-deletes every row with that `piggy_bank_id`, so the EXPENSE side of every piggy transfer (Top up −X, withdrawals, contributions, "Balance returned — piggy deleted" +X) survives with no partner; the Expense detail still offered Delete and `deleteTransferPair` removed the lone row (₹46,000 vanished on the emulator). The dialog also claimed "both sides … removed together". | Option A (user, 2026-12): lock them, keep history; `deletePiggyBank` unchanged. An ORPHAN = the only row carrying its `transfer_id`, detected by the missing partner (no column/migration, so rows from piggies deleted before the fix are covered). Shared predicate `isOrphanTransfer` (`repository.ts`, exported via `@/db`) + repo guard `assertNotOrphanTransfer` in `deleteTransferPair`, `deleteEntryById` and `updateExpenseEntry`. `useExpenseEntry` exposes race-free `isOrphanTransfer` + `pairLoaded`; spend/save/invest `[id]` detail screens hide Delete for orphans (and until the pair is loaded) and show a lock Banner "Part of a deleted piggy"; the pair-dialog fallback no longer claims a pair that doesn't exist. Emulator-verified: piggy created → Top Up ₹5,000 → Withdraw ₹1,000 → deleted; Expense returned exactly to its pre-piggy value; all 3 leftover rows (Top up, Withdraw, Balance returned) show the lock banner with no trash; a normal Savings→Expense ₹777 transfer still shows Delete and the dialog removed both sides. Edge: the `[id]/edit` screens would now throw (uncaught) if an orphan were opened by deep link — unreachable from the UI. |
| F-64 | Notification Center: the pending INCOME card's "Edit" button SKIPPED the salary (`useNotificationFeed` built `{ kind: 'skipPending', label: income ? 'Edit' : 'Skip' }` and `notifications.tsx` ran `skipRecurringEntry`; since `0b08755`). The salary vanished from Home/Income ACTION NEEDED with no un-skip path. The card's one-tap "Confirm" also posted the template default without letting the user see/edit the amount (same problem as F-44). | Income cards now carry two `route` actions, Edit and Confirm, both to `incomeConfirmRoute(entryId)` → `/income?confirm=<id>` (one shared helper in `useNotificationFeed.ts`, added to the `FeedRoute` union). `(tabs)/income.tsx` reads the `confirm` param, finds that row via the read-only `getPendingConfirmations()` (income + pending only), opens the existing Confirm Salary popup exactly like a row tap (`onPendingPress`), then always clears the param with `router.setParams({ confirm: undefined })` so back/refocus never re-opens it; a missing/resolved id opens nothing. Non-income cards keep real Skip + one-tap Confirm; the piggy branch is untouched (F-55). Emulator-verified: Edit → Income tab with the popup open and the ₹50,000 amount editable; Confirm → same popup; edited to ₹49,000 → the split posted ₹49,000; closing the popup and refocusing the tab didn't re-open it; Skip on a piggy-contribution card still skipped. |
| F-65 | Part of GitHub #5(c): the redistribute prompt (Spend "Cycle ending" tile + the Center's "You saved ₹X this cycle" card, both on `redistributeDue`) fired ON salary day, right after the salary was confirmed. Two duplicate next-salary functions disagreed on salary day itself: `useHomeData`'s `daysToSalary` was strictly future (salary day → 30/31), `useExpenseData`'s `daysUntilCycleEnd` used `>=` (salary day → 0 ≤ `REDISTRIBUTE_LEAD_DAYS`). | One shared helper `daysToNextSalary(salaryDay, today)` in `core/date.ts` — whole days to the next salary occurrence STRICTLY after today, clamped per month for 29–31; both hooks use it and their copies are deleted (Home keeps null → null; Expense keeps null → days to month-end). `REDISTRIBUTE_LEAD_DAYS` and the `balancePaise > 0` gate unchanged, so the prompt now shows only the day before salary. Not copies (left alone): `(tabs)/income.tsx` `nextSalaryDate` (today-inclusive on purpose for "Salary due today" — but UNCLAMPED, a latent F-15-style overflow for days 29–31) and `notifications/recurrence.ts` `dayBeforeSalary` (returns a day-of-month). Emulator-verified (adb root + date): salaryDay 23 → Jan 22 tile shown, Jan 23 (salary day, after confirming) none, Jan 24 none; Home still reads "31 days to salary" on salary day. salaryDay 31 → Apr 29 tile (Apr 30 clamped), Apr 30 none, May 1 none; Feb 27 2027 tile (Feb 28 clamped), Feb 28 none (the Center showed the Feb 27 alert only as EARLIER history), Mar 1 none. |
| F-55 | Money could move OUT of an empty/negative Expense into a piggy, breaking rule 9: `TransferScreen` and redistribute blocked, but Piggy Top Up only warned (`PiggyAmountForm` `ctaEnabled: amtPaise > 0`) and confirming a piggy contribution (recurring or after-salary pending → `confirmRecurringEntry` piggy branch) wrote Expense−/Piggy+ with no balance check. | One shared helper `transferBlockReason(sourceLabel, amountPaise, sourceBalancePaise)` in `util/transferGuard.ts` returns the block reason ("Nothing available in {X} to move right now." / "Only ₹X available in {X}." — reworded in F-77); `TransferScreen`, `PiggyAmountForm` (Top Up: reason shown once since F-78a — bucket block in a warn banner, amount block as a field error; CTA no-op) and `PiggyContributionModal` (new required `expenseBalancePaise`; Confirm disabled + reason under the amount via new `ConfirmModal.amountError`; Skip always works) all use it. Callers pass `useBucketBalance('expense')` / `home.expenseBalancePaise`; the Notification Center no longer confirms a blocked piggy contribution in one tap — it routes to the piggy detail. Repo guard `assertExpenseCanFund` throws in `addPiggyCredit`, the `confirmRecurringEntry` piggy branch and `redistributeLeftover` (total of all legs). Spends, Savings withdrawals and Investment buys stay warn-but-allow (`addSavingsWithdrawal` / `addManualInvestment` untouched). Emulator-verified: Top Up blocked at Expense ₹0 and at −₹6,349.50; at ₹500, ₹501 blocked "Only ₹500" and ₹500 allowed (Expense → exactly ₹0); Home ACTION NEEDED contribution blocked at negative Expense, edited ₹500→₹300 at Expense ₹300 posted the paired rows and landed on ₹0; Center Confirm on a blocked contribution routed to the piggy detail without moving money; after-salary pending blocked, Skip marked it skipped without touching Expense; Withdraw, Redeem and Delete all worked at negative Expense; `TransferScreen` still blocks (non-positive Expense, and Savings ₹50,000 > ₹46,800). |
| F-06 | Piggy detail never showed its pending contributions and the list card's "Action required" badge never lit: both read `piggy_banks.action_required` / `pending_action_count`, which nothing ever updates (`583bd8a`). | "Action needed" derives from the live pending rows (`usePiggyDetail` `pending.length`; `usePiggyData` one grouped pending-count query per list). NEEDS CONFIRMATION also renders on a goal-reached piggy so leftover pendings stay resolvable; goal-reached still wins the hero. Columns kept, marked UNUSED in `schema.ts` (no migration). Emulator: section + badge show; Confirm writes the pair; Confirm blocked at Expense ₹0 with Skip working (F-55 B4). |
| F-66 | A goal-reached or redeemed piggy kept spawning pending contributions: neither spawner checked the piggy (redeem leaves the template active) (`43fffec`). | Shared `piggyAcceptsContributions` (active AND balance < goal) in `materializePendingRecurring` and `spawnAfterIncomeSplitPendings`; checked at spawn time so a withdrawal below goal resumes on its own; `currentOccurrence` yields one occurrence so no back-fill burst. Emulator: no spawn at goal (incl. 4 months of clock travel), exactly one after dropping below. |
| F-67 | Duplicate pending ("Pay" twice on Home) when a recurring entry was logged on its own due day: "Mark as recurring" (and Edit's Recurring toggle) never linked the entry to its new template, so the materializer's cycle dedup couldn't see the occurrence was settled (`406c841`). | The source entry is stamped as the template's first occurrence (`recurring_template_id`, `occurrence_date`, `is_recurring`) in the same transaction; shared `insertRecurringTemplate`; `entryOccurrenceKey` (= SQL `coalesce(occurrence_date, date)`) + a `usePendingConfirmations` one-row-per-(template, occurrence) dedup as defence in depth. Old duplicates on devices are not auto-repaired. |
| F-68 | Income tab's next-salary date overflowed for salary days 29–31 (raw `new Date(y, m, salaryDay)`) (`8b8e1c6`). | Uses `nextScheduledOccurrence` (today-inclusive, clamped); `daysToNextSalary` now builds on it, so the clamp maths lives in one place (0 mismatches vs the old helper over 2026–2028 × days 1–31). |
| F-69 | Edit deep links for transfer rows threw uncaught on save (orphans hit the F-63 guard; intact pairs would be edited one-sided) (`0ab51c4`). | `spend/save/invest/[id]/edit.tsx` `Redirect` any `kind='transfer'` row to its read-only detail (`entryDetailPath`). |
| F-70 | `BucketSummaryCard` stats dropped the minus sign (Allocated −₹3,499.50 showed "₹3,500") because tabs passed preformatted `formatRupees` strings (`ca94c8a`). | The card takes `allocatedPaise`/`spentPaise` and signs + reds every figure via one `figureColor` rule. |
| F-62 | `/spend/redistribute` was reachable with Expense ≤ 0 via the `cycle_nudge` push / Center / deep links (`70b8774`). | `useBucketBalanceState` (`loaded` flag) + a once-on-first-load check via `transferBlockReason` swaps the form for an info Banner + "Back to Expense" (`dismissTo`); a full redistribute's drop to ₹0 mid-exit doesn't flip it. |
| F-57 | Deleting a recurring template left its pending rows behind; decision was pending (`4d1ec15`). | **Decision (user): KEEP them** — real unconfirmed obligations (Core Rule #1). Audit showed every surface already renders/confirms from the row; contract comments fixed and the template delete dialog now names how many confirmations stay in Action Needed (`getPendingCountForTemplate`). Emulator: deleted templates' leftovers confirmed + skipped from Home and the Center. |
| F-58 | Switching a piggy's trigger silently skipped its pendings — and even a rename of an after-salary piggy did (`9bd519d`). | Skip only on a real trigger change (`piggyTriggerSwitchSkipsPendings`); the edit screen shows "N pending contributions will be skipped" (Cancel/Continue) via `getPiggyTriggerSwitchSkipCount`; no dialog when 0. |
| F-59 | Changing a template's `scheduledDay` spawned a duplicate pending (reproduced: day 10 → 8 left Dec 10 + Dec 8) (`7c12525`). | `rekeyCurrentPendingToDay` moves only the current cycle's PENDING row to the new day in the same month, in the template-update transaction; also applied to custom-date piggy day changes. Known edge: a paused month can surface as one overdue row. |
| F-60 | Confirm popups: no category on expense popups; PAID WITH defaulted to Cash; due-date format differed Home vs Spend; early paths dropped the template note (`f6af18e`). | Category line shown; `ConfirmModal` `paidWith` seeds the row's/template's method else none, and an unpicked payment shows a red reason (required, like the add/edit forms); shared `formatShortDate` ("Sep 3") + `overdueContextLine`; early expense + income carry the note; the Center routes a payment-less expense confirm to Spend. |
| F-61 | Heroes ₹1 off their stats (half-rupee paise rounded independently), and money inputs stripped the dot ("450.50" → ₹45,050) (`328cd49`). | **Decision (user): support 2 decimals end to end.** `util/moneyInput.ts` (decimal-pad, live Indian grouping, exact paise parser, 2-decimal + 12-digit caps) on every money field; `formatRupees` shows paise only when non-zero ("₹42,500.50", "₹1,200"); shared `core/paise.ts` + `core/split.ts` so split previews match written rows to the paisa; display heroes shrink-to-fit. Storage unchanged. |
| F-30 | Tapping a delivered reminder never deep-linked: nothing listened for notification responses (`8c3f96e`). | `NotificationResponseSync` (`_layout.tsx`) handles warm taps and cold-start `getLastNotificationResponse()`, once per request id + delivery date; `notifications/deepLink.ts` `reminderRouteFrom` whitelists routes. A cold-start tap is handed to `OnboardingGate` (`setLaunchRoute`) because the tab pager's initial `onIndexChange(0)` snapped a pushed route back to Home. Verified warm, after `kill -9`, and to a stack route (Back → Home). |
| F-31 | Toggles saved ON even when OS permission was denied (`4e9326b`). | `setToggle` returns early unless permission is granted. **Open follow-up:** permission revoked LATER leaves switches ON and nothing reschedules on re-grant until a settings change/relaunch (needs an AppState permission re-check). |
| F-32 | Budget-low alert used the default channel and ignored quiet hours (`c618db9`). | `deliverBudgetAlert` posts on `hundi-reminders` with a fixed id, deferred to the quiet window's end (`quietWindowEndAfter`); the reconcile cancels everything except a deferred alert; `cancelBudgetLowAlert` withdraws it when the balance recovers; the alert taps through to `/spend`. |
| F-38 | Leftover nudge had F-37's clamp collapse for salary days 29–31 (`da7308a`). | Shared `scheduleDayBeforeSalary` serves both the heads-up and the nudge; `recurrence.ts` uses `clampDayToMonth`, and `salaryHeadsUpOccurrences` is renamed `dayBeforeSalaryOccurrences`. Verified salary day 31 across Jun 2027–Feb 2028. |
| F-39 | OS reminder still fired for a cycle skipped/confirmed early (`cf26ca8`). | `getSettledRecurringOccurrences` (62-day lookback) + `settledFilter` drop settled occurrences via `isInOccurrenceCycle`; a template uses dated triggers only while an occurrence is dropped, else one MONTHLY trigger; the salary prompt drops only when every same-day income template is settled; `useRecurringSettlementStamp` re-runs the reconcile on every confirm/skip/edit/delete. |
| F-71 | The cycle_nudge OS push still fired after "Keep in Expense" (from GitHub #5c) and with no leftover (`fd277f7`). | Shared `notifications/redistributeAlert.ts` key; `nudgeSettledFilter` drops kept cycles and the coming cycle's nudge when `getExpenseBalance() <= 0`. |
| F-67 repair | Old duplicate recurring pendings stayed on devices after the F-67 fix (`525af55`). | **Decision (user): one-time repair.** Data-only migration `0014_dedupe_recurring_pendings.sql`: links the provable unlinked source entry (exact bucket/kind/amount/description/category match, created within 5 s of the template, same local day as a pending, unique both ways), deletes pendings a confirmed row already settles, and keeps one of two pendings for the same occurrence. Idempotent; never deletes confirmed/skipped rows. Not covered (user Skips): Edit-toggle-era dupes, later-edited templates, double-confirmed dupes. |
| F-33 | Budget threshold accepted ₹0 and lost an edit on back (`ff8e16d`). | Must be > ₹0 with an inline TextField error; a pending-edit ref plus unmount commit save a valid edit on AppBar/hardware back; the repo rejects ≤ 0; a legacy ₹0 shows the error. |
| F-34 | Quiet hours start == end silenced nothing (`a1e249f`). | `isEmptyQuietWindow` + a `TimePicker` `validate` prop refuse the save with "Start and end can't be the same time". A legacy same-time window keeps its switch ON and the row reads "Silences nothing. Tap to fix". |
| F-35 | Dated (days 29–31) reminders had a 12-month horizon that only rolled on cold start (`1f6982a`). | `useForegroundDay` adds today's key to the NotificationSync signature, so the first foreground of each new day reconciles. 12 months kept; the accepted limit (no app open for 12 months) and the ~500-alarm cap (realistic: 34–44; ~38+ dated templates to hit it) are documented on `ROLLING_MONTHS`. |
| F-72 | Over-budget Notification Center card showed the balance unsigned (QA #10) (`d9e9fe5`). | Uses `formatSignedRupees` ("− ₹6,349.50"). Older log rows keep their stored unsigned text. |
| F-73 | Overlapping reconciles each left a full schedule behind, so reminders could post 2–3× (`788f24d`). | `rescheduleNotifications` queues behind the previous run (`reconcileNotifications`); verified 3 quick toggles leave exactly 44 pending. |
| F-74 | Onboarding salary needed a digit cap (QA). | Already covered by F-61: `onboarding/salary.tsx` uses the shared `moneyInput` helpers; verified 15 typed digits stop at 12 (well inside MAX_SAFE_INTEGER as paise). No commit. |
| F-75 | Onboarding stepper labels truncated to "Sal…" (`dae011e`). | `Stepper` labels get a 64 px (`spacing.s8`) width centred under the 28 px dot. **Not reproduced:** "Back under the gesture bar". `OnboardingScreen` already pads `s5 + insets.bottom` and clears gesture, 3-button and narrow layouts on the emulator; possibly MIUI with a hidden gesture hint (0 inset), which needs the original device. |
| F-76 | Home's day-1 empty state hid the pending salary (`df4542b`). | Shared local `ActionNeededBlock` renders in both layouts; the empty branch scrolls so the hero card isn't clipped. Verified fresh onboarding → confirm from Home → atomic split. |
| F-77 | Intro receipt showed "₹5000"; transfer-block copy read as scolding (`24c255a`). | Receipt rows use paise + `formatSignedRupees`. `transferGuard` copy: "Nothing available in {X} to move right now." / "Only ₹X available in {X}."; the blocked Top Up banner title matches the unblocked "Comes out of your Expense budget". |
| F-78 | F-55 polish (`dca431c`, `c80983d`, `61073e2`). | (a) Top Up shows the block reason once (bucket → banner, amount → field error). (b) Withdraw error "Only ₹X available in this piggy." replaces the stale "between ₹1 and …". (c) TOP CATEGORY caption puts the amount and "N% of spend" on two lines. |
| F-79 | Permission revoked later left switches ON with nothing scheduled, and a re-grant rescheduled nothing (`60eead7`). | `useNotificationPermission` (read on mount + every foreground) is in the NotificationSync signature; the settings screen shows switches OFF while denied (saved prefs kept) with a warn banner "Notifications are off for Hundi" + "Allow notifications". |
| F-80 | Editing a template's amount/description (or a piggy's name/amount) left stale reminder text (`d069250`). | The NotificationSync signature includes each template's `piggyBankId`, `defaultAmountPaise` and `description`. |
| F-81 | Redeemed, goal-reached or deleted piggies kept getting "contribution is due" reminders (`c48b7b9`). | Shared `piggyAcceptsContributionsAt` / `piggyTemplateAcceptsContributions` (F-66 rule, one place) gate the scheduler; the signature tracks contributing piggy ids. Template-row handling was decided later (F-85): delete removes it, redeem keeps it by user choice. |
| F-82 | A currency change left reminder bodies with the old symbol (`63234df`). | `settings.currencySymbol` is in the NotificationSync signature. |
| F-83 | A budget-low alert that triggered while permission was denied was lost (latch set, nothing delivered) (`411d75f`). | `decideBudgetAlert(…, canDeliver)` doesn't latch an undeliverable alert, so a re-grant fires it once. |
| F-40 | Raw `'#00000099'` FAB scrims on Home, Invest and Save (`8034d16`). | All use `theme.scrim`. Noted for a later sweep: ~25 white-on-gradient `'#FFFFFF'` literals (tokens `white`/`whiteSoft` exist), a raw `ProgressBar` gradient pair, the scheduler `lightColor`. |
| F-41 | Accent ghost Cancels competed with accent primaries (`8f90410`). | `Dialog` auto-mutes a ghost beside a primary/danger action; `AddCategorySheet` and `IconPickerSheet` Cancels pass `muted`. |
| F-43 | ConfirmModal name tied the amount at h2 (`e032943`). | **Decision (user):** name stays h2, amount `h1`, stepping down to `h2` only when a long amount won't fit. Known: a 12-digit amount with paise still scrolls at h2 (unchanged; an h3 step would break "amount wins"). |
| F-42 | Reanimated render-time `.value` writes spammed Metro (`f576f28`). | Shared `useModalEntrance` hook (effect-based) in all six modals; warnings 14 → 0. |
| F-28 | Empty-state bell was a no-op. | Already fixed: the shared `(tabs)/_layout.tsx` AppBar bell opens `/notifications` and `BucketEmptyState` no longer has a bell. No commit. |
| F-17 | Archived contributions tinted amber (`599bc8e`). | Accent, matching the active detail. The active detail's goal-reached row is emerald; the archived one stays accent unless parity is wanted. |
| F-18 | `DetailRow` duplicated (`f4c774c`). | Shared `components/DetailRow.tsx`, 15 rows across piggy Active/Archived and the four entry-detail screens; kit §26 dogfoods it. |
| F-21 | Dev-only `smokeTest.ts` (`60f617f`). | **Decision (user): deleted.** |
| F-84 | No notification permission until the user found Settings → Notifications (`f90cabe`, `9be3a56`). | **Decision (user):** the OS prompt shows once when the user first reaches Home, after any ConfirmModal closes. Migration `0016` adds `app_settings.notification_prompt_asked`, because Android 13+ reports `denied` before the first ask. A Settings-triggered prompt also sets the flag. Accepted: pre-update denials and pre-0016 backup restores see the prompt once more. |
| F-85 | Deleting a piggy left its recurring template active and a blank edit screen (`abb12df`, `5f266e1`). | **Decision (user):** delete removes the template (same transaction) and migration `0015` drops existing orphans; `usePiggyDetail` leaves screens for a missing piggy. **Redeemed piggies keep their template, listed and editable, by user choice** (not a bug). |
| F-16 | The splash's own 1.8 s jump to onboarding could race `OnboardingGate` (`26785f7`). | `app/index.tsx` only renders `<Splash />`; the gate is the single routing source. If the DB never bootstraps, the app stays on the splash. |
| F-12 | Dead `getInvestmentSummary` (`3968815`). | Deleted with its type and exports. |
| F-86 | Onboarding step names copied into six screens (`1db8179`). | `core/onboardingSteps.ts`: `ONBOARDING_STEPS` + `onboardingStepIndex()`. |
| F-87 | Six unused exported repository reads (`e49306b`). | **Decision (user): deleted** (`getActivePiggyBanks`, `getCompletedPiggyBanks`, `getActivePiggiesWithBalance`, `getPiggyEntries`, `getCategories`, `markNotificationRead`); `getAutoSplitGroup`, `getPiggyBankById`, `getPiggyBalance` are now internal. |
| Lint | Baseline of 19 errors / 15 warnings (`8ee03ee`…`3c1efca`, 10 commits). | 0 / 0 with no new disables or config changes: `useAnimatedValue`, a dirty-dep discard guard, `useId` gradients, BottomSheet `get()/set()`, reseed-during-render pickers, and `useDbBootstrap` chaining `migrate()` + seed (a seed failure now surfaces as `error`). Two pre-existing exhaustive-deps disables lack a reason comment (`PiggyForm.tsx`, `PiggyAmountForm.tsx`). |
| F-91 | Release builds were signed with the debug key (`a9b6990`). | `plugins/withReleaseSigning.js` signs release with the user's PKCS12 upload key from four `HUNDI_UPLOAD_*` Gradle properties (outside the repo) and fails the release build if they're missing, never falling back to debug. Upload cert SHA-256 `72:E0:81:78:…:18:46`. Runbook: `docs/deployment/tester-apk-build.md`. Testers on debug-signed ≤ 1.0.2 must export → uninstall → install → import once. |
| F-92 | No way to learn about new versions once Hundi ships as GitHub Releases (`0c0f70e`). | Once-per-24 h unauthenticated check of `dev-arctik/hundi` releases/latest; dismissible Home banner and a Settings "Check for updates" row; migration `0017` adds `update_last_checked_at` / `update_dismissed_version`. Known: a found release isn't remembered across a relaunch within 24 h; the empty-state Home shows no banner. |
| F-88 | A cold-start tap on Android's collapsed notification group opened Home, not the reminder's tab. | **Documented, no code change (user decision).** Android 15 auto-groups 2+ Hundi notifications, and tapping the collapsed group sends a plain launcher intent with no notification response, so Home is correct. Tapping the reminder row itself (expanded) lands on its tab cold and warm (verified 3/3 on a release build). |
| F-89 | An income template on the salary day (e.g. rent) got no reminder of its own; the salary prompt covered every income on that day. | Explicit `recurring_templates.is_salary` (`9512de4`, `57be740`): migrations 0018 (column) + 0019 (backfill only when unambiguous: the earliest Salary-category template on `profile.salary_day`, else the single one, else none). The payday prompt, heads-up and nudge follow the flagged template, and `profile.salary_day` follows its day. Other payday income gets its own reminder. No flag means the old behaviour. "This is my salary" toggle in the recurring editor. |
| F-90 | Dev-only LogBox on cold start: "Can't perform a React state update on a component that hasn't mounted yet" (ContextNavigator). | **Documented, upstream (user decision).** It comes from expo-router's own NavigationContainer fork (`useLinking` sets state from `getInitialURL` during the first render), not Hundi code. It wasn't reproducible, and the lost state is cleared by `onReady`. Revisit on an expo-router upgrade. |
| F-92b | The update banner vanished after a relaunch within 24 h of finding an update. | `aa7ce3f`: migration 0020 stores `update_available_version` / `update_available_url`. The banner reads them and they clear once the installed version catches up. |
| F-93 | Releases were manual, with checks spread across the runbook, and the APK was 127 MB. | `4a02b20` `scripts/release.sh` (with `--dry-run`): checks for a clean tree, a free tag and a version newer than the latest release, then runs tsc + lint, prebuild, `assembleRelease -PreactNativeArchitectures=arm64-v8a`, and checks for exactly one signer with the upload-key SHA-256, matching badging and arm64-only libs. Then it pushes dev, publishes the public snapshot and runs `gh release create --latest`. The APK is now 55 MB, and 32-bit-only phones are unsupported. |
| F-94 | Security review: the stored Download URL was trusted on read, so a crafted backup import could plant a link the banner would open. | `734c0c3`: `trustedReleaseUrl` only accepts `https://github.com/dev-arctik/hundi/releases/…` (on parse, on read and on open), and `importAllData` nulls the four update-check columns. |
| F-95 | Importing a backup made by 1.0.3 left every template unflagged (no `isSalary`), and the 0019 backfill never re-runs. | `c8d14f2`: `importAllData` normalises flags. A pre-flag backup triggers the backfill. A single flag on an income template round-trips. No flag in a 1.0.4+ backup stays unflagged. Several flags or a non-income flag are cleared and then backfilled. The backfill runs the frozen `0019_backfill_salary_flag.sql` itself (one copy of the rule). |
| F-96 | The Download-link check matched a prefix, so `…/releases/../../other/repo` passed. | `236d2e0`: `trustedReleaseUrl` does raw pre-checks (whitespace, backslash, any authority `:`, dot segments in any percent-encoding) and then requires a WHATWG `URL` with https, host exactly `github.com`, no credentials or port, and a path under `/dev-arctik/hundi/releases/`. 31-case table passes on node and Hermes. A query string is still accepted (same GitHub page). |
| F-97 | Updating meant downloading the APK in a browser, finding the file and opening it. | One shared store (`src/updates/updateStore.ts`) drives the Notification Center's `UpdateCard` and Settings' `UpdateRow`; Home itself shows no update card, only +1 on the bell badge until the update is installed or skipped (user decision): ask GitHub again → download to `cache/updates` with progress and Cancel → check the exact size → open Android's install screen (`expo-intent-launcher`, `REQUEST_INSTALL_PACKAGES`). A finished file is named by version and size, so it is reused after a refusal or relaunch; leftovers are cleaned at start. The browser stays as the fallback. No migration. Verified on an Android 15 emulator: a test build labelled 1.0.4 updated itself to the published 1.0.5 with data intact, plus cancel, restart, offline, killed mid-download, refused permission and skip. Google Play restricts this permission, so a Play build would need it removed. |
| F-98 | Home's TOP CATEGORY and Income's cycle figure reset on the salary's due day even when the salary hadn't come (user report: blank tile on 31 Dec). | User decision: a cycle runs until the next salary is confirmed. `currentSalaryCycle` (`@/core/date`) + `useSalaryCycle` start it at the latest confirmed row of the `is_salary` template; bonuses, other recurring income, pending and skipped salaries never start one. Never confirmed → scheduled day; no salary template → calendar month. The tile says "No spends since salary", the Income chip "since last salary". Days-to-salary, daily budget, redistribute and reminders still use the salary day. No migration. |
| F-99 | The icon catalog had 47 goal-themed glyphs, and the category forms showed only the first 30 without search. | 179 glyphs in 15 groups (`src/data/iconCatalog.ts`), everyday spending first, with Indian search words. `IconPickerGrid` is one searchable, virtualized picker for `IconPickerSheet` and `AddCategorySheet`; `CategoryIconGrid` is a 15-icon quick-pick + "More icons". New categories default to the neutral `category` glyph. `BottomSheet` now pads above the keyboard and is capped to the window height, which affects every sheet. |

### 🟡 Medium (still open)

| # | Severity | What's wrong | Where | Fix |
|---|---|---|---|---|
| ~~F-05~~ | ✅ | **FIXED — Home `PiggyChip` now routes to `/piggy`** (was `/spend`). | `home.tsx` | Done. |
| ~~F-08~~ | ✅ | **FIXED — `(tabs)/income.tsx` FAB "New Piggy" pushes `/piggy/create`** (re-enabled in a prior session; this round only fixed the stale comment). | `(tabs)/income.tsx` | Done. |
| F-09 | ✅ | **RESOLVED — both AppBar actions wired on all 5 tabs.** Gear → `router.push('/settings')`; bell → `router.push('/notifications')` (the Notification Center, `src/app/notifications.tsx` + `useNotificationFeed`). The Center + bell wiring are now in-tree alongside the notification settings screen + scheduler. | `home/income/spend/save/invest` index.tsx | Done. (Remaining no-op bell lives only in `BucketEmptyState.tsx`'s empty state — see F-28.) |
| ~~F-29~~ | ✅ | **FIXED — persisted notification log added (migration `0011`).** New `notifications` table (`dedup_key` UNIQUE + `fired_at` index; cols `type/title/body/route/piggy_bank_id/fired_at/read_at/dismissed_at`). Repo fns `logNotification` (upsert-by-`dedup_key` via `onConflictDoNothing`), `dismissNotification(dedupKey)`, `markNotificationRead(id)`, `markAllNotificationsRead`, `getNotificationLog`. New `useNotificationLog` hook live-queries the table → `{ rows, dismissedKeys, unreadCount }`. `useNotificationFeed` now returns `toLog`+`unreadCount`: dismissible alerts carry a per-cycle `dedup_key` (`over_budget:YYYY-MM`), the Center screen upserts `toLog` in an effect (no render writes), ATTENTION filters out keys in `dismissedKeys` (**Dismiss sticks while the cause holds**), EARLIER reads real stored rows (excluding live keys → falls through as history when the cause clears). Scheduler logs fired reminders via a foreground `addNotificationReceivedListener` (`configureNotificationLogging`, wired in `_layout.tsx`); `fireBudgetLowAlert` logs directly. Verified on-device: migration applied (12 total), table present, app boots clean. **Deferred:** background/killed-delivery logging (no JS runs → needs `expo-task-manager`); cycle key is calendar-month not salary-anchored. | migration `0011`; `src/db/schema.ts`+`repository.ts`; `src/state/useNotificationLog.ts`+`useNotificationFeed.ts`; `src/app/notifications.tsx`; `src/notifications/scheduler.ts`; `src/app/_layout.tsx` | Done. |
| ~~F-11~~ | ✅ | **FIXED — Home piggy summary is live.** `useHomeData` derives `piggy` via `usePiggyData` (count = active piggies, total = Σ balances). The chip shows real numbers + routes to `/piggy`. | `src/state/useHomeData.ts` | Done. |
| ~~F-13~~ | ✅ | **FIXED — Home TOP CATEGORY is live.** `useHomeData` aggregates confirmed `kind='spend'` expense rows since the cycle start (slim live-query projection + JS group-by; allocations/transfers excluded). Cycle anchor: the last confirmed salary (changed in F-98; originally the scheduled day), shared with `useIncomeData`. Null-category legacy rows rank as "Uncategorized"; tile shows the winner's real taxonomy icon (`rowLookup('expense', label)`, fallback `category`). Source leak closed: expense recurring templates now REQUIRE a category (`canSave` + "Pick a category" error in `recurrings/edit.tsx`) — the confirm popup only collects PAID WITH, so a category-less template spawned NULL-category rows forever. | `src/state/useHomeData.ts`; `src/core/date.ts`; `(tabs)/home.tsx`; `settings/recurrings/edit.tsx` | Done. |
| F-15 | 🟢 | **Salary/recurring day month-clamp — resolution path already clamps; input is now safe.** The recurring materializer (`currentOccurrence` → `clampDayToMonth`, `repository.ts`) already clamps 29–31 to the month's last day. The onboarding salary input now uses the `DayOfMonthField` (1–31 picker) so it can't produce an invalid string. Remaining: confirm every date-resolution site clamps (Home daily-budget cycle math). Downgraded 🟡→🟢. | `onboarding/salary.tsx` (now uses picker); `repository.ts` clamps | Audit remaining cycle-math sites for `clampDayToMonth`. |
| F-22 | 🟢 | **Categories store the name as a STRING on entries (no FK) — RENAME relabels referencing rows.** Handled: `updateCategory` cascades a name change atomically to referencing `bucket_entries` (verified taxonomy→column + bucket scope) + `recurring_templates`. With DELETE now resolved via ARCHIVE (F-23), the name-string model is no longer a correctness risk — a used category is never deleted (archived instead), so no orphaning. Rename cascade is the only string-rewrite, and it's intentional (relabel). Downgraded 🟡→🟢. | `src/db/repository.ts` (`updateCategory` cascade) | Optional: an FK/id model would remove the rename cascade, but not required. |
| ~~F-23~~ | ✅ | **RESOLVED by the ARCHIVE decision — reassign-merge superseded.** Removal is now delete-unused / archive-used: `getCategoryUsageCount` (verified column+bucket map) decides, `deleteCategory` (usage 0) / `archiveCategory` (used) execute, `unarchiveCategory` restores. Archived categories stay (history preserved) and still resolve name→icon (lookups pass `includeArchived`); pickers show active-only. `reassignEntriesAndDeleteCategory` + the `VMIhJ` sheet are NOT needed (reassign would rewrite the past and lie about where money went). | — | Done. |
| ~~F-24~~ | ✅ | **FIXED — amount-entry input wells now honor the selected currency symbol.** All 9 production `<TextField>` amount wells read `prefix={getMoneyPrefix()}` instead of a `₹` literal (see ✅ Fixed This Session for the file list). | — | Done. |
| F-25 | 🟢 | **Currency change keeps Indian digit grouping + k/L/Cr suffixes regardless of symbol.** `formatRupees` uses `en-IN` (`$1,20,000` not `$120,000`); `formatCompactRupees` emits `$1.2L`. Intentional under "prefix only, no conversion" — flagged so a future locale-aware pass is a conscious choice. | `src/util/money.ts` | If desired, switch grouping/suffixes per currency locale (a real feature, not a bug). |
| ~~F-26~~ | ✅ | **FIXED — Edit Recurring now carries default Category / Paid-with / Note, matching the `.pen`.** Migration `0007` added `default_category` / `default_payment_method` / `note` (all nullable) to `recurring_templates`. `edit.tsx` renders the CATEGORY chips (income→`income` / expense→`expense` / investment→`investment_type`), expense PAID-WITH chips, and a NOTE field — reusing the same `useCategories` + `Chip` + `AddCategorySheet` the entry forms use. `materializePendingRecurring` pre-fills these onto the spawned pending entry (income→`income_source_type`+note via `addAutoSplit`; expense→`expense_category`+`payment_method`+note; investment→`investment_type`+note), so the confirm popup pre-populates them (user can still change). Still NO ledger write at template-save time. All fields optional. | `recurring_templates` (migration 0007); `repository.ts`; `settings/recurrings/edit.tsx` | Done. |
| F-27 | 🟡 | **`.pen` ↔ code divergence backlog (grown substantially, 2026-07).** Code has deliberately moved past the `.pen` in: (1) `DayOfMonthPicker` — no kit section at all, AND code dropped its Cancel footer; (2) ALL overlay cards (Calendar/TimePicker/Dialog/FullScreenDialog/ConfirmModal/BottomSheet/DayOfMonthPicker) — no card shadow in code, `.pen` still specs raisedLg/raisedXl; (3) CalendarModal — year/headline header removed, footer = muted-ghost Cancel + PRIMARY OK (was ghost + secondary); (4) ConfirmModal §37 family — no title row, h2 name + dot-joined meta (no inset chip), h2 amount digits, muted Skip, de-hardcoded copy; (5) switch-off `T350iE` — thumb is `textMuted` gray in code, bg-filled in `.pen`; (6) TextField placeholders — instructional copy in code, sample copy in `.pen`; (7) entry-row meta — `category · paid-with · date` + split-share "(For X) · N%" not in `.pen`; (8) theme constants (`white`, `whiteSoft`, `surfaceOverlay`, `tintAccent`) missing from `.pen` variables (was F-20). | `design/hundi_design.pen` | ONE consolidated sync pass via `pencil-uikit-builder` (+ `pencil-screen-designer` for screens). User decides timing — agents never edit the `.pen`. |

| ~~F-36~~ | ✅ | **FIXED — salary was double-notified (`profile.salaryDay` block + recurring income template both scheduled a reminder → guaranteed duplicate for every user with a recurring salary).** Reported real-world: 3 notifications at 9 AM on salary day. The recurring-template loop now SKIPS income templates the salary block already covers: `if (t.bucketType==='income' && profile?.salaryDay!=null && t.scheduledDay===profile.salaryDay) continue;`. Multi-job preserved (a 2nd income template on a different day still notifies via the loop); null-`salaryDay` preserved (skip is a no-op → loop notifies). **Verified on-device** by decoding the expo notification store: "Salary is due" dropped 12→0, total scheduled 48→36. | `src/notifications/scheduler.ts` (recurring-template loop) | Done. |
| ~~F-37~~ | ✅ | **FIXED — clamp collapsed the day-before heads-up onto the actual salary day for days 29–31.** `dayBeforeSalary(31)=30` was scheduled as its own day-30 reminder that independently clamps to the month's last day, so in a 30-day month the heads-up and the on-day confirm both resolved to the same date/time (and the "tomorrow" copy was wrong). New pure helper `salaryHeadsUpOccurrences(day,…)` in `recurrence.ts` derives the heads-up from each REAL clamped salary occurrence minus 24h (DATE triggers via new `scheduleAt`); days 1–28 keep the simple `dayBeforeSalary` MONTHLY trigger. Defensive: drops any heads-up still sharing the occurrence's calendar day or already past. **Verified on-device:** decoded trigger dates show heads-up always one day before the confirm (Jul 30→31, Aug 30→31, Sep 29→30…), zero same-day collisions. Edge-guarded: Feb 29/30/31→on-day Feb 28 / heads-up Feb 27; day-1 salary stays on the simple path. | `src/notifications/recurrence.ts` (`salaryHeadsUpOccurrences` (now `dayBeforeSalaryOccurrences`, F-38), `isSameCalendarDay`); `src/notifications/scheduler.ts` (salary block, `scheduleAt`) | Done. |

### 🟢 Low

| # | Severity | What's wrong | Where | Fix |
|---|---|---|---|---|
| F-19 | 🟢 | **Manual-piggy timeline wording not reviewed.** The fallback wording in the timeline text for manual piggies is flagged with `// FLAG: best guess pending design review`. | `piggy/index.tsx:58` | Confirm copy with the designer / spec. |
| ~~F-20~~ | 🟢 | **Folded into F-27** — the `.pen` variables gap (`white`, `whiteSoft`, `surfaceOverlay`, `tintAccent`) is item (8) of the consolidated `.pen` divergence backlog. | — | See F-27. |

---

## §6 — Per-Feature Build State

### Onboarding ✅ Complete

**Screens:** Intro 1–3 → Personal Info → Work Profile → How Heard → Salary → Split → Done

**Key TODOs:**
- Month-clamp for salary day 29–31 (F-15).
- `onboardingStore.ts` is a Zustand store for in-memory multi-step form state. It does not persist — killing the app mid-onboarding loses the user's progress. Acceptable for MVP.

**Gotchas:**
- `runOnboardingTransaction` is an all-or-nothing TX: settings → entries → profile. Profile is written LAST so the OnboardingGate's live query fires only after the full set is committed.
- If `age == null` the transaction throws rather than writing a null-age profile (`repository.ts:188–191`).
- The `done.tsx` screen shows a salary-skipped variant (`kCx6M`) automatically — same file, data-driven from the store's `salarySkipped` flag.

---

### Home ✅ Complete (all 4 states)

**States:** `empty` / `midCycle` / `overBudget` / `actionNeeded`

**Key TODOs / Flaws:**
- ✅ `topCategory` live — cycle-scoped spend GROUP BY, real category icon, "Uncategorized" fallback (F-13). Expense recurring templates now require a category (source of NULL-category rows closed).
- ✅ `piggy` summary now live via `usePiggyData` (F-11). **Note (2026-07): the Home PiggyChip was REMOVED by user decision** — piggies surface only via the Expense tab's `ExpensePiggySection` (now 0 prompt / 1 card / 2 half-width mini cards / 3+ rings). `PiggyChip.tsx` is orphaned (kept, unused).
- ✅ PiggyChip routes to `/piggy` (F-05) — moot now that the chip is removed from Home.
- ✅ Settings gear + notification bell wired (F-09); `Alert.alert` replaced by `ConfirmModal` (F-04).
- ✅ ACTION-NEEDED rows open the real type-switched confirm popups (income/expense/investment → `ConfirmModal`, piggy → `PiggyContributionModal`); edited amount + PAID WITH always passed (F-44).
- ✅ Recent-activity rows render via shared `entryRow` (real category icons, `category · paid-with · date`, split-share "(For X) · N%") and tap through to entry detail (F-45).

**Gotchas:**
- State machine priority: `empty` > `actionNeeded` > `overBudget` > `midCycle`. actionNeeded takes precedence over overBudget for the danger **banner** and the "You're over budget" context line only. The **hero figure and Daily Budget tile follow the balance SIGN** in every state (F-53): negative → red hero, tile "₹0 · over by ₹X".
- Daily budget = `expenseBalance / daysToSalary`. Returns null when `daysToSalary == null` or 0 (no salary day set or salary is today).

---

### Income ✅ Complete (~13/13 screens)

**Built:** `(tabs)/income.tsx` (5 states) · `income/add.tsx` (Add Manual Income) · `income/[id]/index.tsx` (Detail + delete cascade) · `income/[id]/edit.tsx` (Edit + atomic re-split) + Edit Split (`edit-split.tsx`) + Confirm Salary popup via `ConfirmModal`.

**Deferred:** `se1D6` Edit Recurring → Manage Recurrings (not built).

**States:** `empty` / `salaryPending` / `actionNeededDay1` / `actionNeeded` / `active`

**Key TODOs / Flaws:**
- ✅ FAB "New Piggy" → `/piggy/create` (F-08).

**Gotchas:**
- Confirm Salary popup is the real `ConfirmModal` with editable amount. Early-confirm path (`confirmUpcomingIncomeEarly`) dates the entry TODAY and uses a cycle-window dedup to block duplicate pending spawns on the scheduled day.
- Edit income amount → `updateAutoSplitGroup` atomically rewrites all 4 entries using CURRENT split percentages, not historical percentages at time of original confirmation.
- Delete income → `deleteAutoSplitGroup` cascades to all 4 entries in the `transaction_group_id` group. Falls back to `deleteEntryById` for legacy entries without a group ID.
- Detail appbar = edit-pencil + trash side by side (NOT three-dot overflow menu).
- Recurring-OFF toggle shows a pause-info dialog; on confirm = save + `setRecurringActive(false)`. References Settings → Manage Recurrings (not yet built).
- Metro `--clear` needed when running migration `0004` or `0005` on a device that had an older bundle cached.

---

### Spend / Expense ✅ Core flows complete

**Built:** `(tabs)/spend.tsx` (4 states: empty/funded/active/overBudget; piggy rings section; redistribute-due tile) · `spend/add.tsx` · `spend/[id]/index.tsx` · `spend/[id]/edit.tsx` · `spend/transfer.tsx` · `spend/redistribute.tsx`. `ExpenseHeroCard` (negative state), `ExpensePiggySection` (0/1/2+ ring modes), `DestinationAmountCard`, `TransferScreen` (shared), `ExpenseForm` (parametrized).

**Deferred:** `rN4Zb` + `Q9IXaB` Edit Recurring → Manage Recurrings.

**States:** `empty` / `funded` / `active` / `overBudget`

**Key TODOs:**
- ✅ Piggy entry affordance wired (`ExpensePiggySection`: Start one → `/piggy/create`, See all → `/piggy`, ring → `/piggy/[id]`) — F-01.
- Recurring-confirm categories carry no category on template rows (templates lack a `category` column — the entry form adds category at confirm time).

**Gotchas:**
- Expense is the ONLY bucket that can go negative. The negative state is handled inline in `ExpenseHeroCard` (balance turns red). No separate screen.
- Transfers and leftover-redistribute are **BLOCKED** when `amountPaise > sourceBalance` (`TransferScreen.tsx:73–76`; `redistribute.tsx` same logic). This is the locked product decision — NOT warn-but-allow for these operations.
- Spends (kind=spend) still warn-but-allow going negative. The distinction: re-planning operations (transfers/redistribute) are blocked; reality-recording operations (spending) are warned.
- The Leftover Redistribute entry tile on the Expense tab (`redistributeDue` flag in `useExpenseData`) serves as the ACTION REQUIRED affordance since Notifications are not yet built.
- Piggy rings section uses **72px `ProgressRing`** per the `.pen` design (NOT a chip row as the older planning doc described).
- `ExpenseForm` is parametrized: serves Expense (`taxonomy=expense` + `showPaymentMethod=true`), Savings (`taxonomy=spend_reason`), and Investment (`taxonomy=investment_type`, `showPaymentMethod=false`).
- `kind='transfer'` Expense entries (from piggy ops) render differently in the entry list.

---

### Savings ✅ Core flows complete

**Built:** `(tabs)/save.tsx` (3 states) · `save/add.tsx` (Add Withdrawal via `ExpenseForm`) · `save/[id]/index.tsx` · `save/[id]/edit.tsx` · `save/transfer.tsx` (Savings → Expense; BLOCKED over balance). `AddCategorySheet` with `taxonomy='spend_reason'` for the inline Add Reason overlay.

**Deferred:** `bkBfz` Delete Withdrawal Popup → already implemented via `ConfirmModal` in `[id]/index.tsx`.

**States:** `empty` / `fundedNoSpend` / `active`

**Key TODOs / Flaws:** None open.

**Gotchas:**
- Savings transfer direction is **Savings → Expense only** (Investment direction shown in design `C7i3KR` but pending OQ-S3 product confirmation).
- Savings transfer is **BLOCKED** when `amountPaise > Savings.balance`. Withdrawals (kind=spend) warn-but-allow.
- Savings uses `money_bag` glyph (not `savings` — that's reserved for Piggy Bank).
- A withdrawal is stored as `kind='spend'` with `expense_category` = the Spend Reason string.
- Spend Reason categories are seed-backed (`categories` table, taxonomy=`spend_reason`). Seeds: Medical / Car repair / Family help / Home repair / Education.

---

### Investment ✅ Core flows complete

**Built:** `(tabs)/invest.tsx` (4 states, SIP confirm via `ConfirmModal`) · `invest/add.tsx` · `invest/[id]/index.tsx` · `invest/[id]/edit.tsx` · `invest/transfer.tsx` (BLOCKED over balance). `AddCategorySheet` with `taxonomy='investment_type'`.

**Deferred:** `gbwC9` Edit Recurring → Manage Recurrings.

**States:** `empty` / `active` / `actionNeeded`

**Key TODOs / Flaws:** None critical.

**Gotchas:**
- **SIP confirm popup has NO payment-method selector** (product decision, per `.pen` `CxqiZ`). `invest/add.tsx:39` hardcodes `paymentMethod: null`.
- Investment transfer direction is Investment → Expense (+ Savings per design; pending OQ-I4 confirmation).
- Investment transfer is **BLOCKED** when `amountPaise > Investment.balance`. Buys (kind=spend) warn-but-allow.
- SIP `scheduled_day` uses 1–31 (same `CHECK BETWEEN 1 AND 31` as `profile.salary_day`). The older planning doc said 1–28 — that has been updated.
- Investment is a one-way totalizer. SELLS NOT TRACKED. `readyPaise = allocated − invested`.
- Investment type categories are seed-backed (`categories` table, taxonomy=`investment_type`). Seeds: Stocks / Mutual Fund / SmallCase / ETF / Bonds / Other.
- Pending-path `confirmRecurringEntry` dates the occurrence on the template's `scheduled_day` date; only the early confirm path (`confirmUpcomingIncomeEarly`-equivalent for investment) would date it TODAY. Unification deferred.

---

### Piggy Bank ✅ All 15 designed screens built + entry points wired + after-split funding live

**Built:** All 15 designed screens verified against `.pen` frame table in §3. Includes 3 list states, Create, 3 Detail states, Edit, Top Up, Withdraw, Redeem, Archived, PiggyContributionModal, Delete Confirmation Dialog, Icon Picker Sheet.

**Screens:** List (empty + active + action-required) / Create / Detail (active + action-needed + goal-reached) / Edit / Top Up / Withdraw / Redeem / Archived / PiggyContributionModal / Delete Dialog / Icon Picker

**Key TODOs / Flaws:**
- ✅ Spend → `/piggy` entry wired via `ExpensePiggySection` (F-01).
- ✅ Home `PiggyChip` → `/piggy` (F-05); ✅ Income FAB "New Piggy" → `/piggy/create` (F-08); ✅ Home piggy summary live via `usePiggyData` (F-11).
- ✅ `after_income_split` contributions surface as PENDING action-required on salary confirm (`spawnAfterIncomeSplitPendings`), user confirms/denies (F-03).
- `action_required` / `pending_action_count` columns never updated (F-06, still open).

**after_income_split contributions (F-03) — CONFIRMATION model (Core Rule #1):**
- **Trigger = recurring SALARY income confirmation only** — `confirmRecurringEntry` (income branch) + `confirmUpcomingIncomeEarly`. NOT `addManualIncome` (manual/freelance income does not trigger piggy contributions).
- **Effect = spawn a PENDING action-required contribution**, NOT a credit. For each active after-split piggy (non-null monthly), insert a single PIGGY-side `kind='allocation'`, `status='pending'`, `recurring_template_id=NULL` row (mirrors the specific_date piggy placeholder from `materializePendingRecurring`). Expense is untouched.
- **User confirms → the existing `confirmRecurringEntry` piggy branch writes the Expense−/Piggy+ paired transfer** (flip pending → confirmed). **Deny/skip → `skipRecurringEntry`.** No silent auto-write anywhere.
- **Per-cycle dedup:** skip if the piggy already has ANY-status piggy entry in the current cycle window (anchored to `profile.salary_day`, else calendar month). Null-monthly piggies are skipped.
- **Integration:** `getPendingConfirmations` / `usePendingConfirmations` switched from inner-join to LEFT join (`template` now nullable) so template-less piggy pendings survive. All consumers read display fields from the ENTRY (`bucketType` / `description` / `amountPaise` / `investmentType`) — the bucket-filtering selectors (`useExpenseData`/`useIncomeData`/`useInvestmentData`) filter on `entry.bucketType`, so piggy pendings are excluded from those bucket tabs and surface only on Home (generic action-needed), the piggy DETAIL (`usePiggyDetail` — already template-less), and the Notification Center (`useNotificationFeed` — added a piggy case → deep-links to `/piggy/[id]`).

**Gotchas:**
- Migration `0003` (`piggy_banks` table) needs `npx expo start --clear` on a device that had an older bundle cached. Drizzle migrator runs automatically at bootstrap, but Metro needs a cache clear if the migration SQL was not in the old bundle.
- `action_required` and `pending_action_count` on the `piggy_banks` row are seeded as `false/0` and never updated by `materializePendingRecurring`. The pending state on Detail (E5FOS) is correctly driven by `pending.length > 0` from `usePiggyDetail` — but the list card's badge (`ESVnK`) reads `piggy.actionRequired` which is always false. So the action-required appearance on the list card is currently unreachable.
- `after_income_split` piggies create a `recurring_template` (via `syncPiggyTemplate`) but with `isActive=false` — the `after_income_split` arm in `syncPiggyTemplate` deactivates any existing template. So there is currently no active template for these piggies and `materializePendingRecurring` never fires for them.
- Archived contributions on the archived detail screen use `theme.amber` color; active detail uses `theme.accent`. This color discrepancy is flagged for design review (F-17).
- The hero ProgressRing in Detail is `size={240}` — a large ring. This matches the kit `XUp9R` (progress-ring-hero).

---

### Locked Product Decisions (2026-06-10)

These decisions were locked during the 4-bucket build session. They OVERRIDE any planning doc that contradicts them.

| # | Decision | Impact on docs |
|---|---|---|
| 1 | **Transfers + leftover-redistribute BLOCK when amount > source balance.** `TransferScreen.tsx:73–76`. | 08-expense.md §9 (transfer), 09-savings.md §10, 10-investment.md §9 — all updated |
| 2 | **Detail appbars = edit-pencil + trash side by side** (no three-dot overflow). Income, Expense, Savings, Investment all consistent. | Supersedes overview of appbar in all 4 bucket planning docs |
| 3 | **Early confirm (UPCOMING row) is dated TODAY.** `confirmUpcomingIncomeEarly` / `confirmUpcomingExpenseEarly` use `new Date()` as the entry date. Cycle dedup blocks duplicate pending spawns on the scheduled day. Pending-path confirm still dates on the occurrence date (unification deferred). | 07-income.md §5, build-tracker |
| 4 | **Recurring-OFF toggle in any edit form shows a pause-info dialog** (pauses template; references Settings → Manage Recurrings, not yet built). Confirm = save + `setRecurringActive(false)`. | 07-income.md §15, 08-expense.md §14, 10-investment.md §7 |
| 5 | **Categories are seed-data-backed `categories` table rows** — NOT kv-prefs or code constants. All 5 taxonomies: `income`, `expense`, `payment_method`, `spend_reason`, `investment_type`. Display-name strings stored on entries; icons live on category rows. | 07-income.md §11, 08-expense.md §13, 09-savings.md §8, 10-investment.md §8, 02-data-model.md |
| 6 | **Piggy section on Expense tab = 72px progress RINGS** (per `.pen` nd9hT refs). NOT a chip row. | 08-expense.md §11 updated |
| 7 | **Leftover Redistribute entry = ACTION REQUIRED tile** on Expense tab (balance > 0 near cycle end), via `redistributeDue` flag in `useExpenseData`. Notifications not yet built. | 08-expense.md §10 |
| 8 | **Minimal seeds** — Income: Salary, Freelance · Expense: Food & Dining, Groceries, Bills, Shopping · Payment Methods: GPay, Cash, UPI, Debit Card, Credit Card · Spend Reason: Medical, Car repair, Family help, Home repair, Education · Investment: Stocks, Mutual Fund, SmallCase, ETF, Bonds, Other. Full preset lists in planning docs are superseded. | 07/08/09/10, 02-data-model.md |
| 9 | **SIP `scheduled_day` uses 1–31 + clampDayToMonth**. Schema `CHECK BETWEEN 1 AND 31` (same as `profile.salary_day`). 10-investment.md previously said 1–28 — corrected. | 10-investment.md §7 |

---

### Categories & Tags ✅ Hub + Manage List + Add + Edit + delete/archive built

**Built (ONE parametrized template, all 5 taxonomies):**
- Hub (`ylxaR`) — `settings/index.tsx`: 5 rows, each a LIVE ACTIVE count (`useCategories(tax).length`) → its Manage List. (Counts are active-only by decision.)
- Manage List (`wld9g`) — `settings/categories/[taxonomy]/index.tsx`: ACTIVE group (rows: accent icon + name + edit-pencil + trash) + archive-rule note `Banner` + ARCHIVED group (muted rows + un-archive, only when some exist) + add `Fab`.
- Add Entry (`mxwxE`) — `add.tsx`: name `TextField` + inline `CategoryIconGrid` + "Add …" CTA; `insertCategory`; duplicate blocked (incl. archived); discard guard.
- Edit Entry (`o1fD9E`) — `[id]/edit.tsx`: filled name + selected icon + "Save …"; `updateCategory` (rename cascades); NO delete button; discard guard.

**REMOVAL MODEL = ARCHIVE, not reassign (locked):** the trash action checks `getCategoryUsageCount` on tap and opens a confirm `Dialog`:
- **usage 0** → "Delete this X?" (danger) → `deleteCategory` (hard delete; no orphans).
- **used** → "Archive this X?" (primary) → `archiveCategory` (non-destructive, reversible; row stays for history, hidden from pickers).
`unarchiveCategory` restores. `VMIhJ` reassign-merge sheet intentionally NOT built (reassign would rewrite the past and lie about where money went). Archiving the last active category is allowed (history stays intact).

**PICKER vs DISPLAY split (the audit):** `useCategories(tax)` default = ACTIVE only; `useCategories(tax, true)` = incl. archived.
- **Active-only (pickers):** `IncomeForm`, `ExpenseForm` (category + payment), `recurrings/edit.tsx` (category + payment), `(tabs)/spend.tsx` payment confirm picker, hub counts.
- **Incl. archived (lookups + manage):** `spend/[id]`, `save/[id]`, `invest/[id]` detail name→icon lookups; `(tabs)/spend.tsx` expense-category lookup; `(tabs)/invest.tsx` SIP-confirm lookup; Manage List; Add/Edit dup-checks (the unique index spans archived).
- **Archived-entry-edit EDGE:** when editing an entry whose category was archived, the form's active-only picker would drop the selected chip — so `ExpenseForm`/`IncomeForm`/`recurrings/edit` append a SYNTHETIC chip for the current value if it's not in the active list (icon `inventory_2`), keeping it visible + re-selectable. The stored value is never lost.

**Shared:** `src/core/taxonomies.ts` (single source — labels/icons/copy + the verified entry-column map; note copy now describes archive). `CategoryIconGrid` (inline 15-icon quick-pick for Add/Edit, plus "More icons" → `IconPickerSheet`, F-99). `useCategory(id)` live hook. New repo ops: `getCategoryUsageCount` / `deleteCategory` / `archiveCategory` / `unarchiveCategory`; `getCategories` + `useCategories` gained an `includeArchived` param. Migration `0008` added `categories.archived` (default false).

**Taxonomy → entry-column map (VERIFIED — used by BOTH the rename cascade AND `getCategoryUsageCount`):**

| Taxonomy | `bucket_entries` column | bucket_type scope |
|---|---|---|
| `income` | `income_source_type` | `income` |
| `expense` | `expense_category` | `expense` |
| `spend_reason` | `expense_category` | `savings` ← savings withdrawals store the reason here |
| `payment_method` | `payment_method` | (expense + savings; column unambiguous) |
| `investment_type` | `investment_type` | `investment` |

The scope is REQUIRED: `expense_category` holds BOTH expense categories (bucket=`expense`) AND spend_reasons (bucket=`savings`); `payment_method` is on both expense + savings. `recurring_templates` carry the same strings and count toward usage / get the rename cascade.

**Key TODOs / Flaws:** F-22 🟢 (rename cascade handles relabel; archive removes the delete-orphan risk), F-23 ✅ resolved (archive supersedes reassign).

**Gotcha:** migration `0008` needs `npx expo start --clear` on a device with an older cached bundle.

**Known minor (flagged, not fixed):** the inline `AddCategorySheet` (quick-add from the entry forms) receives the form's ACTIVE-only list as its `existing` dup-check, so a new name could collide with an ARCHIVED one and fail at the DB unique index (caught, just not a friendly message). Low impact; the dedicated Add Entry screen checks against archived correctly.

---

### Settings ✅ All leaf screens built

**Built:** Main (`kHapz`), Profile (`wbFbo`), Currency (`uSPWu`), Manage Recurrings (`MdpFU` — see its own section), Categories & Tags (see its own section), Notifications (`Fybxj` — see its own section), Import & Export (`h5DCSF`), About (`u34Ib2`). The gear on all 5 tabs `router.push('/settings')`. Income Split reuses `/edit-split` (`GlC82` ≡ `Grbzm`, no second editor). Every Settings row navigates — NO "Soon" rows remain (Version is the only static row). The history below covers the first 3 screens; later screens have their own §6 sections.

**Shared components added/extended:**
- `SettingsGroup` (new) — overline label + raised card that auto-inserts inset dividers between row children; dogfooded by all 3 Settings screens.
- `ListItem` (extended) — `trailingNode` (custom trailing element, e.g. the Currency radio dot) + `trailingPill` (muted "Soon" capsule). No new visual primitive invented; pill reuses the inset-fill chip look.
- `src/core/currencies.ts` (new) — the 6 currency options (code/name/symbol/icon) shared by Main + Currency screens.

**About + Import/Export (this round):** `settings/about.tsx` (u34Ib2) — static brand hero (Logo + version via `expo-constants`) + Free-forever banner + LEGAL/SUPPORT outbound links (`Linking`/`Share`). `settings/import-export.tsx` (h5DCSF) — JSON full-backup export + CSV entry-ledger export (`expo-file-system` File API + `expo-sharing`), JSON import (`expo-document-picker` → `validateImportPayload` → destructive confirm `Dialog` → `importAllData` single-TX restore; live queries re-emit after). `ListItem.trailingPill` is now unused (no "Soon" rows).

**Data layer:**
- `app_settings.currency_symbol` column (migration `0006_new_wildside.sql`, default `'₹'`). PREFIX SWAP ONLY — amounts never convert, values stay integer paise.
- `updateProfile(...)` + `setCurrencySymbol(...)` repo fns (exported from `@/db`).
- `src/util/money.ts` now holds a module-level `prefix` (default `'₹'`) with `setMoneyPrefix()` / `getMoneyPrefix()`. The formatters read it — no call-site churn across ~30 files.
- `_layout.tsx` `CurrencySync` bridges the `useSettings` live query → `setMoneyPrefix` on boot + on change.

**Key TODOs / Flaws:**
- ✅ Amount-entry input wells now honor the selected symbol via `getMoneyPrefix()` (F-24 fixed).
- Indian grouping / k-L-Cr suffixes stay regardless of symbol (F-25, intentional).
- Notifications bell now wired → `/notifications` on all 5 tabs (F-09 fully resolved). Only `BucketEmptyState.tsx`'s empty-state bell remains a no-op (F-28).

**Gotchas:**
- Migration `0006` needs `npx expo start --clear` on a device with an older cached bundle (same Drizzle/Metro cache caveat as `0004`/`0005`).
- expo-router typed routes: after adding `settings/*` files, the route literals fail `tsc` until typegen reruns. Starting Metro once regenerates `.expo/types/router.d.ts` (then `tsc` is clean). Not a code bug.
- Currency picker commits on tap (no Save button, no discard guard) — each selection is an immediate `setCurrencySymbol` write, matching the `.pen` radio-list (no CTA). Profile, by contrast, IS a dirty form (Save in appbar + discard guard).

---

### Notifications 🟡 Settings screen + local scheduler + Notification Center built (persisted log pending)

**Built:** `settings/notifications.tsx` (Fybxj) — toggle rows bound to `app_settings` notify_* cols (live via `useSettings`, written via `updateNotificationSettings`): recurring salary / expenses / SIPs / piggy, budget-low + threshold field, month-end leftover, quiet hours. Plus the scheduling engine `src/notifications/scheduler.ts` and the `NotificationSync` bridge in `_layout` (reschedule on settings/template change).

**Native deps (require a dev-client rebuild):** `expo-notifications` (+ config plugin in `app.json`, Android channel `hundi-reminders`), `expo-file-system`, `expo-sharing`, `expo-document-picker`.

**Scheduler design (idempotent cancel-all → reschedule):**
- Salary → 2 monthly notifications (heads-up day-before + confirm on day), 09:00, toggle `notify_salary_reminders`.
- Recurring expense / SIP / piggy → one monthly reminder per active template on its `scheduled_day`, 09:00, per-bucket toggle.
- Month-end leftover nudge → monthly on (salaryDay−1 || 28), 19:00, `notify_cycle_nudges`.
- Budget-low → EVENT-driven; fired immediately on reconcile if live balance < threshold (`getExpenseBalance` < `expense_alert_threshold_paise`).
- Quiet hours → persisted; default 22:00–07:00 window; default fire times (09:00/19:00) sit outside it.

**Flagged assumptions / deferrals (for review):**
- All reminders at 09:00, nudge at 19:00 — fixed defaults (overview gives "day before" / "on the date" but not the hour).
- "Daily until confirmed" (overview) NOT modeled as N daily notifications — a single monthly reminder per item; escalation deferred.
- Budget-low: real per-spend firing needs a write-path hook — only reconcile-time + app-open firing is wired (deferred).
- Quiet-hours: enforcement is best-effort via default times; true per-notification suppression isn't supported by local triggers without a received-handler (deferred). Custom start/end editing is deferred — the toggle sets the default window (matches the `.pen`'s disabled window-time field).
- Schema split: added `notify_expense_reminders` + `notify_investment_reminders` (migration `0009`) so each Fybxj row maps to its own column; the old coarse `notify_recurring_reminders` is retained but no longer surfaced. `notify_app_updates` is for server push (not on this screen).

**Notification Center (`iydGo`, `/notifications`) — BUILT:** `src/app/notifications.tsx` + `src/state/useNotificationFeed.ts`. The bell on all 5 tabs routes here (F-09 fully resolved). The feed is COMPOSED from existing live queries — `usePendingConfirmations` (salary/recurring/SIP due → TODAY), `useExpenseData` (over-budget + `redistributeDue` → NEEDS ATTENTION), `usePiggyData` (goal-reached → EARLIER) — mapped to the design's row shape with Confirm/Skip/Redistribute actions that call existing repo fns and route into the relevant screens. NO new repo fns, NO new table.

**Center — persisted log (F-29 ✅ closed):** the `notifications` table (migration `0011`) now backs the Center. The scheduler logs fired reminders via a foreground received-listener (`configureNotificationLogging`) + `fireBudgetLowAlert` logs directly; `useNotificationFeed` merges `useNotificationLog` rows so Dismiss persists (per-cycle `dedup_key`, sticks while the cause holds) and EARLIER renders real stored history. Remaining deferral: background/killed-delivery logging (no JS runs → needs `expo-task-manager`); cycle key is calendar-month not salary-anchored. See F-30–F-35 for newly-found notification gaps (tap-to-navigate, permission-denied toggle state, budget-alert channel/quiet-hours).

---

### Recurring Templates (Manage Recurrings) ✅ Built

**Built:** `settings/recurrings/index.tsx` (list, frame `MdpFU`) + `settings/recurrings/edit.tsx` (ONE parametrized add/edit, frames `se1D6`/`rN4Zb`/`gbwC9`). New Recurring picker (`n0Ag4e`) is a `BottomSheet` on the list; the save confirm (`Q9IXaB`) is a `Dialog`. Wired from Settings Main's "Manage Recurrings" row.

**Behavior — TEMPLATE-ONLY (locked):** Adding/editing from here writes ONLY the `recurring_templates` row (`addRecurringTemplate` / `updateRecurringTemplate`; isActive is set inline by update, no separate `setRecurringActive` call). It does NOT create a `bucket_entry` — the pending entry is spawned later by `materializePendingRecurring` on the scheduled day, then confirmed via the existing pending-confirmation flow.

**Default fields (migration 0007):** The template now carries optional `default_category` / `default_payment_method` / `note`. The edit screen renders CATEGORY chips (income→`income`, expense→`expense`, investment→`investment_type`), PAID-WITH chips (expense only), and a NOTE field — reusing the entry forms' `useCategories` + `Chip` + `AddCategorySheet`. On spawn, `materializePendingRecurring` pre-fills these onto the pending entry (income→`income_source_type`+note threaded through `addAutoSplit` at confirm; expense→`expense_category`+`payment_method`+note flipped in place; investment→`investment_type`+note). The confirm popup pre-populates them; the user can still change them. All optional — a blank default = "ask at confirm time". STILL no ledger write at template-save time.

**Parametrized-screen decision:** se1D6/rN4Zb/gbwC9 are one form differing by bucket → built as a single `edit.tsx` keyed off `?bucket=` (income|expense|investment), `?id=` present = edit / absent = create. Bucket-specific differences are PROPS via `src/core/recurringBuckets.ts` (`bucketMeta`: label/icon/color/copy). Investment adds a TYPE chip group (the only chip group with a real column, `investment_type`).

**Piggy recurrings — edited via `/piggy/[id]/edit` (`ZewoL`), NOT a settings editor:** Piggy `recurring_templates` rows are owned by the Piggy feature (`syncPiggyTemplate` keeps exactly one active template per `specific_date` piggy). The piggy's own Edit screen already edits that template: on submit it calls `updatePiggyBank(id, {monthly, triggerType, triggerDay, …})` → `syncPiggyTemplate`, which create/retune/deactivates the template — and writes NO `bucket_entries` (no ledger entry at edit time; the contribution is spawned later by `materializePendingRecurring`). So the Manage Recurrings PIGGY list rows route to `/piggy/[id]/edit`. The picker's Piggy option routes to `/piggy/create` (a recurring needs an existing piggy; the design has no existing-piggy picker).

- **History note:** a dedicated settings-level piggy recurring editor (`rCEW6`, `settings/recurrings/piggy.tsx` + repo ops `updatePiggyRecurring`/`deletePiggyRecurring`/`getPiggyRecurringTemplate` + hook `usePiggyRecurringTemplate`) was built then **reverted as redundant** — `/piggy/[id]/edit` already covers it. `rCEW6` remains designed-but-intentionally-uncoded.

**New shared components:** `DayOfMonthPicker` (1–31 grid, no month nav, single-tap) + `DayOfMonthField` (the cx8NX "REPEATS ON" pill) — both reuse the kit date-cell tokens. Retrofitted into `onboarding/salary.tsx` (replaced the day chips + free-form field). `SettingsGroup`/`ListItem` reused; `ListItem` gained a `supportingColor` prop (amber "Paused · …"). New `useGroupedRecurringTemplates` hook; `useRecurringTemplates` extended to include piggy.

**Field parity (F-26 fixed):** CATEGORY / PAID-WITH / NOTE now match the `.pen` (migration 0007 added the columns; defaults pre-fill the spawned entry — see above).

**`.pen` sync TODO (F-27):** the divergence backlog is now consolidated in §5 F-27 (day-picker kit section + overlay shadows + calendar/confirm-popup anatomy + switch thumb + placeholders + entry-row meta + variables).

**Gotchas:**
- Locked decision #4 (recurring-OFF pause dialog references "Settings → Manage Recurrings") is now ACCURATE copy — the destination exists. No nav button was added (the dialog confirms a pause + save; it doesn't navigate — matches the design).
- expo-router typed routes: adding `settings/recurrings/*` needs a typegen rerun (start Metro once) before `tsc` is clean — same caveat as the prior Settings build.

---

## §7 — How to Keep This Doc Updated

**Update in place — no version bumps.** Git history is the audit trail.

**What to update each session:**

1. **§0 RESUME HERE** — update overall build state + the 5 key things if they change.
2. **§1 Feature inventory** — flip status from 🔴/🟡 to ✅ when a feature ships.
3. **§2 Screen table** — add the route + .pen frame mapping for each new screen. Update ❌ to ✅ in the navigation graph when edges are wired.
4. **§3 .pen mapping** — move frames from "Not built" to the correct file once code exists.
5. **§5 Flaw tracker** — mark flaws as fixed (strike-through or remove), add new ones found. Keep severity ratings current.
6. **§6 Per-feature build state** — update TODOs and gotchas as each feature completes.

**Cross-references (do NOT duplicate content from these):**
- Feature specs: `docs/planning/11-piggy-bank.md`, `07-income.md`, `08-expense.md`, `09-savings.md`, `10-investment.md`, etc.
- Architecture + schema: `docs/tech-overview.md`
- Design spec: `docs/design-overview.md`
- Previous piggy-only tracker: migrated into this doc; `docs/planning/15-piggy-bank-build-tracker.md` is now superseded and should be removed.

**Status legend:**
- ✅ Built + wired + reactive (reachable by user via normal navigation)
- 🟡 Built but partially wired (missing one entry, or has a no-op action)
- 🔴 Not built / designed only
- ❌ Navigation edge: defined in code but routes to wrong target or is a no-op
- 🔴/🟡/🟢 Flaw severity: critical (blocks user) / medium (usability gap) / low (polish)
