CREATE TABLE `service_sample` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` integer NOT NULL,
	`target` text NOT NULL,
	`ok` integer NOT NULL,
	`latency_ms` integer
);
--> statement-breakpoint
CREATE INDEX `service_sample_target_at_idx` ON `service_sample` (`target`,`at`);--> statement-breakpoint
CREATE TABLE `service_sample_hourly` (
	`target` text NOT NULL,
	`hour` integer NOT NULL,
	`samples` integer NOT NULL,
	`ok_count` integer NOT NULL,
	`latency_sum` integer NOT NULL,
	`latency_count` integer NOT NULL,
	PRIMARY KEY(`target`, `hour`)
);
--> statement-breakpoint
CREATE INDEX `service_sample_hourly_hour_idx` ON `service_sample_hourly` (`hour`);