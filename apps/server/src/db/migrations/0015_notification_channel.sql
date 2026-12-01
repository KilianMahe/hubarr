CREATE TABLE `notification_channel` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`name` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`config` text NOT NULL,
	`events` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
DROP INDEX `notification_log_dedup_idx`;--> statement-breakpoint
ALTER TABLE `notification_log` ADD `channel_id` integer;--> statement-breakpoint
ALTER TABLE `notification_log` ADD `channel_name` text;--> statement-breakpoint
ALTER TABLE `notification_log` ADD `channel_type` text;--> statement-breakpoint
CREATE INDEX `notification_log_dedup_idx` ON `notification_log` (`channel_id`,`dedup_key`,`created_at`);