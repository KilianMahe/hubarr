CREATE TABLE `gpu_metric` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` integer NOT NULL,
	`gpu` text NOT NULL,
	`utilization` real,
	`encoder` real,
	`decoder` real,
	`video` real,
	`memory_used` integer,
	`temperature` real,
	`power` real
);
--> statement-breakpoint
CREATE INDEX `gpu_metric_at_idx` ON `gpu_metric` (`at`);--> statement-breakpoint
CREATE TABLE `gpu_metric_hourly` (
	`gpu` text NOT NULL,
	`hour` integer NOT NULL,
	`samples` integer NOT NULL,
	`utilization` real,
	`encoder` real,
	`decoder` real,
	`video` real,
	`memory_used` integer,
	`temperature` real,
	`power` real,
	PRIMARY KEY(`gpu`, `hour`)
);
