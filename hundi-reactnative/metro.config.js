// metro.config.js
// Extends Expo's Metro config so Drizzle's generated .sql migrations (imported by
// src/db/migrations/migrations.js) are bundled as source — required for
// drizzle-orm/expo-sqlite's useMigrations to read them at runtime.

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.sourceExts.push('sql');

module.exports = config;
