import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const errors = new WeakMap();
test.beforeEach(({ page }) => {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", (error) => list.push(error.message));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));
async function newProfile(page, role = "Student", name = "Alex", amount = "") {
  await page.goto("/setup?step=3");
  await page.getByRole("radio", { name: new RegExp(`^${role}`) }).check();
  await page.getByLabel("Preferred name").fill(name);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Make it yours" })).toBeVisible();
  if (amount) await page.getByRole("textbox", { name: "Starting available balance" }).fill(amount);
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("heading", { name: "Welcome to RBC", exact: true })).toBeVisible();
}
async function dismiss(page) {
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
}
async function lab(context) {
  const page = await context.newPage();
  await page.goto("/repository-lab");
  await page.waitForFunction(() => window.rbcRepositoryLab);
  return page;
}
async function state(page) {
  return page.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open();
    const s = await r.snapshot();
    r.close();
    return s;
  });
}

test("cold splash holds about 2.5 seconds; intro supports buttons, keys, touch and skipping", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.splashSeenAt = 0;
    window.splashElapsed = 0;
    const observer = new MutationObserver(() => {
      const splash = document.querySelector(".rbc-splash");
      if (splash && !window.splashSeenAt) window.splashSeenAt = performance.now();
      if (!splash && window.splashSeenAt && !window.splashElapsed)
        window.splashElapsed = performance.now() - window.splashSeenAt;
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  await expect(page.getByRole("status", { name: "Starting RBC" })).toBeVisible();
  await expect(page.getByText("Make every peso count.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
  expect(await page.evaluate(() => window.splashElapsed)).toBeGreaterThanOrEqual(2350);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Spend smarter" })).toBeVisible();
  await page.waitForTimeout(380);
  await page.getByRole("heading", { name: "Spend smarter" }).press("ArrowLeft");
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
  await page.waitForTimeout(380);
  await page.locator(".rbc-setup-content").evaluate((element) => {
    for (const [type, clientX] of [
      ["touchstart", 250],
      ["touchend", 80],
    ]) {
      const event = new Event(type, { bubbles: true });
      const touch = {
        clientX,
        clientY: 150,
        pageX: clientX,
        pageY: 150,
        identifier: 1,
        target: element,
      };
      Object.defineProperty(event, "changedTouches", { value: [touch] });
      Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : [touch] });
      Object.defineProperty(event, "targetTouches", { value: type === "touchend" ? [] : [touch] });
      element.dispatchEvent(event);
    }
  });
  await expect(page.getByRole("heading", { name: "Spend smarter" })).toBeVisible();
  await page.waitForTimeout(380);
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByRole("heading", { name: "A little about you" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Spend smarter" })).toBeVisible();
});

test("profile validation and exact opening centavos commit atomically and persist", async ({
  context,
  page,
}) => {
  await page.goto("/setup?step=3");
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeDisabled();
  await page.getByRole("radio", { name: /^Teacher/ }).check();
  await page.getByLabel("Preferred name").fill("x".repeat(51));
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("50 characters");
  await page.getByLabel("Preferred name").fill("Sam");
  await page.waitForTimeout(380);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const amount = page.getByRole("textbox", { name: "Starting available balance" });
  await amount.fill("12.345");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("alert")).toContainText("two decimal places");
  await amount.fill("123.45");
  await page.getByRole("button", { name: "Finish setup" }).dblclick();
  await expect(page.getByRole("heading", { name: "Welcome to RBC", exact: true })).toBeVisible();
  await dismiss(page);
  await expect(page.getByRole("heading", { name: "Hello, Sam" })).toBeVisible();
  await expect(page.getByText("₱123.45", { exact: true })).toBeVisible();
  const l = await lab(context);
  const s = await state(l);
  expect(s.data.userProfiles).toHaveLength(1);
  expect(s.data.transactions).toMatchObject([
    { kind: "opening", amountCentavos: 12345, sourceId: "rbc-initial-balance-v1" },
  ]);
  expect(s.data.categories.some((c) => c.id === "income_salary")).toBeTruthy();
  expect(s.preferences.pendingStartingBalance.imported).toBe(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hello, Sam" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Know your money" })).toHaveCount(0);
  expect((await state(l)).data.transactions).toHaveLength(1);
});

for (const role of ["Student", "School Personnel"])
  test(`${role} defaults and optional zero starting funds`, async ({ context, page }) => {
    await newProfile(page, role, "");
    await dismiss(page);
    const l = await lab(context);
    const s = await state(l);
    expect(s.data.userProfiles).toHaveLength(1);
    expect(s.data.transactions).toEqual([]);
    expect(s.preferences.appearance).toBe("light");
    expect(s.preferences.role).toBe(role === "Student" ? "student" : "schoolStaff");
    expect(
      s.data.categories.some(
        (c) => c.id === (role === "Student" ? "income_allowance" : "income_salary")
      )
    ).toBe(true);
  });

test("concurrent first-profile submissions reject stale drafts and preserve first winner", async ({
  context,
  page,
}) => {
  await page.goto("/setup?step=3");
  const l = await lab(context);
  const result = await l.evaluate(async () => {
    const a = await window.rbcRepositoryLab.open(),
      b = await window.rbcRepositoryLab.open();
    const defaults = (await a.snapshot()).preferences;
    const p = {
      ...defaults,
      onboardingComplete: true,
      role: "student",
      preferredName: "First",
      pendingStartingBalance: {
        sourceId: "rbc-initial-balance-v1",
        centavos: 101,
        imported: false,
      },
    };
    const results = await Promise.allSettled([
      a.createProfile(p),
      b.createProfile({
        ...p,
        preferredName: "Stale",
        pendingStartingBalance: { ...p.pendingStartingBalance, centavos: 999 },
      }),
    ]);
    const before = await a.snapshot();
    const repeated = await b.createProfile(p).then(
      () => "accepted",
      (e) => e.name
    );
    const after = await a.snapshot();
    a.close();
    b.close();
    return {
      statuses: results.map((r) => r.status),
      error: results[1].reason?.name,
      before,
      after,
      repeated,
    };
  });
  expect(result.statuses).toEqual(["fulfilled", "rejected"]);
  expect(result.error).toBe("ProfileExistsError");
  expect(result.repeated).toBe("ProfileExistsError");
  expect(result.after).toEqual(result.before);
  expect(result.after.preferences.preferredName).toBe("First");
  expect(result.after.data.transactions[0].amountCentavos).toBe(101);
  await expect(page.getByRole("heading", { name: "Welcome to RBC", exact: true })).toBeVisible();
  await dismiss(page);
  await expect(page.getByRole("heading", { name: "Hello, First" })).toBeVisible();
});

test("protected routes, five tabs, browser Back and direct refresh use Router state", async ({
  page,
}) => {
  await page.goto("/savings");
  await expect(page).toHaveURL(/\/setup/);
  await newProfile(page);
  await dismiss(page);
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  expect(await nav.getByRole("link").allTextContents()).toEqual([
    "Home",
    "Activity",
    "Budget",
    "Savings",
    "More",
  ]);
  await nav.getByRole("link", { name: "Activity", exact: true }).click();
  await expect(page.getByRole("heading", { name: "No transactions yet" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Activity", exact: true })).toHaveAttribute(
    "aria-current",
    "page"
  );
  await nav.getByRole("link", { name: "Budget", exact: true }).click();
  await expect(page).toHaveURL(/\/budget$/);
  await expect(page.getByRole("heading", { name: "No budget for this period" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/activity$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "No transactions yet" })).toBeVisible();
  await page.goto("/setup");
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(".rbc-splash")).toHaveCount(0);
});

test("external reset freezes old drafts; reload routes safely to a fresh profile", async ({
  context,
  page,
}) => {
  await page.goto("/setup?step=3");
  await page.getByRole("radio", { name: /^Student/ }).check();
  await page.getByLabel("Preferred name").fill("Old draft");
  const l = await lab(context);
  const result = await l.evaluate(async () => {
    const stale = await window.rbcRepositoryLab.open();
    const defaults = (await stale.snapshot()).preferences;
    const writer = await window.rbcRepositoryLab.open();
    await writer.reset("DELETE");
    const result = await stale
      .createProfile({
        ...defaults,
        onboardingComplete: true,
        role: "teacher",
        preferredName: "Stale",
      })
      .then(
        () => "accepted",
        (e) => e.name
      );
    stale.close();
    writer.close();
    return result;
  });
  expect(result).toBe("StaleWriterError");
  await expect(page.getByRole("heading", { name: "Your local records changed" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue", exact: true })).not.toBeVisible();
  await page.getByRole("button", { name: "Reload local profile" }).click();
  await expect(page.getByRole("heading", { name: "A little about you" })).toBeVisible();
  await expect(page.getByLabel("Preferred name")).toHaveValue("");
  expect((await state(l)).data.userProfiles).toEqual([]);
});

test("external replacement invalidates a returning profile without overwriting restored records", async ({
  context,
  page,
}) => {
  await newProfile(page);
  await dismiss(page);
  const l = await lab(context);
  await l.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open();
    const backup = await r.backup();
    backup.preferences.preferredName = "Restored";
    backup.data.userProfiles[0].preferredName = "Restored";
    await r.replaceBackup(backup);
    r.close();
  });
  await expect(page.getByRole("heading", { name: "Your local records changed" })).toBeVisible();
  await page.getByRole("button", { name: "Reload local profile" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Restored" })).toBeVisible();
});

test("storage failure is recoverable without initializing a replacement profile", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB);
    const injectedOpen = function (name, version) {
      if (name === "rbc-finances-browser" && !sessionStorage.getItem("retry"))
        throw new DOMException("Storage temporarily unavailable", "SecurityError");
      return open(name, version);
    };
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: { open: injectedOpen },
    });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Unable to open local records" })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("No new profile will be created");
  await page.evaluate(() => sessionStorage.setItem("retry", "1"));
  await page.getByRole("button", { name: "Reload local profile" }).click();
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
});

test("blocked upgrade and changed/incompatible connections have explicit recovery", async ({
  context,
  page,
}) => {
  const l = await lab(context);
  await l.evaluate(async () => {
    window.blocker = await window.rbcRepositoryLab.open({ version: 1 });
    window.blocker.connection.onversionchange = null;
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Close another RBC tab" })).toBeVisible();
  await l.evaluate(() => window.blocker.close());
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
  await l.evaluate(async () => {
    window.newVersion = await new Promise((resolve, reject) => {
      const r = indexedDB.open("rbc-finances-browser", 3);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  });
  await expect(page.getByRole("heading", { name: "Reload your connection" })).toBeVisible();
  await page.getByRole("button", { name: "Reload local profile" }).click();
  await expect(page.getByRole("heading", { name: "Reload your connection" })).toBeVisible();
  await l.evaluate(() => window.newVersion.close());
});

test("theme, reduced motion and tutorial state persist; keyboard focus is contained", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newProfile(page);
  await expect(page.locator("#tour-heading")).toBeFocused();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator(".rbc-spotlight")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("link", { name: "More", exact: true }).click();
  await page.getByRole("link", { name: /^Settings/ }).click();
  const appearance = page.getByRole("group", { name: "Appearance" });
  await appearance.getByRole("radio", { name: "Dark" }).check();
  await page.getByRole("group", { name: "Motion" }).getByRole("radio", { name: "Reduced" }).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(appearance.getByRole("radio", { name: "Dark" })).toBeChecked();
  await appearance.getByRole("radio", { name: "System" }).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "system");
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    "rgb(25, 18, 28)"
  );
  await page.getByRole("button", { name: "Go back" }).click();
  await page.getByRole("button", { name: "Replay introduction tour" }).click();
  for (let i = 0; i < 7; i++) await page.keyboard.press("Tab");
  expect(
    await page.evaluate(() => document.querySelector("dialog").contains(document.activeElement))
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Replay introduction tour" })).toBeFocused();
});

test("mobile, tablet, desktop and larger text remain readable without overflow", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await newProfile(page);
  await dismiss(page);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    const nav = await page.locator(".rbc-bottom-nav").boundingBox();
    expect(nav.y + nav.height).toBeLessThanOrEqual(901);
  }
  if (info.project.name === "chromium") {
    await mkdir("artifacts/phase07d1", { recursive: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "artifacts/phase07d1/home-mobile.png", fullPage: true });
    await page.getByRole("link", { name: "More", exact: true }).click();
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: "artifacts/phase07d1/more-desktop.png", fullPage: true });
  }
  await page.evaluate(() => {
    for (const el of document.querySelectorAll(
      ".rbc-shell h1,.rbc-shell h2,.rbc-shell p,.rbc-shell small,.rbc-shell b,.rbc-shell dt,.rbc-shell dd,.rbc-shell label,.rbc-shell select"
    ))
      el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * 1.6}px`;
  });
  await page.setViewportSize({ width: 390, height: 550 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("link", { name: "More", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/more$/);
});
