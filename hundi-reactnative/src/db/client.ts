// src/db/client.ts
// The local SQLite connection + Drizzle instance. Opens hundi.db with the change
// listener enabled (REQUIRED for useLiveQuery reactivity — the route guard and
// every watch* stream depend on it) and turns on foreign-key enforcement per
// 02-data-model.md §Database Class. Export `db` (Drizzle) and `expoDb` (raw).

import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

// enableChangeListener powers expo-sqlite's onDatabaseChange events, which
// drizzle's useLiveQuery subscribes to for reactive re-emits.
export const expoDb = openDatabaseSync('hundi.db', { enableChangeListener: true });

// FK enforcement is off by default in SQLite — turn it on for this connection.
expoDb.execSync('PRAGMA foreign_keys = ON;');

export const db = drizzle(expoDb, { schema });
