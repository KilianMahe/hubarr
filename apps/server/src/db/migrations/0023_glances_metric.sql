CREATE TABLE `glances_metric` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` integer NOT NULL,
	`cpu` real,
	`load` real,
	`memory_used` integer,
	`memory_total` integer,
	`swap_used` integer,
	`temperature` real,
	`net_in` real,
	`net_out` real,
	`containers_cpu` real,
	`containers_memory` integer
);
--> statement-breakpoint
CREATE INDEX `glances_metric_at_idx` ON `glances_metric` (`at`);--> statement-breakpoint
CREATE TABLE `glances_metric_hourly` (
	`hour` integer PRIMARY KEY NOT NULL,
	`samples` integer NOT NULL,
	`cpu` real,
	`load` real,
	`memory_used` integer,
	`memory_total` integer,
	`swap_used` integer,
	`temperature` real,
	`net_in` real,
	`net_out` real,
	`containers_cpu` real,
	`containers_memory` integer
);
