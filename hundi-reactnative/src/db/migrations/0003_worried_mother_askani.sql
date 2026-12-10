CREATE TABLE `piggy_banks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`goal_amount_paise` integer NOT NULL,
	`monthly_amount_paise` integer,
	`trigger_type` text NOT NULL,
	`trigger_day` integer,
	`action_required` integer DEFAULT false NOT NULL,
	`pending_action_count` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text NOT NULL,
	`completed_at` text,
	CONSTRAINT "piggy_goal_positive" CHECK("piggy_banks"."goal_amount_paise" > 0),
	CONSTRAINT "piggy_monthly_positive" CHECK("piggy_banks"."monthly_amount_paise" IS NULL OR "piggy_banks"."monthly_amount_paise" > 0),
	CONSTRAINT "piggy_trigger_day" CHECK("piggy_banks"."trigger_day" IS NULL OR ("piggy_banks"."trigger_day" BETWEEN 1 AND 31)),
	CONSTRAINT "piggy_pending_nonneg" CHECK("piggy_banks"."pending_action_count" >= 0)
);
--> statement-breakpoint
CREATE INDEX `idx_piggy_status` ON `piggy_banks` (`status`);