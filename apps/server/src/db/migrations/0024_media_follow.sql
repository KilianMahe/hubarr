CREATE TABLE `media_follow` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`kind` text NOT NULL,
	`source` text NOT NULL,
	`slug` text,
	`item_id` integer NOT NULL,
	`title` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_follow_uq` ON `media_follow` (`user_id`,`kind`,`source`,`item_id`);--> statement-breakpoint
CREATE INDEX `media_follow_source_idx` ON `media_follow` (`source`,`kind`,`item_id`);--> statement-breakpoint
ALTER TABLE `notification_channel` ADD `import_sources` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `push_subscription` ADD `import_sources` text DEFAULT '[]' NOT NULL;