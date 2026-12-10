CREATE TABLE `recurring_templates` (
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
	CONSTRAINT "template_amount_positive" CHECK("recurring_templates"."default_amount_paise" > 0),
	CONSTRAINT "template_scheduled_day" CHECK("recurring_templates"."scheduled_day" BETWEEN 1 AND 28)
);
--> statement-breakpoint
CREATE INDEX `idx_template_active_day` ON `recurring_templates` (`is_active`,`scheduled_day`);