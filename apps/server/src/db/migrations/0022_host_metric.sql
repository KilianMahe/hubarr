CREATE TABLE `host_metric` (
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
	`hubarr_cpu` real,
	`hubarr_memory` integer
);
--> statement-breakpoint
CREATE INDEX `host_metric_at_idx` ON `host_metric` (`at`);--> statement-breakpoint
CREATE TABLE `host_metric_hourly` (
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
	`hubarr_cpu` real,
	`hubarr_memory` integer
);
