// src/state/usePiggyDetail.ts
// Reactive single-piggy selector for the Piggy Detail screen (design frame grXNu
// and its action-needed state E5FOS). Modelled on usePiggyData.ts — three live
// drizzle queries so the screen re-emits after a Top Up / Withdraw / Delete:
//   • the single piggy row,
//   • its CONFIRMED piggy entries (the deposit-history timeline, newest first),
//   • its PENDING piggy entries (the needs-confirmation queue, newest first).
// Balance is derived (Σ confirmed amounts, signed) — never stored — and percent
// is balance/goal clamped to 100.
// grXNu, E5FOS and Izpyz are ONE data-driven screen: actionNeeded means the piggy has real PENDING rows (the live pending query below, never the vestigial piggy_banks.action_required column, F-06).
// goalReached is balance ≥ goal and TAKES PRECEDENCE over actionNeeded for the hero treatment.
// Both are resolved here into `state`.
// Also lazily materializes due custom-date piggy contributions into pending rows
// on mount (idempotent, mirroring usePendingConfirmations) so the pending query
// surfaces them — the notification scheduler that would normally spawn them isn't
// built yet.
// A piggy that doesn't exist (deleted, or an old link to one) leaves its screen instead of rendering blank (F-85).

import { useEffect } from 'react';

import { router, useIsFocused } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, desc, eq } from 'drizzle-orm';

import { db, materializePendingRecurring, schema } from '@/db';
import type { BucketEntry, PiggyBank } from '@/db';

/** The three data-driven states of the one Detail screen (grXNu/E5FOS/Izpyz).
 *  goalReached wins over actionNeeded for the hero (badge, ring, actions); any leftover pending rows on a goal-reached piggy still render via `pending`. */
export type PiggyDetailState = 'active' | 'actionNeeded' | 'goalReached';

export type PiggyDetail = {
  /** The piggy row, or null while loading / after it's deleted. */
  piggy: PiggyBank | null;
  /** Confirmed deposit history, newest first (the timeline). */
  history: BucketEntry[];
  /** Pending contributions awaiting confirmation, newest first (action-needed). */
  pending: BucketEntry[];
  /** Derived balance in paise (Σ confirmed, signed). 0 before any contribution. */
  balance: number;
  /** Whole-number completion percent, clamped 0..100. */
  percent: number;
  /** True once balance ≥ goal (percent ≥ 100). Drives the goal-reached treatment. */
  isGoalReached: boolean;
  /** Resolved screen state with goalReached taking precedence over actionNeeded. */
  state: PiggyDetailState;
};

export function usePiggyDetail(id: number): PiggyDetail {
  // The single piggy, live — so an edit/delete elsewhere reflects immediately.
  const piggyQuery = useLiveQuery(
    db.select().from(schema.piggyBanks).where(eq(schema.piggyBanks.id, id)),
    [id],
  );

  // Confirmed piggy entries scoped to this piggy, newest first — the timeline +
  // the balance source. Signed: paired ±transfers net correctly.
  const historyQuery = useLiveQuery(
    db
      .select()
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, 'piggy'),
          eq(schema.bucketEntries.piggyBankId, id),
          eq(schema.bucketEntries.status, 'confirmed'),
        ),
      )
      .orderBy(desc(schema.bucketEntries.date)),
    [id],
  );

  // Pending piggy entries — the needs-confirmation queue (E5FOS) and the single source of truth for "action needed" (F-06).
  // The section renders only when non-empty.
  const pendingQuery = useLiveQuery(
    db
      .select()
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, 'piggy'),
          eq(schema.bucketEntries.piggyBankId, id),
          eq(schema.bucketEntries.status, 'pending'),
        ),
      )
      .orderBy(desc(schema.bucketEntries.date)),
    [id],
  );

  // Lazily MATERIALIZE due custom-date piggy contributions into pending rows —
  // same idempotent pattern as usePendingConfirmations (the notification scheduler
  // isn't built yet, so the screen spawns its own pending queue on mount). The
  // materializer is global + idempotent (it skips any occurrence already
  // represented), so running it here only adds rows the pending query then
  // surfaces. Re-run whenever the active-template set changes so a newly-added /
  // edited custom-date trigger materializes without a reload.
  const templates = useLiveQuery(
    db
      .select({ id: schema.recurringTemplates.id, updatedAt: schema.recurringTemplates.updatedAt })
      .from(schema.recurringTemplates)
      .where(eq(schema.recurringTemplates.isActive, true)),
  );
  const templateSignature = (templates.data ?? []).map((t) => `${t.id}:${t.updatedAt}`).join(',');
  useEffect(() => {
    materializePendingRecurring();
    // templateSignature collapses the active-template set to a stable string key.
  }, [templateSignature]);

  const piggy = piggyQuery.data?.[0] ?? null;

  // The first read has landed and found no row: the piggy is gone, so leave rather than sit on a blank screen.
  // Only while focused, because the Delete flow already pops this screen itself and a second back would leave the piggy list too.
  const missing = piggyQuery.updatedAt != null && piggy == null;
  const focused = useIsFocused();
  useEffect(() => {
    if (!missing || !focused) return;
    if (router.canGoBack()) router.back();
    else router.replace('/piggy');
  }, [missing, focused]);

  const history = historyQuery.data ?? [];
  const pending = pendingQuery.data ?? [];

  // Balance = signed sum of confirmed entries. Percent caps at 100.
  const balance = history.reduce((sum, e) => sum + e.amountPaise, 0);
  const percent = piggy
    ? Math.min(100, Math.round((balance / piggy.goalAmountPaise) * 100))
    : 0;

  // Goal reached on raw balance vs goal (not the clamped percent) so an exact
  // fill counts. goalReached wins over actionNeeded — see PiggyDetailState.
  const isGoalReached = piggy != null && balance >= piggy.goalAmountPaise;
  const state: PiggyDetailState = isGoalReached
    ? 'goalReached'
    : pending.length > 0
      ? 'actionNeeded'
      : 'active';

  return { piggy, history, pending, balance, percent, isGoalReached, state };
}
