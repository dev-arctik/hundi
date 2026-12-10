-- src/db/migrations/0018_salary_flag.sql
-- Adds recurring_templates.is_salary for F-89: the one income template that is the user's salary and drives the salary-day reminders.
-- Additive only: every existing row gets 0, and 0019 then flags at most one template where the match is unambiguous.
ALTER TABLE `recurring_templates` ADD `is_salary` integer DEFAULT false NOT NULL;