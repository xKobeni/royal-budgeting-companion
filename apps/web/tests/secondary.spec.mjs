import { test, expect } from "@playwright/test";

async function seedProfile(context, preferences = {}) {
  const fixture = await context.newPage();
  await fixture.goto("/repository-lab");
  await fixture.waitForFunction(() => window.rbcRepositoryLab);
  await fixture.evaluate(async (values) => {
    const repo = await window.rbcRepositoryLab.open();
    try {
      const { preferences } = await repo.snapshot();
      await repo.createProfile({
        ...preferences,
        ...values,
        role: "student",
        onboardingComplete: true,
        tutorialDismissed: true,
      });
    } finally {
      repo.close();
    }
  }, preferences);
  return fixture;
}

function state(page) {
  return page.evaluate(async () => {
    const repo = await window.rbcRepositoryLab.open();
    try {
      return await repo.snapshot();
    } finally {
      repo.close();
    }
  });
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("Categories keep saved references through editing, archiving and restoring", async ({
  context,
  page,
}) => {
  const fixture = await seedProfile(context);
  await page.goto("/more");
  await page.getByRole("link", { name: /^Manage categories/ }).click();
  await page.getByRole("button", { name: "Add expense category" }).click();
  const create = page.getByRole("dialog", { name: "Create category" });
  await create.getByLabel("Category name").fill("Campus rides");
  await create.getByRole("radio", { name: "Needs" }).check();
  await create.getByRole("button", { name: /^Category icon/ }).click();
  await create.getByRole("searchbox", { name: "Search icons" }).fill("bus");
  await create.getByRole("button", { name: "Bus", exact: true }).click();
  await create.getByRole("radio", { name: "blue color" }).check();
  await create.getByRole("button", { name: "Create category" }).click();
  await expect(page.getByRole("region", { name: "Campus rides" })).toContainText("needs");

  await page.getByRole("button", { name: "Go back" }).click();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Expense", exact: true }).click();
  const add = page.getByRole("dialog", { name: "Add transaction" });
  await add.getByRole("combobox", { name: "Category" }).selectOption({ label: "Campus rides" });
  await add.getByLabel("Amount").fill("12.34");
  await add.getByRole("button", { name: "Save expense" }).click();
  await expect(page.getByRole("button", { name: /Campus rides/ })).toContainText("₱12.34");
  const before = await state(fixture);
  const id = before.data.transactions.find((item) => item.kind === "expense").categoryId;

  await page.getByRole("link", { name: "More", exact: true }).click();
  await page.getByRole("link", { name: /^Manage categories/ }).click();
  await page.getByRole("button", { name: "Edit Campus rides" }).click();
  const edit = page.getByRole("dialog", { name: "Edit category" });
  await expect(edit.getByRole("button", { name: "Category icon: Bus" })).toBeVisible();
  await expect(edit.getByRole("radio", { name: "blue color" })).toBeChecked();
  await edit.getByLabel("Category name").fill("Food & drinks");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit.getByRole("alert")).toContainText("A category with this name already exists");
  expect(await state(fixture)).toEqual(before);

  await edit.getByLabel("Category name").fill("Campus transport");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("button", { name: "Archive Campus transport" }).click();
  const confirmation = page.getByRole("dialog", { name: "Archive this category?" });
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("region", { name: "Campus transport" })).toBeVisible();
  await page.getByRole("button", { name: "Archive Campus transport" }).click();
  await confirmation.getByRole("button", { name: "Archive category" }).click();
  await expect(page.getByRole("region", { name: "Campus transport" })).toHaveCount(0);
  const archived = await state(fixture);
  expect(archived.data.transactions).toEqual(before.data.transactions);
  expect(archived.data.categories.find((item) => item.id === id).archivedAt).toBeTruthy();

  await page.goto("/activity");
  await page.getByRole("button", { name: /Campus transport/ }).click();
  await expect(page.getByRole("region", { name: "Transaction details" })).toBeVisible();
  await page.getByRole("button", { name: "Quick add transaction" }).click();
  await expect(
    add
      .getByRole("combobox", { name: "Category" })
      .getByRole("option", { name: "Campus transport" })
  ).toHaveCount(0);
  await add.getByRole("button", { name: "Close", exact: true }).click();
  await page.goto("/categories");
  await page.getByRole("radio", { name: "Archived" }).check();
  await page.getByRole("button", { name: "Restore Campus transport" }).click();
  await expect(page.getByRole("region", { name: "Campus transport" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("region", { name: "Campus transport" })).toBeVisible();
  const after = await state(fixture);
  expect(after.data.transactions).toEqual(before.data.transactions);
  expect(after.data.categories.find((item) => item.id === id).archivedAt).toBeNull();
});

test("Insights uses saved period totals, spending classifications and live plan data", async ({
  context,
  page,
}) => {
  const fixture = await seedProfile(context);
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/home");
  await page.getByRole("button", { name: "Insights", exact: true }).click();
  await expect(page.getByRole("heading", { name: "No activity in this period" })).toBeVisible();
  const dates = await fixture.evaluate(async () => {
    const repo = await window.rbcRepositoryLab.open();
    const now = new Date();
    const date = (day) =>
      [
        day.getFullYear(),
        String(day.getMonth() + 1).padStart(2, "0"),
        String(day.getDate()).padStart(2, "0"),
      ].join("-");
    const today = date(now);
    const previous = date(new Date(now.getFullYear(), now.getMonth(), 0));
    try {
      await repo.call("saveBudgetDefinition", {
        period: "monthly",
        categoryId: null,
        limitCentavos: 4000,
      });
      for (const [kind, categoryId, amountCentavos, occurredOn] of [
        ["income", "income_allowance", 12527, today],
        ["expense", "expense_food", 2504, today],
        ["expense", "expense_shopping", 1405, today],
        ["expense", "expense_other", 501, today],
        ["expense", "expense_food", 333, previous],
      ]) {
        await repo.call("createFinancialTransaction", {
          kind,
          categoryId,
          amountCentavos,
          occurredOn,
        });
      }
      const goalId = await repo.call("createSavingsGoal", {
        name: "Study fund",
        icon: "book",
        targetCentavos: 5000,
      });
      await repo.call("createFinancialTransaction", {
        kind: "contribution",
        goalId,
        amountCentavos: 1000,
        occurredOn: today,
      });
      return { today, previous };
    } finally {
      repo.close();
    }
  });
  const summary = page.getByRole("region", { name: "Income and expenses" });
  await expect(summary).toContainText("₱125.27");
  await expect(summary).toContainText("₱44.10");
  const classes = page.getByRole("region", { name: "Needs, wants and other" });
  for (const [label, amount] of [
    ["Needs", "₱25.04"],
    ["Wants", "₱14.05"],
    ["Other", "₱5.01"],
  ]) {
    await expect(classes.getByText(label, { exact: true })).toBeVisible();
    await expect(classes.getByText(amount, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("region", { name: "Expense categories" })).toContainText(
    "Food & drinks"
  );
  await expect(page.getByRole("region", { name: "Income sources" })).toContainText("Allowance");
  await expect(page.getByRole("region", { name: "Period comparison" })).toContainText("₱3.33");
  await expect(page.getByRole("region", { name: "Overall spending" })).toContainText("₱4.10 over");
  await expect(page.getByRole("region", { name: "Study fund" })).toContainText("₱10.00");
  await expect(page.getByText("Responsible spending tip")).toBeVisible();
  await page.getByRole("button", { name: `Expenses on ${dates.today}` }).click();
  await expect(page.getByRole("region", { name: "Spending trend" })).toContainText("₱44.10");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(summary).toContainText("₱3.33");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(summary).toContainText("₱44.10");
  await fixture.evaluate(async () => {
    const repo = await window.rbcRepositoryLab.open();
    try {
      await repo.patchPreferences({ hideBalances: true });
    } finally {
      repo.close();
    }
  });
  await expect(summary).toContainText("₱ ••••");
  await expect(page.getByRole("region", { name: "Spending trend" })).toContainText(
    "Spending amounts are hidden."
  );
  await expect(page.getByRole("img", { name: "Recorded expenses over time" })).toHaveCount(0);
});

test("Settings saves profile and preferences, confirms discard, and links to Help, Privacy and About", async ({
  context,
  page,
}) => {
  const fixture = await seedProfile(context, {
    pendingStartingBalance: {
      sourceId: "rbc-initial-balance-v1",
      centavos: 12000,
      imported: false,
    },
  });
  const before = await state(fixture);
  await page.goto("/more");
  await page.getByRole("link", { name: /^Settings/ }).click();
  await page.getByLabel("Preferred name").fill("  Sam  ");
  await page.getByRole("radio", { name: "Teacher" }).check();
  await page.getByRole("radio", { name: "Weekly" }).check();
  await page.getByRole("radio", { name: "Dark" }).check();
  await page.getByRole("switch", { name: "Hide balances and totals" }).check();
  await page.getByRole("switch", { name: "Haptic feedback" }).uncheck();
  await page.getByRole("radio", { name: "Reduced" }).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.", { exact: true })).toBeVisible();
  const saved = await state(fixture);
  expect(saved.preferences).toMatchObject({
    preferredName: "Sam",
    role: "teacher",
    preferredBudgetPeriod: "weekly",
    appearance: "dark",
    hideBalances: true,
    hapticsEnabled: false,
    motionPreference: "reduced",
  });
  expect(saved.data.userProfiles[0]).toMatchObject({
    preferredName: "Sam",
    role: "teacher",
    preferredPeriod: "weekly",
  });
  expect(saved.data.transactions).toEqual(before.data.transactions);

  await page.reload();
  await expect(page.getByLabel("Preferred name")).toHaveValue("Sam");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  await page.getByLabel("Preferred name").fill("Unsaved");
  await page.getByRole("button", { name: "Go back" }).click();
  const discard = page.getByRole("dialog", { name: "Discard unsaved settings?" });
  await discard.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByLabel("Preferred name")).toHaveValue("Unsaved");
  await page.getByRole("button", { name: "Go back" }).click();
  await discard.getByRole("button", { name: "Discard changes" }).click();
  await expect(page.getByRole("heading", { name: "Sam" })).toBeVisible();
  await page.getByRole("link", { name: /^Help Find answers/ }).click();
  await expect(page.getByRole("heading", { name: "Recording money" })).toBeVisible();
  await page.getByRole("button", { name: /Replay introduction tour/ }).click();
  await expect(page.getByRole("heading", { name: "Welcome to RBC", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Replay introduction tour/ })).toBeFocused();
  await page.getByRole("button", { name: "Go back" }).click();
  await page.getByRole("link", { name: /^Privacy How/ }).click();
  await expect(page.getByText(/browser's local IndexedDB database/)).toBeVisible();
  await page.getByRole("button", { name: "Go back" }).click();
  await page.getByRole("link", { name: /^About RBC/ }).click();
  await expect(page.getByRole("heading", { name: "Project purpose" })).toBeVisible();
  expect((await state(fixture)).preferences.preferredName).toBe("Sam");
});
