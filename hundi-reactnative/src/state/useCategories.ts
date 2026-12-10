// src/state/useCategories.ts
// Reactive category-list selector — the seed-data-backed taxonomy lists behind
// the source/category chip selectors (categories table; seeds first, then
// user-added). Live: saving a category from the Add Category sheet re-renders
// the parent form's chip row immediately.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, asc, desc, eq } from 'drizzle-orm';

import { db, schema } from '@/db';
import type { Category, Taxonomy } from '@/db';

// By default returns ACTIVE categories only (archived hidden) — what every chip
// PICKER wants (Add forms, recurring chips, the Add Category sheet). Pass
// includeArchived=true for the two exceptions:
//   • name→icon LOOKUPS on already-saved entries (an archived category must still
//     resolve so old entry rows keep their icon),
//   • the Manage List (renders active + an ARCHIVED group) and its dup-checks
//     (a new name must not collide with an archived one — the unique index spans
//     archived too).
export function useCategories(taxonomy: Taxonomy, includeArchived = false): Category[] {
  const query = useLiveQuery(
    db
      .select()
      .from(schema.categories)
      .where(
        includeArchived
          ? eq(schema.categories.taxonomy, taxonomy)
          : and(eq(schema.categories.taxonomy, taxonomy), eq(schema.categories.archived, false)),
      )
      .orderBy(desc(schema.categories.isSeed), asc(schema.categories.id)),
    [taxonomy, includeArchived],
  );
  return query.data ?? [];
}

// Single category by id (live) — seeds the Categories & Tags Edit Entry form
// (o1fD9E). Null while loading or after the row is deleted.
export function useCategory(id: number): Category | null {
  const query = useLiveQuery(
    db.select().from(schema.categories).where(eq(schema.categories.id, id)),
    [id],
  );
  return query.data?.[0] ?? null;
}
