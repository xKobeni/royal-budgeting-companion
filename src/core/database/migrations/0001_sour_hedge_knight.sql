ALTER TABLE `categories` ADD COLUMN `expense_classification` text
	CONSTRAINT "categories_expense_classification_check"
	CHECK (`expense_classification` IS NULL OR `expense_classification` IN ('needs', 'wants', 'other'));
--> statement-breakpoint
UPDATE `categories` SET `expense_classification` = 'needs'
WHERE `kind` = 'expense' AND (
  `id` IN ('expense_food', 'expense_transport', 'expense_school', 'expense_household', 'expense_health')
  OR lower(`name`) LIKE '%food%'
  OR lower(`name`) LIKE '%transport%'
  OR lower(`name`) LIKE '%school%'
  OR lower(`name`) LIKE '%household%'
  OR lower(`name`) LIKE '%health%'
);--> statement-breakpoint
UPDATE `categories` SET `expense_classification` = 'wants'
WHERE `kind` = 'expense' AND (
  `id` IN ('expense_mobile', 'expense_shopping')
  OR lower(`name`) LIKE '%mobile%'
  OR lower(`name`) LIKE '%shopping%'
  OR lower(`name`) LIKE '%personal%'
);--> statement-breakpoint
UPDATE `categories` SET `expense_classification` = 'other'
WHERE `kind` = 'expense' AND `expense_classification` IS NULL;