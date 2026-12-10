// babel.config.js
// Babel config for the Expo app. babel-preset-expo handles RN/JSX and (in SDK 56)
// auto-adds the reanimated/worklets plugin. The inline-import plugin inlines Drizzle's
// generated .sql migration files (imported by src/db/migrations/migrations.js) as
// strings so they bundle with drizzle-orm/expo-sqlite's useMigrations — without it,
// Metro feeds the .sql to Babel as JS and fails with "Missing semicolon".

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
