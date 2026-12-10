// src/state/useInvestmentData.ts
// Reactive Investment-tab selector — the RN realization of the Investment bucket
// screen (design/hundi_design.pen frames mdtur / x7fie / Kdx9o), modelled on
// useHomeData.ts. Backed by drizzle's useLiveQuery so every value re-emits when
// bucket_entries / recurring_templates change.
//
// The Investment bucket is a one-way totalizer of CONFIRMED investment entries
// (10-investment.md): allocations (+, the income split's investment share) add
// cash "ready to be invested"; deploys (kind='spend', stored negative) draw it
// down. SELLS ARE NOT TRACKED. Hero figure = the running balance (ready to be
// invested) = allocated − invested.
//
// Transfers (kind='transfer', signed) RE-PLAN Allocated — they are not deploys.
// A transfer-in raises this bucket's planned cash; a transfer-out (incl. the
// piggy-redeem credit landing back) lowers it. Only kind='spend' is "invested".
// (Unified transfer rule — every bucket treats kind='transfer' the same way,
// 2026-06-13.)
//
// WIRED (real DB):
//   • hasInvestment    — any confirmed investment entry exists (empty vs filled)
//   • allocatedPaise   — Σ confirmed investment ALLOCATIONS + signed transfers
//   • investedPaise    — Σ confirmed investment DEPLOYS (kind='spend' magnitude)
//   • readyPaise       — allocated − invested (the hero figure)
//   • entries          — confirmed investment-bucket entries, newest first (ledger)
//   • pendingConfirmations — pending recurring confirmations SCOPED to investment
//                            (the SIP-due action-needed rows)
//   • screenState      — empty | actionNeeded | active

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, desc, eq } from 'drizzle-orm';

import { db, schema } from '@/db';
import type { BucketEntry } from '@/db';

import { usePendingConfirmations } from './usePendingConfirmations';
import type { PendingConfirmation } from './usePendingConfirmations';

// The data-driven Investment layout state. actionNeeded takes priority over the
// plain active layout (mirrors Home): resolve the pending SIP first.
//   empty        — no confirmed investment entry yet (BucketEmptyState)
//   actionNeeded — pending investment recurring confirmation(s) exist (SIP due)
//   active        — investment entries exist, nothing pending
export type InvestmentScreenState = 'empty' | 'actionNeeded' | 'active';

export type InvestmentData = {
  /** True once any confirmed investment entry exists (drives empty vs filled). */
  hasInvestment: boolean;
  /** Σ confirmed investment allocations + signed transfers (the planned cash), paise. */
  allocatedPaise: number;
  /** Σ confirmed investment deploys (kind='spend'), positive magnitude (cash put to work). */
  investedPaise: number;
  /** allocated − invested = cash still ready to be invested (hero figure). */
  readyPaise: number;
  /** Confirmed investment-bucket entries, newest first — the ledger list. */
  entries: BucketEntry[];
  /** Pending recurring confirmations scoped to the investment bucket (SIPs due). */
  pendingConfirmations: PendingConfirmation[];
  /** Derived layout state — the single switch the screen renders from. */
  screenState: InvestmentScreenState;
  /**
   * True once the investment live query (which the empty decision keys on) has
   * resolved its first read (updatedAt !== undefined). While false the screen
   * must NOT render the EMPTY state: a fresh remount returns [] synchronously, so
   * hasInvestment is momentarily false and the BucketEmptyState would flash a frame.
   */
  ready: boolean;
};

export function useInvestmentData(): InvestmentData {
  // All confirmed investment-bucket entries, newest first. One query powers both
  // the summary numbers (reduced below) and the ledger list.
  const investment = useLiveQuery(
    db
      .select()
      .from(schema.bucketEntries)
      .where(
        and(
          eq(schema.bucketEntries.bucketType, 'investment'),
          eq(schema.bucketEntries.status, 'confirmed'),
        ),
      )
      .orderBy(desc(schema.bucketEntries.date)),
  );

  // All pending recurring confirmations (also materializes due templates), then
  // narrow to the investment bucket — only investment SIPs surface on this tab.
  const allPending = usePendingConfirmations();
  // Filter on the ENTRY bucket (template may be null for piggy pendings, F-03).
  const pendingConfirmations = allPending.filter((p) => p.entry.bucketType === 'investment');

  const entries = investment.data ?? [];

  let allocatedPaise = 0;
  let investedPaise = 0;
  for (const e of entries) {
    if (e.kind === 'allocation') allocatedPaise += e.amountPaise;
    // Deploys are stored negative; their magnitude is the cash put to work.
    else if (e.kind === 'spend') investedPaise += Math.abs(e.amountPaise);
    // Transfers (including the piggy redeem credit) re-plan Allocated, not deploys.
    else if (e.kind === 'transfer') allocatedPaise += e.amountPaise;
  }
  const readyPaise = allocatedPaise - investedPaise;

  const hasInvestment = entries.length > 0;

  const screenState: InvestmentScreenState = !hasInvestment
    ? 'empty'
    : pendingConfirmations.length > 0
      ? 'actionNeeded'
      : 'active';

  return {
    hasInvestment,
    allocatedPaise,
    investedPaise,
    readyPaise,
    entries,
    pendingConfirmations,
    screenState,
    // Gates the EMPTY state only — keyed on the investment query that drives it.
    ready: investment.updatedAt !== undefined,
  };
}
