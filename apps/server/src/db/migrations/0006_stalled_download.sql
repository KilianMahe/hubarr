CREATE TABLE `stalled_download` (
	`key` text PRIMARY KEY NOT NULL,
	`first_seen` integer NOT NULL,
	`last_seen` integer NOT NULL,
	`notified` integer DEFAULT false NOT NULL,
	`ignored` integer DEFAULT false NOT NULL,
	`auto_done` integer DEFAULT false NOT NULL
);
