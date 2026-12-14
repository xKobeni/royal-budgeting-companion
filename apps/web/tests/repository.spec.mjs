import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const errors = new WeakMap();
test("queued financial drafts, preferences and replacements capture caller inputs", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open({ name: "captured-inputs-finances" });
    const prefs = {
      ...(await r.snapshot()).preferences,
      onboardingComplete: true,
      role: "student",
      preferredName: "Captured",
    };
    const initialize = r.initialize(prefs);
    prefs.preferredName = "Changed externally";
    await initialize;
    const draft = {
      kind: "income",
      categoryId: "income_allowance",
      amountCentavos: 100,
      occurredOn: "2026-12-12",
    };
    const write = r.call("createFinancialTransaction", draft);
    draft.amountCentavos = 200;
    await write;
    const backup = await r.backup();
    const replacement = r.replaceBackup(backup);
    backup.data.transactions[0].amountCentavos = 999;
    await replacement;
    const snapshot = await r.snapshot();
    r.close();
    return snapshot;
  });
  expect(result.preferences.preferredName).toBe("Captured");
  expect(result.data.transactions[0].amountCentavos).toBe(100);
});
test.beforeEach(async ({ page }) => {
  const captured = [];
  errors.set(page, captured);
  page.on("pageerror", (error) => captured.push(error.message));
});
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
});
const baseline = JSON.parse(
  readFileSync(new URL("../../../tests/parity/native-baseline.json", import.meta.url), "utf8")
);
test.beforeEach(async ({ page }) => {
  await page.goto("/repository-lab");
  await page.waitForFunction(() => !!window.rbcRepositoryLab);
});

test("production IndexedDB preserves the frozen oracle with the approved historical rejection", async ({
  page,
}) => {
  const frozen = baseline.find((row) => row.label === "revisions-and-savings").backup.data;
  const result = await page.evaluate(
    async (legacy) => {
      const repo = await window.rbcRepositoryLab.open({ name: "rbc-parity-fixture" });
      try {
        return await window.rbcRepositoryLab.runScenario(
          {
            initialize: (p) => repo.initialize(p),
            call: (name, ...args) => repo.call(name, ...args),
            backup: () => repo.backup(),
            replace: (b) => repo.replaceBackup(b),
          },
          legacy
        );
      } finally {
        repo.close();
      }
    },
    {
      transaction: frozen.transactions.find((t) => t.occurredOn === "2026-11-30"),
      goal: frozen.savingsGoals[0],
    }
  );
  expect(result.trace).toEqual(baseline);
  expect(result.differences).toEqual([
    { operation: "withdrawal-before-funding", result: "rejected", legacyLoadedViaBackup: true },
  ]);
});

test("actual financial writes serialize across connections with consistent snapshots and invalidation", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { open } = window.rbcRepositoryLab;
    // Preferences are obtained from the authoritative empty database defaults.
    const a = await open({ name: "concurrent-finances" });
    const initial = await a.snapshot();
    await a.initialize({ ...initial.preferences, onboardingComplete: true, role: "student" });
    let invalidated = 0;
    const b = await open({
      name: "concurrent-finances",
      onInvalidated: () => {
        invalidated++;
      },
    });
    const write = (repo, index) =>
      repo.call("createFinancialTransaction", {
        kind: "income",
        amountCentavos: 100,
        occurredOn: "2026-12-12",
        categoryId: "income_allowance",
        note: `fixture-${index}`,
      });
    await Promise.all(Array.from({ length: 20 }, (_, i) => write(i % 2 ? a : b, i)));
    const snapshots = await Promise.all([a.snapshot(), b.snapshot()]);
    await new Promise((resolve) => setTimeout(resolve, 1700));
    const summary = await a.call("getLedgerSummary");
    a.close();
    b.close();
    return { snapshots, summary, invalidated };
  });
  expect(result.summary.incomeCentavos).toBe(2000);
  expect(result.snapshots[0]).toEqual(result.snapshots[1]);
  expect(result.snapshots[0].data.transactions).toHaveLength(20);
  expect(result.snapshots[0].revision).toBe(21);
  expect(result.invalidated).toBeGreaterThan(0);
});

test("generation tombstones reject old and already queued writers after reset", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const a = await window.rbcRepositoryLab.open({ name: "reset-finances" });
    const initial = await a.snapshot();
    await a.initialize({ ...initial.preferences, onboardingComplete: true, role: "student" });
    const b = await window.rbcRepositoryLab.open({ name: "reset-finances" });
    const reset = a.reset("DELETE");
    const queued = a.call("createFinancialTransaction", {
      kind: "income",
      amountCentavos: 100,
      occurredOn: "2026-12-12",
      categoryId: "income_allowance",
    });
    const queuedResult = await Promise.allSettled([reset, queued]);
    let oldError;
    try {
      await b.savePreferences({
        ...initial.preferences,
        onboardingComplete: true,
        role: "student",
      });
    } catch (e) {
      oldError = e.name;
    }
    const snapshot = await a.snapshot();
    a.close();
    b.close();
    const reopened = await window.rbcRepositoryLab.open({ name: "reset-finances" });
    const after = await reopened.snapshot();
    reopened.close();
    return { queuedStatus: queuedResult.map((r) => r.status), oldError, snapshot, after };
  });
  expect(result.queuedStatus).toEqual(["fulfilled", "rejected"]);
  expect(result.oldError).toBe("StaleWriterError");
  expect(result.snapshot).toEqual(result.after);
  expect(result.after.generation).toBe(2);
  expect(result.after.data.transactions).toEqual([]);
  expect(result.after.preferences.onboardingComplete).toBe(false);
});

test("duplicate generated IDs and quota failures rollback authoritative rows and revision", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const repo = await window.rbcRepositoryLab.open({ name: "failure-finances" });
    const initial = await repo.snapshot();
    await repo.initialize({ ...initial.preferences, onboardingComplete: true, role: "student" });
    const draft = (name) => ({ name, kind: "expense", icon: "book", tone: "purple" });
    const now = Date.now;
    const random = Math.random;
    Date.now = () => 123456789;
    Math.random = () => 0.5;
    let duplicate;
    await repo.call("createFinancialCategory", draft("First"));
    const beforeDuplicate = await repo.snapshot();
    try {
      await repo.call("createFinancialCategory", draft("Second"));
    } catch (e) {
      duplicate = e.message;
    } finally {
      Date.now = now;
      Math.random = random;
    }
    const afterDuplicate = await repo.snapshot();
    const put = IDBObjectStore.prototype.put;
    let calls = 0;
    let quota;
    IDBObjectStore.prototype.put = function (...args) {
      if (++calls === 2) throw new DOMException("Injected quota", "QuotaExceededError");
      return put.apply(this, args);
    };
    try {
      await repo.call("createFinancialCategory", draft("Quota"));
    } catch (e) {
      quota = e.name;
    } finally {
      IDBObjectStore.prototype.put = put;
    }
    const afterQuota = await repo.snapshot();
    repo.close();
    return { duplicate, quota, beforeDuplicate, afterDuplicate, afterQuota };
  });
  expect(result.duplicate).toContain("identifier");
  expect(result.quota).toBe("QuotaExceededError");
  expect(result.afterDuplicate).toEqual(result.beforeDuplicate);
  expect(result.afterQuota).toEqual(result.beforeDuplicate);
});

test("real v1 financial database upgrades preserve records, close on versionchange, handle blockers and reopen", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    let changed = false;
    const first = await window.rbcRepositoryLab.open({
      name: "upgrade-finances",
      version: 1,
      onVersionChange: () => {
        changed = true;
      },
    });
    const initial = await first.snapshot();
    await first.initialize({ ...initial.preferences, onboardingComplete: true, role: "student" });
    const before = await first.snapshot();
    const second = await window.rbcRepositoryLab.open({ name: "upgrade-finances", version: 2 });
    const after = await second.snapshot();
    const indexes = Array.from(
      second.connection.transaction("transactions").objectStore("transactions").indexNames
    );
    second.close();
    const v1 = await window.rbcRepositoryLab.open({ name: "blocked-finances", version: 1 });
    v1.close();
    const raw = await new Promise((resolve, reject) => {
      const q = indexedDB.open("blocked-finances", 1);
      q.onsuccess = () => resolve(q.result);
      q.onerror = () => reject(q.error);
    });
    let blocked = false;
    const next = await window.rbcRepositoryLab.open({
      name: "blocked-finances",
      onBlocked: () => {
        blocked = true;
        raw.close();
      },
    });
    next.close();
    return { before, after, changed, indexes, blocked };
  });
  expect(result.after).toEqual(result.before);
  expect(result.changed).toBe(true);
  expect(result.blocked).toBe(true);
  expect(result.indexes).toContain("occurredOn");
});

test("portable replacement is atomic, rejects malformed versions, and invalidates older writers", async ({
  page,
}) => {
  const fixture = baseline.find((row) => row.label === "roundtrip").backup;
  const result = await page.evaluate(async (fixture) => {
    const { open, codec } = window.rbcRepositoryLab;
    const a = await open({ name: "portable-finances" });
    const old = await open({ name: "portable-finances" });
    await a.replaceBackup(fixture);
    const raw = codec.serializeBackup(await a.backup(fixture.exportedAt));
    const before = await a.snapshot();
    let rejected = 0;
    for (const change of [{ formatVersion: 2 }, { schemaVersion: 4 }, { application: "other" }]) {
      try {
        await a.replaceBackup({ ...fixture, ...change });
      } catch {
        rejected++;
      }
    }
    const overlap = structuredClone(fixture);
    overlap.data.budgets.push({ ...overlap.data.budgets[0], id: "bad-overlap" });
    try {
      await a.replaceBackup(overlap);
    } catch {
      rejected++;
    }
    const after = await a.snapshot();
    let stale;
    try {
      await old.reset("DELETE");
    } catch (e) {
      stale = e.name;
    }
    await a.replaceBackup(codec.parseBackup(raw));
    const again = await a.backup(fixture.exportedAt);
    a.close();
    old.close();
    return { raw, before, after, rejected, stale, again };
  }, fixture);
  expect(JSON.parse(result.raw)).toEqual(fixture);
  expect(result.again).toEqual(fixture);
  expect(result.before).toEqual(result.after);
  expect(result.rejected).toBe(4);
  expect(result.stale).toBe("StaleWriterError");
});

test("unavailable storage rejects visibly to the caller and can be retried without memory fallback", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    let error;
    try {
      await window.rbcRepositoryLab.open({
        factory: {
          open() {
            throw new DOMException("Denied", "SecurityError");
          },
        },
      });
    } catch (e) {
      error = e.name;
    }
    const repo = await window.rbcRepositoryLab.open({ name: "retry-finances" });
    const snapshot = await repo.snapshot();
    repo.close();
    return { error, snapshot };
  });
  expect(result.error).toBe("SecurityError");
  expect(result.snapshot.data.transactions).toEqual([]);
  expect(result.snapshot.revision).toBe(0);
});

test("the actual financial database and preferences survive a page reload", async ({ page }) => {
  const before = await page.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open({ name: "reload-finances" });
    const s = await r.snapshot();
    await r.initialize({
      ...s.preferences,
      onboardingComplete: true,
      role: "teacher",
      preferredName: "Synthetic reload",
    });
    await r.call("createFinancialTransaction", {
      kind: "income",
      categoryId: "income_salary",
      amountCentavos: 10050,
      occurredOn: "2026-12-12",
    });
    const result = await r.snapshot();
    r.close();
    return result;
  });
  await page.reload();
  await page.waitForFunction(() => !!window.rbcRepositoryLab);
  const after = await page.evaluate(async () => {
    const r = await window.rbcRepositoryLab.open({ name: "reload-finances" });
    try {
      return await r.snapshot();
    } finally {
      r.close();
    }
  });
  expect(after).toEqual(before);
});

for (const fallback of [false, true])
  test(`actual financial tabs invalidate and reject stale writers${fallback ? " without BroadcastChannel" : ""}`, async ({
    page,
    context,
  }) => {
    if (fallback) {
      await context.addInitScript(() =>
        Object.defineProperty(window, "BroadcastChannel", { value: undefined })
      );
      await page.reload();
      await page.waitForFunction(() => !!window.rbcRepositoryLab);
    }
    await page.evaluate(async () => {
      window.financialTab = await window.rbcRepositoryLab.open({ name: "tabs-finances" });
      const s = await window.financialTab.snapshot();
      await window.financialTab.initialize({
        ...s.preferences,
        onboardingComplete: true,
        role: "student",
      });
    });
    const other = await context.newPage();
    await other.goto("/repository-lab");
    await other.waitForFunction(() => !!window.rbcRepositoryLab);
    await other.evaluate(async () => {
      window.invalidations = 0;
      window.financialTab = await window.rbcRepositoryLab.open({
        name: "tabs-finances",
        onInvalidated: () => {
          window.invalidations++;
        },
      });
    });
    const write = (tab) =>
      tab.evaluate(() =>
        window.financialTab.call("createFinancialTransaction", {
          kind: "income",
          categoryId: "income_allowance",
          amountCentavos: 50,
          occurredOn: "2026-12-12",
        })
      );
    await Promise.all([write(page), write(other)]);
    expect(
      await page.evaluate(
        async () => (await window.financialTab.snapshot()).data.transactions.length
      )
    ).toBe(2);
    await expect
      .poll(() => other.evaluate(() => window.invalidations), { timeout: 6000 })
      .toBeGreaterThan(0);
    await page.evaluate(() => window.financialTab.reset("DELETE"));
    const stale = await other.evaluate(async () => {
      try {
        await window.financialTab.call("createFinancialTransaction", {
          kind: "income",
          categoryId: "income_allowance",
          amountCentavos: 50,
          occurredOn: "2026-12-12",
        });
      } catch (e) {
        return e.name;
      }
    });
    expect(stale).toBe("StaleWriterError");
    expect(
      await page.evaluate(async () => (await window.financialTab.snapshot()).data.transactions)
    ).toEqual([]);
    await page.evaluate(() => window.financialTab.close());
    await other.evaluate(() => window.financialTab.close());
  });
