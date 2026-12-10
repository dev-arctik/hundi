-- src/db/migrations/0017_update_check.sql
-- Adds the two app_settings columns behind the in-app update check: when GitHub was last asked for the latest release, and which version's Home banner the user dismissed.
-- Additive only: both columns are nullable text, so existing rows read as "never checked" and "nothing dismissed".
ALTER TABLE `app_settings` ADD `update_last_checked_at` text;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `update_dismissed_version` text;