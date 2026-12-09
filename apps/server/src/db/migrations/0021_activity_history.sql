CREATE TABLE `activity_history` (
	`source` text NOT NULL,
	`record_id` text NOT NULL,
	`at` integer NOT NULL,
	`media_key` text,
	`data` text NOT NULL,
	PRIMARY KEY(`source`, `record_id`)
);
--> statement-breakpoint
CREATE INDEX `activity_history_at_idx` ON `activity_history` (`source`,`at`);--> statement-breakpoint
CREATE INDEX `activity_history_media_idx` ON `activity_history` (`source`,`media_key`);--> statement-breakpoint
CREATE TABLE `activity_history_sync` (
	`source` text PRIMARY KEY NOT NULL,
	`identity` text NOT NULL,
	`cursor_at` integer,
	`last_full_at` integer,
	`truncated` integer DEFAULT false NOT NULL,
	`last_run_at` integer,
	`failed` integer DEFAULT false NOT NULL
);
