// drizzle.config.ts
// Drizzle Kit config — generates SQLite migrations from src/db/schema.ts into
// src/db/migrations/ using the expo driver (bundled into the app at build time
// and applied at runtime via useMigrations). Run: npx drizzle-kit generate.

import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  driver: 'expo',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
});
