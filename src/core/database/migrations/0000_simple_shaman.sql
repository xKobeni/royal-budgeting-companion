CREATE TABLE `app_metadata` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `budgets` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`category_id` text,
	`period` text NOT NULL,
	`limit_centavos` integer NOT NULL,
	`starts_on` text NOT NULL,
	`ends_on` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `user_profiles`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "budgets_period_check" CHECK("budgets"."period" IN ('daily', 'weekly', 'monthly')),
	CONSTRAINT "budgets_limit_check" CHECK("budgets"."limit_centavos" > 0 AND "budgets"."limit_centavos" <= 99999999999)
);
--> statement-breakpoint
CREATE INDEX `budgets_profile_period_idx` ON `budgets` (`profile_id`,`period`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`tone` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `user_profiles`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "categories_kind_check" CHECK("categories"."kind" IN ('income', 'expense'))
);
--> statement-breakpoint
CREATE INDEX `categories_profile_kind_idx` ON `categories` (`profile_id`,`kind`);--> statement-breakpoint
CREATE UNIQUE INDEX `categories_profile_name_kind_idx` ON `categories` (`profile_id`,`kind`,`name`);--> statement-breakpoint
CREATE TABLE `savings_goals` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`name` text NOT NULL,
	`target_centavos` integer NOT NULL,
	`target_date` text,
	`icon` text DEFAULT 'piggy-bank' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `user_profiles`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "savings_goals_target_check" CHECK("savings_goals"."target_centavos" > 0 AND "savings_goals"."target_centavos" <= 99999999999),
	CONSTRAINT "savings_goals_status_check" CHECK("savings_goals"."status" IN ('active', 'completed', 'archived'))
);
--> statement-breakpoint
CREATE INDEX `savings_goals_profile_status_idx` ON `savings_goals` (`profile_id`,`status`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`category_id` text,
	`goal_id` text,
	`kind` text NOT NULL,
	`amount_centavos` integer NOT NULL,
	`occurred_on` text NOT NULL,
	`note` text,
	`source_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `user_profiles`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`goal_id`) REFERENCES `savings_goals`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "transactions_kind_check" CHECK("transactions"."kind" IN ('opening', 'income', 'expense', 'contribution', 'withdrawal')),
	CONSTRAINT "transactions_amount_check" CHECK("transactions"."amount_centavos" > 0 AND "transactions"."amount_centavos" <= 99999999999),
	CONSTRAINT "transactions_relationship_check" CHECK((
        ("transactions"."kind" IN ('income', 'expense') AND "transactions"."category_id" IS NOT NULL AND "transactions"."goal_id" IS NULL)
        OR ("transactions"."kind" IN ('contribution', 'withdrawal') AND "transactions"."category_id" IS NULL AND "transactions"."goal_id" IS NOT NULL)
        OR ("transactions"."kind" = 'opening' AND "transactions"."category_id" IS NULL AND "transactions"."goal_id" IS NULL)
      )),
	CONSTRAINT "transactions_date_format_check" CHECK(length("transactions"."occurred_on") = 10),
	CONSTRAINT "transactions_note_length_check" CHECK("transactions"."note" IS NULL OR length("transactions"."note") <= 100)
);
--> statement-breakpoint
CREATE INDEX `transactions_profile_date_idx` ON `transactions` (`profile_id`,`occurred_on`);--> statement-breakpoint
CREATE INDEX `transactions_profile_kind_date_idx` ON `transactions` (`profile_id`,`kind`,`occurred_on`);--> statement-breakpoint
CREATE INDEX `transactions_category_idx` ON `transactions` (`category_id`);--> statement-breakpoint
CREATE INDEX `transactions_goal_idx` ON `transactions` (`goal_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_source_id_unique_idx` ON `transactions` (`source_id`);--> statement-breakpoint
CREATE TABLE `user_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	`preferred_name` text,
	`currency` text DEFAULT 'PHP' NOT NULL,
	`preferred_period` text DEFAULT 'monthly' NOT NULL,
	`appearance` text DEFAULT 'system' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "user_profiles_role_check" CHECK("user_profiles"."role" IN ('student', 'teacher', 'schoolStaff')),
	CONSTRAINT "user_profiles_period_check" CHECK("user_profiles"."preferred_period" IN ('daily', 'weekly', 'monthly')),
	CONSTRAINT "user_profiles_appearance_check" CHECK("user_profiles"."appearance" IN ('system', 'light', 'dark'))
);
