-- src/db/migrations/0020_update_found.sql
-- Adds the two app_settings columns that remember the newer release the update check found and its download link, so a relaunch inside the 24 h check window still shows the Home banner (F-92 follow-up).
-- Additive only: both columns are nullable text, so existing rows read as "nothing found" until the next check.
ALTER TABLE `app_settings` ADD `update_available_version` text;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `update_available_url` text;