-- src/db/migrations/0015_drop_orphan_piggy_templates.sql
-- One-time data repair for F-85: deletes the recurring templates of piggies that were deleted before deletePiggyBank started removing them.
-- Those leftover templates still showed in Manage Recurrings, and tapping one opened a blank edit screen for a piggy that no longer exists.
-- Data-only and idempotent: it never touches schema, entries or a template whose piggy still exists (a redeemed piggy keeps its template), and a second run matches nothing.
-- No entry points at these templates: deletePiggyBank always removed every piggy-scoped row, pendings included.
DELETE FROM recurring_templates
WHERE piggy_bank_id IS NOT NULL
  AND piggy_bank_id NOT IN (SELECT id FROM piggy_banks);
