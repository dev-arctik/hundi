CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`taxonomy` text NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`is_seed` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_categories_taxonomy_name` ON `categories` (`taxonomy`,`name`);--> statement-breakpoint
CREATE INDEX `idx_categories_taxonomy` ON `categories` (`taxonomy`);