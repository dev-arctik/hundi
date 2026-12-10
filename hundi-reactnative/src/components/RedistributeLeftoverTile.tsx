// src/components/RedistributeLeftoverTile.tsx
// The cycle-end "Redistribute leftover" action row (08-expense.md §10): an amber actionNeeded ListItem showing the unspent Expense balance, tapping through to /spend/redistribute.
// Shared by the Expense tab's ACTION REQUIRED and Home's ACTION NEEDED blocks; the caller renders it only while useExpenseData().redistributeDue holds.
// "Keep all in Expense" on the redistribute screen dismisses it for the rest of the cycle.

import { router } from 'expo-router';

import { formatRupees } from '@/util/money';

import { ListItem } from './ListItem';

type RedistributeLeftoverTileProps = {
  /** The positive Expense balance left to move, in paise. */
  balancePaise: number;
};

export function RedistributeLeftoverTile({ balancePaise }: RedistributeLeftoverTileProps) {
  return (
    <ListItem
      variant="actionNeeded"
      icon="celebration"
      headline="Redistribute leftover"
      supporting="Cycle ending · Unspent budget to move"
      trailing={formatRupees(balancePaise)}
      onPress={() => router.push('/spend/redistribute')}
    />
  );
}
