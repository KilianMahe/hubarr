CREATE TABLE `oidc_request` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`issuer` text NOT NULL,
	`subject` text NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`email_verified` integer DEFAULT false NOT NULL,
	`username` text,
	`created_at` integer NOT NULL,
	`last_attempt_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `oidc_request_subject_uq` ON `oidc_request` (`issuer`,`subject`);--> statement-breakpoint
ALTER TABLE `user` ADD `oidc_issuer` text;--> statement-breakpoint
ALTER TABLE `user` ADD `oidc_subject` text;--> statement-breakpoint
CREATE UNIQUE INDEX `user_oidc_uq` ON `user` (`oidc_issuer`,`oidc_subject`);