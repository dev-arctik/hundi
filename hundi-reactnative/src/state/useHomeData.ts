// src/state/useHomeData.ts
// Reactive Home selector — the RN realization of docs/planning/04-home-screen.md
// §Reactive Derived-State Tree, scoped to what the data layer can answer TODAY.
// Backed by drizzle's useLiveQuery so every value re-emits when bucket_entries
// changes. Returns one HomeData bundle the Home screen renders from.
//
// WIRED (real DB):
//   • hasIncome           — any confirmed income allocation exists
//   • expenseBalancePaise — SUM of confirmed signed Expense entries (the hero)
//   • isOverBudget        — expenseBalance < 0 (drives the over-budget variant)
//   • daysToSalary        — computed from profile.salary_day
//   • dailyBudgetPaise    — expenseBalance / daysToSalary (derived, no query)
//   • recentEntries       — last 5 confirmed entries, newest first
//
//   • piggy        — active-piggy count + Σ balances (live, via usePiggyData; F-11)
//   • topCategory  — biggest-|spend| expense category this cycle (F-13). Cycle
//                    anchor: exactly ONE active recurring income template → its
//                    scheduled day; zero (manual-only) or multiple (multi-job) →
//                    calendar month (2026-07 decision). Null-category legacy rows
//                    rank honestly as "Uncategorized"; null when no cycle spend.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, asc, desc, eq, sql } from 'drizzle-orm';

import { cycleStartDate, daysToNextSalary } from '@/core/date';
import { db, schema } from '@/db';
import type { BucketEntry } from '@/db';

import { useProfile } from './useProfile';
import { usePendingConfirmations } from './usePendingConfirmations';
import type { PendingConfirmation } from './usePendingConfirmations';
import { usePiggyData } from './usePiggyData';

// The data-driven Home layout state (04-home-screen.md §Visual States). FAB-menu
// open is an interaction overlay, NOT a state — Home holds that as local UI.
//   empty        — no income ever confirmed
//   actionNeeded — pending recurring confirmation(s) exist (takes priority; the
//                  hero stays normal, amber cards appear below the stat row)
//   overBudget   — Expense balance < 0 (and no pending confirmations)
//   midCycle     — income confirmed, balance >= 0, nothing pending
export type HomeScreenState = 'empty' | 'midCycle' | 'overBudget' | 'actionNeeded';

// The highest-|spend| expense category this cycle (top-category value,
// 04-home-screen.md L171). label may be "Uncategorized" for legacy rows saved
// before recurring expense templates required a category.
export type TopCategory = { label: string; totalPaise: number; pctOfSpend: number };

// Piggy summary for the Home chip (F-11): total = Σ balances of active piggies
// (confirmed piggy contributions still parked), count = number of active piggies.
export type PiggySummary = { totalPaise: number; count: number };

export type HomeData = {
  /** True once any confirmed income allocation exists (drives empty vs filled). */
  hasIncome: boolean;
  /** Expense bucket running balance, paise (signed; negative = over budget). */
  expenseBalancePaise: number;
  /**
   * True when the Expense bucket has gone negative (spending exceeded the
   * cycle's allocation). Drives the over-budget Home variant (frame xeIgV):
   * red hero figure, danger banner, "to recover" daily-budget framing.
   */
  isOverBudget: boolean;
  /** Calendar days to the next salary day, or null when salary_day unset. */
  daysToSalary: number | null;
  /** Per-day spend headroom, paise. Null when daysToSalary is null/0. */
  dailyBudgetPaise: number | null;
  /** Top-spend category this cycle, or null when no spends this cycle. */
  topCategory: TopCategory | null;
  /** Live piggy summary — active-piggy count + Σ balances. */
  piggy: PiggySummary;
  /** Up to 5 most recent confirmed entries, newest first. */
  recentEntries: BucketEntry[];
  /**
   * Pending recurring confirmations awaiting the user (drives the action-needed
   * cards). Materialized lazily from due templates; empty in the common case.
   */
  pendingConfirmations: PendingConfirmation[];
  /** Derived layout state — the single switch Home renders from. */
  screenState: HomeScreenState;
  /**
   * True once the live query that decides empty-vs-filled (income) has resolved
   * its first SQLite read (drizzle's updatedAt !== undefined). On a fresh tab
   * remount useLiveQuery returns []/undefined synchronously, so hasIncome is
   * momentarily false → the screen must NOT render the empty state until `ready`,
   * else it flashes the "Add income to begin" UI for one frame before data lands.
   */
  ready: boolean;
};

export function useHomeData(): HomeData {
  const profile = useProfile();

  // All confirmed Expense entries → signed sum is the available-to-spend hero.
  const expense = useLiveQuery(
    db
      .select({ amount: schema.bucketEntries.amountPaise })
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, 'expense'),
          eq(schema.bucketEntries.status, 'confirmed'),
        ),
      ),
  );

  // Any confirmed income allocation means onboarding seeded/confirmed income.
  const income = useLiveQuery(
    db
      .select({ id: schema.bucketEntries.id })
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, 'income'),
          eq(schema.bucketEntries.status, 'confirmed'),
        ),
      )
      .limit(1),
  );

  // Last 5 confirmed entries (any bucket), newest first — Recent Activity.
  // Order by createdAt (the real write instant), NOT date — date is the ledger
  // date written as start-of-day, so all of today's rows tie on it and a newer
  // transfer would wrongly sort under older same-day entries. createdAt DESC puts
  // the most recently logged action on top. Within ONE atomic write (an income
  // confirmation writes its income + 3 split rows at the same instant) the
  // tiebreakers keep income LAST (it's the source; splits land above it) and the
  // receivers in insert order — Expense → Investment → Savings (matching the bar).
  const recent = useLiveQuery(
    db
      .select()
      .from(schema.bucketEntries)
      .where(eq(schema.bucketEntries.status, 'confirmed'))
      .orderBy(
        desc(schema.bucketEntries.createdAt),
        sql`CASE WHEN ${schema.bucketEntries.bucketType} = 'income' THEN 1 ELSE 0 END`,
        asc(schema.bucketEntries.id),
      )
      .limit(5),
  );

  // Active income templates — the TOP CATEGORY cycle anchor: exactly ONE active
  // salary template → cycle starts at its scheduled day; zero (manual-only) or
  // multiple (multi-job) → calendar month. Deliberately template-driven, unlike
  // daysToSalary above which keys on profile.salary_day.
  const incomeTemplates = useLiveQuery(
    db
      .select({ scheduledDay: schema.recurringTemplates.scheduledDay })
      .from(schema.recurringTemplates)
      .where(
        and(
          eq(schema.recurringTemplates.bucketType, 'income'),
          eq(schema.recurringTemplates.isActive, true),
        ),
      ),
  );

  // Slim projection of confirmed REAL spends for TOP CATEGORY — kind='spend'
  // only: allocations are the salary-split credit and transfers (piggy top-ups,
  // redistribute) are money moved, not spent. Cycle filter + GROUP BY run in JS
  // so the live query never re-subscribes when the cycle boundary shifts, and
  // the date compare stays the codebase's TZ-safe `new Date(date) >= since`.
  const spends = useLiveQuery(
    db
      .select({
        category: schema.bucketEntries.expenseCategory,
        amount: schema.bucketEntries.amountPaise,
        date: schema.bucketEntries.date,
      })
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, 'expense'),
          eq(schema.bucketEntries.kind, 'spend'),
          eq(schema.bucketEntries.status, 'confirmed'),
        ),
      ),
  );

  // Pending recurring confirmations — also materializes due templates internally.
  const pendingConfirmations = usePendingConfirmations();

  // Live piggy summary (F-11) — reuse the Piggy list selector rather than a new
  // query: count = active piggies, total = Σ their derived balances.
  const piggyData = usePiggyData();
  const piggy: PiggySummary = {
    count: piggyData.active.length,
    totalPaise: piggyData.active.reduce((sum, p) => sum + p.balance, 0),
  };

  const expenseBalancePaise = (expense.data ?? []).reduce((sum, r) => sum + r.amount, 0);
  // Null salary day → null days (context line / daily budget render "—").
  const salaryDay = profile?.salaryDay ?? null;
  const days = salaryDay != null ? daysToNextSalary(salaryDay, new Date()) : null;
  const dailyBudgetPaise = days && days > 0 ? Math.round(expenseBalancePaise / days) : null;

  // TOP CATEGORY (F-13) — sum |spend| per category since the cycle start; the
  // biggest wins. Null-category rows (recurring templates saved before category
  // became required) count as "Uncategorized" so the winner never lies about
  // where the money actually went, and the % denominator is ALL cycle spend.
  const activeIncomeTemplates = incomeTemplates.data ?? [];
  const cycleFrom = cycleStartDate(
    activeIncomeTemplates.length === 1 ? activeIncomeTemplates[0].scheduledDay : null,
    new Date(),
  );
  const byCategory = new Map<string, number>();
  let cycleSpendPaise = 0;
  for (const r of spends.data ?? []) {
    if (new Date(r.date) < cycleFrom) continue;
    const amt = Math.abs(r.amount);
    const label = r.category ?? 'Uncategorized';
    byCategory.set(label, (byCategory.get(label) ?? 0) + amt);
    cycleSpendPaise += amt;
  }
  let topCategory: TopCategory | null = null;
  for (const [label, totalPaise] of byCategory) {
    if (topCategory == null || totalPaise > topCategory.totalPaise) {
      topCategory = {
        label,
        totalPaise,
        pctOfSpend: Math.round((totalPaise / cycleSpendPaise) * 100),
      };
    }
  }

  const hasIncome = (income.data?.length ?? 0) > 0;
  const isOverBudget = expenseBalancePaise < 0;

  // `ready` gates the EMPTY state only — it waits on the single query the empty
  // decision keys on (income). Once income's first read resolves (updatedAt set),
  // hasIncome is authoritative and the screen branches normally. The expense/recent
  // queries don't need gating: they only affect the FILLED layout's numbers.
  const ready = income.updatedAt !== undefined;

  // State machine (04-home-screen.md §Visual States): empty → actionNeeded →
  // overBudget → midCycle. actionNeeded takes priority over overBudget so the
  // user resolves the pending item before the over-budget analysis surfaces.
  const screenState: HomeScreenState = !hasIncome
    ? 'empty'
    : pendingConfirmations.length > 0
      ? 'actionNeeded'
      : isOverBudget
        ? 'overBudget'
        : 'midCycle';

  return {
    hasIncome,
    expenseBalancePaise,
    isOverBudget,
    daysToSalary: days,
    dailyBudgetPaise,
    topCategory,
    piggy,
    recentEntries: recent.data ?? [],
    pendingConfirmations,
    screenState,
    ready,
  };
}
