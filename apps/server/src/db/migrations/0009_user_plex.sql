ALTER TABLE `user` ADD `plex_id` text;--> statement-breakpoint
ALTER TABLE `user` ADD `plex_username` text;--> statement-breakpoint
ALTER TABLE `user` ADD `plex_thumb` text;--> statement-breakpoint
CREATE UNIQUE INDEX `user_plex_id_uq` ON `user` (`plex_id`);