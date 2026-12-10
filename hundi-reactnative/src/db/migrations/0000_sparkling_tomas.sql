CREATE TABLE `app_settings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`expenses_pct` integer NOT NULL,
	`investments_pct` integer NOT NULL,
	`savings_pct` integer NOT NULL,
	`quiet_hours_start` text,
	`quiet_hours_end` text,
	`notify_salary_reminders` integer DEFAULT true NOT NULL,
	`notify_recurring_reminders` integer DEFAULT true NOT NULL,
	`notify_piggy_reminders` integer DEFAULT true NOT NULL,
	`notify_budget_alerts` integer DEFAULT true NOT NULL,
	`notify_cycle_nudges` integer DEFAULT true NOT NULL,
	`notify_app_updates` integer DEFAULT true NOT NULL,
	`expense_alert_threshold_paise` integer DEFAULT 500000 NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "settings_singleton" CHECK("app_settings"."id" = 1),
	CONSTRAINT "settings_pct_sum" CHECK("app_settings"."expenses_pct" + "app_settings"."investments_pct" + "app_settings"."savings_pct" = 100),
	CONSTRAINT "settings_pct_nonneg" CHECK("app_settings"."expenses_pct" >= 0 AND "app_settings"."investments_pct" >= 0 AND "app_settings"."savings_pct" >= 0),
	CONSTRAINT "settings_threshold_nonneg" CHECK("app_settings"."expense_alert_threshold_paise" >= 0)
);
--> statement-breakpoint
CREATE TABLE `bucket_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`bucket_type` text NOT NULL,
	`kind` text NOT NULL,
	`piggy_bank_id` integer,
	`amount_paise` integer NOT NULL,
	`date` text NOT NULL,
	`description` text,
	`transaction_group_id` text,
	`transfer_id` text,
	`status` text DEFAULT 'confirmed' NOT NULL,
	`is_recurring` integer DEFAULT false NOT NULL,
	`recurring_template_id` integer,
	`income_source_type` text,
	`expense_category` text,
	`payment_method` text,
	`investment_type` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "entry_amount_nonzero" CHECK("bucket_entries"."amount_paise" != 0),
	CONSTRAINT "entry_income_positive_allocation" CHECK("bucket_entries"."bucket_type" != 'income' OR ("bucket_entries"."kind" = 'allocation' AND "bucket_entries"."amount_paise" > 0)),
	CONSTRAINT "entry_transfer_has_id" CHECK("bucket_entries"."kind" != 'transfer' OR "bucket_entries"."transfer_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX `idx_entries_bucket_date` ON `bucket_entries` (`bucket_type`,`date`);--> statement-breakpoint
CREATE INDEX `idx_entries_bucket_status` ON `bucket_entries` (`bucket_type`,`status`);--> statement-breakpoint
CREATE INDEX `idx_entries_transaction_group` ON `bucket_entries` (`transaction_group_id`);--> statement-breakpoint
CREATE INDEX `idx_entries_transfer` ON `bucket_entries` (`transfer_id`);--> statement-breakpoint
CREATE INDEX `idx_entries_piggy` ON `bucket_entries` (`piggy_bank_id`);--> statement-breakpoint
CREATE INDEX `idx_entries_template` ON `bucket_entries` (`recurring_template_id`);--> statement-breakpoint
CREATE TABLE `profile` (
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
	CONSTRAINT "profile_singleton" CHECK("profile"."id" = 1),
	CONSTRAINT "profile_salary_day" CHECK("profile"."salary_day" IS NULL OR ("profile"."salary_day" BETWEEN 1 AND 28))
);
