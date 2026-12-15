ALTER TABLE `installments` ADD `unpaid_confirmed_at` text;--> statement-breakpoint
ALTER TABLE `review_cards` ADD `shown_on` text;--> statement-breakpoint
ALTER TABLE `review_cards` ADD `closed_at` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `auto_classified` integer DEFAULT false NOT NULL;