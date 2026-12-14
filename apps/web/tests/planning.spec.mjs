import { test, expect } from "@playwright/test";

async function lab(context) {
  const page = await context.newPage();
  await page.goto("/repository-lab");
  await page.waitForFunction(() => window.rbcRepositoryLab);
  return page;
}

async function profile(page, preferences = {}) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(async (patch) => {
    const repo = await window.rbcRepositoryLab.open();
    const defaults = (await repo.snapshot()).preferences;
    await repo.createProfile({
      ...defaults,
      ...patch,
      role: "student",
      onboardingComplete: true,
      tutorialDismissed: true,
    });
    repo.close();
  }, preferences);
}

async function state(labPage) {
  return labPage.evaluate(async () => {
    const repo = await window.rbcRepositoryLab.open();
    const snapshot = await repo.snapshot();
    repo.close();
    return snapshot;
  });
}

async function openMenu(page, goal, action) {
  await page.getByRole("button", { name: `Actions for ${goal}` }).click();
  await page
    .getByRole("dialog", { name: "Goal actions" })
    .getByRole("button", { name: action, exact: true })
    .click();
}

test("Budgets save exact category limits, retain history and roll back duplicate or invalid changes", async ({
  page,
  context,
}) => {
  const fixture = await lab(context);
  await profile(fixture);
  await fixture.evaluate(async () => {
    const repo = await window.rbcRepositoryLab.open();
    await repo.call("saveBudgetDefinition", {
      period: "monthly",
      categoryId: null,
      limitCentavos: 5000,
    });
    const backup = await repo.backup();
    backup.data.budgets[0].startsOn = "2024-01-01";
    await repo.replaceBackup(backup);
    repo.close();
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/home");
  await page.getByRole("button", { name: "Manage budgets", exact: true }).click();
  await expect(page.getByRole("region", { name: "Overall spending" })).toContainText("₱50.00");
  const create = page.getByRole("button", { name: "Create budget", exact: true });
  await create.click();
  const sheet = page.getByRole("dialog", { name: "Create budget" });
  await sheet.getByLabel("Spending limit").fill("2.001");
  const before = await state(fixture);
  await sheet.getByRole("button", { name: "Create budget" }).click();
  await expect(sheet.getByRole("alert")).toContainText("two decimal places");
  await sheet.getByLabel("Spending limit").fill("42.31");
  await sheet.getByRole("button", { name: "Create budget" }).click();
  await expect(sheet.getByRole("alert")).toContainText("A budget already exists");
  expect(await state(fixture)).toEqual(before);
  await sheet.getByRole("radio", { name: "By category" }).check();
  await sheet.getByLabel("Budget category").selectOption("expense_food");
  await sheet.getByRole("button", { name: "Create budget" }).click();
  await expect(sheet).toBeHidden();

  await page.getByRole("button", { name: "Quick add transaction" }).click();
  const quick = page.getByRole("dialog", { name: "Add transaction" });
  await quick.getByRole("combobox", { name: "Category", exact: true }).selectOption("expense_food");
  await quick.getByLabel("Amount").fill("43.01");
  await quick.getByRole("button", { name: "Save expense" }).click();
  const food = page.getByRole("region", { name: "Food & drinks" });
  await expect(food).toContainText("₱0.70 over");
  await expect(page.getByText("One or more spending limits have been exceeded.")).toBeVisible();

  await page.getByRole("button", { name: "Edit Overall spending budget" }).click();
  const edit = page.getByRole("dialog", { name: "Edit budget" });
  await edit.getByLabel("Spending limit").fill("60.01");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("region", { name: "Overall spending" })).toContainText("₱60.01");

  await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByRole("region", { name: "Overall spending" })).toContainText("₱50.00");
  await expect(create).toBeDisabled();
  await expect(page.getByRole("button", { name: "Edit Overall spending budget" })).toHaveCount(0);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("region", { name: "Overall spending" })).toContainText("₱60.01");

  await page.getByRole("button", { name: "Edit Overall spending budget" }).click();
  await edit.getByRole("button", { name: "Remove budget" }).click();
  const remove = page.getByRole("dialog", { name: "Remove this budget?" });
  await remove.getByRole("button", { name: "Remove budget" }).click();
  await expect(page.getByRole("region", { name: "Overall spending" })).toHaveCount(0);
  await page.getByRole("radio", { name: "Daily" }).check();
  await expect(page.getByText("Today", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Weekly" }).check();
  await expect(page.getByText("This week", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Monthly" }).check();
  await page.getByLabel("Budget date").fill("2024-01-02");
  await expect(page.getByRole("region", { name: "Overall spending" })).toContainText("₱50.00");
  await page.reload();
  await expect(page.getByRole("region", { name: "Food & drinks" })).toContainText("₱0.70 over");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByText("₱43.01 used of ₱42.31")).toBeVisible();
  expect((await state(fixture)).data.transactions).toHaveLength(1);
});

test("Savings creates and edits goals, tracks achievement and rolls back invalid withdrawals", async ({
  page,
  context,
}) => {
  const fixture = await lab(context);
  await profile(fixture, {
    pendingStartingBalance: {
      sourceId: "rbc-initial-balance-v1",
      centavos: 10000,
      imported: false,
    },
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/home");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const transfer = page.getByRole("dialog", { name: "Add transaction" });
  await transfer.getByRole("button", { name: "View savings goals" }).click();
  await page.getByRole("button", { name: "Create goal", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Create savings goal" });
  await editor.getByLabel("Goal name").fill("School trip");
  await editor.getByLabel("Target date").fill("2030-01-15");
  await editor.getByLabel("Target amount").fill("50.01");
  await editor.getByRole("button", { name: "Savings goal icon: Savings" }).click();
  await editor.getByRole("searchbox", { name: "Search icons" }).fill("travel");
  await editor.getByRole("button", { name: "Travel", exact: true }).click();
  await editor.getByRole("button", { name: "Create goal", exact: true }).click();

  await openMenu(page, "School trip", "Edit goal");
  const edit = page.getByRole("dialog", { name: "Edit savings goal" });
  await expect(edit.getByRole("button", { name: "Savings goal icon: Travel" })).toBeVisible();
  await expect(edit.getByLabel("Target date")).toHaveValue("2030-01-15");
  await edit.getByLabel("Goal name").fill("Class trip");
  await edit.getByRole("button", { name: "Save changes" }).click();

  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    transfer.getByRole("combobox", { name: "Savings goal", exact: true }).locator("option:checked")
  ).toHaveText("Class trip");
  await transfer.getByLabel("Amount").fill("50.01");
  await transfer.getByRole("button", { name: "Save contribution" }).click();
  await expect(page.locator(".rbc-balance-total")).toHaveText("₱49.99");
  await expect(page.getByText("₱50.01 of ₱50.01")).toBeVisible();
  await page.getByRole("button", { name: "View goals" }).click();
  await page.getByRole("radio", { name: "Achieved" }).check();
  const goal = page.getByRole("region", { name: "Class trip", exact: true });
  await expect(goal).toContainText("Reached");

  await openMenu(page, "Class trip", "Hide goal");
  await page
    .getByRole("dialog", { name: "Hide achieved goal?" })
    .getByRole("button", { name: "Hide goal" })
    .click();
  await page.getByRole("radio", { name: "Hidden" }).check();
  await expect(goal).toContainText("Hidden");
  await openMenu(page, "Class trip", "Restore goal");
  await page.getByRole("radio", { name: "Achieved" }).check();

  await openMenu(page, "Class trip", "Withdraw savings");
  const before = await state(fixture);
  await transfer.getByLabel("Amount").fill("50.02");
  await transfer.getByRole("button", { name: "Save withdrawal" }).click();
  await expect(transfer.getByRole("alert")).toContainText("withdraw more");
  await transfer.getByLabel("Amount").fill("1.02");
  await transfer.getByLabel("Date", { exact: true }).fill("2025-01-01");
  await transfer.getByRole("button", { name: "Save withdrawal" }).click();
  await expect(transfer.getByRole("alert")).toContainText("historical savings deficit");
  expect(await state(fixture)).toEqual(before);
  const today = before.data.transactions.find((row) => row.kind === "contribution").occurredOn;
  await transfer.getByLabel("Date", { exact: true }).fill(today);
  await transfer.getByRole("button", { name: "Save withdrawal" }).click();
  await page.getByRole("radio", { name: "Active" }).check();
  await expect(goal).toContainText("₱48.99");
  await page.reload();
  await expect(goal).toContainText("₱48.99");
  await openMenu(page, "Class trip", "Savings history");
  await expect(page.getByRole("region", { name: "Savings history for Class trip" })).toContainText(
    "Savings withdrawal"
  );
  await page.getByRole("link", { name: "Activity", exact: true }).click();
  await page.getByRole("radio", { name: "Savings" }).check();
  await expect(page.locator(".rbc-transaction-row")).toHaveCount(2);
});

test("Archived goals retain their funds until an explicit withdrawal, then delete without losing history", async ({
  page,
  context,
}) => {
  const fixture = await lab(context);
  await profile(fixture);
  await fixture.evaluate(async () => {
    const repo = await window.rbcRepositoryLab.open();
    const goalId = await repo.call("createSavingsGoal", {
      name: "Reserve",
      targetCentavos: 1000,
      icon: "wallet",
    });
    await repo.call("createFinancialTransaction", {
      kind: "contribution",
      occurredOn: "2025-01-02",
      goalId,
      amountCentavos: 501,
    });
    repo.close();
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/savings");
  await openMenu(page, "Reserve", "Archive goal");
  await page
    .getByRole("dialog", { name: "Archive this goal?" })
    .getByRole("button", { name: "Archive goal" })
    .click();
  await page.getByRole("radio", { name: "Hidden" }).check();
  const goal = page.getByRole("region", { name: "Reserve", exact: true });
  await expect(goal).toContainText("Archived");
  await expect(goal).toContainText("₱5.01");
  await openMenu(page, "Reserve", "Delete goal");
  let confirmation = page.getByRole("dialog", { name: "Delete this savings goal?" });
  await expect(confirmation.getByRole("button", { name: "Delete goal" })).toHaveCount(0);
  await confirmation.getByRole("button", { name: "Restore and withdraw" }).click();
  const transfer = page.getByRole("dialog", { name: "Add transaction" });
  await expect(
    transfer.getByRole("combobox", { name: "Savings goal", exact: true }).locator("option:checked")
  ).toHaveText("Reserve");
  await transfer.getByLabel("Amount").fill("5.01");
  await transfer.getByRole("button", { name: "Save withdrawal" }).click();
  await page.getByRole("radio", { name: "Active" }).check();
  await expect(goal).toContainText("₱0.00");
  await openMenu(page, "Reserve", "Delete goal");
  confirmation = page.getByRole("dialog", { name: "Delete this savings goal?" });
  await confirmation.getByRole("button", { name: "Delete goal" }).click();
  await expect(goal).toHaveCount(0);
  const after = await state(fixture);
  expect(after.data.savingsGoals[0].deletedAt).toBeTruthy();
  expect(after.data.transactions.map((entry) => entry.kind).sort()).toEqual([
    "contribution",
    "withdrawal",
  ]);
});

test("Legacy discrepancies remain reviewable for deleted goals and clear after a dated correction", async ({
  page,
  context,
}) => {
  const fixture = await lab(context);
  await profile(fixture);
  await fixture.evaluate(async () => {
    const repo = await window.rbcRepositoryLab.open();
    const goalId = await repo.call("createSavingsGoal", {
      name: "Legacy goal",
      targetCentavos: 1000,
      icon: "piggy-bank",
    });
    await repo.call("createFinancialTransaction", {
      kind: "contribution",
      occurredOn: "2025-01-02",
      amountCentavos: 503,
      goalId,
    });
    await repo.call("createFinancialTransaction", {
      kind: "withdrawal",
      occurredOn: "2025-01-03",
      amountCentavos: 503,
      goalId,
      note: "Legacy withdrawal",
    });
    await repo.call("deleteSavingsGoal", goalId);
    const backup = await repo.backup();
    backup.data.transactions.find((row) => row.kind === "withdrawal").occurredOn = "2025-01-01";
    await repo.replaceBackup(backup);
    repo.close();
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/savings");
  const warning = page.getByRole("region", { name: "Historical savings discrepancies" });
  await expect(warning).toContainText("Deleted");
  await expect(warning).toContainText("2025-01-01");
  await expect(warning).toContainText("₱5.03 short");
  await warning.getByRole("button", { name: "Review history for Legacy goal" }).click();
  await page
    .getByRole("dialog", { name: "Savings history for Legacy goal" })
    .getByRole("button", { name: /Legacy withdrawal/ })
    .click();
  const detail = page.getByRole("region", { name: "Transaction details" });
  await expect(detail).toContainText("Legacy withdrawal");
  await detail.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit transaction" });
  await edit.getByLabel("Date", { exact: true }).fill("2025-01-02");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(detail).toContainText("2025-01-02");
  await page.getByRole("link", { name: "Savings", exact: true }).click();
  await expect(warning).toHaveCount(0);
  expect((await state(fixture)).data.savingsGoals[0].deletedAt).toBeTruthy();
});
