PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_profile` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`age` integer,
	`work_profile` text,
	`how_heard` text,
	`currency_code` text DEFAULT 'INR' NOT NULL,
	`monthly_expected_income` integer DEFAULT 0 NOT NULL,
	`salary_day` integer,
	`onboarding_completed` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "profile_singleton" CHECK("__new_profile"."id" = 1),
	CONSTRAINT "profile_salary_day" CHECK("__new_profile"."salary_day" IS NULL OR ("__new_profile"."salary_day" BETWEEN 1 AND 31))
);
--> statement-breakpoint
INSERT INTO `__new_profile`("id", "name", "age", "work_profile", "how_heard", "currency_code", "monthly_expected_income", "salary_day", "onboarding_completed", "created_at", "updated_at") SELECT "id", "name", "age", "work_profile", "how_heard", "currency_code", "monthly_expected_income", "salary_day", "onboarding_completed", "created_at", "updated_at" FROM `profile`;--> statement-breakpoint
DROP TABLE `profile`;--> statement-breakpoint
ALTER TABLE `__new_profile` RENAME TO `profile`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_recurring_templates` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`bucket_type` text NOT NULL,
	`piggy_bank_id` integer,
	`default_amount_paise` integer NOT NULL,
	`description` text NOT NULL,
	`scheduled_day` integer NOT NULL,
	`investment_type` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "template_amount_positive" CHECK("__new_recurring_templates"."default_amount_paise" > 0),
	CONSTRAINT "template_scheduled_day" CHECK("__new_recurring_templates"."scheduled_day" BETWEEN 1 AND 31)
);
--> statement-breakpoint
INSERT INTO `__new_recurring_templates`("id", "bucket_type", "piggy_bank_id", "default_amount_paise", "description", "scheduled_day", "investment_type", "is_active", "created_at", "updated_at") SELECT "id", "bucket_type", "piggy_bank_id", "default_amount_paise", "description", "scheduled_day", "investment_type", "is_active", "created_at", "updated_at" FROM `recurring_templates`;--> statement-breakpoint
DROP TABLE `recurring_templates`;--> statement-breakpoint
ALTER TABLE `__new_recurring_templates` RENAME TO `recurring_templates`;--> statement-breakpoint
CREATE INDEX `idx_template_active_day` ON `recurring_templates` (`is_active`,`scheduled_day`);