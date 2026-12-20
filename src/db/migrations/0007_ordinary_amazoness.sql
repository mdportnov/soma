ALTER TABLE `diagnosis` ADD `kind` text DEFAULT 'condition' NOT NULL;--> statement-breakpoint
ALTER TABLE `diagnosis` ADD `catalog_id` text;