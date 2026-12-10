// src/db/sqlModules.d.ts
// Types the .sql files that babel-plugin-inline-import inlines as plain strings (see babel.config.js).
// migrations.js imports them untyped; this lets TypeScript code reuse a frozen migration's SQL instead of keeping a second copy.
declare module '*.sql' {
  const content: string;
  export default content;
}
