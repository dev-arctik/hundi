// src/state/usePendingConfirmations.ts
// Reactive pending-confirmation selector — the Home "Action Needed" surface
// (04-home-screen.md §State 5, frame G3ow2P). Pending entries ARE the queue
// (bucket_entries.status='pending'); there is no separate table. This hook:
//   1. Lazily MATERIALIZES pending rows from due recurring templates (since the
//      notification scheduler isn't built yet, Home spawns them itself). The
//      materializer is idempotent — safe to run on every render / template change.
//   2. LIVE-QUERIES the pending rows joined to their templates so the UI reacts
//      when a row is confirmed (→ removed/flipped) or skipped (→ excluded).
// Backed by drizzle's useLiveQuery, so confirm/deny re-render Home automatically.

import { useEffect } from 'react';

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { eq } from 'drizzle-orm';

import { entryOccurrenceKey } from '@/core/date';
import { db, materializePendingRecurring, schema } from '@/db';
import type { BucketEntry, RecurringTemplate } from '@/db';

// A materialized pending row joined with the template it came from. `template` is
// NULLABLE: most pendings (income / expense / investment / specific_date piggy)
// carry a recurring_template, but an after_income_split piggy contribution (F-03)
// is template-less (those piggies have no active template).
// A deleted template also leaves its pendings behind with `template = null` (F-57, kept on purpose), whatever the bucket.
// So every card and confirm popup renders from the ENTRY (description, amount, category, payment method — present on every pending); `template` is only optional garnish such as the SIP "Repeats monthly · 5th" line.
export type PendingConfirmation = {
  entry: BucketEntry;
  template: RecurringTemplate | null;
};

export function usePendingConfirmations(): PendingConfirmation[] {
  // All active templates drive WHEN to materialize — re-run the spawn whenever the
  // template set changes (added / paused / edited). The pending live-query below
  // is what actually re-renders the screen once rows land.
  const templates = useLiveQuery(
    db
      .select({ id: schema.recurringTemplates.id, updatedAt: schema.recurringTemplates.updatedAt })
      .from(schema.recurringTemplates)
      .where(eq(schema.recurringTemplates.isActive, true)),
  );

  // Materialize on mount + whenever the active-template set changes. Idempotent:
  // it only inserts a pending row when an occurrence has none yet.
  const templateSignature = (templates.data ?? []).map((t) => `${t.id}:${t.updatedAt}`).join(',');
  useEffect(() => {
    materializePendingRecurring();
    // templateSignature collapses the template set to a stable string key.
  }, [templateSignature]);

  // Live list of pending entries LEFT-joined to their templates, newest
  // occurrence first. status='pending' only — confirmed/skipped rows fall out
  // automatically. LEFT join (not inner) so template-LESS pendings survive — an
  // after_income_split piggy contribution (F-03) has no recurring_template.
  const pending = useLiveQuery(
    db
      .select()
      .from(schema.bucketEntries)
      .leftJoin(
        schema.recurringTemplates,
        eq(schema.bucketEntries.recurringTemplateId, schema.recurringTemplates.id),
      )
      .where(eq(schema.bucketEntries.status, 'pending')),
  );

  return uniqueByOccurrence(
    (pending.data ?? []).map((r) => ({ entry: r.bucket_entries, template: r.recurring_templates })),
  ).sort((a, b) => (a.entry.date < b.entry.date ? 1 : -1));
}

// Defense in depth behind the materializer's cycle dedup: one row per (template, occurrence), keeping the oldest (lowest id) when a template somehow holds two pendings for the same occurrence.
// Every action-needed surface (Home, the tabs, the badge count, the Notification Center) reads this hook, so the same occurrence can never render twice.
// Template-less pendings (after_income_split piggy, F-03) have no template occurrence to collide on and pass through untouched.
function uniqueByOccurrence(rows: PendingConfirmation[]): PendingConfirmation[] {
  const seen = new Set<string>();
  return [...rows]
    .sort((a, b) => a.entry.id - b.entry.id)
    .filter(({ entry }) => {
      if (entry.recurringTemplateId == null) return true;
      const key = `${entry.recurringTemplateId}|${entryOccurrenceKey(entry)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
