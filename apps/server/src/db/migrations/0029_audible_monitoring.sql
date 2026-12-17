ALTER TABLE `audible_book` ADD `monitored` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `audible_follow` ADD `monitored` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `audible_follow` ADD `monitor_new` integer DEFAULT true NOT NULL;