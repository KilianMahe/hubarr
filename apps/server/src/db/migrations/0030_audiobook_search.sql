CREATE TABLE `audiobook_search` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asin` text NOT NULL,
	`market` text NOT NULL,
	`attempts` integer DEFAULT 1 NOT NULL,
	`reason` text NOT NULL,
	`first_attempt_at` integer NOT NULL,
	`last_attempt_at` integer NOT NULL,
	`next_attempt_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `audiobook_search_book_uq` ON `audiobook_search` (`asin`,`market`);