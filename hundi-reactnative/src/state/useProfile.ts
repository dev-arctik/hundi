// src/state/useProfile.ts
// Reactive profile value — the RN realization of 01-phase1-architecture.md
// §Profile Reactive Value. Wraps the profile singleton in drizzle's useLiveQuery
// (re-emits on every DB change, via the change listener enabled in client.ts).
// Returns profile-or-null: null while the live query is still loading (the guard
// treats null as "don't redirect"). Note the seed writes a profile row at install
// with onboarding_completed=false, so post-bootstrap this is non-null and the
// guard keys on `onboardingCompleted`.

import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { eq } from 'drizzle-orm';

import { db, schema } from '@/db';
import type { Profile } from '@/db';

export function useProfile(): Profile | null {
  const { data } = useLiveQuery(db.select().from(schema.profile).where(eq(schema.profile.id, 1)));
  return data?.[0] ?? null;
}
