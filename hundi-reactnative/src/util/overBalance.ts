// src/util/overBalance.ts
// Warn-not-block copy for a spend that would push a bucket below zero — the
// amount-field helper on the Expense and Savings entry forms. Spends record money
// already gone, so these buckets WARN and ALLOW; this only phrases the warning.
// Signed amounts so an already-negative balance never reads as money available.

import { formatSignedRupees } from './money';

/**
 * Helper line when `extraSpendPaise` exceeds `balancePaise`, else undefined.
 * `extraSpendPaise` is the NEW money leaving the bucket — the full amount on Add,
 * or the increase over the original amount on Edit (≤ 0 never warns).
 * `bucketName` is the display name ("Expense", "Savings").
 */
export function overBalanceHelper(
  bucketName: string,
  extraSpendPaise: number,
  balancePaise: number,
): string | undefined {
  if (extraSpendPaise <= 0 || extraSpendPaise <= balancePaise) return undefined;
  const balance = formatSignedRupees(balancePaise);
  return balancePaise < 0
    ? `Your ${bucketName} balance is already ${balance} — this takes it further negative.`
    : `This exceeds your ${bucketName} balance of ${balance} — it will go negative.`;
}
