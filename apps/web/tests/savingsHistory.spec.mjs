import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const baseline = JSON.parse(
  readFileSync(new URL("../../../tests/parity/native-baseline.json", import.meta.url), "utf8")
);
const legacy = baseline.find((row) => row.label === "roundtrip").backup;
const expected = JSON.parse(
  readFileSync(
    new URL("../../../tests/parity/savings-integrity-expectations.json", import.meta.url),
    "utf8"
  )
);
const errors = new WeakMap();
test.beforeEach(async ({ page }) => {
  const captured = [];
  errors.set(page, captured);
  page.on("pageerror", (e) => captured.push(e.message));
  await page.goto("/repository-lab");
  await page.waitForFunction(() => !!window.rbcRepositoryLab);
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));
test("IndexedDB historical integrity matches SQLite expectations and legacy compatibility", async ({
  page,
}) => {
  const actual = await page.evaluate(async (backup) => {
    const r = await window.rbcRepositoryLab.open({ name: "savings-integrity-fixture" });
    try {
      return await window.rbcRepositoryLab.runSavingsIntegrity(
        {
          initialize: (p) => r.initialize(p),
          call: (name, ...args) => r.call(name, ...args),
          backup: () => r.backup(),
          replace: (b) => r.replaceBackup(b),
        },
        backup
      );
    } finally {
      r.close();
    }
  }, legacy);
  expect(actual).toEqual(expected);
});
test("historical rejection preserves preferences, rows, generation and revision", async ({
  page,
}) => {
  const result = await page.evaluate(async (backup) => {
    const r = await window.rbcRepositoryLab.open({ name: "historical-rollback" });
    await r.replaceBackup(backup);
    const before = await r.snapshot();
    const bad = before.data.savingsGoals[0].id;
    let error;
    try {
      await r.call("createFinancialTransaction", {
        kind: "withdrawal",
        amountCentavos: 1,
        occurredOn: "2026-11-30",
        goalId: bad,
      });
    } catch (e) {
      error = e.name;
    }
    const after = await r.snapshot();
    r.close();
    return { before, after, error };
  }, legacy);
  expect(result.error).toBe("HistoricalSavingsError");
  expect(result.after).toEqual(result.before);
});
test("concurrent funding-date edit and withdrawal cannot commit an invalid history", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const a = await window.rbcRepositoryLab.open({ name: "historical-concurrency" });
    const defaults = (await a.snapshot()).preferences;
    await a.initialize({ ...defaults, onboardingComplete: true, role: "student" });
    const goalId = await a.call("createSavingsGoal", {
      name: "Concurrent goal",
      targetCentavos: 1000,
      icon: "piggy-bank",
    });
    const fund = {
      kind: "contribution",
      amountCentavos: 100,
      occurredOn: "2026-12-10",
      goalId,
      note: "fund",
    };
    await a.call("createFinancialTransaction", fund);
    await a.call("createFinancialTransaction", {
      ...fund,
      occurredOn: "2026-12-12",
      note: "future",
    });
    const id = (await a.call("listFinancialTransactions")).find((t) => t.note === "fund").id;
    const b = await window.rbcRepositoryLab.open({ name: "historical-concurrency" });
    const before = await a.snapshot();
    const outcomes = await Promise.allSettled([
      a.call("updateFinancialTransaction", id, { ...fund, occurredOn: "2026-12-12" }),
      b.call("createFinancialTransaction", {
        kind: "withdrawal",
        amountCentavos: 100,
        occurredOn: "2026-12-11",
        goalId,
      }),
    ]);
    const after = await a.snapshot();
    const diagnostics = await a.call("getSavingsHistoryDiagnostics");
    const summary = await a.call("getLedgerSummary");
    a.close();
    b.close();
    return {
      statuses: outcomes.map((x) => x.status).sort(),
      error: outcomes.find((x) => x.status === "rejected")?.reason.name,
      diagnostics,
      summary,
      revisionDelta: after.revision - before.revision,
    };
  });
  expect(result.statuses).toEqual(["fulfilled", "rejected"]);
  expect(result.error).toBe("HistoricalSavingsError");
  expect(result.revisionDelta).toBe(1);
  expect(result.diagnostics).toEqual([]);
  expect(result.summary.totalFundsCentavos).toBe(0);
});
