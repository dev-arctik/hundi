// src/app/save/transfer.tsx
// Savings — New Transfer (09-savings.md §8, design frame vX2Dy). Thin shell
// around the shared TransferScreen: Savings → Expense (primary) | Investment
// (supported in Phase 1 per the doc). Shifts Allocated; blocked over balance.

import { TransferScreen } from '@/components/TransferScreen';

export default function NewSavingsTransfer() {
  return (
    <TransferScreen
      fromBucket="savings"
      fromLabel="Savings"
      fromIcon="money_bag"
      destinations={[
        { key: 'expense', label: 'Expense', icon: 'shopping_bag' },
        { key: 'investment', label: 'Investment', icon: 'trending_up' },
      ]}
      notePlaceholder="Why are you moving this money?"
    />
  );
}
