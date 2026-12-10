// src/state/useNotificationLog.ts
// Reactive read of the persisted notification log (F-29). Live-queries the
// `notifications` table (newest fired first) and derives the two things the
// Notification Center needs alongside its live-derived cards:
//   • dismissedKeys — dedup_keys with a non-null dismissed_at, so useNotificationFeed
//     can filter a dismissed alert out of NEEDS ATTENTION while its cause holds;
//   • unreadCount   — rows with read_at IS NULL, for an unread total.
// Pure read hook — never writes (writes live in the repository, driven by the
// Center reconcile effect + the scheduler). Backed by drizzle's useLiveQuery, so
// dismiss / mark-read / a freshly-logged row re-render the Center automatically.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { desc } from 'drizzle-orm';

import { db, schema } from '@/db';
import type { NotificationRecord } from '@/db';

export type NotificationLog = {
  /** All log rows, newest fired first. */
  rows: NotificationRecord[];
  /** dedup_keys that have been dismissed (non-null dismissed_at). */
  dismissedKeys: Set<string>;
  /** Count of rows with read_at IS NULL. */
  unreadCount: number;
};

export function useNotificationLog(): NotificationLog {
  const q = useLiveQuery(
    db.select().from(schema.notifications).orderBy(desc(schema.notifications.firedAt)),
  );

  const rows = q.data ?? [];
  const dismissedKeys = new Set(
    rows.filter((r) => r.dismissedAt != null).map((r) => r.dedupKey),
  );
  const unreadCount = rows.filter((r) => r.readAt == null).length;

  return { rows, dismissedKeys, unreadCount };
}
