// src/updates/appVersion.ts
// The installed app's version, read once from app.json via expo-constants (embedded in the APK at build time).
// The single source for every place that shows or compares the version: Settings, About and the update check.

import Constants from 'expo-constants';

// Null only if the embedded config is missing, in which case the update check is skipped rather than guessing.
export const APP_VERSION: string | null = Constants.expoConfig?.version ?? null;

// The version as shown to the user; an em dash stands in if it is somehow unknown.
export const APP_VERSION_LABEL = APP_VERSION ?? '—';
