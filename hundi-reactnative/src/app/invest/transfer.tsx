// src/app/invest/transfer.tsx
// Investment — New Transfer (10-investment.md §9, design frame C7i3KR). Thin
// shell around the shared TransferScreen: Investment → Expense | Savings,
// moving uninvested READY cash back out. Shifts Allocated; blocked over the
// ready balance per the locked transfer rule.

import { TransferScreen } from '@/components/TransferScreen';

export default function NewInvestmentTransfer() {
  return (
    <TransferScreen
      fromBucket="investment"
      fromLabel="Investment"
      fromIcon="candlestick_chart"
      destinations={[
        { key: 'expense', label: 'Expense', icon: 'shopping_bag' },
        { key: 'savings', label: 'Savings', icon: 'money_bag' },
      ]}
      notePlaceholder="Why are you moving this money?"
    />
  );
}
