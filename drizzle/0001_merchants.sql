CREATE TABLE `merchant_aliases` (
	`alias` text PRIMARY KEY NOT NULL,
	`canonical_id` text NOT NULL,
	FOREIGN KEY (`canonical_id`) REFERENCES `merchants`(`canonical_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `alias_canonical` ON `merchant_aliases` (`canonical_id`);--> statement-breakpoint
CREATE TABLE `merchants` (
	`canonical_id` text PRIMARY KEY NOT NULL,
	`name_ar` text,
	`name_en` text,
	`category` text,
	`source` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `transactions` ADD `merchant_branch` text;