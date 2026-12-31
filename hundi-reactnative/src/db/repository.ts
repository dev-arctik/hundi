// src/db/repository.ts
// Service-layer writes over the local store — Pass 1 subset. Implements the
// singleton upserts (profile, app_settings), the atomic income auto-split
// (addAutoSplit with the exact floor/remainder rounding from 02-data-model.md
// §BucketRepository), and the onboarding completion transaction from
// 03-onboarding-flow.md §Data-Store Write Sequence (app_settings → entries →
// profile, all-or-nothing). One-shot reads (getProfile/getSettings) round out
// the smoke-test surface.
//
// Pending recurring-confirmation lifecycle (04-home-screen.md §State 5 + 06 §4):
// pending entries ARE the queue (bucket_entries.status='pending'; no separate
// table). materializePendingRecurring() lazily spawns a pending row for each due
// template (surfaced 2 days before scheduled_day, persisting until resolved);
// confirmRecurringEntry() posts it (income → atomic split; expense/investment →
// confirm in place); skipRecurringEntry() marks it status='skipped' so it's
// excluded from balances + the pending surface but blocks re-materialization
// until next cycle (the Home-driven materializer can't rely on hard-delete the
// way the scheduler-driven design does — see the RN agent's data-fork note).

import { randomUUID } from 'expo-crypto';
import { and, desc, eq, gt, gte, inArray, isNull, lt, lte, ne, sql } from 'drizzle-orm';

import { clampDayToMonth, entryOccurrenceKey, nextScheduledOccurrence, occurrenceCycleBounds } from '@/core/date';
import { formatPaiseDigits } from '@/core/paise';
import { splitIncomePaise } from '@/core/split';

import { db } from './client';
import salaryFlagBackfillSql from './migrations/0019_backfill_salary_flag.sql';
import { appSettings, bucketEntries, categories, notifications, piggyBanks, profile, recurringTemplates } from './schema';
import type { AppSettings, BucketEntry, Category, EntryStatus, NotificationRecord, PiggyBank, Profile, RecurringTemplate } from './schema';

// A Drizzle transaction handle (the synchronous expo driver flavour).
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// ── Singleton upserts ────────────────────────────────────────────────────────

export type ProfileUpsert = {
  name: string;
  age: number | null;
  workProfile: string | null;
  howHeard: string | null;
  monthlyExpectedIncome: number;
  salaryDay: number | null;
  onboardingCompleted: boolean;
};

// Upsert the profile singleton (always id=1).
function upsertProfile(tx: Tx, p: ProfileUpsert, now: string) {
  tx.insert(profile)
    .values({
      id: 1,
      name: p.name,
      age: p.age,
      workProfile: p.workProfile,
      howHeard: p.howHeard,
      currencyCode: 'INR',
      monthlyExpectedIncome: p.monthlyExpectedIncome,
      salaryDay: p.salaryDay,
      onboardingCompleted: p.onboardingCompleted,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: profile.id,
      set: {
        name: p.name,
        age: p.age,
        workProfile: p.workProfile,
        howHeard: p.howHeard,
        currencyCode: 'INR',
        monthlyExpectedIncome: p.monthlyExpectedIncome,
        salaryDay: p.salaryDay,
        onboardingCompleted: p.onboardingCompleted,
        updatedAt: now,
      },
    })
    .run();
}

// Upsert the app_settings singleton (always id=1).
function upsertSettings(
  tx: Tx,
  s: { expensesPct: number; investmentsPct: number; savingsPct: number },
  now: string,
) {
  tx.insert(appSettings)
    .values({ id: 1, expensesPct: s.expensesPct, investmentsPct: s.investmentsPct, savingsPct: s.savingsPct, updatedAt: now })
    .onConflictDoUpdate({
      target: appSettings.id,
      set: { expensesPct: s.expensesPct, investmentsPct: s.investmentsPct, savingsPct: s.savingsPct, updatedAt: now },
    })
    .run();
}

// Public single-write split upsert — the post-onboarding "Edit Split" path.
// Persists to the same app_settings row (id=1) onboarding seeds/writes. The split
// must total 100 (the UI enforces it; this asserts before the store CHECK).
export function saveSplit(s: { expensesPct: number; investmentsPct: number; savingsPct: number }) {
  if (s.expensesPct + s.investmentsPct + s.savingsPct !== 100) {
    throw new Error(`saveSplit: split must total 100 (got ${s.expensesPct + s.investmentsPct + s.savingsPct})`);
  }
  const now = new Date().toISOString();
  db.insert(appSettings)
    .values({ id: 1, expensesPct: s.expensesPct, investmentsPct: s.investmentsPct, savingsPct: s.savingsPct, updatedAt: now })
    .onConflictDoUpdate({
      target: appSettings.id,
      set: { expensesPct: s.expensesPct, investmentsPct: s.investmentsPct, savingsPct: s.savingsPct, updatedAt: now },
    })
    .run();
}

// Public profile-fields update — the Settings → Profile edit path. Patches the
// user-editable identity fields on the profile singleton (id=1) WITHOUT touching
// onboarding-owned fields (currency_code, monthly_expected_income, salary_day,
// onboarding_completed). The row already exists post-onboarding, so this is a
// plain UPDATE; fields not passed are left untouched. age is nullable.
export function updateProfile(p: {
  name: string;
  age: number | null;
  workProfile: string | null;
  howHeard: string | null;
}) {
  const now = new Date().toISOString();
  db.update(profile)
    .set({
      name: p.name,
      age: p.age,
      workProfile: p.workProfile,
      howHeard: p.howHeard,
      updatedAt: now,
    })
    .where(eq(profile.id, 1))
    .run();
}

// Public currency-symbol setter — the Settings → Currency path. PREFIX SWAP ONLY
// (no conversion): persists the display symbol to app_settings (id=1). The money
// formatters read it on boot via setMoneyPrefix(); the settings live query keeps
// the in-memory prefix in sync after a change.
export function setCurrencySymbol(symbol: string) {
  const now = new Date().toISOString();
  db.update(appSettings)
    .set({ currencySymbol: symbol, updatedAt: now })
    .where(eq(appSettings.id, 1))
    .run();
}

// Public notification-settings patch — the Settings → Notifications path (Fybxj).
// Updates only the passed fields on app_settings (id=1): the per-row toggles, the
// expense-alert threshold (paise), and the quiet-hours window ('HH:MM' strings,
// or null to clear). The settings live query re-emits, and the NotificationSync
// bridge reschedules from the new state.
export type NotificationSettingsPatch = Partial<{
  notifySalaryReminders: boolean;
  notifyExpenseReminders: boolean;
  notifyInvestmentReminders: boolean;
  notifyPiggyReminders: boolean;
  notifyBudgetAlerts: boolean;
  notifyCycleNudges: boolean;
  expenseAlertThresholdPaise: number;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}>;

export function updateNotificationSettings(patch: NotificationSettingsPatch): void {
  // A ₹0 threshold only warns once Expense is already overspent, which defeats a low-balance heads-up, so the floor is one paisa (F-33).
  if (patch.expenseAlertThresholdPaise != null && patch.expenseAlertThresholdPaise <= 0) {
    throw new Error('updateNotificationSettings: threshold must be > 0');
  }
  db.update(appSettings)
    .set({ ...patch, updatedAt: new Date().toISOString() })
    .where(eq(appSettings.id, 1))
    .run();
}

// Budget-low alert latch — set true when we warn the user, false when the
// Expense balance recovers above the threshold (BudgetAlertSync in _layout).
// Edge-triggers the alert (one notification per below-threshold episode).
export function setBudgetAlertActive(active: boolean): void {
  db.update(appSettings)
    .set({ budgetAlertActive: active, updatedAt: new Date().toISOString() })
    .where(eq(appSettings.id, 1))
    .run();
}

// Records that the OS notification prompt has been shown, so neither Home nor Settings shows it a second time (F-84).
// Written BEFORE the prompt opens, so a crash or kill mid-dialog can't lead to a re-prompt.
export function setNotificationPromptAsked(): void {
  db.update(appSettings)
    .set({ notificationPromptAsked: true, updatedAt: new Date().toISOString() })
    .where(eq(appSettings.id, 1))
    .run();
}

// Stamps when the automatic update check last ran, so app start asks GitHub at most once per 24 h.
export function setUpdateLastCheckedAt(iso: string): void {
  db.update(appSettings)
    .set({ updateLastCheckedAt: iso, updatedAt: new Date().toISOString() })
    .where(eq(appSettings.id, 1))
    .run();
}

// Hides the Notification Center's update card for this release version only; a newer release shows it again.
export function setUpdateDismissedVersion(version: string): void {
  db.update(appSettings)
    .set({ updateDismissedVersion: version, updatedAt: new Date().toISOString() })
    .where(eq(appSettings.id, 1))
    .run();
}

// Remembers the newer release a check found (or forgets it with null), so the update card survives a relaunch without asking GitHub again.
export function setUpdateAvailable(release: { version: string; url: string } | null): void {
  db.update(appSettings)
    .set({ updateAvailableVersion: release?.version ?? null, updateAvailableUrl: release?.url ?? null, updatedAt: new Date().toISOString() })
    .where(eq(appSettings.id, 1))
    .run();
}

// ── Income auto-split (atomic 2–4 entries) ───────────────────────────────────

export type AddAutoSplitArgs = {
  incomeAmountPaise: number;
  transactionGroupId: string;
  date: string;
  description: string;
  incomeSourceType: string;
  expensesPct: number;
  investmentsPct: number;
  savingsPct: number;
  // Non-null when the split was spawned from a recurring salary template — the
  // income row records it (is_recurring=true) so this cycle counts as "posted".
  recurringTemplateId?: number | null;
  // The template occurrence this split settles (ISO due date) — stamped on the
  // INCOME row only (the row that carries the template link), so the
  // materializer's cycle dedup keys on the occurrence even when `date` = the
  // confirm day (early / overdue confirms). Null for manual income.
  occurrenceDate?: string | null;
  // Optional free-form note — carried by the income row only.
  note?: string | null;
};

// Writes the income entry + one allocation entry per NON-ZERO receiver, all
// sharing one transaction_group_id. Rounding: expense/investment floor, savings
// absorbs the remainder so the rows sum to exactly incomeAmountPaise. Zero shares
// are skipped (CHECK amount_paise != 0). Must run inside a transaction.
function addAutoSplit(tx: Tx, a: AddAutoSplitArgs, now: string) {
  const income = a.incomeAmountPaise;
  const { expense, investment, savings } = splitIncomePaise(income, a.expensesPct, a.investmentsPct); // savings absorbs remainder

  const fromTemplate = a.recurringTemplateId != null;
  const common = {
    kind: 'allocation' as const,
    date: a.date,
    transactionGroupId: a.transactionGroupId,
    status: 'confirmed' as const,
    createdAt: now,
    updatedAt: now,
  };

  // Income row is always written; only the income row carries the template link
  // so the cycle-dedup query (recurringTemplateId + income bucket) is exact.
  const rows = [
    {
      ...common,
      bucketType: 'income' as const,
      amountPaise: income,
      description: a.description,
      note: a.note ?? null,
      incomeSourceType: a.incomeSourceType,
      isRecurring: fromTemplate,
      recurringTemplateId: a.recurringTemplateId ?? null,
      occurrenceDate: a.occurrenceDate ?? null,
    },
    { ...common, bucketType: 'expense' as const, amountPaise: expense, isRecurring: fromTemplate },
    { ...common, bucketType: 'investment' as const, amountPaise: investment, isRecurring: fromTemplate },
    { ...common, bucketType: 'savings' as const, amountPaise: savings, isRecurring: fromTemplate },
    // Skip any receiver whose share rounded to 0 (CHECK forbids zero rows).
  ].filter((r) => r.amountPaise !== 0);

  tx.insert(bucketEntries).values(rows).run();
}

// ── Onboarding completion transaction ────────────────────────────────────────

export type OnboardingSubmitData = {
  name: string;
  age: number | null;
  workProfile: string | null;
  howHeard: string | null;
  monthlyIncomeInPaise: number;
  salaryDay: number;
  salarySkipped: boolean;
  expensesPct: number;
  investmentsPct: number;
  savingsPct: number;
};

// The Step 6 write sequence — app_settings (always) → 4 entries (if not skipped)
// → profile (last). All-or-nothing. profile is written last so the route guard
// only re-evaluates once settings (and entries) are committed.
export function runOnboardingTransaction(data: OnboardingSubmitData) {
  // Defense-in-depth backstop — age is required to complete onboarding. The
  // store's submit() guards this first (friendly message, no throw), so this is
  // unreachable on the normal path; kept so a direct caller can't write a
  // null-age profile.
  if (data.age == null) {
    throw new Error('runOnboardingTransaction: age is required');
  }
  const now = new Date().toISOString();

  db.transaction((tx) => {
    // 1. app_settings — ALWAYS.
    upsertSettings(tx, data, now);

    // 2. Salary recurring template — only when a real salary was entered.
    //    Core Rule #1: NOTHING is auto-logged at onboarding. We do NOT write an
    //    opening income/split here — Home must stay EMPTY until the user confirms
    //    their first salary. Instead we register the expected salary as an ACTIVE
    //    income recurring template; materializePendingRecurring surfaces it as a
    //    PENDING confirmation around the salary day, and confirming it runs the
    //    atomic split (Core Rule #2). defaultCategory='Salary' matches the seeded
    //    income source so the confirm popup pre-selects it.
    if (!data.salarySkipped && data.monthlyIncomeInPaise > 0) {
      tx.insert(recurringTemplates)
        .values({
          bucketType: 'income',
          defaultAmountPaise: data.monthlyIncomeInPaise,
          description: 'Salary',
          scheduledDay: data.salaryDay,
          defaultCategory: 'Salary',
          isActive: true,
          // The salary marker (F-89): a fresh install has no other template, so nothing needs clearing.
          isSalary: true,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }

    // 3. profile — LAST (triggers the route guard re-evaluation).
    upsertProfile(
      tx,
      {
        name: data.name,
        age: data.age,
        workProfile: data.workProfile,
        howHeard: data.howHeard,
        monthlyExpectedIncome: data.salarySkipped ? 0 : data.monthlyIncomeInPaise,
        salaryDay: data.salaryDay,
        onboardingCompleted: true,
      },
      now,
    );
  });
}

// ── One-shot reads (bootstrap + smoke test) ──────────────────────────────────

export function getProfile(): Profile | null {
  const rows = db.select().from(profile).where(eq(profile.id, 1)).all();
  return rows[0] ?? null;
}

export function getSettings(): AppSettings | null {
  const rows = db.select().from(appSettings).where(eq(appSettings.id, 1)).all();
  return rows[0] ?? null;
}

function getAutoSplitGroup(transactionGroupId: string): BucketEntry[] {
  return db.select().from(bucketEntries).where(eq(bucketEntries.transactionGroupId, transactionGroupId)).all();
}

// ── recurring_templates writes (Phase A — no management UI yet) ───────────────

// 'piggy' templates spawn a PENDING piggy contribution (a custom-date piggy goal).
// Unlike the single-bucket income/expense/investment templates, a confirmed piggy
// contribution is a PAIRED ±transfer (Expense −amt / Piggy +amt) — see
// confirmRecurringEntry's piggy branch. While pending it is a single piggy-side
// placeholder row (no Expense touched until confirm).
export type RecurringBucketType = 'income' | 'expense' | 'investment' | 'piggy';

export type AddRecurringTemplateArgs = {
  bucketType: RecurringBucketType;
  defaultAmountPaise: number;
  description: string;
  scheduledDay: number;
  investmentType?: string | null;
  // DEFAULTS pre-filled onto the spawned pending entry (Edit Recurring).
  // Display-name strings. The category (default_category, or investment_type for
  // investment) is REQUIRED for income/expense/investment — addRecurringTemplate
  // rejects a template without one; payment + note stay optional. No write
  // happens at template-save time — these only seed the entry
  // materializePendingRecurring spawns on the due day.
  defaultCategory?: string | null; // income source (income) / expense category (expense)
  defaultPaymentMethod?: string | null; // income/expense only
  note?: string | null;
  isActive?: boolean;
  // Required for bucketType:'piggy' — scopes the template (and its spawned pending
  // rows) to a goal. Null for the single-bucket types.
  piggyBankId?: number | null;
  // Income only: marks this template as the user's salary (F-89); setting it moves the marker off any other template.
  isSalary?: boolean;
};

// ── Category requirement (legacy uncategorised recurrings) ───────────────────
// Every categorised row carries its category in a per-bucket column (income →
// income_source_type, expense + savings → expense_category, investment →
// investment_type); templates carry it in default_category, except investment
// which uses investment_type. These helpers are the ONE mapping the confirm
// prompt, the write guards, and the template backfill all read.

type EntryCategoryFields = Pick<BucketEntry, 'bucketType' | 'expenseCategory' | 'incomeSourceType' | 'investmentType'>;
type TemplateCategoryFields = Pick<RecurringTemplate, 'bucketType' | 'defaultCategory' | 'investmentType'>;

// The category an entry row carries (null for piggy/uncategorised rows).
export function entryCategory(entry: EntryCategoryFields): string | null {
  switch (entry.bucketType) {
    case 'income':
      return entry.incomeSourceType;
    case 'expense':
    case 'savings':
      return entry.expenseCategory;
    case 'investment':
      return entry.investmentType;
    default:
      return null;
  }
}

// The category a template pre-fills onto its spawned rows (null = none saved).
export function templateCategory(tpl: TemplateCategoryFields): string | null {
  if (tpl.bucketType === 'investment') return tpl.investmentType;
  if (tpl.bucketType === 'income' || tpl.bucketType === 'expense') return tpl.defaultCategory;
  return null;
}

// Guard for the primary categorised row of a write: a spend / income row must
// never land with a null or blank category (it skews Home's TOP CATEGORY, F-13).
// Transfers, split allocation shares and piggy rows carry no category and never
// pass through this.
function assertCategory(fn: string, category: string | null | undefined): asserts category is string {
  if (category == null || category.trim() === '') {
    throw new Error(`${fn}: a category is required — pick one before confirming/saving`);
  }
}

// Bucket → the entry column + value patch for writing a category.
function entryCategoryPatch(bucketType: string, category: string): Partial<typeof bucketEntries.$inferInsert> {
  if (bucketType === 'income') return { incomeSourceType: category };
  if (bucketType === 'investment') return { investmentType: category };
  return { expenseCategory: category };
}

// LEGACY ADOPTION — the user picked a category at confirm time for a row whose
// template never had one (templates saved before categories were required).
// Inside the caller's transaction: (1) the TEMPLATE adopts it (only if still
// empty, so a category the user set later in the editor is never overwritten),
// and (2) every OTHER still-pending row of that template with no category gets
// it too, so the user is never asked twice. Confirmed history is untouched.
function adoptTemplateCategory(tx: Tx, bucketType: string, templateId: number | null, category: string, now: string) {
  if (templateId == null) return;
  if (bucketType === 'investment') {
    tx.update(recurringTemplates)
      .set({ investmentType: category, updatedAt: now })
      .where(and(eq(recurringTemplates.id, templateId), isNull(recurringTemplates.investmentType)))
      .run();
  } else {
    tx.update(recurringTemplates)
      .set({ defaultCategory: category, updatedAt: now })
      .where(and(eq(recurringTemplates.id, templateId), isNull(recurringTemplates.defaultCategory)))
      .run();
  }
  const column =
    bucketType === 'income'
      ? bucketEntries.incomeSourceType
      : bucketType === 'investment'
        ? bucketEntries.investmentType
        : bucketEntries.expenseCategory;
  tx.update(bucketEntries)
    .set({ ...entryCategoryPatch(bucketType, category), updatedAt: now })
    .where(
      and(
        eq(bucketEntries.recurringTemplateId, templateId),
        eq(bucketEntries.status, 'pending'),
        isNull(column),
      ),
    )
    .run();
}

// Defense-in-depth before the store CHECKs (amount > 0, day 1–31).
function assertTemplate(amountPaise: number, scheduledDay: number) {
  if (amountPaise <= 0) throw new Error(`recurring template: amount must be > 0 (got ${amountPaise})`);
  if (scheduledDay < 1 || scheduledDay > 31) {
    throw new Error(`recurring template: scheduledDay must be 1–31 (got ${scheduledDay})`);
  }
}

// Insert a recurring template; returns the new row id.
// `sourceEntryId` is the confirmed entry the template is started FROM (Edit's Recurring toggle); it is linked as the template's first occurrence in the same transaction (see linkEntryAsFirstOccurrence).
export function addRecurringTemplate(a: AddRecurringTemplateArgs, sourceEntryId?: number): number {
  return db.transaction((tx) => {
    const templateId = insertRecurringTemplate(tx, a);
    if (sourceEntryId != null) linkEntryAsFirstOccurrence(tx, sourceEntryId, templateId);
    return templateId;
  });
}

// A template started FROM an entry ("Mark as recurring" on Add, or Recurring toggled on in Edit) is scheduled on that entry's day, so the entry IS the template's first occurrence.
// Linking it (template id + occurrence_date) lets the materializer's cycle dedup and the UPCOMING hide see that occurrence as already settled.
// Without the link, a template started on its own due day spawned a pending for the very cycle the user had just logged (a duplicate confirm row).
// Only the given row is linked: for an income split that's the income row, matching addAutoSplit, where only the income row carries the template id.
function linkEntryAsFirstOccurrence(conn: Tx, entryId: number, templateId: number) {
  const entry = conn.select({ date: bucketEntries.date }).from(bucketEntries).where(eq(bucketEntries.id, entryId)).all()[0];
  if (!entry) throw new Error(`linkEntryAsFirstOccurrence: no entry ${entryId}`);
  conn
    .update(bucketEntries)
    .set({ ...firstOccurrenceLink(templateId, entry.date), updatedAt: new Date().toISOString() })
    .where(eq(bucketEntries.id, entryId))
    .run();
}

// The bucket_entries fields that mark a row as the first occurrence of the template started from it; an empty patch when no template was created.
function firstOccurrenceLink(templateId: number | null, entryDateISO: string) {
  if (templateId == null) return {};
  return { recurringTemplateId: templateId, occurrenceDate: toISODate(new Date(entryDateISO)), isRecurring: true };
}

// The validated template INSERT shared by addRecurringTemplate and the manual-add "Mark as recurring" paths, inside the caller's transaction.
function insertRecurringTemplate(conn: Tx, a: AddRecurringTemplateArgs): number {
  assertTemplate(a.defaultAmountPaise, a.scheduledDay);
  // Income / expense / investment templates must carry a category so their
  // spawned rows never confirm uncategorised (piggy templates have none).
  if (a.bucketType !== 'piggy') {
    assertCategory(
      'addRecurringTemplate',
      templateCategory({
        bucketType: a.bucketType,
        defaultCategory: a.defaultCategory ?? null,
        investmentType: a.investmentType ?? null,
      }),
    );
  }
  const now = new Date().toISOString();
  const rows = conn
    .insert(recurringTemplates)
    .values({
      bucketType: a.bucketType,
      defaultAmountPaise: a.defaultAmountPaise,
      description: a.description,
      scheduledDay: a.scheduledDay,
      investmentType: a.investmentType ?? null,
      defaultCategory: a.defaultCategory ?? null,
      defaultPaymentMethod: a.defaultPaymentMethod ?? null,
      note: a.note ?? null,
      piggyBankId: a.piggyBankId ?? null,
      isActive: a.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: recurringTemplates.id })
    .all();
  const templateId = rows[0].id;
  if (a.isSalary) claimSalaryMarker(conn, templateId, a.bucketType, a.scheduledDay, now);
  return templateId;
}

// Makes `templateId` the ONE salary template (F-89): clears the marker on every other template, then sets it here, inside the caller's transaction.
// profile.salary_day follows the salary template's day, so Home's payday countdown, the salary cycle and the in-app leftover prompt agree with the salary reminders.
function claimSalaryMarker(conn: Tx, templateId: number, bucketType: string, scheduledDay: number, now: string): void {
  if (bucketType !== 'income') throw new Error(`claimSalaryMarker: only an income template can be the salary (template ${templateId} is ${bucketType})`);
  conn
    .update(recurringTemplates)
    .set({ isSalary: false, updatedAt: now })
    .where(and(eq(recurringTemplates.isSalary, true), ne(recurringTemplates.id, templateId)))
    .run();
  conn.update(recurringTemplates).set({ isSalary: true, updatedAt: now }).where(eq(recurringTemplates.id, templateId)).run();
  syncProfileSalaryDay(conn, scheduledDay, now);
}

// Keeps profile.salary_day on the salary template's day; called whenever the marker is set or the marked template's day moves.
function syncProfileSalaryDay(conn: Tx, scheduledDay: number, now: string): void {
  conn.update(profile).set({ salaryDay: scheduledDay, updatedAt: now }).where(eq(profile.id, 1)).run();
}

export type UpdateRecurringTemplateArgs = Partial<
  Pick<
    AddRecurringTemplateArgs,
    | 'defaultAmountPaise'
    | 'description'
    | 'scheduledDay'
    | 'investmentType'
    | 'defaultCategory'
    | 'defaultPaymentMethod'
    | 'note'
    | 'isActive'
    | 'isSalary'
  >
>;

// Update editable fields + updated_at. Re-asserts any provided amount/day/category.
// A scheduledDay change also moves this cycle's pending row to the new day in the same transaction (F-59, see rekeyCurrentPendingToDay).
// isSalary true moves the salary marker here; a day change on the salary template moves profile.salary_day with it (F-89).
export function updateRecurringTemplate(id: number, updates: UpdateRecurringTemplateArgs): void {
  if (updates.defaultAmountPaise != null && updates.defaultAmountPaise <= 0) {
    throw new Error(`recurring template: amount must be > 0 (got ${updates.defaultAmountPaise})`);
  }
  if (updates.scheduledDay != null && (updates.scheduledDay < 1 || updates.scheduledDay > 31)) {
    throw new Error(`recurring template: scheduledDay must be 1–31 (got ${updates.scheduledDay})`);
  }
  const now = new Date().toISOString();
  db.transaction((tx) => {
    const current = tx
      .select({
        bucketType: recurringTemplates.bucketType,
        scheduledDay: recurringTemplates.scheduledDay,
        isSalary: recurringTemplates.isSalary,
      })
      .from(recurringTemplates)
      .where(eq(recurringTemplates.id, id))
      .all()[0];
    if (current) assertTemplateCategoryUpdate(id, current.bucketType, updates);
    if (current && updates.scheduledDay != null) {
      rekeyCurrentPendingToDay(tx, id, current.scheduledDay, updates.scheduledDay, now);
    }
    tx.update(recurringTemplates)
      .set({ ...updates, updatedAt: now })
      .where(eq(recurringTemplates.id, id))
      .run();
    if (!current) return;
    const day = updates.scheduledDay ?? current.scheduledDay;
    if (updates.isSalary === true) claimSalaryMarker(tx, id, current.bucketType, day, now);
    else if (updates.isSalary === undefined && current.isSalary && day !== current.scheduledDay) syncProfileSalaryDay(tx, day, now);
  });
}

// An edit must never clear the category the template pre-fills onto its rows, or every spawned row would confirm uncategorised again.
// Only the column templateCategory reads for this bucket is checked, and only when the update provides it (undefined = unchanged); piggy templates carry none.
function assertTemplateCategoryUpdate(id: number, bucketType: string, updates: UpdateRecurringTemplateArgs): void {
  if (bucketType === 'piggy') return;
  const provided = bucketType === 'investment' ? updates.investmentType : updates.defaultCategory;
  if (provided !== undefined) assertCategory(`updateRecurringTemplate (template ${id})`, provided);
}

// F-59: changing a template's scheduled day moves its cycle windows, so the pending already spawned for this cycle (keyed to the OLD day) fell outside the new window and the materializer spawned a second pending for the same month.
// Fix: move that PENDING row to the new day in the SAME calendar month as its current occurrence (both the ledger date and occurrence_date, since placeholders are dated at their occurrence).
// Same month, not "the new day's current occurrence": moving day 5 → 25 on Dec 9 would otherwise land on Nov 25, a cycle the Nov 5 row already settles, and Dec 25 would spawn a second pending.
// Same month is also where older rows fall under the new day, so every month keeps exactly one row.
// Only the current cycle's pending moves; older overdue pendings and all confirmed or skipped history are never touched.
function rekeyCurrentPendingToDay(conn: Tx, templateId: number, fromDay: number, toDay: number, now: string): void {
  if (fromDay === toDay) return;
  const oldOcc = currentOccurrence(fromDay, new Date());
  const rows = conn
    .select({ id: bucketEntries.id, occurrenceDate: bucketEntries.occurrenceDate, date: bucketEntries.date })
    .from(bucketEntries)
    .where(
      and(
        eq(bucketEntries.recurringTemplateId, templateId),
        eq(bucketEntries.status, 'pending'),
        inCycleWindow(fromDay, oldOcc),
      ),
    )
    .all();
  for (const row of rows) {
    const occ = new Date(entryOccurrenceKey(row));
    const year = occ.getFullYear();
    const month = occ.getMonth();
    const movedISO = toISODate(new Date(year, month, clampDayToMonth(toDay, year, month)));
    conn
      .update(bucketEntries)
      .set({ date: movedISO, occurrenceDate: movedISO, updatedAt: now })
      .where(eq(bucketEntries.id, row.id))
      .run();
  }
}

// Hard delete (per the model's hard-delete decision — no soft delete).
export function deleteRecurringTemplate(id: number): void {
  db.delete(recurringTemplates).where(eq(recurringTemplates.id, id)).run();
}

// All ACTIVE recurring templates — the notification scheduler reads these to
// place a monthly reminder on each one's scheduled_day. One-shot read.
export function getActiveRecurringTemplates(): RecurringTemplate[] {
  return db.select().from(recurringTemplates).where(eq(recurringTemplates.isActive, true)).all();
}

// Pause / resume a template without deleting it.
export function setRecurringActive(id: number, isActive: boolean): void {
  db.update(recurringTemplates)
    .set({ isActive, updatedAt: new Date().toISOString() })
    .where(eq(recurringTemplates.id, id))
    .run();
}

// ── Pending recurring-confirmation lifecycle ─────────────────────────────────
// The Home action-needed state (frame G3ow2P). Notifications aren't built yet, so
// Home materializes pending rows itself instead of the scheduler doing it.

// How many days BEFORE the scheduled day a pending item starts surfacing.
const SURFACE_LEAD_DAYS = 2;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const toISODate = (d: Date) => startOfDay(d).toISOString();

// The per-cycle dedup key for a bucket_entries row: the occurrence it settles
// when stamped, else its ledger date. Confirms are dated TODAY (the day the user
// acted) while occurrence_date pins the row to its scheduled cycle — without the
// coalesce, an OVERDUE confirm (dated after the due day) would both re-spawn a
// duplicate pending in the current cycle AND block the next cycle's spawn.
// Legacy rows (null occurrence_date) were dated at the occurrence, so `date` is
// the correct fallback.
const occurrenceKey = sql<string>`coalesce(${bucketEntries.occurrenceDate}, ${bucketEntries.date})`;

// Drizzle condition: the row's occurrence key falls in the recurring cycle that
// ENDS at `occ` — (previous occurrence, occ], clamped for days 29–31. Shared by
// the materializer's dedup AND the early confirm/skip deletes, so "the cycle a
// placeholder belongs to" means exactly the same thing on both sides.
function inCycleWindow(scheduledDay: number, occ: Date) {
  const { fromExclusive, toInclusive } = occurrenceCycleBounds(scheduledDay, occ);
  return and(gt(occurrenceKey, toISODate(fromExclusive)), lte(occurrenceKey, toISODate(toInclusive)));
}

// The occurrence (clamped due-date) currently being surfaced for a template:
// the latest scheduled day whose surface window (due − SURFACE_LEAD_DAYS) has
// already opened. That's this month's due date once we're within 2 days of it,
// otherwise last month's (which persists, unresolved, until acted on). Returns a
// midnight Date. The occurrence date doubles as the per-cycle dedup key.
function currentOccurrence(scheduledDay: number, today: Date): Date {
  const t = startOfDay(today);
  const thisMonthDay = clampDayToMonth(scheduledDay, t.getFullYear(), t.getMonth());
  const dThis = new Date(t.getFullYear(), t.getMonth(), thisMonthDay);
  const windowOpensThis = new Date(dThis.getTime() - SURFACE_LEAD_DAYS * MS_PER_DAY);
  if (t.getTime() >= windowOpensThis.getTime()) return dThis;
  // Not yet within this month's window → the live occurrence is last month's.
  const prevDay = clampDayToMonth(scheduledDay, t.getFullYear(), t.getMonth() - 1);
  return new Date(t.getFullYear(), t.getMonth() - 1, prevDay);
}

// A pending row materialized from a template, joined with the template it came
// from — what the Home action-needed surface renders. `template` is NULLABLE: an
// after_income_split piggy contribution (F-03) is template-less.
// It is also null for any bucket once the user deletes the template: its pendings are kept (F-57), so every surface renders and confirms from the ROW's own fields.
export type PendingConfirmation = {
  entry: BucketEntry;
  template: RecurringTemplate | null;
};

// The placeholder row a template spawns for one occurrence — shared by
// materializePendingRecurring (status='pending') and skipUpcomingRecurringEarly
// (status='skipped') so the two writers can never drift in shape. Expenses are
// negative spend; income/investment are positive (income confirm later runs the
// split; the placeholder carries the template's expected amount so the confirm
// popup can pre-fill it).
//
// PIGGY templates are special: a confirmed piggy contribution is a PAIRED
// ±transfer against Expense (see confirmRecurringEntry / addPiggyCredit). But
// while PENDING we materialize ONLY the piggy side as a single positive
// placeholder — Expense is NOT touched until the user confirms, so a
// skipped/never-confirmed contribution leaves Expense untouched. The
// placeholder uses kind='allocation' (NOT 'transfer') deliberately: the
// entry_transfer_has_id CHECK forbids a transfer row without a transfer_id,
// and a pending half-transfer has no pair yet. The transfer_id + the Expense
// −side are created together at confirm time. The placeholder carries
// piggy_bank_id so usePiggyDetail's pending query scopes it to the goal; it's
// non-confirmed so getPiggyBalance (confirmed-only) excludes it.
// Piggy placeholders are positive piggy-side allocations; income placeholders
// are positive allocations; expense AND investment placeholders are NEGATIVE
// spends (a buy is money leaving the bucket, same as an expense). Investment
// was wrongly positive until 2026-07 — confirm preserves the placeholder sign,
// so confirmed SIPs landed as positive `spend` rows and the SIGNED bucket sum
// (useBucketBalance: add/transfer guards) read allocated+invested instead of
// allocated−invested. Migration 0013 repairs previously-stored rows.
//
// The template's optional DEFAULTS are pre-filled onto the placeholder so the
// confirm popup + resulting confirmed entry carry them (income → source type;
// expense → category + payment; note on income/expense). Investment keeps only
// investment_type; piggy carries none. All null-safe.
function placeholderValuesForTemplate(
  tpl: RecurringTemplate,
  dateISO: string,
  status: EntryStatus,
  now: string,
) {
  const isPiggy = tpl.bucketType === 'piggy';
  const isIncome = tpl.bucketType === 'income';
  const isExpense = tpl.bucketType === 'expense';
  const isInvestment = tpl.bucketType === 'investment';
  // Spends (expense + investment) are negative; allocations (income, piggy) positive.
  const signedAmount = isExpense || isInvestment ? -tpl.defaultAmountPaise : tpl.defaultAmountPaise;
  const kind = isPiggy || isIncome ? ('allocation' as const) : ('spend' as const);
  return {
    bucketType: tpl.bucketType,
    kind,
    amountPaise: signedAmount,
    piggyBankId: isPiggy ? tpl.piggyBankId : null,
    date: dateISO,
    // The placeholder IS the occurrence — stamp the cycle key so a confirm can
    // re-date the ledger row to "today" without losing which cycle it settles.
    occurrenceDate: dateISO,
    description: tpl.description,
    status,
    isRecurring: true,
    recurringTemplateId: tpl.id,
    investmentType: tpl.investmentType ?? null,
    incomeSourceType: isIncome ? tpl.defaultCategory ?? null : null,
    expenseCategory: isExpense ? tpl.defaultCategory ?? null : null,
    paymentMethod: isExpense ? tpl.defaultPaymentMethod ?? null : null,
    note: isPiggy ? null : tpl.note ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

// Lazily spawn a status='pending' bucket_entries row for every active template
// that is due (within its 2-day surface window) and has NO row yet for the
// current occurrence (any status — confirmed / pending / skipped — all block a
// re-spawn). Idempotent: safe to call on every Home render. Mirrors the
// scheduler's "pending entry already exists for this cycle? skip" guard
// (13-notifications.md §4.5) — here the occurrence date is the cycle key.
export function materializePendingRecurring(today = new Date()): void {
  const actives = db
    .select()
    .from(recurringTemplates)
    .where(eq(recurringTemplates.isActive, true))
    .all();
  if (actives.length === 0) return;

  const t = startOfDay(today);
  const now = new Date().toISOString();

  for (const tpl of actives) {
    const occ = currentOccurrence(tpl.scheduledDay, t);
    // A template can't be "overdue" for a cycle that occurred before it existed.
    // Skip occurrences dated before the template was created so a brand-new
    // template (e.g. the salary seeded at onboarding) never back-dates a pending
    // to a prior cycle — the first pending is its next real occurrence instead.
    if (occ.getTime() < startOfDay(new Date(tpl.createdAt)).getTime()) continue;
    // Only surface once the 2-day lead window has opened (persists afterwards).
    const windowOpens = new Date(occ.getTime() - SURFACE_LEAD_DAYS * MS_PER_DAY);
    if (t.getTime() < windowOpens.getTime()) continue;

    // Any existing row for this template whose OCCURRENCE KEY falls within the
    // current cycle — (previous occurrence, this occurrence] — means the cycle
    // is already represented (posted, awaiting confirmation, skipped, early- OR
    // overdue-confirmed). Confirmed rows are dated TODAY (the confirm day), so
    // the key is occurrence_date ?? date: an overdue confirm (dated after the
    // due day) still counts against ITS cycle, never the next one.
    const existing = db
      .select({ id: bucketEntries.id })
      .from(bucketEntries)
      .where(and(eq(bucketEntries.recurringTemplateId, tpl.id), inCycleWindow(tpl.scheduledDay, occ)))
      .limit(1)
      .all();
    if (existing.length > 0) continue;

    // Piggy templates spawn only for an active piggy still below goal (see piggyAcceptsContributions).
    // currentOccurrence yields ONE occurrence, never a back-fill, so occurrences passed over while the goal was reached are simply gone.
    // After a withdrawal drops the balance below goal, only the current cycle's occurrence can spawn (at most one row).
    if (tpl.bucketType === 'piggy' && !piggyTemplateAcceptsContributions(tpl)) continue;

    // Spawn the pending row — sign/kind/pre-filled-defaults rules live in the
    // shared placeholder builder (also used by skipUpcomingRecurringEarly).
    db.insert(bucketEntries)
      .values(placeholderValuesForTemplate(tpl, toISODate(occ), 'pending', now))
      .run();
  }
}

// Read all pending recurring confirmations, newest occurrence first, joined to
// their templates. Drives the Home action-needed cards (one per pending item).
export function getPendingConfirmations(): PendingConfirmation[] {
  const rows = db
    .select()
    .from(bucketEntries)
    // LEFT join so template-less pendings (after_income_split piggy, F-03) survive.
    .leftJoin(recurringTemplates, eq(bucketEntries.recurringTemplateId, recurringTemplates.id))
    .where(eq(bucketEntries.status, 'pending'))
    .all();
  return rows
    .map((r) => ({ entry: r.bucket_entries, template: r.recurring_templates }))
    .sort((a, b) => (a.entry.date < b.entry.date ? 1 : -1));
}

// How many PENDING rows a template still has — the recurring editor's Delete dialog names them.
// Deleting a template keeps its pendings (F-57, product decision): they are real unconfirmed obligations (Core Rule #1), so they stay in Action Needed with a null template until the user confirms or skips each one.
// Every pending carries its own description, amount, category and payment method (placeholderValuesForTemplate), and confirmRecurringEntry / skipRecurringEntry never read the template, so an orphaned row resolves exactly like any other.
export function getPendingCountForTemplate(templateId: number): number {
  return db
    .select({ id: bucketEntries.id })
    .from(bucketEntries)
    .where(and(eq(bucketEntries.recurringTemplateId, templateId), eq(bucketEntries.status, 'pending')))
    .all().length;
}

// One occurrence a template has already SETTLED: a confirmed or skipped row (early from UPCOMING, or on/after the due day), keyed like the materializer's dedup.
export type SettledRecurringOccurrence = { recurringTemplateId: number; occurrenceKey: string };

// Settled template rows whose occurrence key is on/after `since` — the notification scheduler drops the reminder for any occurrence already settled (F-39).
// PENDING rows are deliberately excluded: a pending is exactly what a reminder asks the user to confirm.
// `since` keeps the read small: only occurrences around today can still have a reminder ahead of them.
export function getSettledRecurringOccurrences(since: Date): SettledRecurringOccurrence[] {
  return db
    .select({
      recurringTemplateId: bucketEntries.recurringTemplateId,
      occurrenceDate: bucketEntries.occurrenceDate,
      date: bucketEntries.date,
    })
    .from(bucketEntries)
    .where(
      and(
        inArray(bucketEntries.status, ['confirmed', 'skipped']),
        gte(occurrenceKey, toISODate(since)),
      ),
    )
    .all()
    .flatMap((r) =>
      r.recurringTemplateId == null ? [] : [{ recurringTemplateId: r.recurringTemplateId, occurrenceKey: entryOccurrenceKey(r) }],
    );
}

// ACCEPT a pending recurring entry. Income runs the atomic 4-entry split (keyed
// to the template) and removes the pending placeholder — all in one transaction
// (Core Rule #2). Expense / investment flip the placeholder in place to
// status='confirmed', optionally overriding the amount the user edited.
// `paymentMethod` is stamped on expense confirms only (the VmDPA popup's
// "PAID WITH" pick — the one confirm popup with a payment selector).
//
// CATEGORY RULE: an income / expense / investment row must never confirm
// uncategorised. `category` is the confirm popup's pick for a legacy row whose
// template had none; when given for an uncategorised row, the row, its template
// and the template's other uncategorised pendings all adopt it in the SAME
// transaction (adoptTemplateCategory). A row that would still end up null throws.
//
// DATE RULE (product decision, 2026-07): the confirmed ledger date is ALWAYS
// TODAY — the day the user confirmed — on every path (income split, expense/
// investment in-place flip, piggy paired transfer). The occurrence the row
// settles is preserved separately in occurrence_date (backfilled from the
// placeholder's date for pre-migration pendings), so the materializer's cycle
// dedup + the UPCOMING hide stay exact for early AND overdue confirms.
export type ConfirmRecurringOptions = {
  /** The popup's edited amount (positive paise); the placeholder amount otherwise. */
  amountPaise?: number;
  /** PAID WITH pick — expense only. */
  paymentMethod?: string;
  /** Category picked for an uncategorised legacy row (ignored when the row has one). */
  category?: string;
};

export function confirmRecurringEntry(entryId: number, opts: ConfirmRecurringOptions = {}): void {
  const { amountPaise: amountOverridePaise, paymentMethod } = opts;
  const now = new Date().toISOString();
  // The ledger date for everything this confirm writes — today, not the due day.
  const todayISO = toISODate(new Date());

  const rows = db.select().from(bucketEntries).where(eq(bucketEntries.id, entryId)).all();
  const entry = rows[0];
  if (!entry) throw new Error(`confirmRecurringEntry: no entry ${entryId}`);
  if (entry.status !== 'pending') {
    throw new Error(`confirmRecurringEntry: entry ${entryId} is not pending (${entry.status})`);
  }

  // The occurrence this pending settles. Placeholders stamp occurrence_date;
  // pre-migration pendings (null) were DATED at the occurrence, so backfill
  // from `date` before we overwrite it with today.
  const occurrenceISO = entry.occurrenceDate ?? entry.date;

  if (entry.bucketType === 'piggy') {
    // A piggy contribution is a PAIRED transfer (Expense −amt / Piggy +amt), not a
    // single-row flip. Confirming the pending placeholder = (1) write the real
    // paired ±transfer (both confirmed, shared transfer_id) and (2) remove the
    // placeholder — atomically, so the piggy is never double-counted nor left
    // with a dangling pending row. The placeholder amount is positive; the popup's
    // edited override (if any) wins. piggy_bank_id must be present on the row.
    if (entry.piggyBankId == null) {
      throw new Error(`confirmRecurringEntry: piggy entry ${entryId} has no piggy_bank_id`);
    }
    const amount = Math.abs(amountOverridePaise ?? entry.amountPaise);
    if (amount <= 0) throw new Error(`confirmRecurringEntry: piggy amount must be > 0`);
    // The contribution leaves Expense — same block as Top Up (F-55); Skip is the way out.
    assertExpenseCanFund(amount, `confirmRecurringEntry (piggy entry ${entryId})`);

    db.transaction((tx) => {
      writePiggyCreditRows(
        tx,
        entry.piggyBankId as number,
        amount,
        entry.description ?? 'Monthly contribution',
        todayISO, // ledger date = the day the user confirmed
        now,
        entry.recurringTemplateId, // keep the occurrence deduped + flag recurring
        occurrenceISO, // which cycle this contribution settles
      );
      // Remove the placeholder — the confirmed piggy +side now represents the
      // contribution; this occurrence stays deduped (a confirmed transfer row for
      // the template still blocks re-materialization via the date guard).
      tx.delete(bucketEntries).where(eq(bucketEntries.id, entryId)).run();
    });
    return;
  }

  // Piggy is handled above; everything below is a categorised row. The row's own
  // category wins; the popup's pick fills a legacy null (and is adopted below).
  const rowCategory = entryCategory(entry);
  const category = rowCategory ?? opts.category ?? null;
  assertCategory(`confirmRecurringEntry (${entry.bucketType} entry ${entryId})`, category);
  const adoptsCategory = rowCategory == null;

  if (entry.bucketType === 'income') {
    // The income placeholder amount is positive; the override (if any) wins.
    const incomeAmount = amountOverridePaise ?? entry.amountPaise;
    const settings = getSettings();
    if (!settings) throw new Error('confirmRecurringEntry: app_settings missing');

    db.transaction((tx) => {
      if (adoptsCategory) adoptTemplateCategory(tx, entry.bucketType, entry.recurringTemplateId, category, now);
      addAutoSplit(
        tx,
        {
          incomeAmountPaise: incomeAmount,
          transactionGroupId: randomUUID(),
          date: todayISO, // ledger date = the day the user confirmed
          description: entry.description ?? 'Salary',
          incomeSourceType: category, // guarded non-null above (no silent 'salary' fallback)
          note: entry.note ?? null,
          expensesPct: settings.expensesPct,
          investmentsPct: settings.investmentsPct,
          savingsPct: settings.savingsPct,
          recurringTemplateId: entry.recurringTemplateId,
          occurrenceDate: occurrenceISO, // pins the split to ITS cycle
        },
        now,
      );
      // Remove the placeholder — the split's confirmed income row (with the same
      // template id + occurrence key) now represents this cycle as "posted".
      tx.delete(bucketEntries).where(eq(bucketEntries.id, entryId)).run();

      // F-03: a confirmed SALARY income spawns PENDING action-required piggy
      // contributions for each active after_income_split piggy (the user then
      // confirms/denies each). No credit is written here. They spawn FROM the
      // confirm, so their ledger date is today; the occurrence keys their cycle.
      spawnAfterIncomeSplitPendings(tx, occurrenceISO, todayISO, now);
    });
    return;
  }

  // Expense / investment: confirm the single placeholder in place. Preserve the
  // sign (expense placeholders are negative) when applying an amount override.
  // The flip re-dates the ledger row to TODAY and pins occurrence_date (also
  // backfilling it for pre-migration placeholders) so the cycle dedup holds.
  const set: Partial<typeof bucketEntries.$inferInsert> = {
    status: 'confirmed',
    date: todayISO,
    occurrenceDate: occurrenceISO,
    updatedAt: now,
  };
  if (amountOverridePaise != null) {
    set.amountPaise = entry.amountPaise < 0 ? -Math.abs(amountOverridePaise) : Math.abs(amountOverridePaise);
  }
  if (paymentMethod != null && entry.bucketType === 'expense') {
    set.paymentMethod = paymentMethod;
  }
  if (adoptsCategory) Object.assign(set, entryCategoryPatch(entry.bucketType, category));
  // One transaction: the template + sibling-pending backfill and the flip land
  // together (or not at all).
  db.transaction((tx) => {
    if (adoptsCategory) adoptTemplateCategory(tx, entry.bucketType, entry.recurringTemplateId, category, now);
    tx.update(bucketEntries).set(set).where(eq(bucketEntries.id, entryId)).run();
  });
}

// ── piggy_banks writes (Create flow — JxPQv) ─────────────────────────────────
// Persists the goal config only (11-piggy-bank.md §3 Screen 4 / §5 Create). The
// piggy starts at ₹0 balance — NO bucket_entries are written here; the first
// contribution comes later from the trigger (after-salary pending queue,
// custom-date scheduler, or manual Top Up), all of which are deferred to a later
// round. Single-row insert, no transaction needed.

export type PiggyTriggerType = 'after_income_split' | 'specific_date' | 'manual';

export type InsertPiggyBankArgs = {
  name: string;
  icon: string; // Material Symbols Rounded glyph
  goalAmountPaise: number;
  // null only for the Manual trigger (no scheduled monthly contribution).
  monthlyAmountPaise: number | null;
  triggerType: PiggyTriggerType;
  // 1–31, only for specific_date; null otherwise.
  triggerDay: number | null;
};

// Defense-in-depth before the store CHECKs (goal > 0, monthly > 0 unless manual,
// day 1–31 for specific_date). Mirrors assertTemplate's style.
function assertPiggyBank(a: InsertPiggyBankArgs) {
  const trimmed = a.name.trim();
  if (trimmed.length === 0) throw new Error('piggy bank: name must be non-empty');
  if (trimmed.length > 64) throw new Error('piggy bank: name must be ≤ 64 chars');
  if (a.goalAmountPaise <= 0) throw new Error(`piggy bank: goal must be > 0 (got ${a.goalAmountPaise})`);
  if (a.triggerType !== 'manual' && !(a.monthlyAmountPaise != null && a.monthlyAmountPaise > 0)) {
    throw new Error('piggy bank: monthly must be > 0 for a scheduled trigger');
  }
  if (a.triggerType === 'specific_date' && !(a.triggerDay != null && a.triggerDay >= 1 && a.triggerDay <= 31)) {
    throw new Error(`piggy bank: specific_date needs triggerDay 1–31 (got ${a.triggerDay})`);
  }
}

// Shared piggy ⇄ recurring_template sync — used by BOTH insertPiggyBank and
// updatePiggyBank so the "a custom-date piggy always has exactly one active
// template; any other trigger has none active" invariant lives in one place.
// Runs inside the caller's transaction (tx). Given the piggy's resolved
// trigger/monthly/day/name:
//  • specific_date — ensure an ACTIVE template exists: update the piggy's existing
//    template (scheduledDay / defaultAmount / description / active:true) if there
//    is one, else create it. (assertPiggyBank guarantees day 1–31 + monthly > 0.)
//  • manual / after_income_split — DEACTIVATE any existing piggy template
//    (isActive:false) so the materializer stops spawning pending contributions.
// after_income_split piggies have no template; a confirmed salary income spawns
// a PENDING action-required contribution for them (spawnAfterIncomeSplitPendings,
// F-03), which the user confirms/denies — the materializer never touches them.
function syncPiggyTemplate(
  tx: Tx,
  piggyBankId: number,
  args: { name: string; triggerType: PiggyTriggerType; triggerDay: number | null; monthlyAmountPaise: number | null },
  now: string,
): void {
  // The piggy's existing template, if any (one per piggy by construction).
  const existing = tx
    .select({ id: recurringTemplates.id, scheduledDay: recurringTemplates.scheduledDay })
    .from(recurringTemplates)
    .where(eq(recurringTemplates.piggyBankId, piggyBankId))
    .limit(1)
    .all();
  const existingId = existing[0]?.id ?? null;

  if (args.triggerType === 'specific_date' && args.triggerDay != null && args.monthlyAmountPaise != null) {
    const description = `${args.name.trim()} contribution`;
    if (existingId != null) {
      // A new custom day moves this cycle's pending contribution with it, so no second one spawns (F-59).
      rekeyCurrentPendingToDay(tx, existingId, existing[0].scheduledDay, args.triggerDay, now);
      tx.update(recurringTemplates)
        .set({
          defaultAmountPaise: args.monthlyAmountPaise,
          description,
          scheduledDay: args.triggerDay,
          isActive: true,
          updatedAt: now,
        })
        .where(eq(recurringTemplates.id, existingId))
        .run();
    } else {
      tx.insert(recurringTemplates)
        .values({
          bucketType: 'piggy',
          piggyBankId,
          defaultAmountPaise: args.monthlyAmountPaise,
          description,
          scheduledDay: args.triggerDay,
          investmentType: null,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }
    return;
  }

  // Non-custom-date trigger: deactivate the template (if any) so it stops firing.
  if (existingId != null) {
    tx.update(recurringTemplates)
      .set({ isActive: false, updatedAt: now })
      .where(eq(recurringTemplates.id, existingId))
      .run();
  }
}

// Insert a piggy bank goal; returns the new row id. Manual piggies store a null
// monthly (the CHECK allows it); status='active', action_required=false,
// pending_action_count=0, created_at=now are seeded here, not user-controlled.
//
// TRIGGER → recurring engine wiring (via syncPiggyTemplate):
//  • specific_date — ALSO create a recurring_template (bucketType:'piggy',
//    piggyBankId, scheduledDay:trigger_day, defaultAmount:monthly, active). The
//    shared materializer then spawns a PENDING piggy contribution every cycle (a
//    custom-date contribution behaves exactly like a recurring-expense pending).
//    Done in one transaction so a piggy with a custom date always has its template.
//  • manual            — no template (the user tops up by hand).
//  • after_income_split— no template; a confirmed salary income spawns a PENDING
//    action-required contribution (spawnAfterIncomeSplitPendings, F-03) the user
//    confirms/denies — once per cycle on the first salary confirm.
export function insertPiggyBank(a: InsertPiggyBankArgs): number {
  assertPiggyBank(a);
  const now = new Date().toISOString();

  return db.transaction((tx) => {
    const rows = tx
      .insert(piggyBanks)
      .values({
        name: a.name.trim(),
        icon: a.icon,
        goalAmountPaise: a.goalAmountPaise,
        monthlyAmountPaise: a.triggerType === 'manual' ? null : a.monthlyAmountPaise,
        triggerType: a.triggerType,
        triggerDay: a.triggerType === 'specific_date' ? a.triggerDay : null,
        status: 'active',
        actionRequired: false,
        pendingActionCount: 0,
        createdAt: now,
      })
      .returning({ id: piggyBanks.id })
      .all();
    const piggyBankId = rows[0].id;

    // Custom-date piggies get an active recurring template; on insert there's never
    // an existing one, so this creates it. Other triggers leave none active.
    syncPiggyTemplate(
      tx,
      piggyBankId,
      { name: a.name, triggerType: a.triggerType, triggerDay: a.triggerDay, monthlyAmountPaise: a.monthlyAmountPaise },
      now,
    );

    return piggyBankId;
  });
}

// ── piggy_banks update (Edit flow — ZewoL) ───────────────────────────────────
// Edit is the Create form pre-filled. updatePiggyBank rewrites the editable goal
// config AND re-syncs the recurring_template to the (possibly changed) trigger via
// the same syncPiggyTemplate helper insertPiggyBank uses. Validation mirrors
// insertPiggyBank (assertPiggyBank): name non-empty, goal > 0, monthly > 0 unless
// manual, day 1–31 for specific_date; monthly is forced null when manual.
//
// Trigger-change side effects (all in one transaction):
//  • → specific_date  — create/reactivate + retune the template (handled by sync).
//  • → manual / after_income_split — deactivate the template (handled by sync) AND
//    cancel any still-PENDING piggy contributions for this piggy (mark 'skipped'),
//    so a stale pending tile from the old custom-date trigger doesn't linger on the
//    Detail screen. (Skipped, not deleted — same lifecycle as skipRecurringEntry.)
// The skip only happens on a real trigger CHANGE (piggyTriggerSwitchSkipsPendings): a rename or goal edit never touches waiting contributions.
// It is an unconfirmed decision made for the user (F-58), so the Edit screen asks first, using getPiggyTriggerSwitchSkipCount, and only saves after Continue.
//
// NOTE: only ACTIVE / goal-reached piggies are editable; completed (redeemed)
// piggies are read-only. Edit is only reachable from the active/goal-reached Detail
// screen, so no status guard is enforced here (the route never opens for a
// completed piggy). The piggy's status / createdAt / completedAt are untouched.
export type UpdatePiggyBankArgs = {
  name: string;
  icon: string;
  goalAmountPaise: number;
  monthlyAmountPaise: number | null;
  triggerType: PiggyTriggerType;
  triggerDay: number | null;
};

export function updatePiggyBank(id: number, a: UpdatePiggyBankArgs): void {
  // Reuse the insert-time validation (same shape, same rules).
  assertPiggyBank(a);
  const now = new Date().toISOString();

  db.transaction((tx) => {
    // Read the trigger being replaced before the row is rewritten below.
    const currentTrigger = tx
      .select({ triggerType: piggyBanks.triggerType })
      .from(piggyBanks)
      .where(eq(piggyBanks.id, id))
      .all()[0]?.triggerType;

    // Rewrite the editable goal config. monthly is null when manual; triggerDay is
    // null unless specific_date — mirrors insertPiggyBank's normalization.
    tx.update(piggyBanks)
      .set({
        name: a.name.trim(),
        icon: a.icon,
        goalAmountPaise: a.goalAmountPaise,
        monthlyAmountPaise: a.triggerType === 'manual' ? null : a.monthlyAmountPaise,
        triggerType: a.triggerType,
        triggerDay: a.triggerType === 'specific_date' ? a.triggerDay : null,
      })
      .where(eq(piggyBanks.id, id))
      .run();

    // Re-sync the template to the new trigger (create/retune/deactivate).
    syncPiggyTemplate(
      tx,
      id,
      { name: a.name, triggerType: a.triggerType, triggerDay: a.triggerDay, monthlyAmountPaise: a.monthlyAmountPaise },
      now,
    );

    // Switching to a non-custom-date trigger: cancel any pending piggy contribution rows for this piggy (mark 'skipped') so the old trigger's stale pending tiles don't linger.
    // Kept (not hard-deleted) — same lifecycle as skipRecurringEntry, and the date-dedup guard means a deactivated template won't re-spawn them.
    // The user has already agreed to this in the Edit screen's dialog (F-58).
    if (currentTrigger != null && piggyTriggerSwitchSkipsPendings(currentTrigger, a.triggerType)) {
      tx.update(bucketEntries).set({ status: 'skipped', updatedAt: now }).where(piggyPendingContributions(id)).run();
    }
  });
}

// True when saving a piggy with `nextTrigger` skips its pending contributions: only a real trigger change to Manual or After salary does.
// Keeping the trigger (a rename, a new goal) never skips, so an after-salary piggy's waiting contribution survives an unrelated edit.
function piggyTriggerSwitchSkipsPendings(currentTrigger: string, nextTrigger: PiggyTriggerType): boolean {
  return currentTrigger !== nextTrigger && nextTrigger !== 'specific_date';
}

// Drizzle condition: this piggy's still-PENDING contribution placeholders (the rows a trigger switch would skip).
function piggyPendingContributions(piggyBankId: number) {
  return and(eq(bucketEntries.bucketType, 'piggy'), eq(bucketEntries.piggyBankId, piggyBankId), eq(bucketEntries.status, 'pending'));
}

// How many pending contributions saving the piggy with `nextTrigger` would skip — 0 when the switch skips nothing.
// The Edit screen reads it before saving, so the skip is asked for (F-58) instead of made silently.
export function getPiggyTriggerSwitchSkipCount(piggyBankId: number, nextTrigger: PiggyTriggerType): number {
  const piggy = getPiggyBankById(piggyBankId);
  if (!piggy || !piggyTriggerSwitchSkipsPendings(piggy.triggerType, nextTrigger)) return 0;
  return db.select({ id: bucketEntries.id }).from(bucketEntries).where(piggyPendingContributions(piggyBankId)).all().length;
}

// ── piggy_banks balance + contribution rule ──────────────────────────────────
// A piggy's balance is NOT stored: it's the signed sum of confirmed bucket_entries with bucket_type='piggy' AND piggy_bank_id=this.id (paired ± transfers from Expense).
// The piggy list screens read piggies live through usePiggyData, not through these helpers.

// Derived balance for one piggy: Σ confirmed piggy-bucket entries scoped to it.
// Returns 0 when there are no contributions yet (the pre-Top-Up state).
// `conn` lets a caller read it inside its own transaction (the spawn guards below).
function getPiggyBalance(piggyBankId: number, conn: Tx | typeof db = db): number {
  const rows = conn
    .select({ amount: bucketEntries.amountPaise })
    .from(bucketEntries)
    .where(
      and(
        eq(bucketEntries.bucketType, 'piggy'),
        eq(bucketEntries.piggyBankId, piggyBankId),
        eq(bucketEntries.status, 'confirmed'),
      ),
    )
    .all();
  return rows.reduce((sum, r) => sum + r.amount, 0);
}

// A piggy paired with its derived balance, the shape the Expense tab's piggy section renders.
export type PiggyWithBalance = { piggy: PiggyBank; balance: number };

// THE contribution rule, on data the caller already has: only an ACTIVE goal still below its target takes a new contribution.
// Deleted (undefined) and completed/redeemed piggies never do (a redeemed piggy keeps its template by user choice); a goal-reached one pauses until a withdrawal drops it below goal.
// The spawners and the reminder scheduler read it through the DB helpers below, and NotificationSync reads it on live data, so all of them agree (F-81).
export function piggyAcceptsContributionsAt(piggy: Pick<PiggyBank, 'status' | 'goalAmountPaise'> | undefined, balancePaise: number): boolean {
  return piggy != null && piggy.status === 'active' && balancePaise < piggy.goalAmountPaise;
}

// Spawn guard shared by BOTH piggy contribution spawners (the specific_date materializer and spawnAfterIncomeSplitPendings).
// The check runs at spawn time, so a withdrawal below goal resumes spawning on its own with no template toggling.
// Pendings spawned before the goal was hit are untouched; the user still confirms or skips them.
function piggyAcceptsContributions(piggy: PiggyBank | undefined, conn: Tx | typeof db): boolean {
  if (!piggy || piggy.status !== 'active') return false;
  return piggyAcceptsContributionsAt(piggy, getPiggyBalance(piggy.id, conn));
}

// The same rule for a piggy TEMPLATE: false when its piggy is gone, completed or at goal.
// The materializer uses it to skip spawning, and the reminder scheduler to skip the "contribution is due" reminder, since redeem leaves the template active (F-81; delete removes it since F-85).
export function piggyTemplateAcceptsContributions(tpl: Pick<RecurringTemplate, 'piggyBankId'>, conn: Tx | typeof db = db): boolean {
  const piggy =
    tpl.piggyBankId == null ? undefined : conn.select().from(piggyBanks).where(eq(piggyBanks.id, tpl.piggyBankId)).all()[0];
  return piggyAcceptsContributions(piggy, conn);
}

// ── piggy_banks detail reads + delete (Detail — grXNu / E5FOS) ───────────────
// The Detail screen needs the single piggy, its confirmed deposit timeline, and
// (in the action-needed state) its pending contributions. Delete returns any
// balance to Expense as a paired ±transfer before removing the piggy + its rows.

// One piggy by id, or null if it doesn't exist (e.g. just deleted on another tab).
function getPiggyBankById(id: number): PiggyBank | null {
  const rows = db.select().from(piggyBanks).where(eq(piggyBanks.id, id)).all();
  return rows[0] ?? null;
}

// Delete a piggy permanently — atomically (Core Rule #2 style, all-or-nothing):
//   1. Compute the current balance (Σ confirmed piggy entries scoped to it).
//   2. If balance > 0, write a paired ±transfer returning it to Expense so money
//      is never lost: a Piggy −balance row + an Expense +balance row, both
//      kind='transfer', sharing one transfer_id, status='confirmed'. The piggy
//      side carries piggy_bank_id (the Expense side does NOT — it lands in the
//      general Expense bucket). Description records why. Unlike Redeem (status →
//      'completed', archived) this is a hard delete — the goal is gone for good.
//   3. Hard-delete every bucket_entries row with this piggy_bank_id (history +
//      the return-transfer's piggy side just written).
//   4. Hard-delete the piggy's recurring template, so a deleted piggy is no longer recurring and leaves Manage Recurrings (F-85).
//      Its pending rows are piggy-scoped, so step 3 already removed them and nothing points at the template afterwards.
//   5. Hard-delete the piggy row.
// Balances are 0 today (no Top Up flow yet) so step 2 is usually a no-op, but the
// return path is built correctly — Top Up reuses this same paired-entry pattern.
export function deletePiggyBank(id: number): void {
  const now = new Date().toISOString();

  db.transaction((tx) => {
    // Balance = Σ confirmed piggy-bucket entries scoped to this piggy.
    const confirmed = tx
      .select({ amount: bucketEntries.amountPaise })
      .from(bucketEntries)
      .where(
        and(
          eq(bucketEntries.bucketType, 'piggy'),
          eq(bucketEntries.piggyBankId, id),
          eq(bucketEntries.status, 'confirmed'),
        ),
      )
      .all();
    const balance = confirmed.reduce((sum, r) => sum + r.amount, 0);

    // Return any remaining balance to Expense as a paired ±transfer (kind='transfer',
    // shared transfer_id). Skipped when the piggy is empty.
    if (balance > 0) {
      const transferId = randomUUID();
      const description = 'Balance returned — piggy deleted';
      tx.insert(bucketEntries)
        .values([
          {
            // Piggy side: drains this piggy to 0. Carries piggy_bank_id so it nets
            // against the piggy's history before the rows are deleted below.
            bucketType: 'piggy',
            kind: 'transfer',
            piggyBankId: id,
            amountPaise: -balance,
            date: now,
            description,
            transferId,
            status: 'confirmed',
            createdAt: now,
            updatedAt: now,
          },
          {
            // Expense side: credits the general Expense bucket (no piggy_bank_id).
            bucketType: 'expense',
            kind: 'transfer',
            amountPaise: balance,
            date: now,
            description,
            transferId,
            status: 'confirmed',
            createdAt: now,
            updatedAt: now,
          },
        ])
        .run();
    }

    // Remove all entries scoped to this piggy (history, pendings and the return-transfer's piggy side), then its recurring template and the piggy row itself.
    tx.delete(bucketEntries).where(eq(bucketEntries.piggyBankId, id)).run();
    tx.delete(recurringTemplates).where(eq(recurringTemplates.piggyBankId, id)).run();
    tx.delete(piggyBanks).where(eq(piggyBanks.id, id)).run();
  });
}

// REDEEM a fully-funded piggy (Celebration — kdyr8). Mirrors deletePiggyBank's
// paired-transfer pattern, but COMPLETES the goal instead of destroying it:
//   1. Compute the full balance (Σ confirmed piggy entries scoped to it).
//   2. Write a paired ±transfer for the full balance returning it to Expense —
//      a Piggy −balance row (carries piggy_bank_id, so it nets the piggy to 0)
//      + an Expense +balance row (no piggy_bank_id — lands in the general
//      Expense bucket). Both kind='transfer', shared transfer_id, confirmed.
//   3. Mark the piggy row status='completed' + stamp completed_at.
// Unlike deletePiggyBank, the historical deposit rows are NOT deleted — they
// stay as the read-only audit trail the Archived screen renders. After redeem
// Σ piggy entries = 0 (the −balance transfer cancels the deposits), the piggy is
// status='completed' (drops out of the Active list, appears under Archived), and
// the money is back in Expense for the user to spend on the actual purchase.
export function redeemPiggy(piggyBankId: number): void {
  const now = new Date().toISOString();

  db.transaction((tx) => {
    // Full balance = Σ confirmed piggy-bucket entries scoped to this piggy.
    const confirmed = tx
      .select({ amount: bucketEntries.amountPaise })
      .from(bucketEntries)
      .where(
        and(
          eq(bucketEntries.bucketType, 'piggy'),
          eq(bucketEntries.piggyBankId, piggyBankId),
          eq(bucketEntries.status, 'confirmed'),
        ),
      )
      .all();
    const fullBalance = confirmed.reduce((sum, r) => sum + r.amount, 0);

    const piggy = tx.select().from(piggyBanks).where(eq(piggyBanks.id, piggyBankId)).all()[0];
    if (!piggy) throw new Error(`redeemPiggy: no piggy ${piggyBankId}`);

    // Return the full balance to Expense as a paired ±transfer. Skipped when the
    // piggy is somehow empty (the redeem screen is only reachable at goal, but
    // the entry_amount_nonzero CHECK forbids a zero transfer regardless).
    if (fullBalance > 0) {
      const transferId = randomUUID();
      tx.insert(bucketEntries)
        .values([
          {
            // Piggy side: drains this piggy to 0. Carries piggy_bank_id so it
            // nets against the history that STAYS (deposits are not deleted).
            bucketType: 'piggy',
            kind: 'transfer',
            piggyBankId,
            amountPaise: -fullBalance,
            date: now,
            description: 'Redeemed → Expense',
            transferId,
            status: 'confirmed',
            createdAt: now,
            updatedAt: now,
          },
          {
            // Expense side: credits the general Expense bucket (no piggy_bank_id).
            bucketType: 'expense',
            kind: 'transfer',
            amountPaise: fullBalance,
            date: now,
            description: `Credited ${formatPaiseForDescription(fullBalance)} from ${piggy.name}`,
            transferId,
            status: 'confirmed',
            createdAt: now,
            updatedAt: now,
          },
        ])
        .run();
    }

    // Archive the goal — status → 'completed', stamp completed_at. The history
    // rows are intentionally kept (the Archived screen's audit trail).
    tx.update(piggyBanks)
      .set({ status: 'completed', completedAt: now })
      .where(eq(piggyBanks.id, piggyBankId))
      .run();
  });
}

// Tiny "₹X" formatter for the Expense-side transfer description. Lives here
// (not in util/money) because the repo layer shouldn't depend on the display
// layer — descriptions are stored data, not formatted UI.
// Digits come from the shared pure core helper, so it matches formatRupees exactly ("₹1,234.50", "₹1,200"), never rounded.
function formatPaiseForDescription(paise: number): string {
  return `₹${formatPaiseDigits(paise)}`;
}

// ── piggy contributions / withdrawals (Top Up — A5i6Fg / Withdraw — Gs9Pq) ──
// A piggy is funded/drained via PAIRED ±transfers against the Expense bucket — the exact pattern deletePiggyBank uses to return a balance.
// Money is never created or destroyed: every paise that enters a piggy leaves Expense, and vice versa.
// Both rows share one transfer_id, are kind='transfer', status='confirmed'.
// The piggy side carries piggy_bank_id (so it nets into the piggy's history); the Expense side does NOT (it lands in the general Expense bucket).
// Funding a piggy is a transfer OUT of Expense, so it's BLOCKED when Expense is ≤ 0 or the amount exceeds it (rule 9, F-55 — assertExpenseCanFund).
// Money flowing back INTO Expense (withdraw / redeem / delete) is never blocked.

// Σ amount_paise of CONFIRMED expense entries — the same available-to-spend figure
// useHomeData exposes as expenseBalancePaise. Read by the Top Up screen to show
// "available now" and detect a top-up that would push Expense negative.
export function getExpenseBalance(): number {
  const rows = db
    .select({ amount: bucketEntries.amountPaise })
    .from(bucketEntries)
    .where(and(eq(bucketEntries.bucketType, 'expense'), eq(bucketEntries.status, 'confirmed')))
    .all();
  return rows.reduce((sum, r) => sum + r.amount, 0);
}

// Repo-side twin of util/transferGuard's rule for money leaving Expense (piggy funding, leftover redistribute), so no screen or notification path can bypass the UI block.
// Throws when Expense is ≤ 0 or `amountPaise` exceeds it; the screens show the user-facing reason before ever calling in.
function assertExpenseCanFund(amountPaise: number, caller: string): void {
  const balance = getExpenseBalance();
  if (balance <= 0 || amountPaise > balance) {
    throw new Error(`${caller}: Expense balance ${balance} can't fund ${amountPaise} (transfers out of Expense need a positive balance that covers the amount)`);
  }
}

// Shared helper — write the confirmed PAIRED ±transfer that funds a piggy from
// Expense: an Expense −amount row + a Piggy +amount row, both kind='transfer',
// status='confirmed', sharing one transfer_id. The piggy side carries
// piggy_bank_id (so it nets into the piggy's history); the Expense side does NOT
// (it lands in the general Expense bucket). Used by BOTH the manual Top Up
// (addPiggyCredit) and the recurring-contribution confirm (confirmRecurringEntry's
// piggy branch) so the paired-transfer shape lives in exactly one place. Accepts
// an optional `tx` so the caller can run it inside a larger transaction (confirm
// also deletes the pending placeholder atomically). `date` is the ledger date —
// a recurring contribution records on the day the user CONFIRMED (today).
function writePiggyCreditRows(
  exec: { insert: typeof db.insert },
  piggyBankId: number,
  amountPaise: number,
  description: string,
  date: string,
  now: string,
  // Stamped on the PIGGY side only when this credit came from a recurring template
  // (a confirmed contribution). The materializer's dedup keys on
  // (recurring_template_id, occurrence key), so this confirmed row keeps the
  // occurrence deduped — without it, a confirmed contribution would immediately
  // re-spawn a fresh pending placeholder. Null for manual Top Ups (no template).
  recurringTemplateId: number | null = null,
  // The occurrence this contribution settles (stamped on the piggy side, which
  // carries the cycle identity) — keeps the dedup exact when `date` is the
  // confirm day, not the due day. Null for manual Top Ups / redistributes.
  occurrenceDate: string | null = null,
): void {
  const transferId = randomUUID();
  exec
    .insert(bucketEntries)
    .values([
      {
        // Expense side: −amount, general bucket (no piggy_bank_id / template id —
        // it's a plain Expense debit, not a recurring expense).
        bucketType: 'expense',
        kind: 'transfer',
        amountPaise: -amountPaise,
        date,
        description,
        transferId,
        status: 'confirmed',
        createdAt: now,
        updatedAt: now,
      },
      {
        // Piggy side: +amount, scoped to this piggy. Carries the template id (when
        // recurring) so the occurrence stays deduped + the history row can render
        // a recurring icon (isRecurring).
        bucketType: 'piggy',
        kind: 'transfer',
        piggyBankId,
        amountPaise: amountPaise,
        date,
        occurrenceDate,
        description,
        transferId,
        status: 'confirmed',
        isRecurring: recurringTemplateId != null,
        recurringTemplateId,
        createdAt: now,
        updatedAt: now,
      },
    ])
    .run();
}

// ── after_income_split piggy contributions (F-03) ────────────────────────────
// `after_income_split` piggies have NO recurring_template (syncPiggyTemplate
// deactivates it), so materializePendingRecurring never surfaces them. Instead, a
// confirmed SALARY income spawns a PENDING, action-required piggy contribution —
// NOT a direct credit (Core Rule #1: every piggy credit requires explicit user
// confirmation via popup). The user then confirms it (→ the existing piggy branch
// of confirmRecurringEntry writes the Expense−/Piggy+ paired transfer) or denies
// it (→ skipRecurringEntry marks it 'skipped'). Nothing is auto-written here.
//
// TRIGGER: recurring SALARY income only — called from confirmRecurringEntry's
// income branch (pending salary confirm) + confirmUpcomingIncomeEarly (early
// salary confirm). NOT from addManualIncome — manual/freelance income does not
// trigger piggy contributions.
//
// The spawned row mirrors materializePendingRecurring's specific_date-piggy
// placeholder EXACTLY: a single PIGGY-side positive row, kind='allocation' (not
// 'transfer' — a pending half-transfer would violate entry_transfer_has_id),
// status='pending', piggy_bank_id set, recurring_template_id=NULL (these piggies
// have none). Expense is untouched until confirm. Per-cycle dedup below.

// The salary cycle [start, end) containing `date`, used to dedup the per-cycle
// after-split pending. start = the salary occurrence at/before `date` (or the
// 1st of its month when no salary day is set); end = the next salary occurrence
// after start (or the 1st of the next month). INCLUSIVE lower bound — a row
// keyed exactly ON the salary day belongs to the cycle that day opens (the old
// exclusive bound made an on-day window empty, so a second same-cycle salary
// confirm — multi-job — could spawn duplicate piggy pendings).
function salaryCycleWindow(date: Date, salaryDay: number | null): { start: Date; end: Date } {
  const d = startOfDay(date);
  if (salaryDay == null) {
    return {
      start: new Date(d.getFullYear(), d.getMonth(), 1),
      end: new Date(d.getFullYear(), d.getMonth() + 1, 1),
    };
  }
  const thisMonthDay = clampDayToMonth(salaryDay, d.getFullYear(), d.getMonth());
  const thisOcc = new Date(d.getFullYear(), d.getMonth(), thisMonthDay);
  // On/after this month's salary day → the cycle opened this month; else last month.
  const start =
    d.getTime() >= thisOcc.getTime()
      ? thisOcc
      : new Date(
          d.getFullYear(),
          d.getMonth() - 1,
          clampDayToMonth(salaryDay, d.getFullYear(), d.getMonth() - 1),
        );
  const end = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    clampDayToMonth(salaryDay, start.getFullYear(), start.getMonth() + 1),
  );
  return { start, end };
}

// Spawn a PENDING action-required contribution for each active after_income_split
// piggy, once per cycle containing the salary OCCURRENCE. Idempotent within a
// cycle (dedup below). Writes NO credit — the user confirms/denies the pending
// later. Must run inside `tx` (so the spawn is atomic with the salary split).
//   occurrenceISO — the salary occurrence the triggering income settles (the
//                   cycle identity: window bounds + the pendings' stamp).
//   ledgerDateISO — today, the day the user confirmed (the pendings' row date —
//                   they spawn FROM the confirm).
function spawnAfterIncomeSplitPendings(
  tx: Tx,
  occurrenceISO: string,
  ledgerDateISO: string,
  now: string,
): void {
  const piggies = tx
    .select()
    .from(piggyBanks)
    .where(and(eq(piggyBanks.status, 'active'), eq(piggyBanks.triggerType, 'after_income_split')))
    .all();
  if (piggies.length === 0) return;

  const occurrence = new Date(occurrenceISO);
  const salaryDay = getProfile()?.salaryDay ?? null;
  // The salary cycle [start, end) the triggering occurrence falls in. Keying the
  // window on the OCCURRENCE (not the confirm date) keeps consecutive early /
  // overdue salary confirms in distinct cycles.
  const cycle = salaryCycleWindow(occurrence, salaryDay);

  for (const piggy of piggies) {
    // Manual-amount (null monthly) after_income_split piggies have nothing to
    // auto-contribute — skip (the user tops up by hand).
    if (piggy.monthlyAmountPaise == null) continue;
    // A goal-reached piggy pauses until a withdrawal drops it below goal (status is already filtered to 'active' above).
    if (!piggyAcceptsContributions(piggy, tx)) continue;

    // Dedup: any piggy entry for THIS piggy keyed inside the salary cycle
    // [start, end) — ANY status (pending awaiting the user, confirmed already
    // funded, or skipped/denied this cycle) — means the cycle is already
    // represented; don't re-spawn. occurrence_date ?? date covers confirm-dated
    // rows (which carry the occurrence stamp) AND manual top-ups/legacy rows
    // (date only). One after-split contribution per salary cycle, regardless of
    // which income template confirms first (multi-job).
    const already = tx
      .select({ id: bucketEntries.id })
      .from(bucketEntries)
      .where(
        and(
          eq(bucketEntries.bucketType, 'piggy'),
          eq(bucketEntries.piggyBankId, piggy.id),
          gte(occurrenceKey, toISODate(cycle.start)),
          lt(occurrenceKey, toISODate(cycle.end)),
        ),
      )
      .limit(1)
      .all();
    if (already.length > 0) continue;

    // Spawn the PENDING piggy-side placeholder (positive allocation). No Expense
    // side, no transfer_id, no template id — exactly like the specific_date piggy
    // placeholder. Surfaces as action-required until the user confirms/denies.
    tx.insert(bucketEntries)
      .values({
        bucketType: 'piggy',
        kind: 'allocation',
        amountPaise: piggy.monthlyAmountPaise,
        piggyBankId: piggy.id,
        date: ledgerDateISO,
        occurrenceDate: toISODate(occurrence),
        description: `${piggy.name} contribution`,
        status: 'pending',
        isRecurring: true,
        recurringTemplateId: null,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }
}

// Manual Top Up — move `amountPaise` from Expense into the piggy as a paired ±transfer (Expense −amount, Piggy +amount).
// Bounded by the Expense balance (assertExpenseCanFund — the screen blocks first); amount must be > 0.
export function addPiggyCredit(piggyBankId: number, amountPaise: number): void {
  if (amountPaise <= 0) throw new Error(`addPiggyCredit: amount must be > 0 (got ${amountPaise})`);
  assertExpenseCanFund(amountPaise, 'addPiggyCredit');

  const now = new Date().toISOString();
  const piggy = getPiggyBankById(piggyBankId);
  if (!piggy) throw new Error(`addPiggyCredit: no piggy ${piggyBankId}`);

  writePiggyCreditRows(db, piggyBankId, amountPaise, `Top up → ${piggy.name}`, now, now);
}

// Partial Withdraw — move `amountPaise` from the piggy back to Expense as a paired
// ±transfer (Piggy −amount, Expense +amount). Bounded: 0 < amount <= current
// balance (you can't withdraw more than the piggy holds — that's a full
// Redeem/Delete, not a withdrawal).
export function addPiggyPartialWithdrawal(piggyBankId: number, amountPaise: number): void {
  if (amountPaise <= 0) {
    throw new Error(`addPiggyPartialWithdrawal: amount must be > 0 (got ${amountPaise})`);
  }
  const piggy = getPiggyBankById(piggyBankId);
  if (!piggy) throw new Error(`addPiggyPartialWithdrawal: no piggy ${piggyBankId}`);

  const balance = getPiggyBalance(piggyBankId);
  if (amountPaise > balance) {
    throw new Error(
      `addPiggyPartialWithdrawal: amount ${amountPaise} exceeds balance ${balance}`,
    );
  }

  const now = new Date().toISOString();
  const transferId = randomUUID();
  const description = `Withdraw from ${piggy.name}`;

  db.insert(bucketEntries)
    .values([
      {
        // Piggy side: −amount, scoped to this piggy.
        bucketType: 'piggy',
        kind: 'transfer',
        piggyBankId,
        amountPaise: -amountPaise,
        date: now,
        description,
        transferId,
        status: 'confirmed',
        createdAt: now,
        updatedAt: now,
      },
      {
        // Expense side: +amount, general bucket (no piggy_bank_id).
        bucketType: 'expense',
        kind: 'transfer',
        amountPaise: amountPaise,
        date: now,
        description,
        transferId,
        status: 'confirmed',
        createdAt: now,
        updatedAt: now,
      },
    ])
    .run();
}

// SKIP (deny) a pending recurring entry for THIS cycle. Marks it status='skipped'
// rather than hard-deleting: a skipped row is excluded from balances + the
// pending surface but its existence (template id + occurrence date) blocks the
// Home materializer from immediately re-spawning it. It reappears next cycle when
// a fresh occurrence date has no row yet. The template is never modified.
export function skipRecurringEntry(entryId: number): void {
  db.update(bucketEntries)
    .set({ status: 'skipped', updatedAt: new Date().toISOString() })
    .where(and(eq(bucketEntries.id, entryId), eq(bucketEntries.status, 'pending')))
    .run();
}

// ── Income feature ops (07-income.md §12) ────────────────────────────────────
// Add Manual Income (dADrZ), Edit re-split (XWCYC), Delete cascade (eePLx),
// early salary confirm (Sg5xn from the UPCOMING row), and the seed-data-backed
// category reads/inserts behind the source chips + Add Category sheet (ApSaa).

export type AddManualIncomeArgs = {
  amountPaise: number; // positive, integer paise
  date: string; // ISO 8601 (midnight) — backdating allowed
  /** Title field — the entry's description; null when left blank. */
  title: string | null;
  incomeSourceType: string; // a categories.name (taxonomy='income')
  note: string | null;
  /** "Mark as recurring" — also creates an income template on this date's day. */
  recurring: boolean;
};

// Manual income ALSO auto-splits (07-income.md §8 — there is no "income-only"
// path): one transaction writes the 4-row split and, when recurring is on, an
// income recurring template whose scheduled_day = the chosen date's day-of-month.
// When recurring, the manual income row is linked as the template's FIRST occurrence (template id + occurrence_date), so the materializer never spawns a duplicate pending for the cycle just logged (see linkEntryAsFirstOccurrence).
export function addManualIncome(a: AddManualIncomeArgs): void {
  if (a.amountPaise <= 0) throw new Error('addManualIncome: amount must be > 0');
  assertCategory('addManualIncome', a.incomeSourceType);
  const settings = getSettings();
  if (!settings) throw new Error('addManualIncome: app_settings missing');
  const now = new Date().toISOString();
  const description = a.title ?? `${a.incomeSourceType} income`;

  db.transaction((tx) => {
    // Template first, so the split's income row can carry its id.
    const templateId = a.recurring
      ? insertRecurringTemplate(tx, {
          bucketType: 'income',
          defaultAmountPaise: a.amountPaise,
          description,
          scheduledDay: new Date(a.date).getDate(),
          // Carry the source so future pendings never spawn uncategorised.
          defaultCategory: a.incomeSourceType,
        })
      : null;

    addAutoSplit(
      tx,
      {
        incomeAmountPaise: a.amountPaise,
        transactionGroupId: randomUUID(),
        date: a.date,
        description,
        incomeSourceType: a.incomeSourceType,
        note: a.note,
        expensesPct: settings.expensesPct,
        investmentsPct: settings.investmentsPct,
        savingsPct: settings.savingsPct,
        // Linked as the template's first occurrence (addAutoSplit sets is_recurring on all four rows from it).
        recurringTemplateId: templateId,
        occurrenceDate: templateId != null ? toISODate(new Date(a.date)) : null,
      },
      now,
    );
    // NOTE: manual/freelance income does NOT trigger after_income_split piggy
    // contributions — only recurring SALARY confirmation does (F-03). So no
    // spawnAfterIncomeSplitPendings() call here.
  });
}

export type UpdateAutoSplitGroupArgs = {
  transactionGroupId: string;
  /** The edited income amount — drives the re-split of all receiver rows. */
  newIncomeAmountPaise: number;
  title: string | null;
  incomeSourceType: string;
  date: string; // ISO — all 4 rows keep a shared date
  note: string | null;
  /** Optional flip of the income row's recurring flag (Edit's toggle). */
  isRecurring?: boolean;
};

// LOCKED BEHAVIOR (07-income.md §8): editing an income amount atomically
// rewrites ALL rows in its transaction group using the CURRENT split
// percentages (not the historical ones — OQ-I3). Same rounding as addAutoSplit:
// expense/investment floor, savings absorbs the remainder. Receiver rows that
// were skipped at creation (0% share) are INSERTED if their new share is
// non-zero; rows whose new share is zero are DELETED (CHECK forbids 0 amounts).
export function updateAutoSplitGroup(a: UpdateAutoSplitGroupArgs): void {
  if (a.newIncomeAmountPaise <= 0) throw new Error('updateAutoSplitGroup: amount must be > 0');
  assertCategory('updateAutoSplitGroup', a.incomeSourceType);
  const settings = getSettings();
  if (!settings) throw new Error('updateAutoSplitGroup: app_settings missing');

  const group = getAutoSplitGroup(a.transactionGroupId);
  const incomeRow = group.find((e) => e.bucketType === 'income');
  if (!incomeRow) throw new Error(`updateAutoSplitGroup: no income row in group ${a.transactionGroupId}`);

  const now = new Date().toISOString();
  const income = a.newIncomeAmountPaise;
  const { expense, investment, savings } = splitIncomePaise(income, settings.expensesPct, settings.investmentsPct); // savings absorbs rounding remainder

  const shares: { bucketType: 'expense' | 'investment' | 'savings'; amount: number }[] = [
    { bucketType: 'expense', amount: expense },
    { bucketType: 'investment', amount: investment },
    { bucketType: 'savings', amount: savings },
  ];

  db.transaction((tx) => {
    // Income row — amount + all edited fields.
    tx.update(bucketEntries)
      .set({
        amountPaise: income,
        description: a.title ?? `${a.incomeSourceType} income`,
        incomeSourceType: a.incomeSourceType,
        date: a.date,
        note: a.note,
        ...(a.isRecurring !== undefined ? { isRecurring: a.isRecurring } : {}),
        updatedAt: now,
      })
      .where(eq(bucketEntries.id, incomeRow.id))
      .run();

    // Receiver rows — recompute, inserting/deleting where a share crossed zero.
    for (const s of shares) {
      const row = group.find((e) => e.bucketType === s.bucketType);
      if (row && s.amount !== 0) {
        tx.update(bucketEntries)
          .set({ amountPaise: s.amount, date: a.date, updatedAt: now })
          .where(eq(bucketEntries.id, row.id))
          .run();
      } else if (row && s.amount === 0) {
        tx.delete(bucketEntries).where(eq(bucketEntries.id, row.id)).run();
      } else if (!row && s.amount !== 0) {
        tx.insert(bucketEntries)
          .values({
            bucketType: s.bucketType,
            kind: 'allocation',
            amountPaise: s.amount,
            date: a.date,
            transactionGroupId: a.transactionGroupId,
            status: 'confirmed',
            isRecurring: incomeRow.isRecurring,
            createdAt: now,
            updatedAt: now,
          })
          .run();
      }
    }
  });
}

// LOCKED BEHAVIOR (07-income.md §9): deleting an income event removes ALL rows
// sharing its transaction_group_id in one atomic transaction — the split
// amounts return to the bucket balances via the live queries.
export function deleteAutoSplitGroup(transactionGroupId: string): void {
  db.transaction((tx) => {
    tx.delete(bucketEntries)
      .where(eq(bucketEntries.transactionGroupId, transactionGroupId))
      .run();
  });
}

// Defensive single-row delete — only for the legacy edge of an income entry
// with NO transaction_group_id (07-income.md §13 edge case 5). The standard
// path is always deleteAutoSplitGroup.
export function deleteEntryById(entryId: number): void {
  const entry = db.select().from(bucketEntries).where(eq(bucketEntries.id, entryId)).all()[0];
  if (entry) assertNotOrphanTransfer(entry.transferId, 'deleteEntryById');
  db.delete(bucketEntries).where(eq(bucketEntries.id, entryId)).run();
}

// EARLY salary confirm — the Sg5xn popup opened from the UPCOMING row, before
// any pending placeholder exists. Product decision: the confirmed entry is
// ALWAYS dated today (the confirmation date IS the receipt date — salary may
// arrive early; we record when the user confirms). The income row carries the
// template id + the NEXT occurrence as its occurrence_date, so the
// materializer's cycle-window dedup (see materializePendingRecurring) blocks a
// duplicate pending spawn on the scheduled day. Any already-materialized
// pending row for THIS cycle is removed in the same transaction (older overdue
// pendings are left alone — see the scoped delete below).
//
// The income row's source is the template's default category; `category` is the
// popup's pick for a legacy template with none (adopted by the template + its
// uncategorised pendings in the same transaction). Null after that throws.
export function confirmUpcomingIncomeEarly(templateId: number, amountPaise: number, category?: string): void {
  if (amountPaise <= 0) throw new Error('confirmUpcomingIncomeEarly: amount must be > 0');
  const tpl = db
    .select()
    .from(recurringTemplates)
    .where(eq(recurringTemplates.id, templateId))
    .all()[0];
  if (!tpl) throw new Error(`confirmUpcomingIncomeEarly: no template ${templateId}`);
  const tplCategory = templateCategory(tpl);
  const sourceType = tplCategory ?? category ?? null;
  assertCategory(`confirmUpcomingIncomeEarly (template ${templateId})`, sourceType);
  const settings = getSettings();
  if (!settings) throw new Error('confirmUpcomingIncomeEarly: app_settings missing');

  const now = new Date().toISOString();
  const todayISO = toISODate(new Date());
  // The occurrence being confirmed early — the same clamped date the UPCOMING
  // row announces (and the materializer's cycle key for this template).
  const occ = nextScheduledOccurrence(tpl.scheduledDay, new Date()).date;
  const occurrenceISO = toISODate(occ);

  db.transaction((tx) => {
    if (tplCategory == null) adoptTemplateCategory(tx, 'income', templateId, sourceType, now);
    // Scoped delete: drop only a pending placeholder the materializer already
    // spawned for THIS cycle (it surfaces SURFACE_LEAD_DAYS early), keyed by the
    // same (prevOcc, occ] window it dedups on. Older overdue pendings for the
    // template are real, unconfirmed obligations and must survive (Core Rule #1).
    // Latent today (UPCOMING hides templates that already have a pending), but a
    // future path — UPCOMING beside an overdue row, a notification action — must
    // never silently wipe an unpaid cycle.
    tx.delete(bucketEntries)
      .where(
        and(
          eq(bucketEntries.recurringTemplateId, templateId),
          eq(bucketEntries.status, 'pending'),
          inCycleWindow(tpl.scheduledDay, occ),
        ),
      )
      .run();

    addAutoSplit(
      tx,
      {
        incomeAmountPaise: amountPaise,
        transactionGroupId: randomUUID(),
        date: todayISO, // today — NOT the scheduled occurrence
        description: tpl.description,
        incomeSourceType: sourceType, // the template's source (was hard-coded 'Salary')
        note: tpl.note ?? null, // the template's note, as a pending confirm carries it (F-60)
        expensesPct: settings.expensesPct,
        investmentsPct: settings.investmentsPct,
        savingsPct: settings.savingsPct,
        recurringTemplateId: templateId,
        occurrenceDate: occurrenceISO, // pins the early split to ITS cycle
      },
      now,
    );

    // F-03: an early SALARY confirm spawns PENDING action-required piggy
    // contributions for each active after_income_split piggy (user confirms/denies
    // each later). Pendings are dated TODAY (they spawn from the confirm) and
    // keyed to the salary occurrence's cycle. No credit is written here.
    spawnAfterIncomeSplitPendings(tx, occurrenceISO, todayISO, now);
  });
}

// ── categories (seed-data-backed taxonomies) ─────────────────────────────────

export type Taxonomy = 'income' | 'expense' | 'payment_method' | 'spend_reason' | 'investment_type';

// Insert a user-added category (the Add Category sheet). Returns the new row id.
// Throws on a duplicate (taxonomy, name) — callers pre-validate against the
// live list, so this is the data-integrity backstop, not the UX path.
export function insertCategory(a: { taxonomy: Taxonomy; name: string; icon: string }): number {
  const name = a.name.trim();
  if (!name) throw new Error('insertCategory: name must be non-empty');
  const result = db
    .insert(categories)
    .values({ taxonomy: a.taxonomy, name, icon: a.icon, isSeed: false, createdAt: new Date().toISOString() })
    .run();
  return Number(result.lastInsertRowId);
}

// How many CONFIRMED-or-not entries + recurring templates reference this category
// by name (Categories & Tags delete-vs-archive decision). Uses the SAME verified
// taxonomy→column + bucket-scope map as the rename cascade (cascadeEntryRename):
// the scope is load-bearing — expense_category holds expense categories
// (bucket='expense') AND savings spend_reasons (bucket='savings'); payment_method
// lives on both expense + savings. Templates store the same strings. Returns the
// total reference count; the Manage List uses 0 → hard-delete, >0 → archive.
export function getCategoryUsageCount(taxonomy: Taxonomy, name: string): number {
  // bucket_entries side — per-taxonomy column + bucket scope.
  let entryRows: { id: number }[];
  switch (taxonomy) {
    case 'income':
      entryRows = db
        .select({ id: bucketEntries.id })
        .from(bucketEntries)
        .where(and(eq(bucketEntries.bucketType, 'income'), eq(bucketEntries.incomeSourceType, name)))
        .all();
      break;
    case 'expense':
      entryRows = db
        .select({ id: bucketEntries.id })
        .from(bucketEntries)
        .where(and(eq(bucketEntries.bucketType, 'expense'), eq(bucketEntries.expenseCategory, name)))
        .all();
      break;
    case 'spend_reason':
      // Savings withdrawals store the reason in expense_category (scoped savings).
      entryRows = db
        .select({ id: bucketEntries.id })
        .from(bucketEntries)
        .where(and(eq(bucketEntries.bucketType, 'savings'), eq(bucketEntries.expenseCategory, name)))
        .all();
      break;
    case 'investment_type':
      entryRows = db
        .select({ id: bucketEntries.id })
        .from(bucketEntries)
        .where(and(eq(bucketEntries.bucketType, 'investment'), eq(bucketEntries.investmentType, name)))
        .all();
      break;
    case 'payment_method':
      // payment_method appears on both expense + savings (column unambiguous).
      entryRows = db
        .select({ id: bucketEntries.id })
        .from(bucketEntries)
        .where(
          and(
            inArray(bucketEntries.bucketType, ['expense', 'savings']),
            eq(bucketEntries.paymentMethod, name),
          ),
        )
        .all();
      break;
  }

  // recurring_templates side — same display strings.
  let tplRows: { id: number }[];
  if (taxonomy === 'investment_type') {
    tplRows = db
      .select({ id: recurringTemplates.id })
      .from(recurringTemplates)
      .where(eq(recurringTemplates.investmentType, name))
      .all();
  } else if (taxonomy === 'payment_method') {
    tplRows = db
      .select({ id: recurringTemplates.id })
      .from(recurringTemplates)
      .where(eq(recurringTemplates.defaultPaymentMethod, name))
      .all();
  } else {
    // income + expense both use default_category.
    tplRows = db
      .select({ id: recurringTemplates.id })
      .from(recurringTemplates)
      .where(eq(recurringTemplates.defaultCategory, name))
      .all();
  }

  return entryRows.length + tplRows.length;
}

// Hard-delete a category row. The Manage List only calls this when usage is 0
// (getCategoryUsageCount === 0) — an unused category leaves no orphans. A USED
// category is archived instead (archiveCategory), never deleted.
export function deleteCategory(id: number): void {
  db.delete(categories).where(eq(categories.id, id)).run();
}

// Archive a USED category — non-destructive + reversible. The row stays so past
// entries still resolve name→icon; it's just hidden from Add-Entry pickers
// (useCategories active-only) and shown muted in the Manage List's ARCHIVED group.
// NO cascade, NO entry rewrites (that's the whole point — history is preserved).
export function archiveCategory(id: number): void {
  db.update(categories).set({ archived: true }).where(eq(categories.id, id)).run();
}

// Restore an archived category back into the active pickers.
export function unarchiveCategory(id: number): void {
  db.update(categories).set({ archived: false }).where(eq(categories.id, id)).run();
}

// ── Import / Export (Settings → Import & Export · h5DCSF) ─────────────────────
// Local-only backup: Hundi has no cloud account, so the user exports the whole DB
// to a JSON file (shared via the OS) and restores it on a new device. Export is
// non-destructive; import REPLACES all data, atomically (single transaction —
// clear then insert; a bad/partway file never half-wipes the DB).

// Bump when the export shape changes incompatibly. Import refuses a higher major.
export const EXPORT_VERSION = 1;
export const EXPORT_APP = 'hundi';

// The serialized snapshot — every table verbatim (column names match the DB).
export type ExportPayload = {
  app: typeof EXPORT_APP;
  version: number;
  exportedAt: string; // ISO-8601
  data: {
    profile: Profile[];
    appSettings: AppSettings[];
    bucketEntries: BucketEntry[];
    recurringTemplates: RecurringTemplate[];
    piggyBanks: PiggyBank[];
    categories: Category[];
  };
};

// Read every table into a versioned payload. No mutation — safe to call anytime.
export function exportAllData(): ExportPayload {
  return {
    app: EXPORT_APP,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      profile: db.select().from(profile).all(),
      appSettings: db.select().from(appSettings).all(),
      bucketEntries: db.select().from(bucketEntries).all(),
      recurringTemplates: db.select().from(recurringTemplates).all(),
      piggyBanks: db.select().from(piggyBanks).all(),
      categories: db.select().from(categories).all(),
    },
  };
}

// Validate a parsed object as an ExportPayload. Returns the typed payload or
// throws a USER-FRIENDLY Error (shown verbatim in the import dialog). Checks the
// app + version markers, the presence of all 6 table arrays, and a shape probe on
// the singletons — enough to reject a foreign / corrupt file before we touch the
// DB. (Full per-row validation is unnecessary: the import runs in a transaction,
// so any insert error rolls the whole thing back.)
export function validateImportPayload(raw: unknown): ExportPayload {
  if (typeof raw !== 'object' || raw == null) throw new Error("This file isn't a valid Hundi backup.");
  const p = raw as Record<string, unknown>;
  if (p.app !== EXPORT_APP) throw new Error("This file isn't a Hundi backup.");
  if (typeof p.version !== 'number') throw new Error('This backup is missing its version.');
  if (p.version > EXPORT_VERSION) {
    throw new Error('This backup was made by a newer version of Hundi. Update the app, then import.');
  }
  const data = p.data as Record<string, unknown> | undefined;
  if (typeof data !== 'object' || data == null) throw new Error('This backup has no data.');
  const tables = ['profile', 'appSettings', 'bucketEntries', 'recurringTemplates', 'piggyBanks', 'categories'];
  for (const t of tables) {
    if (!Array.isArray(data[t])) throw new Error(`This backup is missing its "${t}" records.`);
  }
  // Shape probe: the profile + settings singletons must carry their key columns.
  const prof = (data.profile as unknown[])[0] as Record<string, unknown> | undefined;
  if (prof && !('name' in prof && 'onboardingCompleted' in prof)) {
    throw new Error("This backup's profile data looks corrupt.");
  }
  const settings = (data.appSettings as unknown[])[0] as Record<string, unknown> | undefined;
  if (settings && !('expensesPct' in settings && 'savingsPct' in settings)) {
    throw new Error("This backup's settings data looks corrupt.");
  }
  return raw as ExportPayload;
}

// A backup carries at most one valid salary flag: one on an income template, as claimSalaryMarker keeps it.
// Anything else (several flags, or one on another bucket) can only come from a corrupt or crafted file, so every flag is cleared and the salary backfill decides afresh.
// A backup from before F-89 (1.0.3 and older) has no isSalary key on any template; its rows default to unflagged and the same backfill runs.
function normaliseSalaryFlags(templates: RecurringTemplate[]): { rows: RecurringTemplate[]; needsBackfill: boolean } {
  const predatesFlag = templates.every((t) => !('isSalary' in t));
  const flagged = templates.filter((t) => t.isSalary === true);
  const keepOne = flagged.length === 1 && flagged[0].bucketType === 'income';
  // An explicit isSalary of null or a non-boolean would fail the NOT NULL insert, so anything but true lands as false.
  const rows = templates.map((t) => ({ ...t, isSalary: keepOne && t.isSalary === true }));
  return { rows, needsBackfill: predatesFlag || (flagged.length > 0 && !keepOne) };
}

// Flags the salary template exactly as migration 0019 did, inside the caller's transaction.
// The SQL is the 0019 file itself (inlined as a string by babel), so the migration and the import share one rule with no copy to drift.
// That file is frozen because it is already applied on every install, which is what makes it safe to depend on here.
// It flags at most one template, only when unambiguous, only when none is flagged yet, and only on profile.salary_day, so salary_day never needs to move.
function backfillSalaryFlag(tx: Tx): void {
  tx.run(sql.raw(salaryFlagBackfillSql));
}

// REPLACE all data with the payload's, atomically. Clears all 6 tables then
// re-inserts the file's rows in one transaction — on ANY error the whole thing
// rolls back, so the existing DB is never left half-wiped. Validate FIRST
// (validateImportPayload) so this only runs on a known-good shape. After commit,
// the Drizzle change listener fires and every live query re-emits → the app
// reflects the restored data without a reload.
// The update-check columns describe this install, not the user's money, so an import never brings them over (and a crafted backup can't plant a Download link).
function withoutUpdateCheckState<T extends object>(row: T): T {
  return { ...row, updateLastCheckedAt: null, updateDismissedVersion: null, updateAvailableVersion: null, updateAvailableUrl: null };
}

export function importAllData(payload: ExportPayload): void {
  const d = payload.data;
  const salaryFlags = normaliseSalaryFlags(d.recurringTemplates);
  db.transaction((tx) => {
    // Clear (children-first isn't required — no FKs enforced — but harmless).
    tx.delete(bucketEntries).run();
    tx.delete(recurringTemplates).run();
    tx.delete(piggyBanks).run();
    tx.delete(categories).run();
    tx.delete(appSettings).run();
    tx.delete(profile).run();

    // Re-insert verbatim. Each array may be empty; insert() rejects [] so guard.
    if (d.profile.length) tx.insert(profile).values(d.profile).run();
    if (d.appSettings.length) tx.insert(appSettings).values(d.appSettings.map(withoutUpdateCheckState)).run();
    if (d.categories.length) tx.insert(categories).values(d.categories).run();
    if (d.piggyBanks.length) tx.insert(piggyBanks).values(d.piggyBanks).run();
    if (salaryFlags.rows.length) tx.insert(recurringTemplates).values(salaryFlags.rows).run();
    if (d.bucketEntries.length) tx.insert(bucketEntries).values(d.bucketEntries).run();

    // After the inserts, so the rule sees the restored profile.salary_day and templates.
    if (salaryFlags.needsBackfill) backfillSalaryFlag(tx);
  });
}

// Cascade a category rename onto every bucket_entries row that stored the OLD
// name, scoped by taxonomy (PROVISIONAL — Categories & Tags F-22/F-23). Entries
// reference a category by display-name STRING (no FK), so a rename would orphan
// them without this. The bucket_type scope is REQUIRED: expense_category holds
// expense categories (bucket='expense') AND savings spend_reasons (bucket=
// 'savings'); payment_method lives on both expense + savings. Verified against
// schema.ts + addManualExpense / addSavingsWithdrawal. Explicit per-taxonomy
// branches (not a dynamic column map) so each UPDATE is type-checked.
function cascadeEntryRename(tx: Tx, taxonomy: Taxonomy, oldName: string, newName: string, now: string): void {
  switch (taxonomy) {
    case 'income':
      tx.update(bucketEntries)
        .set({ incomeSourceType: newName, updatedAt: now })
        .where(and(eq(bucketEntries.bucketType, 'income'), eq(bucketEntries.incomeSourceType, oldName)))
        .run();
      return;
    case 'expense':
      tx.update(bucketEntries)
        .set({ expenseCategory: newName, updatedAt: now })
        .where(and(eq(bucketEntries.bucketType, 'expense'), eq(bucketEntries.expenseCategory, oldName)))
        .run();
      return;
    case 'spend_reason':
      // Savings withdrawals store the spend reason in expense_category.
      tx.update(bucketEntries)
        .set({ expenseCategory: newName, updatedAt: now })
        .where(and(eq(bucketEntries.bucketType, 'savings'), eq(bucketEntries.expenseCategory, oldName)))
        .run();
      return;
    case 'investment_type':
      tx.update(bucketEntries)
        .set({ investmentType: newName, updatedAt: now })
        .where(and(eq(bucketEntries.bucketType, 'investment'), eq(bucketEntries.investmentType, oldName)))
        .run();
      return;
    case 'payment_method':
      // payment_method appears on both expense + savings entries (the column is
      // unambiguous across them, so no bucket scope needed).
      tx.update(bucketEntries)
        .set({ paymentMethod: newName, updatedAt: now })
        .where(eq(bucketEntries.paymentMethod, oldName))
        .run();
      return;
  }
}

// Cascade the rename onto recurring_templates too (they store the same display
// strings: default_category for income/expense, default_payment_method, and
// investment_type). Provisional, same as the entry cascade.
function cascadeTemplateRename(tx: Tx, taxonomy: Taxonomy, oldName: string, newName: string, now: string): void {
  if (taxonomy === 'investment_type') {
    tx.update(recurringTemplates)
      .set({ investmentType: newName, updatedAt: now })
      .where(eq(recurringTemplates.investmentType, oldName))
      .run();
  } else if (taxonomy === 'payment_method') {
    tx.update(recurringTemplates)
      .set({ defaultPaymentMethod: newName, updatedAt: now })
      .where(eq(recurringTemplates.defaultPaymentMethod, oldName))
      .run();
  } else {
    // income + expense both use default_category.
    tx.update(recurringTemplates)
      .set({ defaultCategory: newName, updatedAt: now })
      .where(eq(recurringTemplates.defaultCategory, oldName))
      .run();
  }
}

// Update a category's name + icon (the Edit Entry screen, o1fD9E). A rename
// CASCADES atomically (cascadeEntryRename + cascadeTemplateRename) so it never
// orphans a referencing entry/template; an icon-only edit skips the cascade.
// Throws on a duplicate name within the taxonomy. The cascade is PROVISIONAL —
// to be finalized alongside the delete-reassign design (same name-string root).
export function updateCategory(id: number, updates: { name: string; icon: string }): void {
  const name = updates.name.trim();
  if (!name) throw new Error('updateCategory: name must be non-empty');

  db.transaction((tx) => {
    const rows = tx.select().from(categories).where(eq(categories.id, id)).all();
    const existing = rows[0];
    if (!existing) throw new Error(`updateCategory: no category ${id}`);

    // Duplicate guard within the taxonomy (excluding this row).
    const dupe = tx
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.taxonomy, existing.taxonomy), eq(categories.name, name)))
      .all()
      .some((r) => r.id !== id);
    if (dupe) throw new Error(`updateCategory: "${name}" already exists in ${existing.taxonomy}`);

    const oldName = existing.name;
    const taxonomy = existing.taxonomy as Taxonomy;
    const now = new Date().toISOString();

    tx.update(categories).set({ name, icon: updates.icon }).where(eq(categories.id, id)).run();

    if (name !== oldName) {
      cascadeEntryRename(tx, taxonomy, oldName, name, now);
      cascadeTemplateRename(tx, taxonomy, oldName, name, now);
    }
  });
}

// ── Expense feature ops (08-expense.md §5–§10) ───────────────────────────────
// Manual spends, single-row edits, main-bucket transfers (Expense → Savings /
// Investment — these SHIFT Allocated, unlike piggy transfers), the transfer-pair
// cascade delete, the cycle-end Leftover Redistribute batch, and the early
// recurring-expense confirm.

export type AddManualExpenseArgs = {
  amountPaise: number; // positive input — stored NEGATIVE (spend rows)
  date: string; // ISO 8601 (midnight) — backdating allowed
  title: string | null;
  expenseCategory: string; // a categories.name (taxonomy='expense')
  paymentMethod: string; // a categories.name (taxonomy='payment_method')
  note: string | null;
  /** "Mark as recurring" — also creates an expense template on this date's day. */
  recurring: boolean;
};

// One transaction: the confirmed spend row (negative paise — the UI input is
// positive, the ledger stores −) plus, when recurring, a monthly template.
// When recurring, the spend is linked as the template's first occurrence so no duplicate pending spawns for it (see linkEntryAsFirstOccurrence).
export function addManualExpense(a: AddManualExpenseArgs): void {
  if (a.amountPaise <= 0) throw new Error('addManualExpense: amount must be > 0');
  assertCategory('addManualExpense', a.expenseCategory);
  const now = new Date().toISOString();
  const description = a.title ?? `${a.expenseCategory} spend`;

  db.transaction((tx) => {
    const templateId = a.recurring
      ? insertRecurringTemplate(tx, {
          bucketType: 'expense',
          defaultAmountPaise: a.amountPaise,
          description,
          scheduledDay: new Date(a.date).getDate(),
          // Carry category + payment so future pendings never spawn uncategorised.
          defaultCategory: a.expenseCategory,
          defaultPaymentMethod: a.paymentMethod,
        })
      : null;

    tx.insert(bucketEntries)
      .values({
        bucketType: 'expense',
        kind: 'spend',
        amountPaise: -a.amountPaise, // spends are negative minor units
        date: a.date,
        description,
        note: a.note,
        expenseCategory: a.expenseCategory,
        paymentMethod: a.paymentMethod,
        status: 'confirmed',
        ...firstOccurrenceLink(templateId, a.date),
        createdAt: now,
        updatedAt: now,
      })
      .run();
  });
}

// Manual investment buy (l84MUT) — a single confirmed −spend deploying ready
// cash (10-investment.md §5: one-way totalizer; sells are never tracked). When
// "Recurring (SIP)" is on, also creates an investment template carrying the
// chosen type (materialized placeholders inherit it).
export function addManualInvestment(a: {
  amountPaise: number; // positive input — stored negative (cash deployed)
  date: string;
  title: string | null;
  investmentType: string; // categories.name (taxonomy='investment_type')
  note: string | null;
  recurring: boolean;
}): void {
  if (a.amountPaise <= 0) throw new Error('addManualInvestment: amount must be > 0');
  assertCategory('addManualInvestment', a.investmentType);
  const now = new Date().toISOString();
  const description = a.title ?? `${a.investmentType} buy`;

  db.transaction((tx) => {
    const templateId = a.recurring
      ? insertRecurringTemplate(tx, {
          bucketType: 'investment',
          defaultAmountPaise: a.amountPaise,
          description,
          scheduledDay: new Date(a.date).getDate(),
          investmentType: a.investmentType,
        })
      : null;

    tx.insert(bucketEntries)
      .values({
        bucketType: 'investment',
        kind: 'spend',
        amountPaise: -a.amountPaise,
        date: a.date,
        description,
        note: a.note,
        investmentType: a.investmentType,
        status: 'confirmed',
        // Linked as the SIP's first occurrence (no duplicate pending — see linkEntryAsFirstOccurrence).
        ...firstOccurrenceLink(templateId, a.date),
        createdAt: now,
        updatedAt: now,
      })
      .run();
  });
}

export type UpdateExpenseEntryArgs = {
  entryId: number;
  /** Positive input; omitted for allocation entries (amount is READ-ONLY there). */
  amountPaise?: number;
  title?: string | null;
  expenseCategory?: string;
  paymentMethod?: string;
  investmentType?: string;
  date?: string;
  note?: string | null;
  isRecurring?: boolean;
};

// Single-row partial update (08-expense.md §7). Spend amounts keep their
// negative sign; allocation entries never pass `amountPaise` (the income
// re-split owns that — 07-income.md §8). Only provided fields are written.
export function updateExpenseEntry(a: UpdateExpenseEntryArgs): void {
  const rows = db.select().from(bucketEntries).where(eq(bucketEntries.id, a.entryId)).all();
  const entry = rows[0];
  if (!entry) throw new Error(`updateExpenseEntry: no entry ${a.entryId}`);
  assertNotOrphanTransfer(entry.transferId, 'updateExpenseEntry');

  const set: Partial<typeof bucketEntries.$inferInsert> = { updatedAt: new Date().toISOString() };
  if (a.amountPaise !== undefined) {
    if (a.amountPaise <= 0) throw new Error('updateExpenseEntry: amount must be > 0');
    // Preserve the row's sign convention (spends negative, allocations positive).
    set.amountPaise = entry.amountPaise < 0 ? -a.amountPaise : a.amountPaise;
  }
  if (a.title !== undefined) set.description = a.title;
  // A provided category must be real (undefined = unchanged); an edit must never clear it (F-13).
  if (a.expenseCategory !== undefined) {
    assertCategory(`updateExpenseEntry (entry ${a.entryId})`, a.expenseCategory);
    set.expenseCategory = a.expenseCategory;
  }
  if (a.paymentMethod !== undefined) set.paymentMethod = a.paymentMethod;
  if (a.investmentType !== undefined) {
    assertCategory(`updateExpenseEntry (entry ${a.entryId})`, a.investmentType);
    set.investmentType = a.investmentType;
  }
  if (a.date !== undefined) set.date = a.date;
  if (a.note !== undefined) set.note = a.note;
  if (a.isRecurring !== undefined) set.isRecurring = a.isRecurring;

  db.update(bucketEntries).set(set).where(eq(bucketEntries.id, a.entryId)).run();
}

// A transfer row is an ORPHAN when it's the only row left carrying its transfer_id — its partner is gone (deletePiggyBank hard-deletes the piggy side).
// Detected by the missing partner, not a column, so rows from piggies deleted before this guard existed are covered too.
// Removing or editing an orphan would create/destroy money, so it's locked as history (GitHub #6).
export function isOrphanTransfer(rowsSharingTransferId: readonly { id: number }[]): boolean {
  return rowsSharingTransferId.length === 1;
}

// Repo-side guard so no screen can bypass the orphan lock.
// No-op for rows without a transfer_id (spends, allocations).
function assertNotOrphanTransfer(transferId: string | null, caller: string): void {
  if (!transferId) return;
  const rows = db
    .select({ id: bucketEntries.id })
    .from(bucketEntries)
    .where(eq(bucketEntries.transferId, transferId))
    .all();
  if (isOrphanTransfer(rows)) {
    throw new Error(`${caller}: transfer ${transferId} has no pair (its piggy was deleted) — kept as history, can't be changed`);
  }
}

// Cascade delete BOTH rows of a ±transfer pair (the K0SI6 "Delete both" path).
// Refuses an orphan — deleting the lone survivor would create/destroy money (see isOrphanTransfer).
export function deleteTransferPair(transferId: string): void {
  assertNotOrphanTransfer(transferId, 'deleteTransferPair');
  db.transaction((tx) => {
    tx.delete(bucketEntries).where(eq(bucketEntries.transferId, transferId)).run();
  });
}

export type TransferBucket = 'expense' | 'savings' | 'investment';

const BUCKET_LABELS: Record<TransferBucket, string> = {
  expense: 'Expense',
  savings: 'Savings',
  investment: 'Investment',
};

// Main-bucket transfer: source −amount / destination +amount, kind='transfer',
// shared transfer_id, NO piggy_bank_id on either side — so watchAllocated's
// piggy-exclusion does NOT apply and Allocated shifts between the buckets
// (re-planning, not spending: ALLOCATED moves, SPENT untouched). Dated today.
// Balance guards live in the UI (transfers are BLOCKED when the source is ≤ 0
// or the amount exceeds it, per product decision — this op trusts its caller).
export function addTransfer(a: {
  fromBucket: TransferBucket;
  toBucket: TransferBucket;
  amountPaise: number; // positive
  note: string | null;
}): void {
  if (a.amountPaise <= 0) throw new Error('addTransfer: amount must be > 0');
  if (a.fromBucket === a.toBucket) throw new Error('addTransfer: source and destination must differ');
  const now = new Date().toISOString();
  const date = toISODate(new Date());
  const transferId = randomUUID();

  const common = {
    kind: 'transfer' as const,
    date,
    transferId,
    note: a.note,
    status: 'confirmed' as const,
    createdAt: now,
    updatedAt: now,
  };

  db.transaction((tx) => {
    tx.insert(bucketEntries)
      .values([
        {
          // Source side (debit). Labelled "Transfer from <source>" so the − sign
          // matches the direction word (money leaving) — see the dest row.
          ...common,
          bucketType: a.fromBucket,
          amountPaise: -a.amountPaise,
          description: `Transfer from ${BUCKET_LABELS[a.fromBucket]}`,
        },
        {
          // Destination side (credit). Labelled "Transfer to <dest>" so the +
          // sign matches the direction word (money arriving). This pairing keeps
          // the displayed sign consistent with the to/from label everywhere.
          ...common,
          bucketType: a.toBucket,
          amountPaise: a.amountPaise,
          description: `Transfer to ${BUCKET_LABELS[a.toBucket]}`,
        },
      ])
      .run();
  });
}

// Savings withdrawal — a single confirmed −spend on the savings bucket
// (09-savings.md §5): the Spend Reason rides in expense_category (the tracker's
// repurposing), payment method as on Expense. NO recurring option — savings
// spends are always one-time (09-savings.md §10 edge case 5).
export function addSavingsWithdrawal(a: {
  amountPaise: number; // positive input — stored negative
  date: string;
  title: string | null;
  spendReason: string; // categories.name (taxonomy='spend_reason')
  paymentMethod: string;
  note: string | null;
}): void {
  if (a.amountPaise <= 0) throw new Error('addSavingsWithdrawal: amount must be > 0');
  assertCategory('addSavingsWithdrawal', a.spendReason);
  const now = new Date().toISOString();
  db.insert(bucketEntries)
    .values({
      bucketType: 'savings',
      kind: 'spend',
      amountPaise: -a.amountPaise,
      date: a.date,
      description: a.title ?? `${a.spendReason} spend`,
      note: a.note,
      expenseCategory: a.spendReason,
      paymentMethod: a.paymentMethod,
      status: 'confirmed',
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

export type RedistributeDestination =
  | { kind: 'savings' | 'investment'; amountPaise: number }
  | { kind: 'piggy'; piggyBankId: number; amountPaise: number };

// Cycle-end Leftover Redistribute (DneUi) — one transaction, one ±transfer pair per destination with amount > 0.
// Savings/Investment pairs are main-bucket transfers; piggy pairs reuse the piggy-credit writer.
// Every leg is a kind='transfer' row, so each re-plans its bucket's Allocated — a piggy leg lowers Expense's Allocated like any other transfer (Core Rule #5).
export function redistributeLeftover(destinations: RedistributeDestination[]) {
  const live = destinations.filter((d) => d.amountPaise > 0);
  if (live.length === 0) throw new Error('redistributeLeftover: nothing to move');
  // Every leg (savings, investment AND piggy) leaves Expense, so the TOTAL must fit — the same rule the redistribute screen enforces (F-55).
  const totalPaise = live.reduce((sum, d) => sum + d.amountPaise, 0);
  assertExpenseCanFund(totalPaise, 'redistributeLeftover');
  const now = new Date().toISOString();
  const date = toISODate(new Date());

  db.transaction((tx) => {
    for (const d of live) {
      if (d.kind === 'piggy') {
        writePiggyCreditRows(tx, d.piggyBankId, d.amountPaise, 'Leftover redistribute', date, now, null);
        continue;
      }
      const destLabel = d.kind === 'savings' ? 'Savings' : 'Investment';
      const transferId = randomUUID();
      const common = {
        kind: 'transfer' as const,
        date,
        transferId,
        status: 'confirmed' as const,
        createdAt: now,
        updatedAt: now,
      };
      tx.insert(bucketEntries)
        .values([
          { ...common, bucketType: 'expense', amountPaise: -d.amountPaise, description: `Leftover to ${destLabel}` },
          { ...common, bucketType: d.kind, amountPaise: d.amountPaise, description: 'Leftover from Expense' },
        ])
        .run();
    }
  });
}

// EARLY recurring-expense confirm — the VmDPA popup opened from the UPCOMING
// row, before any pending placeholder exists. Mirrors confirmUpcomingIncomeEarly:
// the confirmed spend is dated TODAY (the confirmation date IS the payment
// date), carries the template id + the next occurrence as occurrence_date so the
// materializer's cycle-window dedup blocks a duplicate pending spawn, and
// removes an already-materialized placeholder for THIS cycle only.
//
// The spend carries the template's default category; `category` is the popup's
// pick for a legacy template with none (adopted by the template + its
// uncategorised pendings in the same transaction). Null after that throws.
export function confirmUpcomingExpenseEarly(
  templateId: number,
  amountPaise: number,
  paymentMethod?: string,
  category?: string,
): void {
  if (amountPaise <= 0) throw new Error('confirmUpcomingExpenseEarly: amount must be > 0');
  const tpl = db
    .select()
    .from(recurringTemplates)
    .where(eq(recurringTemplates.id, templateId))
    .all()[0];
  if (!tpl) throw new Error(`confirmUpcomingExpenseEarly: no template ${templateId}`);
  const tplCategory = templateCategory(tpl);
  const expenseCategory = tplCategory ?? category ?? null;
  assertCategory(`confirmUpcomingExpenseEarly (template ${templateId})`, expenseCategory);
  const now = new Date().toISOString();
  // The occurrence being confirmed early — the materializer's cycle key.
  const occ = nextScheduledOccurrence(tpl.scheduledDay, new Date()).date;
  const occurrenceISO = toISODate(occ);

  db.transaction((tx) => {
    if (tplCategory == null) adoptTemplateCategory(tx, 'expense', templateId, expenseCategory, now);
    // Scoped delete: drop only a pending placeholder the materializer already
    // spawned for THIS cycle (it surfaces SURFACE_LEAD_DAYS early), keyed by the
    // same (prevOcc, occ] window it dedups on. Older overdue pendings for the
    // template are real, unconfirmed obligations and must survive (Core Rule #1).
    // Latent today (UPCOMING hides templates that already have a pending), but a
    // future path — UPCOMING beside an overdue row, a notification action — must
    // never silently wipe an unpaid cycle.
    tx.delete(bucketEntries)
      .where(
        and(
          eq(bucketEntries.recurringTemplateId, templateId),
          eq(bucketEntries.status, 'pending'),
          inCycleWindow(tpl.scheduledDay, occ),
        ),
      )
      .run();

    tx.insert(bucketEntries)
      .values({
        bucketType: 'expense',
        kind: 'spend',
        amountPaise: -amountPaise, // spends stored negative
        date: toISODate(new Date()),
        occurrenceDate: occurrenceISO,
        description: tpl.description,
        expenseCategory, // was never written on the early path (always null)
        paymentMethod: paymentMethod ?? null,
        note: tpl.note ?? null, // the template's note, as a pending confirm carries it (F-60)
        status: 'confirmed',
        isRecurring: true,
        recurringTemplateId: templateId,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  });
}

// SKIP an UPCOMING recurring occurrence early — the Skip/Deny action on the
// early-confirm popup, before the due day (e.g. the user already paid the bill
// and logged it manually, so this cycle's preview is redundant). Writes a
// status='skipped' placeholder dated at the NEXT occurrence — exactly the row
// skipRecurringEntry would have left behind had the materializer already
// spawned it — so the materializer's cycle-window dedup ((prevOcc, occ] on
// recurring_template_id) blocks the due-day pending spawn, and the row is
// excluded from balances + the pending surface like any skipped row. The
// template itself is never modified; it resurfaces next cycle. Bucket-agnostic
// (expense + income UPCOMING rows share it): placeholderValuesForTemplate
// carries the right kind/sign per bucket.
export function skipUpcomingRecurringEarly(templateId: number): void {
  const tpl = db
    .select()
    .from(recurringTemplates)
    .where(eq(recurringTemplates.id, templateId))
    .all()[0];
  if (!tpl) throw new Error(`skipUpcomingRecurringEarly: no template ${templateId}`);
  const now = new Date().toISOString();

  // The clamped next occurrence — the same date the UPCOMING row announces and
  // the materializer would use as the cycle's dedup key.
  const occ = nextScheduledOccurrence(tpl.scheduledDay, new Date()).date;

  db.transaction((tx) => {
    // Scoped delete: drop only a pending placeholder the materializer already
    // spawned for THIS cycle (it surfaces SURFACE_LEAD_DAYS early), keyed by the
    // same (prevOcc, occ] window it dedups on. Older overdue pendings for the
    // template are real, unconfirmed obligations and must survive (Core Rule #1).
    // Latent today (UPCOMING hides templates that already have a pending), but a
    // future path — UPCOMING beside an overdue row, a notification action — must
    // never silently wipe an unpaid cycle.
    // Mirrors the early-confirm fns so a skip never leaves THIS cycle's pending live.
    tx.delete(bucketEntries)
      .where(
        and(
          eq(bucketEntries.recurringTemplateId, templateId),
          eq(bucketEntries.status, 'pending'),
          inCycleWindow(tpl.scheduledDay, occ),
        ),
      )
      .run();

    tx.insert(bucketEntries)
      .values(placeholderValuesForTemplate(tpl, toISODate(occ), 'skipped', now))
      .run();
  });
}

// ── Notification log (persisted Center history + dismiss/read — F-29) ─────────
// The `notifications` table backs the Notification Center's EARLIER history +
// dismiss/read state. Live actionable confirmations are NOT logged here (they stay
// derived from bucket_entries.status='pending'); only DISMISSIBLE alerts and
// INFORMATIONAL / fired notifications are. Two writers:
//   • the Center screen reconcile effect → logs live dismissible/informational
//     alerts (insert-if-absent) so dismiss has a row to flag + EARLIER is real;
//   • the scheduler → logs fired reminders (foreground received-listener) +
//     the budget-low alert.

export type LogNotificationArgs = {
  type: string;
  title: string;
  body: string;
  /** Stable per-episode key; UNIQUE — re-logging the same key is a no-op. */
  dedupKey: string;
  route?: string | null;
  piggyBankId?: number | null;
  /** ISO timestamp; defaults to now. */
  firedAt?: string;
};

// Upsert a log row by dedup_key. INSERT-IF-ABSENT: an existing row for this key is
// left untouched, so re-logging a still-live alert never resurrects a dismissed
// one nor bumps its fired_at. Idempotent — safe to call on every reconcile/fire.
export function logNotification(a: LogNotificationArgs): void {
  const now = new Date().toISOString();
  db.insert(notifications)
    .values({
      type: a.type,
      title: a.title,
      body: a.body,
      dedupKey: a.dedupKey,
      route: a.route ?? null,
      piggyBankId: a.piggyBankId ?? null,
      firedAt: a.firedAt ?? now,
    })
    .onConflictDoNothing({ target: notifications.dedupKey })
    .run();
}

// Mark a dismissible alert dismissed (by its dedup_key). The feed filters dismissed
// alerts out of NEEDS ATTENTION while their cause holds, so Dismiss now sticks.
export function dismissNotification(dedupKey: string): void {
  db.update(notifications)
    .set({ dismissedAt: new Date().toISOString() })
    .where(eq(notifications.dedupKey, dedupKey))
    .run();
}

// Dismiss an alert from a surface that may not have logged it yet (the Expense tile, Home, the redistribute screen).
// Logs it first (insert-if-absent) so the dismissal has a row to stick to, then flags that row; the Center's own Dismiss can rely on its reconcile having logged the row already.
// No transaction needed: both writes are idempotent, and a logged-but-undismissed row is exactly what the Center would have written anyway.
export function dismissAlert(a: LogNotificationArgs): void {
  logNotification(a);
  dismissNotification(a.dedupKey);
}

// Mark every unread log row read — called when the Center is viewed.
export function markAllNotificationsRead(): void {
  db.update(notifications)
    .set({ readAt: new Date().toISOString() })
    .where(isNull(notifications.readAt))
    .run();
}

// All log rows, newest fired first (drives EARLIER + the unread/dismiss state).
export function getNotificationLog(): NotificationRecord[] {
  return db.select().from(notifications).orderBy(desc(notifications.firedAt)).all();
}
