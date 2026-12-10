-- src/db/migrations/0016_notification_prompt_asked.sql
-- Adds app_settings.notification_prompt_asked for F-84: the record that Hundi has already shown the OS notification prompt once.
-- Android 13+ reports a never-asked permission as 'denied', so the OS status alone can't tell first launch from a refusal.
-- Additive only: existing rows get 0, so an install that denied before this update still gets the one Home prompt.
ALTER TABLE `app_settings` ADD `notification_prompt_asked` integer DEFAULT false NOT NULL;