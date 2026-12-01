CREATE TABLE `notification_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`created_at` integer NOT NULL,
	`event` text NOT NULL,
	`dedup_key` text,
	`title` text NOT NULL,
	`status` text NOT NULL,
	`error` text,
	`http_status` integer
);
--> statement-breakpoint
CREATE INDEX `notification_log_created_idx` ON `notification_log` (`created_at`);--> statement-breakpoint
CREATE INDEX `notification_log_dedup_idx` ON `notification_log` (`dedup_key`,`created_at`);