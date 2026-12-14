import { test, expect } from "@playwright/test";

const runtimeErrors = new WeakMap();
test("persistent-storage request has a bounded permission response without changing records", async ({
  page,
}) => {
  await ready(page);
  await page.getByRole("button", { name: "Request persistent storage" }).click();
  await expect(page.locator(".storage-note")).toContainText(
    /Persistent mode|No storage decision received|Persistence requests are unavailable|Could not request/,
    { timeout: 12000 }
  );
  await expect(page.getByRole("button", { name: "Request persistent storage" })).toBeEnabled();
  await expect(page.getByTestId("record-count")).toHaveText("0");
});
test.beforeEach(async ({ page }) => {
  const errors = [];
  runtimeErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page)).toEqual([]);
});

test("invalid or unsafe centavos and calendar dates cannot mutate the ledger", async ({ page }) => {
  await ready(page);
  const result = await page.evaluate(async () => {
    const db = new window.rbcProof.ProofDatabase(
      await window.rbcProof.openDatabase("validation-proof")
    );
    const before = await db.snapshot();
    let rejected = 0;
    for (const record of [
      { id: "float", amountCentavos: 100.5, occurredOn: "2026-12-12" },
      { id: "unsafe", amountCentavos: Number.MAX_SAFE_INTEGER + 1, occurredOn: "2026-12-12" },
      { id: "negative", amountCentavos: -1, occurredOn: "2026-12-12" },
      { id: "date", amountCentavos: 1, occurredOn: "2026-02-30" },
    ]) {
      try {
        await db.appendBatch([record], 1);
      } catch {
        rejected++;
      }
    }
    const after = await db.snapshot();
    db.close();
    return { before, after, rejected };
  });
  expect(result.rejected).toBe(4);
  expect(result.after).toEqual(result.before);
});

async function ready(page, route = "/proof") {
  await page.goto(route);
  await expect(page.getByRole("status")).toContainText("Browser database ready");
}

test("production routes, local assets, mobile/tablet/desktop layouts and theme", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await ready(page);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    await expect(page.getByRole("heading", { name: /financial peace/ })).toBeVisible();
  }
  expect(await page.evaluate(() => document.fonts.check('14px "PlusJakartaSans_400Regular"'))).toBe(
    true
  );
  await expect(page.getByLabel("Royal British College crest")).toBeVisible();
  expect(await page.locator("svg").count()).toBeGreaterThan(4);
  await expect(page.getByTestId("balance")).toHaveText("₱0.00");
  await page.getByLabel("Appearance", { exact: true }).selectOption("dark");
  await expect(page.getByRole("status")).toContainText("Appearance preference committed");
  expect(await page.evaluate(() => document.documentElement.dataset.appearance)).toBe("dark");
  await page.getByLabel("Appearance", { exact: true }).selectOption("system");
  await expect(page.getByRole("status")).toContainText("Appearance preference committed");
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    "rgb(25, 18, 28)"
  );
  await page.getByRole("link", { name: "Persistence proof" }).click();
  await expect(page).toHaveURL(/\/proof$/);
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Browser database ready");
  expect(errors).toEqual([]);
});

test("HeroUI button/input, date, preferences and integer records survive reload", async ({
  page,
}) => {
  await ready(page);
  await page.getByLabel("Test record date").fill("2026-12-11");
  await page.getByRole("button", { name: "Add test record", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Test record committed");
  await expect(page.getByTestId("balance")).toHaveText("₱100.50");
  await page.getByLabel("Test note", { exact: true }).fill("Synthetic preference");
  await page.getByRole("button", { name: "Save test preferences" }).click();
  await expect(page.getByRole("status")).toContainText("Test preferences committed");
  await page.getByLabel("Reduce decorative motion").check();
  await expect(page.getByRole("status")).toContainText("Motion preference committed");
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Browser database ready");
  await expect(page.getByTestId("record-count")).toHaveText("1");
  await expect(page.getByLabel("Test note", { exact: true })).toHaveValue("Synthetic preference");
  await expect(page.getByLabel("Reduce decorative motion")).toBeChecked();
  const record = await page.evaluate(async () => {
    const db = new window.rbcProof.ProofDatabase(await window.rbcProof.openDatabase());
    const snapshot = await db.snapshot();
    db.close();
    return snapshot.entries[0];
  });
  expect(record.amountCentavos).toBe(10050);
  expect(record.occurredOn).toBe("2026-12-11");
});

test("accessible dialog traps focus, Escape restores trigger and reset is confirmed", async ({
  page,
}) => {
  await ready(page);
  const trigger = page.getByRole("button", { name: "Reset synthetic data", exact: true });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Close reset dialog" })).toBeFocused();
  for (let index = 0; index < 8; index++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() => document.querySelector("dialog").contains(document.activeElement))
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(page.getByRole("button", { name: "Confirm reset" })).toBeDisabled();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Confirm reset" }).click();
  await expect(page.getByRole("status")).toContainText("reset atomically");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("duplicate request abort rolls back complete batch and revision", async ({ page }) => {
  await ready(page);
  await page.getByRole("button", { name: "Add test record", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Test record committed");
  const before = await page.getByTestId("generation").textContent();
  await page.getByRole("button", { name: "Test rollback" }).click();
  await expect(page.getByRole("status")).toContainText("entire write was rolled back");
  await expect(page.getByTestId("record-count")).toHaveText("1");
  expect(await page.getByTestId("generation").textContent()).toBe(before);
});

test("promise resolves after commit; readonly snapshots match committed revisions", async ({
  page,
}) => {
  await ready(page);
  const result = await page.evaluate(async () => {
    const { openDatabase, ProofDatabase } = window.rbcProof;
    const connection = await openDatabase("snapshot-proof");
    const db = new ProofDatabase(connection);
    let completed = false;
    const original = connection.transaction.bind(connection);
    connection.transaction = (...args) => {
      const tx = original(...args);
      if (args[1] === "readwrite")
        tx.addEventListener("complete", () => {
          completed = true;
        });
      return tx;
    };
    const write = db.appendBatch(
      [
        { id: "a", amountCentavos: 10050, occurredOn: "2026-12-12" },
        { id: "b", amountCentavos: 50, occurredOn: "2026-12-12" },
      ],
      1
    );
    const during = db.snapshot();
    await write;
    const afterCommit = completed;
    const snapshot = await during;
    db.close();
    return { afterCommit, snapshot };
  });
  expect(result.afterCommit).toBe(true);
  expect(result.snapshot.entries).toHaveLength(2);
  expect(result.snapshot.state.revision).toBe(1);
});

test("two tabs serialize read-check-write and invalidate visible snapshots", async ({
  page,
  context,
}) => {
  await ready(page);
  const other = await context.newPage();
  await ready(other);
  const increment = (tab) =>
    tab.evaluate(async () => {
      const db = new window.rbcProof.ProofDatabase(await window.rbcProof.openDatabase());
      await Promise.all(Array.from({ length: 10 }, () => db.incrementVisits(1)));
      db.close();
    });
  await Promise.all([increment(page), increment(other)]);
  expect(
    await page.evaluate(async () => {
      const db = new window.rbcProof.ProofDatabase(await window.rbcProof.openDatabase());
      const value = (await db.snapshot()).preferences.visits;
      db.close();
      return value;
    })
  ).toBe(20);
  await page.getByRole("button", { name: "Add test record", exact: true }).click();
  await expect(other.getByTestId("record-count")).toHaveText("1");
});

test("reset blocks stale suspended writers without messages; tombstone survives reopen", async ({
  page,
  context,
}) => {
  await ready(page);
  const oldTab = await context.newPage();
  await ready(oldTab);
  await oldTab.evaluate(async () => {
    window.oldWriter = new window.rbcProof.ProofDatabase(await window.rbcProof.openDatabase());
    window.oldGeneration = (await window.oldWriter.snapshot()).state.generation;
  });
  await page.getByRole("button", { name: "Reset synthetic data", exact: true }).click();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Confirm reset" }).click();
  await expect(page.getByRole("status")).toContainText("reset atomically");
  await expect(oldTab.getByRole("status")).toContainText("out of date");
  const result = await oldTab.evaluate(async () => {
    const db = window.oldWriter;
    let error;
    try {
      await db.appendBatch(
        [{ id: "zombie", amountCentavos: 50, occurredOn: "2026-12-12" }],
        window.oldGeneration
      );
    } catch (failure) {
      error = failure.name;
    }
    db.close();
    const reopened = new window.rbcProof.ProofDatabase(await window.rbcProof.openDatabase());
    const snapshot = await reopened.snapshot();
    reopened.close();
    return { error, snapshot };
  });
  expect(result.error).toBe("StaleWriterError");
  expect(result.snapshot.entries).toEqual([]);
  expect(result.snapshot.preferences).toEqual({
    appearance: "light",
    reducedMotion: false,
    note: "",
    visits: 0,
  });
  expect(result.snapshot.state.generation).toBe(2);
});

test("v1 -> v2 upgrade preserves rows/preferences and closes on versionchange", async ({
  page,
}) => {
  await ready(page);
  const result = await page.evaluate(async () => {
    const { openDatabase, ProofDatabase } = window.rbcProof;
    let versionChanged = false;
    const old = new ProofDatabase(
      await openDatabase("upgrade-proof", 1, undefined, () => {
        versionChanged = true;
      })
    );
    await old.appendBatch([{ id: "v1", amountCentavos: 10050, occurredOn: "2026-12-12" }], 1);
    await old.savePreferences(
      { appearance: "dark", reducedMotion: true, note: "v1", visits: 2 },
      1
    );
    const before = await old.snapshot();
    const next = new ProofDatabase(await openDatabase("upgrade-proof", 2));
    const after = await next.snapshot();
    const version = next.connection.version;
    const stores = Array.from(next.connection.objectStoreNames);
    next.close();
    return { versionChanged, version, stores, before, after };
  });
  expect(result.versionChanged).toBe(true);
  expect(result.version).toBe(2);
  expect(result.stores).toContain("migrations");
  expect(result.after).toEqual(result.before);
});

test("blocked upgrade waits until old connection closes", async ({ page }) => {
  await ready(page);
  const result = await page.evaluate(async () => {
    const raw = await new Promise((resolve, reject) => {
      const opening = indexedDB.open("blocked-proof", 1);
      opening.onupgradeneeded = () => {
        const db = opening.result;
        db.createObjectStore("entries", { keyPath: "id" });
        db.createObjectStore("preferences").put(window.rbcProof.defaultPreferences(), "main");
        db.createObjectStore("control").put({ generation: 1, revision: 0 }, "state");
      };
      opening.onerror = () => reject(opening.error);
      opening.onsuccess = () => resolve(opening.result);
    });
    let blocked = false;
    const upgraded = await window.rbcProof.openDatabase("blocked-proof", 2, () => {
      blocked = true;
      raw.close();
    });
    const version = upgraded.version;
    upgraded.close();
    return { blocked, version };
  });
  expect(result).toEqual({ blocked: true, version: 2 });
});

test("unavailable initialization is recoverable and never uses memory fallback", async ({
  context,
  page,
}) => {
  await context.addInitScript(() => {
    window.originalIDB = indexedDB;
    Object.defineProperty(window, "indexedDB", { value: undefined, configurable: true });
  });
  await page.goto("/proof");
  await expect(page.getByRole("status")).toContainText("storage is unavailable");
  await expect(page.getByRole("button", { name: "Add test record", exact: true })).toBeDisabled();
  await page.evaluate(() =>
    Object.defineProperty(window, "indexedDB", { value: window.originalIDB, configurable: true })
  );
  await page.getByRole("button", { name: "Retry initialization" }).click();
  await expect(page.getByRole("status")).toContainText("Browser database ready");
});

test("injected quota exception aborts batch without losing previous state", async ({ page }) => {
  await ready(page);
  const result = await page.evaluate(async () => {
    const { openDatabase, ProofDatabase, storageMessage } = window.rbcProof;
    const db = new ProofDatabase(await openDatabase("quota-proof"));
    const before = await db.snapshot();
    const original = IDBObjectStore.prototype.add;
    let count = 0;
    let message;
    IDBObjectStore.prototype.add = function (...args) {
      if (++count === 2) throw new DOMException("Injected quota", "QuotaExceededError");
      return original.apply(this, args);
    };
    try {
      await db.appendBatch(
        [
          { id: "first", amountCentavos: 1, occurredOn: "2026-12-12" },
          { id: "second", amountCentavos: 1, occurredOn: "2026-12-12" },
        ],
        1
      );
    } catch (error) {
      message = storageMessage(error);
    } finally {
      IDBObjectStore.prototype.add = original;
    }
    const after = await db.snapshot();
    db.close();
    return { message, before, after };
  });
  expect(result.message).toContain("Browser storage is full");
  expect(result.after).toEqual(result.before);
});

test("storage-event fallback invalidates tabs without BroadcastChannel", async ({
  context,
  page,
}) => {
  await context.addInitScript(() =>
    Object.defineProperty(window, "BroadcastChannel", { value: undefined })
  );
  await ready(page);
  const other = await context.newPage();
  await ready(other);
  await page.getByRole("button", { name: "Add test record", exact: true }).click();
  await expect(other.getByTestId("record-count")).toHaveText("1");
});
