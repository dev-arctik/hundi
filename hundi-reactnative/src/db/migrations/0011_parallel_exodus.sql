CREATE TABLE `notifications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`dedup_key` text NOT NULL,
	`route` text,
	`piggy_bank_id` integer,
	`fired_at` text NOT NULL,
	`read_at` text,
	`dismissed_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_notifications_dedup` ON `notifications` (`dedup_key`);--> statement-breakpoint
CREATE INDEX `idx_notifications_fired` ON `notifications` (`fired_at`);