import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const userProfiles = sqliteTable(
  "user_profiles",
  {
    id: text("id").primaryKey(),
    role: text("role").notNull(),
    preferredName: text("preferred_name"),
    currency: text("currency").notNull().default("PHP"),
    preferredPeriod: text("preferred_period").notNull().default("monthly"),
    appearance: text("appearance").notNull().default("system"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    check("user_profiles_role_check", sql`${table.role} IN ('student', 'teacher', 'schoolStaff')`),
    check(
      "user_profiles_period_check",
      sql`${table.preferredPeriod} IN ('daily', 'weekly', 'monthly')`
    ),
    check(
      "user_profiles_appearance_check",
      sql`${table.appearance} IN ('system', 'light', 'dark')`
    ),
  ]
);

export const categories = sqliteTable(
  "categories",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => userProfiles.id, { onDelete: "restrict" }),
    kind: text("kind").notNull(),
    name: text("name").notNull(),
    icon: text("icon").notNull(),
    tone: text("tone").notNull(),
    expenseClassification: text("expense_classification"),
    sortOrder: integer("sort_order").notNull().default(0),
    archivedAt: text("archived_at"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    check("categories_kind_check", sql`${table.kind} IN ('income', 'expense')`),
    check(
      "categories_expense_classification_check",
      sql`${table.expenseClassification} IS NULL OR ${table.expenseClassification} IN ('needs', 'wants', 'other')`
    ),
    index("categories_profile_kind_idx").on(table.profileId, table.kind),
    uniqueIndex("categories_profile_name_kind_idx").on(table.profileId, table.kind, table.name),
  ]
);

export const savingsGoals = sqliteTable(
  "savings_goals",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => userProfiles.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    targetCentavos: integer("target_centavos").notNull(),
    targetDate: text("target_date"),
    icon: text("icon").notNull().default("piggy-bank"),
    status: text("status").notNull().default("active"),
    hiddenAt: text("hidden_at"),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    check(
      "savings_goals_target_check",
      sql`${table.targetCentavos} > 0 AND ${table.targetCentavos} <= 99999999999`
    ),
    check("savings_goals_status_check", sql`${table.status} IN ('active', 'completed', 'archived')`),
    index("savings_goals_profile_status_idx").on(table.profileId, table.status),
  ]
);

export const transactions = sqliteTable(
  "transactions",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => userProfiles.id, { onDelete: "restrict" }),
    categoryId: text("category_id").references(() => categories.id, { onDelete: "restrict" }),
    goalId: text("goal_id").references(() => savingsGoals.id, { onDelete: "restrict" }),
    kind: text("kind").notNull(),
    amountCentavos: integer("amount_centavos").notNull(),
    occurredOn: text("occurred_on").notNull(),
    note: text("note"),
    sourceId: text("source_id"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    check(
      "transactions_kind_check",
      sql`${table.kind} IN ('opening', 'income', 'expense', 'contribution', 'withdrawal')`
    ),
    check(
      "transactions_amount_check",
      sql`${table.amountCentavos} > 0 AND ${table.amountCentavos} <= 99999999999`
    ),
    check(
      "transactions_relationship_check",
      sql`(
        (${table.kind} IN ('income', 'expense') AND ${table.categoryId} IS NOT NULL AND ${table.goalId} IS NULL)
        OR (${table.kind} IN ('contribution', 'withdrawal') AND ${table.categoryId} IS NULL AND ${table.goalId} IS NOT NULL)
        OR (${table.kind} = 'opening' AND ${table.categoryId} IS NULL AND ${table.goalId} IS NULL)
      )`
    ),
    check("transactions_date_format_check", sql`length(${table.occurredOn}) = 10`),
    check(
      "transactions_note_length_check",
      sql`${table.note} IS NULL OR length(${table.note}) <= 100`
    ),
    index("transactions_profile_date_idx").on(table.profileId, table.occurredOn),
    index("transactions_profile_kind_date_idx").on(table.profileId, table.kind, table.occurredOn),
    index("transactions_category_idx").on(table.categoryId),
    index("transactions_goal_idx").on(table.goalId),
    uniqueIndex("transactions_source_id_unique_idx").on(table.sourceId),
  ]
);

export const budgets = sqliteTable(
  "budgets",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => userProfiles.id, { onDelete: "restrict" }),
    categoryId: text("category_id").references(() => categories.id, { onDelete: "restrict" }),
    period: text("period").notNull(),
    limitCentavos: integer("limit_centavos").notNull(),
    startsOn: text("starts_on").notNull(),
    endsOn: text("ends_on"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    check("budgets_period_check", sql`${table.period} IN ('daily', 'weekly', 'monthly')`),
    check(
      "budgets_limit_check",
      sql`${table.limitCentavos} > 0 AND ${table.limitCentavos} <= 99999999999`
    ),
    index("budgets_profile_period_idx").on(table.profileId, table.period),
  ]
);

export const appMetadata = sqliteTable("app_metadata", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const schema = {
  userProfiles,
  categories,
  savingsGoals,
  transactions,
  budgets,
  appMetadata,
};
