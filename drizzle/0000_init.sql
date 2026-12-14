CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`bank` text NOT NULL,
	`kind` text NOT NULL,
	`last4` text,
	`network` text,
	`nickname` text,
	`opening_balance_h` integer,
	`opening_balance_at` text,
	`last_balance_h` integer,
	`last_balance_at` text,
	`credit_limit_h` integer,
	`due_day` integer,
	`min_due_h` integer,
	`archived` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_bank_last4` ON `accounts` (`bank`,`last4`);--> statement-breakpoint
CREATE TABLE `bnpl_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`plan_type` text NOT NULL,
	`merchant_name` text,
	`category` text,
	`total_h` integer NOT NULL,
	`count` integer NOT NULL,
	`installment_h` integer NOT NULL,
	`first_due` text NOT NULL,
	`interval_days` integer DEFAULT 30 NOT NULL,
	`status` text NOT NULL,
	`closed_reason` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `category_rules` (
	`merchant_key` text PRIMARY KEY NOT NULL,
	`category` text NOT NULL,
	`source` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `installments` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`seq` integer NOT NULL,
	`due_date` text NOT NULL,
	`amount_h` integer NOT NULL,
	`status` text NOT NULL,
	`paid_at` text,
	`transaction_id` text,
	FOREIGN KEY (`plan_id`) REFERENCES `bnpl_plans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `inst_plan` ON `installments` (`plan_id`);--> statement-breakpoint
CREATE INDEX `inst_due` ON `installments` (`due_date`);--> statement-breakpoint
CREATE TABLE `raw_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`sender` text,
	`package` text,
	`body` text NOT NULL,
	`body_hash` text NOT NULL,
	`received_at` text NOT NULL,
	`status` text NOT NULL,
	`parser` text,
	`error` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `raw_hash` ON `raw_messages` (`body_hash`);--> statement-breakpoint
CREATE INDEX `raw_status` ON `raw_messages` (`status`);--> statement-breakpoint
CREATE TABLE `remittances` (
	`transaction_id` text PRIMARY KEY NOT NULL,
	`egp_h` integer,
	`rate` real,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `review_cards` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`ref_id` text,
	`payload` text,
	`status` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `review_status` ON `review_cards` (`status`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`merchant_key` text NOT NULL,
	`amount_h` integer NOT NULL,
	`cadence` text NOT NULL,
	`next_date` text NOT NULL,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sub_merchant` ON `subscriptions` (`merchant_key`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text,
	`amount_h` integer NOT NULL,
	`currency` text DEFAULT 'SAR' NOT NULL,
	`amount_sar_h` integer NOT NULL,
	`direction` text NOT NULL,
	`kind` text NOT NULL,
	`merchant_key` text,
	`merchant_raw` text,
	`merchant_name` text,
	`category` text NOT NULL,
	`occurred_at` text NOT NULL,
	`note` text,
	`source` text NOT NULL,
	`raw_message_id` text,
	`installment_id` text,
	`balance_after_h` integer,
	`split_parent_id` text,
	`needs_review` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`raw_message_id`) REFERENCES `raw_messages`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `tx_occurred` ON `transactions` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `tx_account` ON `transactions` (`account_id`);--> statement-breakpoint
CREATE INDEX `tx_merchant` ON `transactions` (`merchant_key`);