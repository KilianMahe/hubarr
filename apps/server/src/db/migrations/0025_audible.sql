CREATE TABLE `audible_book` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`follow_id` integer NOT NULL,
	`asin` text NOT NULL,
	`title` text NOT NULL,
	`subtitle` text,
	`sequence` text,
	`release_date` text,
	`image` text,
	`authors` text DEFAULT '' NOT NULL,
	`released_notified` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`follow_id`) REFERENCES `audible_follow`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `audible_book_uq` ON `audible_book` (`follow_id`,`asin`);--> statement-breakpoint
CREATE TABLE `audible_follow` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`kind` text NOT NULL,
	`asin` text NOT NULL,
	`market` text NOT NULL,
	`title` text NOT NULL,
	`authors` text DEFAULT '' NOT NULL,
	`image` text,
	`last_checked_at` integer,
	`last_error` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `audible_follow_uq` ON `audible_follow` (`user_id`,`kind`,`asin`,`market`);--> statement-breakpoint
CREATE INDEX `audible_follow_item_idx` ON `audible_follow` (`kind`,`asin`,`market`);