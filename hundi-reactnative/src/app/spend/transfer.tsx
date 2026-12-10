// src/app/spend/transfer.tsx
// Expense — New Transfer (08-expense.md §9, design frame c7R8RX). Thin shell
// around the shared TransferScreen: Expense → Savings | Investment (piggies use
// Top Up). Transfers shift Allocated and are blocked over the source balance.

import { TransferScreen } from '@/components/TransferScreen';

export default function NewExpenseTransfer() {
  return (
    <TransferScreen
      fromBucket="expense"
      fromLabel="Expense"
      fromIcon="shopping_bag"
      destinations={[
        { key: 'savings', label: 'Savings', icon: 'money_bag' },
        { key: 'investment', label: 'Investment', icon: 'trending_up' },
      ]}
      notePlaceholder="Why are you moving this money?"
    />
  );
}
