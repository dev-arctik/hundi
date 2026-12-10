// src/db/schema.ts
// Drizzle sqlite-core schema for Hundi's local store. Mirrors
// docs/planning/02-data-model.md: integer-paise money, string-name enums, and the
// documented CHECK constraints. Covers profile / app_settings / bucket_entries /
// recurring_templates / piggy_banks / categories, plus the `notifications`
// persisted log (F-29) that backs the Notification Center's history + dismiss/read
// state. The v4 `uid` columns remain deferred; FK *columns* (piggy_bank_id,
// recurring_template_id) are kept without FKs so tables stay stable.

import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// ── profile (singleton, id=1) ────────────────────────────────────────────────
export const profile = sqliteTable(
  'profile',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    age: integer('age'),
    workProfile: text('work_profile'), // salaried | freelancer | business | student | other
    howHeard: text('how_heard'),
    currencyCode: text('currency_code').notNull().default('INR'),
    // Integer paise. 0 = salary skipped during onboarding (not a cached balance).
    monthlyExpectedIncome: integer('monthly_expected_income').notNull().default(0),
    salaryDay: integer('salary_day'), // 1–31, or null
    // SQLite has no boolean — store 0/1 via integer mode 'boolean'.
    onboardingCompleted: integer('onboarding_completed', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    check('profile_singleton', sql`${t.id} = 1`),
    check('profile_salary_day', sql`${t.salaryDay} IS NULL OR (${t.salaryDay} BETWEEN 1 AND 31)`),
  ],
);

// ── app_settings (singleton, id=1) ───────────────────────────────────────────
export const appSettings = sqliteTable(
  'app_settings',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    expensesPct: integer('expenses_pct').notNull(),
    investmentsPct: integer('investments_pct').notNull(),
    savingsPct: integer('savings_pct').notNull(),
    quietHoursStart: text('quiet_hours_start'), // 'HH:MM' or null
    quietHoursEnd: text('quiet_hours_end'),
    // Notification toggles, one per Settings → Notifications (Fybxj) row.
    notifySalaryReminders: integer('notify_salary_reminders', { mode: 'boolean' }).notNull().default(true),
    // Pre-existing coarse "recurring" toggle — kept for backward compat, but the
    // Fybxj design splits recurring into expense + SIP, so those two drive the UI
    // (added in migration 0009). This one is no longer surfaced.
    notifyRecurringReminders: integer('notify_recurring_reminders', { mode: 'boolean' }).notNull().default(true),
    // Split recurring reminders → expense bills vs investment SIPs (Fybxj rows).
    notifyExpenseReminders: integer('notify_expense_reminders', { mode: 'boolean' }).notNull().default(true),
    notifyInvestmentReminders: integer('notify_investment_reminders', { mode: 'boolean' }).notNull().default(true),
    notifyPiggyReminders: integer('notify_piggy_reminders', { mode: 'boolean' }).notNull().default(true),
    notifyBudgetAlerts: integer('notify_budget_alerts', { mode: 'boolean' }).notNull().default(true),
    notifyCycleNudges: integer('notify_cycle_nudges', { mode: 'boolean' }).notNull().default(true),
    // Server-push toggle (app updates / tips) — not on the Notifications screen.
    notifyAppUpdates: integer('notify_app_updates', { mode: 'boolean' }).notNull().default(true),
    expenseAlertThresholdPaise: integer('expense_alert_threshold_paise').notNull().default(500000),
    // Latch for the budget-low alert — true once we've warned the user and the
    // Expense balance is still below the threshold; reset when it recovers above.
    // Makes the alert edge-triggered (one notification per below-threshold
    // episode) and restart-safe (no boot re-fire). Not a user-facing setting.
    budgetAlertActive: integer('budget_alert_active', { mode: 'boolean' }).notNull().default(false),
    // Set once Hundi has shown the OS notification prompt, from Home's first landing or Settings → Notifications (F-84).
    // Android 13+ reports a never-asked permission as 'denied', so this is the only record that the one prompt already happened. Not a user-facing setting.
    notificationPromptAsked: integer('notification_prompt_asked', { mode: 'boolean' }).notNull().default(false),
    // ISO time of the last automatic GitHub release check, so app start checks at most once per 24 h. Null = never checked.
    updateLastCheckedAt: text('update_last_checked_at'),
    // The release version whose Home update banner the user dismissed; a newer release shows the banner again. Null = none dismissed.
    updateDismissedVersion: text('update_dismissed_version'),
    // The newer release the last check found and its download link, so a relaunch inside the 24 h window still shows the Home banner. Null = none found.
    updateAvailableVersion: text('update_available_version'),
    updateAvailableUrl: text('update_available_url'),
    // Display-only currency symbol shown across the app (₹, $, €, £, ¥, د.إ).
    // PREFIX SWAP ONLY — amounts are never converted; stored values stay in
    // integer paise. Distinct from profile.currency_code (the ISO code). The
    // money formatters (src/util/money.ts) read this on app boot via
    // setMoneyPrefix() and prepend it everywhere. Default '₹'.
    currencySymbol: text('currency_symbol').notNull().default('₹'),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    check('settings_singleton', sql`${t.id} = 1`),
    check('settings_pct_sum', sql`${t.expensesPct} + ${t.investmentsPct} + ${t.savingsPct} = 100`),
    check(
      'settings_pct_nonneg',
      sql`${t.expensesPct} >= 0 AND ${t.investmentsPct} >= 0 AND ${t.savingsPct} >= 0`,
    ),
    check('settings_threshold_nonneg', sql`${t.expenseAlertThresholdPaise} >= 0`),
  ],
);

// ── bucket_entries (the heart of the Bucket Model) ───────────────────────────
export const bucketEntries = sqliteTable(
  'bucket_entries',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    bucketType: text('bucket_type').notNull(), // income | expense | savings | investment | piggy
    kind: text('kind').notNull(), // allocation | spend | transfer
    // Nullable FK column kept now; the piggy_banks table (and its FK) is deferred.
    piggyBankId: integer('piggy_bank_id'),
    amountPaise: integer('amount_paise').notNull(), // signed minor units
    date: text('date').notNull(), // ISO 8601, user-provided (can be backdated)
    // Which recurring OCCURRENCE this row settles — the clamped scheduled due
    // date (ISO 8601), stamped on template-spawned rows only. The ledger `date`
    // above is the day the user ACTED (confirms are dated today — may be before
    // or after the due day), so per-cycle logic (materializer dedup, UPCOMING
    // hide, after-split piggy dedup) keys on `occurrence_date ?? date`. Null on
    // manual entries AND on legacy rows (which were dated at the occurrence, so
    // the `date` fallback stays correct — no backfill needed).
    occurrenceDate: text('occurrence_date'),
    description: text('description'),
    // Free-form user note — separate from `description` (the title): the Add /
    // Edit Income forms carry both TITLE and NOTE (OPTIONAL) fields and the
    // Detail screen renders a NOTE row. Nullable; only the income row of an
    // auto-split group carries it.
    note: text('note'),
    transactionGroupId: text('transaction_group_id'), // UUID, auto-split group (2–4 rows)
    transferId: text('transfer_id'), // UUID, paired ± transfer
    // confirmed | pending | skipped. Only 'confirmed' affects bucket balances.
    // 'pending' = awaiting recurring confirmation (the action-needed queue);
    // 'skipped' = user denied this cycle's recurring item (kept, not hard-deleted,
    // so the Home materializer won't re-spawn it until next cycle). Free text (no
    // CHECK) so widening the set needs no migration.
    status: text('status').notNull().default('confirmed'),
    isRecurring: integer('is_recurring', { mode: 'boolean' }).notNull().default(false),
    recurringTemplateId: integer('recurring_template_id'), // nullable; FK deferred
    incomeSourceType: text('income_source_type'), // income only
    expenseCategory: text('expense_category'), // expense only
    paymentMethod: text('payment_method'), // expense only
    investmentType: text('investment_type'), // investment only
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    check('entry_amount_nonzero', sql`${t.amountPaise} != 0`),
    // Income entries are always positive allocations (one-way totalizer).
    check(
      'entry_income_positive_allocation',
      sql`${t.bucketType} != 'income' OR (${t.kind} = 'allocation' AND ${t.amountPaise} > 0)`,
    ),
    // Transfer entries must always carry a transfer_id so the pair is traceable.
    check('entry_transfer_has_id', sql`${t.kind} != 'transfer' OR ${t.transferId} IS NOT NULL`),
    index('idx_entries_bucket_date').on(t.bucketType, t.date),
    index('idx_entries_bucket_status').on(t.bucketType, t.status),
    index('idx_entries_transaction_group').on(t.transactionGroupId),
    index('idx_entries_transfer').on(t.transferId),
    index('idx_entries_piggy').on(t.piggyBankId),
    index('idx_entries_template').on(t.recurringTemplateId),
  ],
);

// ── recurring_templates ──────────────────────────────────────────────────────
// Definitions for recurring income / expense / investment entries (02-data-model.md
// §5). The notification scheduler reads active templates to schedule confirmation
// popups; on confirm a bucket_entries row is spawned. piggy_bank_id is a reserved
// nullable column (no FK — piggy_banks deferred). uid (v4) deferred, like the
// other tables. Phase A: data layer only; management UI is Phase B.
export const recurringTemplates = sqliteTable(
  'recurring_templates',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    bucketType: text('bucket_type').notNull(), // income | expense | investment
    piggyBankId: integer('piggy_bank_id'), // reserved; FK deferred
    defaultAmountPaise: integer('default_amount_paise').notNull(), // integer paise, > 0
    description: text('description').notNull(),
    scheduledDay: integer('scheduled_day').notNull(), // 1–31 (same payday concept as salary_day)
    investmentType: text('investment_type'), // investment templates only; null otherwise
    // Optional DEFAULTS pre-filled onto the spawned pending entry (Edit Recurring
    // frames se1D6/rN4Zb/gbwC9). Display-name strings, same convention entries use.
    // All nullable — a template with no default category is valid; the confirm
    // popup still asks. These do NOT cause any write at template-save time; they
    // only seed the entry that materializePendingRecurring spawns on the due day.
    defaultCategory: text('default_category'), // income → income source; expense → expense category
    defaultPaymentMethod: text('default_payment_method'), // income/expense only; null otherwise
    note: text('note'), // free-form default note carried onto the spawned entry
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    // Marks the ONE income template that is the user's salary, which drives the salary-day reminders (F-89).
    // At most one row holds it: the repository clears it on every other template in the same transaction that sets it.
    isSalary: integer('is_salary', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    check('template_amount_positive', sql`${t.defaultAmountPaise} > 0`),
    check('template_scheduled_day', sql`${t.scheduledDay} BETWEEN 1 AND 31`),
    index('idx_template_active_day').on(t.isActive, t.scheduledDay),
  ],
);

// ── piggy_banks ───────────────────────────────────────────────────────────────
// One row per piggy goal (11-piggy-bank.md §4 / 02-data-model.md §4). The piggy's
// balance is NOT stored — it's derived as the sum of confirmed bucket_entries with
// bucket_type='piggy' AND piggy_bank_id=this.id (paired ± transfers from Expense).
// This round persists the goal config only; trigger *firing* (the after-salary
// pending queue / custom-date scheduler) is deferred — piggy contributions are
// paired ±transfers, unlike the single-bucket recurring_templates engine.
//   icon                 — Material Symbols glyph name; the design needs a per-piggy icon.
//   monthly_amount_paise — null for the Manual trigger (no scheduled contribution).
//   trigger_day          — 1–31, only set when trigger_type='specific_date'.
export const piggyBanks = sqliteTable(
  'piggy_banks',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(), // goal name ("Trip to Japan")
    icon: text('icon').notNull(), // Material Symbols Rounded glyph (e.g. 'flight')
    goalAmountPaise: integer('goal_amount_paise').notNull(), // target, integer paise, > 0
    // Nullable: Manual-trigger piggies have no scheduled monthly contribution.
    monthlyAmountPaise: integer('monthly_amount_paise'),
    triggerType: text('trigger_type').notNull(), // after_income_split | specific_date | manual
    triggerDay: integer('trigger_day'), // 1–31; only when trigger_type='specific_date'
    // UNUSED (F-06): never kept in sync, so "action needed" is derived from live pending bucket_entries instead.
    // Kept only to avoid a migration; don't read or write them.
    actionRequired: integer('action_required', { mode: 'boolean' }).notNull().default(false),
    pendingActionCount: integer('pending_action_count').notNull().default(0),
    status: text('status').notNull().default('active'), // active | completed
    createdAt: text('created_at').notNull(),
    completedAt: text('completed_at'), // set when status → 'completed'
  },
  (t) => [
    check('piggy_goal_positive', sql`${t.goalAmountPaise} > 0`),
    // Manual trigger has a null monthly; scheduled triggers must carry a positive one.
    check('piggy_monthly_positive', sql`${t.monthlyAmountPaise} IS NULL OR ${t.monthlyAmountPaise} > 0`),
    // trigger_day is meaningful only for specific_date; when set it must be 1–31.
    check('piggy_trigger_day', sql`${t.triggerDay} IS NULL OR (${t.triggerDay} BETWEEN 1 AND 31)`),
    check('piggy_pending_nonneg', sql`${t.pendingActionCount} >= 0`),
    index('idx_piggy_status').on(t.status),
  ],
);

// ── categories (seed-data-backed taxonomies) ─────────────────────────────────
// ONE table for all five editable taxonomies (Income Categories, Expense
// Categories, Payment Methods, Saving Spend Reasons, Investment Types) — these
// are user-editable lists, NOT code constants (Categories & Tags decision).
// bucket_entries keeps storing the category NAME string (e.g.
// income_source_type='Salary'); this table is what the chip selectors read.
// Removal model is ARCHIVE, not reassign-merge (preserves history): a USED
// category is archived (hidden from pickers, kept for lookup); an UNUSED one is
// hard-deleted. See `archived` below.
export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // income | expense | payment_method | spend_reason | investment_type
    taxonomy: text('taxonomy').notNull(),
    name: text('name').notNull(), // display label; also the value stored on entries
    icon: text('icon').notNull(), // Material Symbols Rounded glyph
    // Seeded rows ship with the app; user rows come from the Add Category sheets.
    isSeed: integer('is_seed', { mode: 'boolean' }).notNull().default(false),
    // Archive (NOT delete) is how a USED category is removed (Categories & Tags
    // decision): archived rows stay so past entries still resolve name→icon, but
    // they're hidden from Add-Entry pickers (active-only) and shown muted in the
    // Manage List's ARCHIVED group. Non-destructive + reversible (unarchive).
    // Default false → every existing seed/user row stays active after migration.
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    // One name per taxonomy — also what makes boot-time seeding idempotent
    // (insert .onConflictDoNothing against this index).
    uniqueIndex('idx_categories_taxonomy_name').on(t.taxonomy, t.name),
    index('idx_categories_taxonomy').on(t.taxonomy),
  ],
);

// ── notifications (persisted notification log — F-29) ────────────────────────
// The Notification Center's EARLIER history + dismiss/read state. Live ACTIONABLE
// confirmations stay derived from bucket_entries (status='pending') — they are
// NOT logged here. This table stores only what live state can't answer:
//   • which DISMISSIBLE alerts (over_budget / redistribute_due) the user dismissed
//   • the EARLIER history of fired / informational notifications (piggy_goal,
//     scheduler-fired reminders) so it survives across launches.
// Rows are UPSERTED by `dedup_key` (insert-if-absent) so a live-active alert logs
// once per episode instead of every render/fire — re-logging never resurrects a
// dismissed row. `read_at IS NULL` counts toward the unread total; `dismissed_at`
// is set when the user dismisses an alert. icon/tone/filter are NOT stored — they
// are derived from `type` in useNotificationFeed (single presentation map).
export const notifications = sqliteTable(
  'notifications',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // salary_due | recurring_due | over_budget | redistribute_due | piggy_goal |
    // budget_low | cycle_nudge — aligns with the feed item kinds + scheduler fires.
    type: text('type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    // Stable per-EPISODE key — UNIQUE so logNotification upserts (insert-if-absent)
    // rather than duplicating. Dismiss/read are recorded against this row. Cycle-
    // scoped for recurring alerts (e.g. `over_budget:2026-06`) so a new cycle is a
    // fresh, re-alertable episode.
    dedupKey: text('dedup_key').notNull(),
    // Optional in-app deep-link target (the bucket the item belongs to).
    route: text('route'),
    // Nullable scoping FK column for piggy items (piggy_goal); FK omitted to match
    // the table's no-FK convention (piggy_bank_id elsewhere is also FK-less).
    piggyBankId: integer('piggy_bank_id'),
    firedAt: text('fired_at').notNull(), // ISO 8601 — when it was logged / fired
    readAt: text('read_at'), // ISO 8601, set when the Center is viewed; null = unread
    dismissedAt: text('dismissed_at'), // ISO 8601, set when the user dismisses the alert
  },
  (t) => [
    // One row per dedup_key — makes logNotification idempotent (onConflictDoNothing).
    uniqueIndex('idx_notifications_dedup').on(t.dedupKey),
    index('idx_notifications_fired').on(t.firedAt),
  ],
);

// Inferred row types for the data-access + state layers.
export type Profile = typeof profile.$inferSelect;
export type NewProfile = typeof profile.$inferInsert;
export type AppSettings = typeof appSettings.$inferSelect;
export type NewAppSettings = typeof appSettings.$inferInsert;
export type BucketEntry = typeof bucketEntries.$inferSelect;
export type NewBucketEntry = typeof bucketEntries.$inferInsert;
export type RecurringTemplate = typeof recurringTemplates.$inferSelect;
export type NewRecurringTemplate = typeof recurringTemplates.$inferInsert;
export type PiggyBank = typeof piggyBanks.$inferSelect;
export type NewPiggyBank = typeof piggyBanks.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type NotificationRecord = typeof notifications.$inferSelect;
export type NewNotificationRecord = typeof notifications.$inferInsert;

// Confirmation lifecycle for a bucket entry (02-data-model.md §EntryStatus,
// extended with 'skipped' — see the status column comment above).
export type EntryStatus = 'confirmed' | 'pending' | 'skipped';
