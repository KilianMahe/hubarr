CREATE TABLE `anime_mapping` (
	`anilist_id` integer PRIMARY KEY NOT NULL,
	`tvdb_id` integer NOT NULL,
	`title` text NOT NULL,
	`tvdb_title` text NOT NULL,
	`tvdb_year` integer,
	`season` text,
	`year` integer,
	`created_at` integer NOT NULL
);
