import { test, expect } from "@playwright/test";

async function openLab(context) {
  const page = await context.newPage();
  await page.goto("/repository-lab");
  await page.waitForFunction(() => window.rbcRepositoryLab);
  return page;
}
async function seed(page) {
  await page.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open();
    const defaults = (await r.snapshot()).preferences;
    await r.createProfile({
      ...defaults,
      onboardingComplete: true,
      role: "student",
      preferredName: "Existing",
      tutorialDismissed: true,
    });
    r.close();
  });
}
test("slow initialization replaces splash hold with actual loading then continues", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB);
    const injectedOpen = function (name, version) {
      const r = open(name, version);
      if (name === "rbc-finances-browser")
        Object.defineProperty(r, "onsuccess", {
          set(handler) {
            r.addEventListener("success", (event) =>
              setTimeout(() => handler.call(r, event), 3500)
            );
          },
        });
      return r;
    };
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: { open: injectedOpen },
    });
  });
  await page.goto("/");
  await expect(page.locator(".rbc-real-loading")).toContainText("Opening your local records");
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
  expect(errors).toEqual([]);
});
test("failed first-profile preference write rolls back profile, opening funds and categories", async ({
  context,
}) => {
  const l = await openLab(context);
  const result = await l.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open();
    const before = await r.snapshot();
    const put = IDBObjectStore.prototype.put;
    let error;
    try {
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === "preferences")
          throw new DOMException("Injected profile quota failure", "QuotaExceededError");
        return put.apply(this, args);
      };
      await r.createProfile({
        ...before.preferences,
        onboardingComplete: true,
        role: "teacher",
        pendingStartingBalance: {
          sourceId: "rbc-initial-balance-v1",
          centavos: 999,
          imported: false,
        },
      });
    } catch (failure) {
      error = failure.name;
    } finally {
      IDBObjectStore.prototype.put = put;
    }
    const after = await r.snapshot();
    r.close();
    return { before, after, error };
  });
  expect(result.error).toBe("QuotaExceededError");
  expect(result.after).toEqual(result.before);
});
test("inconsistent existing-data startup cannot fall through to a new profile", async ({
  context,
  page,
}) => {
  const l = await openLab(context);
  await seed(l);
  await l.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open();
    const s = await r.snapshot();
    await new Promise((resolve, reject) => {
      const tx = r.connection.transaction("preferences", "readwrite");
      tx.objectStore("preferences").put({ ...s.preferences, onboardingComplete: false }, "main");
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
    r.close();
  });
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "Unable to open local records" })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Stored profile and records disagree");
  await expect(page.getByRole("heading", { name: "Know your money" })).toHaveCount(0);
  const count = await l.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open();
    const s = await r.snapshot();
    r.close();
    return s.data.userProfiles.length;
  });
  expect(count).toBe(1);
});
test("externally deleted initialized profiles guard old URLs and browser history", async ({
  context,
  page,
}) => {
  const l = await openLab(context);
  await seed(l);
  await page.goto("/budget");
  await expect(page.getByRole("heading", { name: "Budget", level: 1, exact: true })).toBeVisible();
  await l.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open();
    await r.reset("DELETE");
    r.close();
  });
  await expect(page.getByRole("heading", { name: "Your local records changed" })).toBeVisible();
  await page.getByRole("button", { name: "Reload local profile" }).click();
  await expect(page).toHaveURL(/\/setup/);
  await page.goto("/more");
  await expect(page).toHaveURL(/\/setup/);
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
});
