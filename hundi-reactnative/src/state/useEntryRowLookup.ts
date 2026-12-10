// src/state/useEntryRowLookup.ts
// Shared taxonomy name→icon resolver for entry list rows — owns the four live
// useCategories lists (income / expense / spend_reason / investment_type) that
// util/entryRow.ts needs, and returns one EntryRowLookup closure. Archived
// categories are INCLUDED so already-saved entries keep resolving their icon
// after their category is archived (the lookup exception in useCategories).

import { useCallback } from 'react';

import type { Category, Taxonomy } from '@/db';
import type { EntryRowLookup } from '@/util/entryRow';

import { useCategories } from './useCategories';

export function useEntryRowLookup(): EntryRowLookup {
  // includeArchived=true on all four — these are LOOKUPS on saved entries, not
  // pickers (an archived "Fuel" must still resolve on last month's rows).
  const income = useCategories('income', true);
  const expense = useCategories('expense', true);
  const spendReason = useCategories('spend_reason', true);
  const investmentType = useCategories('investment_type', true);

  return useCallback(
    (taxonomy: Taxonomy, name: string | null | undefined) => {
      if (!name) return null;
      const lists: Partial<Record<Taxonomy, Category[]>> = {
        income,
        expense,
        spend_reason: spendReason,
        investment_type: investmentType,
      };
      const target = name.toLowerCase();
      return lists[taxonomy]?.find((c) => c.name.toLowerCase() === target)?.icon ?? null;
    },
    [income, expense, spendReason, investmentType],
  );
}
