// src/util/transferGuard.ts
// The one "can money move OUT of this bucket?" rule for every transfer-style screen (TransferScreen, piggy Top Up, piggy contribution confirms).
// Product rule (build-tracker §0 rule 9): never move money out of a bucket that is at or below zero, and never more than its balance.
// Spends, withdrawals and buys are NOT transfers — they warn-but-allow via util/overBalance.ts instead.
// The repository enforces the same rule for piggy funding (assertExpenseCanFund) so no screen can bypass it.

import { formatRupees } from './money';

// `kind` lets a screen place the two cases differently (TransferScreen puts nonPositive in its preview card, exceeds under the field); others just show `message`.
// Copy is calm and factual (what is available), never a scolding "not enough" — the user is planning, not doing anything wrong.
export type TransferBlock = { kind: 'nonPositive' | 'exceeds'; message: string };

/**
 * Why a transfer of `amountPaise` out of `sourceLabel` ("Expense", "Savings") is blocked, or undefined when it may proceed.
 * A non-positive source blocks regardless of the amount; an amount ≤ 0 is never itself a reason (callers disable the CTA for that separately).
 */
export function transferBlockReason(
  sourceLabel: string,
  amountPaise: number,
  sourceBalancePaise: number,
): TransferBlock | undefined {
  if (sourceBalancePaise <= 0) {
    return {
      kind: 'nonPositive',
      message: `Nothing available in ${sourceLabel} to move right now.`,
    };
  }
  if (amountPaise > sourceBalancePaise) {
    return { kind: 'exceeds', message: `Only ${formatRupees(sourceBalancePaise)} available in ${sourceLabel}.` };
  }
  return undefined;
}
