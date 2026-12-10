// src/core/split.ts
// The one income-split rounding rule, shared by the repository (which writes the allocation rows) and every split preview (onboarding, Edit Split).
// Expense and investment floor to whole paise and savings absorbs the remainder, so the three shares always sum to exactly the income.
// Previews call the same function, so a ₹85,001 salary at 50% previews ₹42,500.50, exactly what the salary split later writes.

export type SplitPaise = { expense: number; investment: number; savings: number };

// Split integer income paise by whole percentages (expense + investment; savings takes the rest).
export function splitIncomePaise(incomePaise: number, expensesPct: number, investmentsPct: number): SplitPaise {
  const expense = Math.floor((incomePaise * expensesPct) / 100);
  const investment = Math.floor((incomePaise * investmentsPct) / 100);
  return { expense, investment, savings: incomePaise - expense - investment };
}
