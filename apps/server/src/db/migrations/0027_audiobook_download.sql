CREATE TABLE `audiobook_download` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asin` text NOT NULL,
	`market` text NOT NULL,
	`user_id` integer,
	`guid` text NOT NULL,
	`release` text NOT NULL,
	`indexer_id` integer,
	`indexer` text NOT NULL,
	`protocol` text NOT NULL,
	`size` integer DEFAULT 0 NOT NULL,
	`client` text NOT NULL,
	`category` text DEFAULT '' NOT NULL,
	`download_id` text,
	`state` text NOT NULL,
	`error` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audiobook_download_book_idx` ON `audiobook_download` (`asin`,`market`);--> statement-breakpoint
CREATE INDEX `audiobook_download_state_idx` ON `audiobook_download` (`state`);