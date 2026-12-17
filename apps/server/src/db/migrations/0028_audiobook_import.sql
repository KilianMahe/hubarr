ALTER TABLE `audiobook_download` ADD `bookorbit_book_id` integer;--> statement-breakpoint
ALTER TABLE `audiobook_download` ADD `imported_files` integer;--> statement-breakpoint
ALTER TABLE `audiobook_download` ADD `import_error` text;