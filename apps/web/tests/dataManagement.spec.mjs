import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";

const baseline = JSON.parse(
  readFileSync(new URL("../../../tests/parity/native-baseline.json", import.meta.url), "utf8")
);
const native = baseline.find(({ label }) => label === "roundtrip").backup;
const opening = baseline.find(({ label }) => label === "opening-once").backup;
const empty = baseline.find(({ label }) => label === "empty").backup;
const database = "rbc-finances-browser";
const hint = `rbc.financial.${database}`;

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

async function profile(page, name = "Current") {
  await page.goto("/setup?step=3");
  await page.getByRole("radio", { name: /^Student/ }).check();
  await page.getByLabel("Preferred name").fill(name);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("textbox", { name: "Starting available balance" }).fill("10.23");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.getByRole("button", { name: "Skip tour" }).click();
  await page.getByRole("link", { name: "More", exact: true }).click();
  await expect(page.getByRole("heading", { name: "More", exact: true })).toBeVisible();
}

function state(page) {
  return page.evaluate(async (name) => {
    const read = (request) =>
      new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const db = await read(indexedDB.open(name));
    try {
      const stores = Array.from(db.objectStoreNames);
      const tx = db.transaction(stores, "readonly");
      return Object.fromEntries(
        await Promise.all(
          stores.map(async (store) => [store, await read(tx.objectStore(store).getAll())])
        )
      );
    } finally {
      db.close();
    }
  }, database);
}

async function upload(dialog, payload, mimeType = "application/json") {
  const buffer = Buffer.isBuffer(payload) ? payload : Buffer.from(JSON.stringify(payload));
  await dialog
    .getByLabel("Choose a JSON backup")
    .setInputFiles({ name: "RBC-Backup.json", mimeType, buffer });
}

async function chooseRestore(page) {
  await page.getByRole("button", { name: "Restore backup", exact: true }).click();
  return page.getByRole("dialog");
}

async function startDownload(page) {
  await page.getByRole("button", { name: "Back up data", exact: true }).click();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON backup" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/^RBC-Backup-\d{4}-\d{2}-\d{2}\.json$/);
  expect(await download.failure()).toBeNull();
  const path = await download.path();
  const raw = await readFile(path);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  return { path, raw };
}

function injectCommitFailure(page, reload = false) {
  return page.evaluate((interrupt) => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "control" && this.transaction.mode === "readwrite") {
        IDBObjectStore.prototype.put = put;
        if (interrupt) {
          this.transaction.abort();
          window.location.reload();
        }
        throw new DOMException("Simulated final write failure", "QuotaExceededError");
      }
      return put.apply(this, args);
    };
  }, reload);
}

test("Android backup restores from onboarding and PWA files round-trip without merging", async ({
  page,
}) => {
  await page.goto("/setup");
  let dialog = await chooseRestore(page);
  await upload(dialog, native);
  await expect(dialog.getByRole("region", { name: "Backup summary" })).toContainText(
    native.preferences.preferredName
  );
  await expect(dialog.getByRole("region", { name: "Historical savings warning" })).toContainText(
    "2026-11-30"
  );
  const replace = dialog.getByRole("button", { name: "Replace with this backup" });
  await expect(replace).toBeDisabled();
  expect((await state(page)).userProfiles).toEqual([]);
  await dialog.getByRole("checkbox", { name: /understand/ }).check();
  await replace.click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/savings");
  await expect(
    page.getByRole("region", { name: "Historical savings discrepancies" })
  ).toBeVisible();
  await page.getByRole("link", { name: "More", exact: true }).click();

  const { raw } = await startDownload(page);
  const exported = JSON.parse(raw.toString("utf8"));
  expect({ ...exported, exportedAt: native.exportedAt }).toEqual(native);

  await page.goto("/activity");
  await page.getByRole("button", { name: "Quick add transaction" }).click();
  const entry = page.getByRole("dialog", { name: "Add transaction" });
  await entry.getByLabel("Amount").fill("0.75");
  await entry.getByRole("button", { name: "Save expense" }).click();
  await expect(entry).toHaveCount(0);
  expect((await state(page)).transactions).toHaveLength(native.data.transactions.length + 1);
  await page.getByRole("link", { name: "More", exact: true }).click();

  dialog = await chooseRestore(page);
  await upload(dialog, raw);
  await dialog.getByRole("checkbox", { name: /understand/ }).check();
  await dialog.getByRole("button", { name: "Replace with this backup" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/more");
  const again = JSON.parse((await startDownload(page)).raw.toString("utf8"));
  expect({ ...again, exportedAt: native.exportedAt }).toEqual(native);
});

test("corrupt backup files and a failed final restore write leave all stores intact", async ({
  page,
}) => {
  await profile(page);
  const before = await state(page);
  const dialog = await chooseRestore(page);
  const invalidReference = structuredClone(native);
  invalidReference.data.transactions.find((row) => row.kind === "income").categoryId = "missing";
  const negative = structuredClone(native);
  negative.data.transactions.find((row) => row.kind === "withdrawal").amountCentavos = 30001;
  for (const [payload, message] of [
    [Buffer.from("{broken"), "not valid JSON"],
    [Buffer.from([0xff]), "not valid UTF-8"],
    [Buffer.alloc(10 * 1024 * 1024 + 1), "exceeds the 10 MB limit"],
    [{ ...opening, application: "another.app" }, "belongs to another application"],
    [{ ...opening, schemaVersion: 4 }, "version is unsupported"],
    [invalidReference, "Invalid transaction category relationship"],
    [negative, "negative savings balance"],
  ]) {
    await upload(dialog, payload);
    await expect(dialog.getByRole("alert")).toContainText(message);
    await expect(dialog.getByRole("button", { name: "Replace with this backup" })).toHaveCount(0);
  }
  expect(await state(page)).toEqual(before);

  await upload(dialog, opening);
  await expect(dialog.getByRole("region", { name: "Backup summary" })).toBeVisible();
  await injectCommitFailure(page);
  await dialog.getByRole("button", { name: "Replace with this backup" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Simulated final write failure");
  expect(await state(page)).toEqual(before);
  await expect(page).toHaveURL(/\/more$/);
});

test("a restore preview cannot overwrite changes committed by another tab", async ({
  page,
  context,
}) => {
  await profile(page);
  const dialog = await chooseRestore(page);
  await upload(dialog, opening);
  await expect(dialog.getByRole("region", { name: "Backup summary" })).toBeVisible();

  const second = await context.newPage();
  await second.goto("/settings");
  await second.getByLabel("Preferred name").fill("Other tab edit");
  await second.getByRole("button", { name: "Save settings" }).click();
  await expect(second.getByText("Settings saved.", { exact: true })).toBeVisible();
  const afterEdit = await state(second);

  await dialog.getByRole("button", { name: "Replace with this backup" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Local records changed during this review");
  expect(await state(second)).toEqual(afterEdit);
});

test("an empty Android backup needs typed confirmation before replacing an existing profile", async ({
  page,
}) => {
  await profile(page);
  const before = await state(page);
  const dialog = await chooseRestore(page);
  await upload(dialog, empty);
  await expect(dialog.getByRole("region", { name: "Backup summary" })).toContainText(
    "No saved profile"
  );
  const replace = dialog.getByRole("button", { name: "Replace with this backup" });
  await expect(replace).toBeDisabled();
  expect(await state(page)).toEqual(before);
  await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
  await replace.click();
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
  const restored = await state(page);
  expect(restored.preferences[0]).toEqual(empty.preferences);
  expect(restored.userProfiles).toEqual([]);
  expect(restored.transactions).toEqual([]);
});

test("interrupted deletion rolls back and a committed deletion returns to onboarding", async ({
  page,
  context,
}) => {
  await profile(page);
  const saved = await startDownload(page);
  const before = await state(page);
  const second = await context.newPage();
  await second.goto("/more");
  await expect(second.getByRole("heading", { name: "More", exact: true })).toBeVisible();
  await page.bringToFront();
  await page.evaluate(() => localStorage.setItem("unrelated-site-key", "keep"));

  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "Delete local account" });
  let field = dialog.getByLabel("Type DELETE to confirm");
  let confirm = dialog.getByRole("button", { name: "Delete account and local records" });
  for (const typo of ["delete", "DELETE ", "DELETE extra"]) {
    await field.fill(typo);
    await expect(confirm).toBeDisabled();
  }
  await field.fill("DELETE");
  await injectCommitFailure(page, true);
  await Promise.all([page.waitForEvent("framenavigated"), confirm.click()]);
  await expect(page.getByRole("heading", { name: "More", exact: true })).toBeVisible();
  expect(await state(page)).toEqual(before);
  await expect(second.getByRole("heading", { name: "More", exact: true })).toBeVisible();

  await page.evaluate((key) => {
    const remove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (name) {
      if (name === key) {
        Storage.prototype.removeItem = remove;
        throw new Error("Simulated interruption of token cleanup after commit");
      }
      return remove.call(this, name);
    };
  }, hint);
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Delete local account" });
  field = dialog.getByLabel("Type DELETE to confirm");
  confirm = dialog.getByRole("button", { name: "Delete account and local records" });
  await field.fill("DELETE");
  await confirm.click();
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
  const blank = await state(page);
  for (const key of [
    "userProfiles",
    "transactions",
    "savingsGoals",
    "budgets",
    "categories",
    "appMetadata",
  ])
    expect(blank[key]).toEqual([]);
  expect(blank.preferences[0]).toMatchObject({
    onboardingComplete: false,
    role: null,
    preferredName: null,
    tutorialDismissed: false,
    pendingStartingBalance: null,
  });
  expect(blank.control[0].generation).toBe(before.control[0].generation + 1);
  expect(await page.evaluate((key) => localStorage.getItem(key), hint)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("unrelated-site-key"))).toBe("keep");
  expect(await readFile(saved.path)).toEqual(saved.raw);
  await expect(second.getByRole("heading", { name: "Your local records changed" })).toBeVisible();
  await page.goto("/activity");
  await expect(page).toHaveURL(/\/setup/);
});
