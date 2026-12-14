import { test, expect } from "@playwright/test";

const nav = (page) => page.getByRole("navigation", { name: "Main navigation" });
const tab = (page, name) => nav(page).getByRole("link", { name, exact: true });
const width = (page, w, h) => page.setViewportSize({ width: w, height: h });

async function noOverflow(page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <= window.innerWidth + 1 &&
          document.body.scrollWidth <= window.innerWidth + 1
      )
    )
    .toBe(true);
}

async function contained(locator) {
  await expect
    .poll(() =>
      locator.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return (
          rect.left >= -1 &&
          rect.right <= innerWidth + 1 &&
          rect.top >= -1 &&
          rect.bottom <= innerHeight + 1
        );
      })
    )
    .toBe(true);
}

async function beginProfile(page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/setup?step=3");
  await page.getByRole("radio", { name: /^Student/ }).check();
}

async function finishProfile(page, skipTour = true) {
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to RBC" })).toBeVisible();
  if (skipTour) {
    await page.getByRole("button", { name: "Skip tour" }).click();
    await expect(nav(page)).toBeVisible();
  }
}

test("onboarding preserves the profile and keypad across portrait, landscape and desktop", async ({
  page,
}) => {
  await width(page, 360, 740);
  await beginProfile(page);
  const name = page.getByLabel("Preferred name");
  await name.fill("Responsive review");
  await noOverflow(page);
  await width(page, 768, 1024);
  await expect(name).toHaveValue("Responsive review");
  const roles = page.locator(".rbc-roles");
  expect(
    await roles.evaluate(
      (element) => getComputedStyle(element).gridTemplateColumns.split(" ").length
    )
  ).toBe(3);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await width(page, 844, 390);
  const keypad = page.getByRole("group", { name: "Numeric keypad" });
  const amount = page.getByRole("textbox", { name: "Starting available balance" });
  await keypad.getByRole("button", { name: "1", exact: true }).click();
  await keypad.getByRole("button", { name: "Decimal point" }).click();
  await keypad.getByRole("button", { name: "5", exact: true }).click();
  await expect(amount).toHaveValue("1.5");
  expect(
    await keypad
      .getByRole("button")
      .evaluateAll((buttons) =>
        buttons.every(
          (button) =>
            button.getBoundingClientRect().height >= 44 &&
            button.getBoundingClientRect().width >= 44
        )
      )
  ).toBe(true);
  await noOverflow(page);
  await width(page, 1440, 900);
  await expect(amount).toHaveValue("1.5");
  await page.getByRole("button", { name: "Finish setup" }).click();
  const tour = page.getByRole("dialog");
  await tour.getByRole("button", { name: "Next", exact: true }).click();
  await expect(tour.locator(".rbc-tour-pointer")).toHaveClass(/is-side/);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector(".rbc-tour").getBoundingClientRect().left >
          document.querySelector(".rbc-bottom-nav").getBoundingClientRect().right
      )
    )
    .toBe(true);
  await contained(tour);
  await width(page, 667, 280);
  await expect(tour.locator(".rbc-tour-pointer")).not.toHaveClass(/is-side/);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector(".rbc-bottom-nav").getBoundingClientRect().top -
          document.querySelector(".rbc-tour").getBoundingClientRect().bottom
      )
    )
    .toBeGreaterThanOrEqual(12);
  const skip = tour.getByRole("button", { name: "Skip tour" });
  expect((await skip.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await contained(tour);
  await width(page, 360, 740);
  await expect(tour.locator(".rbc-tour-pointer")).not.toHaveClass(/is-side/);
  await contained(tour);
  await tour.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Responsive review" })).toBeVisible();
  await expect(page.locator(".rbc-balance-total")).toHaveText("₱1.50");
});

test("the same tab links and filter state survive every production breakpoint", async ({
  page,
}) => {
  await width(page, 360, 740);
  await beginProfile(page);
  await finishProfile(page);
  const handle = await nav(page).elementHandle();
  for (const [w, h] of [
    [320, 650],
    [360, 740],
    [600, 900],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1440, 900],
  ]) {
    await width(page, w, h);
    await noOverflow(page);
    await expect(tab(page, "Home")).toHaveAttribute("aria-current", "page");
    expect(await handle.evaluate((element) => element.isConnected)).toBe(true);
    const box = await nav(page).boundingBox();
    expect(box.y + box.height).toBeCloseTo(h, 0);
    if (w >= 1024) {
      expect(box.x).toBe(0);
      expect(box.height).toBe(h);
      expect(box.width).toBeLessThan(w / 3);
    } else {
      expect(box.height).toBeLessThan(90);
    }
    const plans = await page
      .locator(".rbc-home-plan")
      .evaluateAll((items) => items.map((item) => ({ x: item.offsetLeft, y: item.offsetTop })));
    if (w >= 600) {
      expect(plans[0].y).toBe(plans[1].y);
      expect(plans[0].x).toBeLessThan(plans[1].x);
    } else {
      expect(plans[0].x).toBe(plans[1].x);
      expect(plans[0].y).toBeLessThan(plans[1].y);
    }
  }

  await tab(page, "Activity").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/activity$/);
  const search = page.getByRole("searchbox", { name: "Search transactions" });
  await search.fill("school supplies");
  await page.getByLabel("Activity date filter").selectOption("custom");
  await page.getByLabel("Start date").fill("2025-01-01");
  await page.getByLabel("End date").fill("2025-02-01");
  await width(page, 844, 390);
  await noOverflow(page);
  await expect(search).toHaveValue("school supplies");
  await expect(page.getByLabel("Start date")).toHaveValue("2025-01-01");
  await expect(page.getByLabel("End date")).toHaveValue("2025-02-01");
  await expect(tab(page, "Activity")).toHaveAttribute("aria-current", "page");
  for (const [name, heading] of [
    ["Budget", "Budget"],
    ["Savings", "Savings"],
    ["More", "More"],
  ]) {
    await tab(page, name).click();
    await expect(page.getByRole("heading", { name: heading, exact: true, level: 1 })).toBeVisible();
    await noOverflow(page);
  }
});

test("short sheets keep their actions visible and charts retain their selection on resize", async ({
  page,
}) => {
  await width(page, 360, 740);
  await beginProfile(page);
  await finishProfile(page);
  await page.getByRole("button", { name: "Expense", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  const amount = sheet.getByLabel("Amount");
  await amount.fill("9.81");
  const category = sheet.getByRole("combobox", { name: "Category" });
  await category.selectOption("expense_transport");
  await sheet.getByRole("button", { name: "Add a note (optional)" }).click();
  await sheet.getByLabel("Note", { exact: true }).fill("Viewport test");
  await width(page, 844, 390);
  await contained(sheet);
  await contained(sheet.getByRole("button", { name: "Save expense" }));
  expect(
    await sheet.locator(".rbc-modal-body").evaluate((body) => body.scrollHeight > body.clientHeight)
  ).toBe(true);
  await noOverflow(page);
  await width(page, 1440, 900);
  await contained(sheet);
  await expect(amount).toHaveValue("9.81");
  await expect(category).toHaveValue("expense_transport");
  await expect(sheet.getByLabel("Note", { exact: true })).toHaveValue("Viewport test");
  await sheet.getByRole("button", { name: "Save expense" }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: "Insights", exact: true }).click();
  const trend = page.getByRole("region", { name: "Spending trend" });
  const today = await page.evaluate(() => {
    const now = new Date();
    return [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  });
  const point = trend.getByRole("button", { name: `Expenses on ${today}` });
  await point.click();
  await expect(trend).toContainText("₱9.81");
  for (const [w, h] of [
    [768, 1024],
    [844, 390],
    [360, 740],
    [1440, 900],
  ]) {
    await width(page, w, h);
    await noOverflow(page);
    await expect(point).toHaveAttribute("aria-pressed", "true");
    const chart = trend.getByRole("img", { name: "Recorded expenses over time" });
    expect((await chart.boundingBox()).width).toBeLessThan(w);
  }
});

test("desktop preferences and confirmation survive resizing with dark-theme detail layouts", async ({
  page,
}) => {
  await width(page, 1024, 768);
  await beginProfile(page);
  await finishProfile(page);
  await tab(page, "More").click();
  await page.getByRole("link", { name: /^Settings/ }).click();
  const name = page.getByLabel("Preferred name");
  await name.fill("Keep my draft");
  await page.getByRole("radio", { name: "Dark" }).check();
  await width(page, 360, 740);
  await expect(nav(page)).toBeHidden();
  await expect(name).toHaveValue("Keep my draft");
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await page.getByRole("button", { name: "Go back" }).click();
  const confirmation = page.getByRole("dialog", { name: "Discard unsaved settings?" });
  await width(page, 844, 390);
  await contained(confirmation);
  await width(page, 1440, 900);
  await contained(confirmation);
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(nav(page)).toBeVisible();
  await expect(name).toHaveValue("Keep my draft");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  await tab(page, "More").click();
  for (const [link, title] of [
    [/^Manage categories/, "Categories"],
    [/^Help Find/, "Help"],
    [/^Privacy How/, "Privacy"],
    [/^About RBC/, "About RBC"],
  ]) {
    await page.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
    await width(page, 768, 1024);
    await noOverflow(page);
    await width(page, 1024, 768);
    await noOverflow(page);
    await tab(page, "More").click();
  }
});
