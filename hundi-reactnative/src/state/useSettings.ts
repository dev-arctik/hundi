// src/state/useSettings.ts
// Reactive app_settings value — parallel to useProfile. Wraps the settings
// singleton in drizzle's useLiveQuery (re-emits on every DB change via the
// change listener in client.ts). Returns settings-or-null: null while the live
// query is still loading. Powers the Edit Split screen's initial split + any
// surface that reflects the active split (e.g. a Settings "60 · 30 · 10" row).

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { eq } from 'drizzle-orm';

import { db, schema } from '@/db';
import type { AppSettings } from '@/db';

export function useSettings(): AppSettings | null {
  const { data } = useLiveQuery(db.select().from(schema.appSettings).where(eq(schema.appSettings.id, 1)));
  return data?.[0] ?? null;
}
