import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { eq } from "drizzle-orm";

import { drizzle } from "drizzle-orm/expo-sqlite/driver";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";

import { initializeLocalProfile } from "../initialize.ts";
import { budgets, schema, savingsGoals, transactions, userProfiles } from "../schema.ts";
import {
  archiveSavingsGoal,
  archiveFinancialCategory,
  createFinancialCategory,
  createSavingsGoal,
  createFinancialTransaction,
  deleteSavingsGoal,
  deleteFinancialTransaction,
  getDashboardSnapshot,
  getAnalyticsSnapshot,
  getLedgerSummary,
  listBudgetUsage,
  listCategories,
  listFinancialTransactions,
  listSavingsGoals,
  hideSavingsGoal,
  removeBudgetDefinition,
  restoreFinancialCategory,
  restoreSavingsGoal,
  saveBudgetDefinition,
  updateFinancialCategory,
  updateFinancialTransaction,
  updateSavingsGoal,
} from "../../financial/repository.ts";
import {
  createDefaultUserPreferences,
  INITIAL_BALANCE_SOURCE_ID,
} from "../../../storage/userPreferences.ts";
import { getLocalDateString } from "../../financial/ledger.ts";

const databaseDirectory = dirname(fileURLToPath(import.meta.url));
const migrationDirectory = join(databaseDirectory, "..", "migrations");
const journal = JSON.parse(readFileSync(join(migrationDirectory, "meta", "_journal.json"), "utf8"));
const migrationScripts = Object.fromEntries(
  journal.entries.map((entry) => [
    `m${entry.idx.toString().padStart(4, "0")}`,
    readFileSync(join(migrationDirectory, `${entry.tag}.sql`), "utf8"),
  ])
);
const migrationConfig = {
  journal,
  migrations: migrationScripts,
};

class ExpoStatementAdapter {
  constructor(statement) {
    this.statement = statement;
  }

  executeSync(params = []) {
    if (this.statement.columns().length > 0) {
      const rows = this.statement.all(...params);
      return {
        changes: 0,
        lastInsertRowId: 0,
        getAllSync: () => rows,
        getFirstSync: () => rows[0] ?? null,
      };
    }
    const result = this.statement.run(...params);
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
      getAllSync: () => [],
      getFirstSync: () => null,
    };
  }

  executeForRawResultSync(params = []) {
    this.statement.setReturnArrays(true);
    let rows;
    try {
      rows = this.statement.all(...params);
    } finally {
      this.statement.setReturnArrays(false);
    }
    return {
      getAllSync: () => rows,
      getFirstSync: () => rows[0] ?? null,
    };
  }
}

class ExpoDatabaseAdapter {
  constructor(database) {
    this.database = database;
  }

  prepareSync(sql) {
    return new ExpoStatementAdapter(this.database.prepare(sql));
  }
}

function createTestDatabase(t, name = "financial.sqlite") {
  const directory = mkdtempSync(join(tmpdir(), "rbc-ledger-test-"));
  const database = new DatabaseSync(join(directory, name));
  database.exec("PRAGMA foreign_keys = ON");
  const db = drizzle(new ExpoDatabaseAdapter(database), { schema });
  let closed = false;
  const closeDatabase = () => {
    if (!closed) {
      database.close();
      closed = true;
    }
  };
  t.after(() => {
    closeDatabase();
    rmSync(directory, { recursive: true, force: true });
  });
  return { db, database, directory, closeDatabase };
}

async function applyMigrations(db) {
  await migrate(db, migrationConfig);
}

function onboardedPreferences(startingBalance = null) {
  return {
    ...createDefaultUserPreferences(),
    onboardingComplete: true,
    role: "student",
    pendingStartingBalance: startingBalance,
  };
}

test("initialization seeds stable role categories and imports starting balance once", async (t) => {
  const { db } = createTestDatabase(t);
  await applyMigrations(db);
  const preferences = onboardedPreferences({
    sourceId: INITIAL_BALANCE_SOURCE_ID,
    centavos: 123_450,
    imported: false,
  });

  assert.equal(initializeLocalProfile(db, preferences), true);
  assert.equal(initializeLocalProfile(db, preferences), true);
  const ledger = db.select().from(transactions).all();
  const categoryRows = db.select().from(schema.categories).all();
  const summary = getLedgerSummary(db);
  const dashboard = getDashboardSnapshot(db, "monthly");

  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].kind, "opening");
  assert.equal(ledger[0].amountCentavos, 123_450);
  assert.equal(ledger[0].sourceId, INITIAL_BALANCE_SOURCE_ID);
  assert.equal(categoryRows.length, 12);
  assert.equal(summary.availableBalanceCentavos, 123_450);
  assert.equal(dashboard.periodSummary.incomeCentavos, 0);
});

test("expense classification migration preserves existing transaction and budget references", async (t) => {
  const { db, database } = createTestDatabase(t);
  const initialMigration = {
    journal: { ...journal, entries: journal.entries.slice(0, 1) },
    migrations: { m0000: migrationScripts.m0000 },
  };
  await migrate(db, initialMigration);

  const occurredOn = getLocalDateString();
  const timestamp = new Date().toISOString();
  db.insert(userProfiles)
    .values({
      id: "local",
      role: "student",
      preferredName: null,
      currency: "PHP",
      preferredPeriod: "monthly",
      appearance: "system",
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .run();
  database
    .prepare(
      "INSERT INTO categories (id, profile_id, kind, name, icon, tone, sort_order, archived_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run(
      "expense_food",
      "local",
      "expense",
      "Food & drinks",
      "utensils",
      "orange",
      1,
      null,
      timestamp
    );
  createFinancialTransaction(db, {
    kind: "expense",
    amountCentavos: 1_250,
    occurredOn,
    categoryId: "expense_food",
  });
  db.insert(budgets)
    .values({
      id: "migration-category-budget",
      profileId: "local",
      categoryId: "expense_food",
      period: "monthly",
      limitCentavos: 20_000,
      startsOn: occurredOn,
      endsOn: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .run();

  await applyMigrations(db);

  const migratedCategory = database
    .prepare("SELECT expense_classification FROM categories WHERE id = ?")
    .get("expense_food");
  const migratedTransaction = database
    .prepare("SELECT category_id FROM transactions WHERE category_id = ?")
    .get("expense_food");
  const migratedBudget = database
    .prepare("SELECT category_id FROM budgets WHERE id = ?")
    .get("migration-category-budget");

  assert.equal(migratedCategory.expense_classification, "needs");
  assert.equal(migratedTransaction.category_id, "expense_food");
  assert.equal(migratedBudget.category_id, "expense_food");
  assert.throws(() =>
    database
      .prepare("UPDATE categories SET expense_classification = ? WHERE id = ?")
      .run("invalid", "expense_food")
  );
  assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
});

test("savings-goal visibility migration preserves existing goal and transaction rows", async (t) => {
  const { db, database } = createTestDatabase(t);
  const previousMigrations = {
    journal: { ...journal, entries: journal.entries.slice(0, 2) },
    migrations: {
      m0000: migrationScripts.m0000,
      m0001: migrationScripts.m0001,
    },
  };
  await migrate(db, previousMigrations);

  const timestamp = new Date().toISOString();
  const occurredOn = getLocalDateString();
  database
    .prepare(
      "INSERT INTO user_profiles (id, role, preferred_name, currency, preferred_period, appearance, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run("local", "student", null, "PHP", "monthly", "system", timestamp, timestamp);
  database
    .prepare(
      "INSERT INTO savings_goals (id, profile_id, name, target_centavos, target_date, icon, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run("legacy-goal", "local", "Legacy books", 5_000, null, "book", "completed", timestamp, timestamp);
  database
    .prepare(
      "INSERT INTO transactions (id, profile_id, category_id, goal_id, kind, amount_centavos, occurred_on, note, source_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run(
      "legacy-goal-contribution",
      "local",
      null,
      "legacy-goal",
      "contribution",
      5_000,
      occurredOn,
      null,
      null,
      timestamp,
      timestamp
    );

  await applyMigrations(db);

  const migratedGoal = database
    .prepare("SELECT icon, status, hidden_at, deleted_at FROM savings_goals WHERE id = ?")
    .get("legacy-goal");
  assert.equal(migratedGoal.icon, "book");
  assert.equal(migratedGoal.status, "completed");
  assert.equal(migratedGoal.hidden_at, null);
  assert.equal(migratedGoal.deleted_at, null);
  assert.equal(
    database
      .prepare("SELECT COUNT(*) AS count FROM transactions WHERE goal_id = ?")
      .get("legacy-goal").count,
    1
  );
  assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
});

test("saved savings-goal icons keep legacy IDs and safely resolve unknown IDs", async (t) => {
  const { db, database } = createTestDatabase(t);
  await applyMigrations(db);
  initializeLocalProfile(db, onboardedPreferences());
  const goalId = createSavingsGoal(db, {
    name: "Books",
    targetCentavos: 5_000,
    icon: "book",
  });

  database.prepare("UPDATE savings_goals SET icon = ? WHERE id = ?").run("book-open", goalId);
  assert.equal(listSavingsGoals(db).find((goal) => goal.id === goalId).icon, "book");

  database
    .prepare("UPDATE savings_goals SET icon = ? WHERE id = ?")
    .run("legacy-unknown-icon", goalId);
  assert.equal(listSavingsGoals(db).find((goal) => goal.id === goalId).icon, "sparkles");
  assert.equal(
    database.prepare("SELECT icon FROM savings_goals WHERE id = ?").get(goalId).icon,
    "legacy-unknown-icon"
  );
});

test("categories can be renamed, archived and restored without losing transaction references", async (t) => {
  const { db } = createTestDatabase(t);
  await applyMigrations(db);
  initializeLocalProfile(db, onboardedPreferences());
  const categoryId = createFinancialCategory(db, {
    kind: "expense",
    name: "School supplies",
    icon: "book",
    tone: "blue",
  });
  const occurredOn = getLocalDateString();
  createFinancialTransaction(db, {
    kind: "expense",
    amountCentavos: 2_350,
    occurredOn,
    categoryId,
  });

  updateFinancialCategory(db, categoryId, {
    kind: "expense",
    name: "Learning materials",
    icon: "book",
    tone: "purple",
  });
  assert.throws(
    () =>
      createFinancialCategory(db, {
        kind: "expense",
        name: "learning materials",
        icon: "book",
        tone: "blue",
      }),
    /already exists/
  );
  archiveFinancialCategory(db, categoryId);
  assert.throws(
    () =>
      createFinancialCategory(db, {
        kind: "expense",
        name: "Learning materials",
        icon: "book",
        tone: "blue",
      }),
    /already exists/
  );

  assert.equal(
    listCategories(db, "expense").some((category) => category.id === categoryId),
    false
  );
  assert.equal(
    listCategories(db, "expense", true).find((category) => category.id === categoryId)
      .archivedAt !== null,
    true
  );
  const savedExpense = listFinancialTransactions(db).find(
    (transaction) => transaction.categoryId === categoryId
  );
  assert.equal(savedExpense.categoryName, "Learning materials");
  assert.equal(savedExpense.amountCentavos, 2_350);

  updateFinancialTransaction(db, savedExpense.id, {
    kind: "expense",
    amountCentavos: 2_000,
    occurredOn,
    categoryId,
  });
  assert.throws(
    () =>
      createFinancialTransaction(db, {
        kind: "expense",
        amountCentavos: 100,
        occurredOn,
        categoryId,
      }),
    /available category/
  );

  restoreFinancialCategory(db, categoryId);
  assert.equal(
    listCategories(db, "expense").some((category) => category.id === categoryId),
    true
  );
  assert.equal(getLedgerSummary(db).expenseCentavos, 2_000);
  const analytics = getAnalyticsSnapshot(db, "daily", new Date());
  assert.equal(analytics.analytics.expenseCentavos, 2_000);
  assert.equal(analytics.analytics.expenseCategories[0].name, "Learning materials");
  initializeLocalProfile(db, { ...onboardedPreferences(), role: "teacher" });
  assert.equal(
    listFinancialTransactions(db).some((transaction) => transaction.categoryId === categoryId),
    true
  );
  assert.equal(
    listCategories(db, "expense", true).some((category) => category.id === categoryId),
    true
  );
});

test("financial writes persist across reopen and edits/deletes recalculate the ledger", async (t) => {
  const { db, directory, closeDatabase } = createTestDatabase(t, "persistent.sqlite");
  await applyMigrations(db);
  initializeLocalProfile(db, onboardedPreferences());
  const incomeCategoryId = listCategories(db, "income")[0].id;
  const expenseCategoryId = listCategories(db, "expense")[0].id;
  const occurredOn = getLocalDateString();

  createFinancialTransaction(db, {
    kind: "income",
    amountCentavos: 100_000,
    occurredOn,
    categoryId: incomeCategoryId,
  });
  createFinancialTransaction(db, {
    kind: "expense",
    amountCentavos: 25_050,
    occurredOn,
    categoryId: expenseCategoryId,
    note: "Bus and lunch",
  });

  const expenseRecord = listFinancialTransactions(db).find(
    (transaction) => transaction.kind === "expense"
  );
  assert.ok(expenseRecord);
  updateFinancialTransaction(db, expenseRecord.id, {
    kind: "expense",
    amountCentavos: 20_000,
    occurredOn,
    categoryId: expenseCategoryId,
    note: "Corrected amount",
  });
  assert.equal(getLedgerSummary(db).availableBalanceCentavos, 80_000);

  closeDatabase();
  const reopenedNative = new DatabaseSync(join(directory, "persistent.sqlite"));
  reopenedNative.exec("PRAGMA foreign_keys = ON");
  const reopenedDb = drizzle(new ExpoDatabaseAdapter(reopenedNative), { schema });
  let reopenedClosed = false;
  const closeReopenedDatabase = () => {
    if (!reopenedClosed) {
      reopenedNative.close();
      reopenedClosed = true;
    }
  };
  t.after(closeReopenedDatabase);
  await applyMigrations(reopenedDb);
  assert.equal(listFinancialTransactions(reopenedDb).length, 2);
  assert.equal(getLedgerSummary(reopenedDb).availableBalanceCentavos, 80_000);

  const savedExpense = listFinancialTransactions(reopenedDb).find(
    (transaction) => transaction.kind === "expense"
  );
  assert.ok(savedExpense);
  deleteFinancialTransaction(reopenedDb, savedExpense.id);
  assert.equal(getLedgerSummary(reopenedDb).availableBalanceCentavos, 100_000);
  closeReopenedDatabase();
});

test("savings transfers require an existing goal and cannot withdraw beyond its balance", async (t) => {
  const { db } = createTestDatabase(t);
  await applyMigrations(db);
  initializeLocalProfile(db, onboardedPreferences());

  assert.throws(
    () =>
      createFinancialTransaction(db, {
        kind: "contribution",
        amountCentavos: 500,
        occurredOn: getLocalDateString(),
        goalId: "missing-goal",
      }),
    /active savings goal/
  );

  db.insert(savingsGoals)
    .values({
      id: "books",
      profileId: "local",
      name: "Books",
      targetCentavos: 10_000,
      targetDate: null,
      icon: "book",
      status: "active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .run();

  createFinancialTransaction(db, {
    kind: "contribution",
    amountCentavos: 3_000,
    occurredOn: getLocalDateString(),
    goalId: "books",
  });
  assert.throws(
    () =>
      createFinancialTransaction(db, {
        kind: "withdrawal",
        amountCentavos: 3_001,
        occurredOn: getLocalDateString(),
        goalId: "books",
      }),
    /more than the savings goal contains/
  );
  assert.equal(
    listFinancialTransactions(db).filter((transaction) => transaction.kind === "withdrawal").length,
    0
  );
});

test("budget limits calculate from expenses and update after transaction edits and deletes", async (t) => {
  const { db } = createTestDatabase(t);
  await applyMigrations(db);
  initializeLocalProfile(db, onboardedPreferences());
  const expenseCategories = listCategories(db, "expense");
  const categoryId = expenseCategories[0].id;
  const otherCategoryId = expenseCategories[1].id;
  const occurredOn = getLocalDateString();
  const transaction = createFinancialTransaction(db, {
    kind: "expense",
    amountCentavos: 4_000,
    occurredOn,
    categoryId,
  });
  assert.equal(transaction.expenseCentavos, 4_000);
  createFinancialTransaction(db, {
    kind: "expense",
    amountCentavos: 2_000,
    occurredOn,
    categoryId: otherCategoryId,
  });
  const overall = {
    period: "daily",
    categoryId: null,
    limitCentavos: 10_000,
  };
  const category = {
    period: "daily",
    categoryId,
    limitCentavos: 5_000,
  };
  saveBudgetDefinition(db, overall);
  saveBudgetDefinition(db, category);

  let usage = listBudgetUsage(db, "daily");
  assert.equal(usage.find((budget) => budget.categoryId === null).spentCentavos, 6_000);
  assert.equal(usage.find((budget) => budget.categoryId === categoryId).remainingCentavos, 1_000);

  const savedExpense = listFinancialTransactions(db).find((item) => item.categoryId === categoryId);
  assert.ok(savedExpense);
  updateFinancialTransaction(db, savedExpense.id, {
    kind: "expense",
    amountCentavos: 3_000,
    occurredOn,
    categoryId,
  });
  usage = listBudgetUsage(db, "daily");
  assert.equal(usage.find((budget) => budget.categoryId === null).spentCentavos, 5_000);
  assert.equal(usage.find((budget) => budget.categoryId === categoryId).spentCentavos, 3_000);

  deleteFinancialTransaction(db, savedExpense.id);
  usage = listBudgetUsage(db, "daily");
  assert.equal(usage.find((budget) => budget.categoryId === null).spentCentavos, 2_000);
  assert.equal(usage.find((budget) => budget.categoryId === categoryId).spentCentavos, 0);
});

test("budget edits preserve the prior effective configuration and removal closes its history", async (t) => {
  const { db } = createTestDatabase(t);
  await applyMigrations(db);
  initializeLocalProfile(db, onboardedPreferences());
  saveBudgetDefinition(db, { period: "monthly", categoryId: null, limitCentavos: 10_000 });

  const firstVersion = db.select().from(budgets).all()[0];
  const [year, month, day] = getLocalDateString().split("-").map(Number);
  const yesterday = new Date(year, month - 1, day - 1);
  const yesterdayLocal = [
    yesterday.getFullYear().toString().padStart(4, "0"),
    (yesterday.getMonth() + 1).toString().padStart(2, "0"),
    yesterday.getDate().toString().padStart(2, "0"),
  ].join("-");
  db.update(budgets).set({ startsOn: yesterdayLocal }).where(eq(budgets.id, firstVersion.id)).run();

  saveBudgetDefinition(
    db,
    { period: "monthly", categoryId: null, limitCentavos: 20_000 },
    firstVersion.id
  );
  assert.equal(listBudgetUsage(db, "monthly", yesterday)[0].limitCentavos, 10_000);
  assert.equal(listBudgetUsage(db, "monthly")[0].limitCentavos, 20_000);

  const activeVersion = listBudgetUsage(db, "monthly")[0];
  removeBudgetDefinition(db, activeVersion.id);
  assert.equal(listBudgetUsage(db, "monthly").length, 0);
  assert.equal(db.select().from(budgets).all().length, 1);
});

test("original proposal sample budget and needs/wants classification preserve the ledger", async (t) => {
  const { db } = createTestDatabase(t);
  await applyMigrations(db);
  initializeLocalProfile(db, onboardedPreferences());

  const incomeCategoryId = listCategories(db, "income")[0].id;
  const expenseCategories = listCategories(db, "expense");
  const needsCategory = expenseCategories.find(
    (category) => category.expenseClassification === "needs"
  );
  const wantsCategory = expenseCategories.find(
    (category) => category.expenseClassification === "wants"
  );
  assert.ok(needsCategory);
  assert.ok(wantsCategory);

  const occurredOn = getLocalDateString();
  createFinancialTransaction(db, {
    kind: "income",
    amountCentavos: 500_000,
    occurredOn,
    categoryId: incomeCategoryId,
  });
  createFinancialTransaction(db, {
    kind: "expense",
    amountCentavos: 350_000,
    occurredOn,
    categoryId: needsCategory.id,
  });
  const goalId = createSavingsGoal(db, {
    name: "Student reserve",
    targetCentavos: 50_000,
    targetDate: null,
    icon: "piggy-bank",
  });
  assert.throws(() => hideSavingsGoal(db, goalId), /Only an available achieved/);
  createFinancialTransaction(db, {
    kind: "contribution",
    amountCentavos: 50_000,
    occurredOn,
    goalId,
  });

  const summary = getLedgerSummary(db);
  assert.equal(summary.availableBalanceCentavos, 100_000);
  assert.equal(summary.incomeCentavos, 500_000);
  assert.equal(summary.expenseCentavos, 350_000);
  assert.equal(summary.savingsBalanceCentavos, 50_000);
  const analytics = getAnalyticsSnapshot(db, "daily", new Date());
  assert.equal(
    analytics.analytics.expenseClassifications.find((row) => row.id === "needs").amountCentavos,
    350_000
  );
});

test("savings goals track contribution, withdrawal, completion and archive without deleting funds", async (t) => {
  const { db } = createTestDatabase(t);
  await applyMigrations(db);
  initializeLocalProfile(db, onboardedPreferences());
  const incomeCategoryId = listCategories(db, "income")[0].id;
  createFinancialTransaction(db, {
    kind: "income",
    amountCentavos: 10_000,
    occurredOn: getLocalDateString(),
    categoryId: incomeCategoryId,
  });

  test("hiding, restoring and deleting savings goals preserves balances and transaction history", async (t) => {
    const { db, database } = createTestDatabase(t);
    await applyMigrations(db);
    initializeLocalProfile(db, onboardedPreferences());
    const goalId = createSavingsGoal(db, {
      name: "Emergency reserve",
      targetCentavos: 1_000,
      icon: "piggy-bank",
    });
    createFinancialTransaction(db, {
      kind: "contribution",
      amountCentavos: 1_000,
      occurredOn: getLocalDateString(),
      goalId,
    });

    const beforeHide = getLedgerSummary(db);
    hideSavingsGoal(db, goalId);
    let goal = listSavingsGoals(db, true, true).find((item) => item.id === goalId);
    assert.equal(goal.status, "completed");
    assert.equal(goal.hiddenAt !== null, true);
    assert.equal(goal.balanceCentavos, 1_000);
    assert.equal(listSavingsGoals(db, true, false).some((item) => item.id === goalId), false);
    assert.deepEqual(getLedgerSummary(db), beforeHide);

    createFinancialTransaction(db, {
      kind: "withdrawal",
      amountCentavos: 200,
      occurredOn: getLocalDateString(),
      goalId,
    });
    goal = listSavingsGoals(db, true, true).find((item) => item.id === goalId);
    assert.equal(goal.status, "active");
    assert.equal(goal.hiddenAt !== null, true);
    assert.equal(goal.balanceCentavos, 800);

    restoreSavingsGoal(db, goalId);
    goal = listSavingsGoals(db, true, false).find((item) => item.id === goalId);
    assert.equal(goal.status, "active");
    assert.equal(goal.hiddenAt, null);
    assert.equal(goal.balanceCentavos, 800);

    createFinancialTransaction(db, {
      kind: "contribution",
      amountCentavos: 200,
      occurredOn: getLocalDateString(),
      goalId,
    });
    assert.throws(() => deleteSavingsGoal(db, goalId), /Withdraw all allocated savings/);
    assert.equal(
      database.prepare("SELECT deleted_at FROM savings_goals WHERE id = ?").get(goalId).deleted_at,
      null
    );
    assert.equal(listSavingsGoals(db).find((item) => item.id === goalId).balanceCentavos, 1_000);

    createFinancialTransaction(db, {
      kind: "withdrawal",
      amountCentavos: 1_000,
      occurredOn: getLocalDateString(),
      goalId,
    });
    deleteSavingsGoal(db, goalId);
    assert.equal(listSavingsGoals(db, true, true).some((item) => item.id === goalId), false);
    assert.equal(
      database.prepare("SELECT deleted_at FROM savings_goals WHERE id = ?").get(goalId).deleted_at
        !== null,
      true
    );
    assert.equal(
      listSavingsGoals(db, true, true, true).find((item) => item.id === goalId).deletedAt !== null,
      true
    );
    assert.equal(
      listFinancialTransactions(db).filter((item) => item.goalId === goalId).length,
      4
    );
    assert.equal(
      listFinancialTransactions(db).find((item) => item.goalId === goalId).goalName,
      "Emergency reserve"
    );
    assert.equal(getLedgerSummary(db).savingsBalanceCentavos, 0);
    assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
    assert.throws(() => restoreSavingsGoal(db, goalId), /no longer available/);
  });
  const goalId = createSavingsGoal(db, {
    name: "School books",
    targetCentavos: 2_000,
    targetDate: null,
    icon: "book",
  });
  const secondGoalId = createSavingsGoal(db, {
    name: "Uniform",
    targetCentavos: 3_000,
    icon: "briefcase",
  });
  assert.equal(listSavingsGoals(db).length, 2);

  createFinancialTransaction(db, {
    kind: "contribution",
    amountCentavos: 2_000,
    occurredOn: getLocalDateString(),
    goalId,
  });
  let goal = listSavingsGoals(db).find((item) => item.id === goalId);
  assert.equal(goal.status, "completed");
  assert.equal(getLedgerSummary(db).expenseCentavos, 0);
  assert.equal(getLedgerSummary(db).totalFundsCentavos, 10_000);

  assert.throws(
    () =>
      createFinancialTransaction(db, {
        kind: "withdrawal",
        amountCentavos: 2_001,
        occurredOn: getLocalDateString(),
        goalId,
      }),
    /more than the savings goal contains/
  );
  createFinancialTransaction(db, {
    kind: "withdrawal",
    amountCentavos: 500,
    occurredOn: getLocalDateString(),
    goalId,
  });
  assert.equal(getLedgerSummary(db).availableBalanceCentavos, 8_500);
  assert.equal(getLedgerSummary(db).savingsBalanceCentavos, 1_500);
  assert.equal(getLedgerSummary(db).totalFundsCentavos, 10_000);

  updateSavingsGoal(db, secondGoalId, {
    name: "New uniform",
    targetCentavos: 4_000,
    targetDate: null,
    icon: "briefcase",
  });
  archiveSavingsGoal(db, goalId);
  goal = listSavingsGoals(db).find((item) => item.id === goalId);
  assert.equal(goal.status, "archived");
  assert.equal(goal.balanceCentavos, 1_500);
  assert.equal(listFinancialTransactions(db).filter((item) => item.goalId === goalId).length, 2);
  assert.equal(
    listSavingsGoals(db, false).some((item) => item.id === goalId),
    false
  );
  assert.throws(
    () =>
      createFinancialTransaction(db, {
        kind: "contribution",
        amountCentavos: 100,
        occurredOn: getLocalDateString(),
        goalId,
      }),
    /active savings goal/
  );
  restoreSavingsGoal(db, goalId);
  goal = listSavingsGoals(db).find((item) => item.id === goalId);
  assert.equal(goal.status, "active");
  assert.equal(goal.balanceCentavos, 1_500);
});
