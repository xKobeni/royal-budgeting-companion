import { test, expect } from "@playwright/test";

async function openProfile(page, data = {}) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/repository-lab");
  await page.waitForFunction(() => window.rbcRepositoryLab);
  await page.evaluate(async (preferences) => {
    const repo = await window.rbcRepositoryLab.open();
    const defaults = (await repo.snapshot()).preferences;
    await repo.createProfile({
      ...defaults,
      ...preferences,
      onboardingComplete: true,
      role: "student",
      tutorialDismissed: true,
    });
    repo.close();
  }, data);
}

function row(page, text) {
  return page.locator(".rbc-transaction-row").filter({ hasText: text });
}

async function add(page, { kind, amount, category, note, date }) {
  await page.getByRole("button", { name: kind, exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await sheet.getByLabel("Amount").fill(amount);
  await sheet.getByLabel("Category").selectOption(category);
  if (date) await sheet.getByLabel("Date", { exact: true }).fill(date);
  await sheet.getByRole("button", { name: "Add a note (optional)" }).click();
  await sheet.getByLabel("Note", { exact: true }).fill(note);
  await sheet.getByRole("button", { name: `Save ${kind.toLowerCase()}` }).click();
  await expect(sheet).toBeHidden();
}

test("Home and Activity persist exact income, expense, edits, filters and confirmed deletion", async ({
  page,
}) => {
  await openProfile(page);
  await page.goto("/home");
  await expect(page.getByRole("region", { name: "Balance summary" })).toContainText("₱0.00");
  await expect(page.getByRole("heading", { name: "Your activity starts here" })).toBeVisible();

  await page.getByRole("button", { name: "Quick add transaction" }).click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await sheet.getByLabel("Amount").fill("12.345");
  await sheet.getByRole("button", { name: "Save expense" }).click();
  await expect(sheet.getByRole("alert")).toContainText("two decimal places");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Your activity starts here" })).toBeVisible();

  await add(page, {
    kind: "Income",
    amount: "125.27",
    category: "income_allowance",
    note: "Weekly allowance",
  });
  await add(page, {
    kind: "Expense",
    amount: "25.08",
    category: "expense_food",
    note: "Lunch",
    date: "2025-11-18",
  });
  await expect(page.locator(".rbc-balance-total")).toHaveText("₱100.19");

  await page.getByRole("button", { name: "Hide balances" }).click();
  await expect(row(page, "Lunch")).toContainText("₱ ••••");
  await page.reload();
  await expect(page.locator(".rbc-balance-total")).toHaveText("₱ ••••");
  await page.getByRole("button", { name: "Show balances" }).click();

  await row(page, "Lunch").click();
  await expect(page.getByRole("region", { name: "Transaction details" })).toContainText(
    "2025-11-18"
  );
  await page.getByRole("searchbox", { name: "Search transactions" }).fill("weekly");
  await expect(row(page, "Weekly allowance")).toHaveCount(1);
  await expect(row(page, "Lunch")).toHaveCount(0);
  await page.getByRole("radio", { name: "Expense" }).check();
  await expect(page.getByRole("heading", { name: "No matching transactions" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByLabel("Activity category filter").selectOption("expense_food");
  await page.getByLabel("Activity date filter").selectOption("today");
  await expect(row(page, "Lunch")).toHaveCount(0);
  await page.getByLabel("Activity date filter").selectOption("custom");
  await page.getByLabel("Start date").fill("2025-11-18");
  await page.getByLabel("End date").fill("2025-11-17");
  await expect(page.getByText("Choose an end date on or after the start date.")).toBeVisible();
  await page.getByLabel("End date").fill("2025-11-18");
  await expect(row(page, "Lunch")).toHaveCount(1);
  await expect(row(page, "Weekly allowance")).toHaveCount(0);

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit transaction" });
  await expect(edit.getByLabel("Amount")).toHaveValue("25.08");
  await edit.getByLabel("Amount").fill("20.01");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(row(page, "Lunch")).toContainText("-₱20.01");

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "Delete this transaction?" });
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(row(page, "Lunch")).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await confirmation.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(row(page, "Lunch")).toHaveCount(0);
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.locator(".rbc-balance-total")).toHaveText("₱125.27");
  await expect(row(page, "Weekly allowance")).toHaveCount(1);
});

test("a second tab sees commits and a stale edit cannot overwrite a newer transaction", async ({
  context,
  page,
}) => {
  await openProfile(page);
  await page.goto("/home");
  await add(page, {
    kind: "Income",
    amount: "10",
    category: "income_allowance",
    note: "Shared record",
  });

  const second = await context.newPage();
  await second.emulateMedia({ reducedMotion: "reduce" });
  await second.goto("/activity");
  await row(second, "Shared record").click();
  await second.getByRole("button", { name: "Edit", exact: true }).click();
  const stale = second.getByRole("dialog", { name: "Edit transaction" });
  await stale.getByLabel("Amount").fill("99");

  await row(page, "Shared record").click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit transaction" });
  await edit.getByLabel("Amount").fill("12.34");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(row(second, "Shared record")).toContainText("+₱12.34");

  await stale.getByRole("button", { name: "Save changes" }).click();
  await expect(stale.getByRole("alert")).toContainText("This transaction changed");
  await stale.getByRole("button", { name: "Close", exact: true }).click();
  await expect(row(second, "Shared record")).toContainText("+₱12.34");
});

test("Home summaries and Activity respect opening records and savings history", async ({
  page,
}) => {
  await openProfile(page, {
    pendingStartingBalance: {
      sourceId: "rbc-initial-balance-v1",
      centavos: 10000,
      imported: false,
    },
  });
  await page.evaluate(async () => {
    const repo = await window.rbcRepositoryLab.open();
    const goalId = await repo.call("createSavingsGoal", {
      name: "School trip",
      targetCentavos: 5000,
      icon: "piggy-bank",
    });
    for (const [kind, amountCentavos, occurredOn, note] of [
      ["contribution", 1500, "2025-11-01", "Early funding"],
      ["withdrawal", 1000, "2025-11-02", "Used for tickets"],
      ["contribution", 2000, "2025-11-03", "Later funding"],
    ]) {
      await repo.call("createFinancialTransaction", {
        kind,
        amountCentavos,
        occurredOn,
        note,
        goalId,
      });
    }
    await repo.call("saveBudgetDefinition", {
      period: "monthly",
      categoryId: "expense_food",
      limitCentavos: 4000,
    });
    repo.close();
  });
  await page.goto("/home");
  await expect(page.locator(".rbc-balance-total")).toHaveText("₱75.00");
  await expect(page.getByText("₱25.00 of ₱50.00")).toBeVisible();
  await expect(page.getByText("₱0.00 used of ₱40.00")).toBeVisible();
  await add(page, {
    kind: "Expense",
    amount: "3.21",
    category: "expense_food",
    note: "Budget lunch",
  });
  await expect(page.getByText("₱3.21 used of ₱40.00")).toBeVisible();

  await row(page, "Starting balance").click();
  const details = page.getByRole("region", { name: "Transaction details" });
  await expect(details).toContainText("included in your available balance");
  await expect(details.getByRole("button")).toHaveCount(0);

  await page.getByRole("radio", { name: "Savings" }).check();
  await expect(row(page, "Starting balance")).toHaveCount(0);
  await row(page, "Early funding").click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit transaction" });
  await edit.getByLabel("Date", { exact: true }).fill("2025-11-03");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit.getByRole("alert")).toContainText("historical savings deficit");
  await edit.getByRole("button", { name: "Close", exact: true }).click();

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "Delete this transaction?" });
  await confirmation.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(confirmation.getByRole("alert")).toContainText("historical savings deficit");
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(row(page, "Early funding")).toContainText("2025-11-01");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.locator(".rbc-balance-total")).toHaveText("₱71.79");
});

test("the dark transaction sheet fits a narrow viewport and restores keyboard focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 540 });
  await openProfile(page, { appearance: "dark" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/activity");
  await expect(page.getByRole("heading", { name: "No transactions yet" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  const trigger = page.getByRole("button", { name: "Quick add transaction" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await expect(sheet).toBeVisible();
  expect(
    await sheet.evaluate(
      (element) =>
        element.scrollWidth <= element.clientWidth &&
        element.getBoundingClientRect().width <= innerWidth
    )
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
});
