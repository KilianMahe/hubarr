CREATE TABLE `storage_sample` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` integer NOT NULL,
	`volume` text NOT NULL,
	`name` text NOT NULL,
	`source` text NOT NULL,
	`used` integer NOT NULL,
	`total` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `storage_sample_volume_at_idx` ON `storage_sample` (`volume`,`at`);