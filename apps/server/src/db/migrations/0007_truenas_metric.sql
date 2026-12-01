CREATE TABLE `truenas_metric` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` integer NOT NULL,
	`cpu` real,
	`memory_used` integer,
	`memory_total` integer,
	`temperature` real
);
--> statement-breakpoint
CREATE INDEX `truenas_metric_at_idx` ON `truenas_metric` (`at`);