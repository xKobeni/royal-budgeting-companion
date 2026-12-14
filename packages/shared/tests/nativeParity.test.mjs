import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nativeRepository } from "../../../tests/parity/nativeHarness.mjs";
import { runHistoricalOracle } from "../../../tests/parity/historicalOracle.mjs";
import { createHash } from "node:crypto";
import { parseBackup, serializeBackup, validateBackup, MAX_BACKUP_BYTES } from "../src/backup.ts";
import { FinancialCore } from "../src/financialCore.ts";
import { emptyData } from "../src/entities.ts";
import { createDefaultUserPreferences } from "../src/preferences.ts";
const baseline = JSON.parse(
  readFileSync(new URL("../../../tests/parity/native-baseline.json", import.meta.url), "utf8")
);
test("empty-goal deletion retains the native single action timestamp", () => {
  const core = new FinancialCore(emptyData());
  core.initializeLocalProfile({
    ...createDefaultUserPreferences(),
    onboardingComplete: true,
    role: "student",
  });
  const id = core.createSavingsGoal({
    name: "Synthetic empty goal",
    targetCentavos: 100,
    icon: "piggy-bank",
  });
  const original = Date.prototype.toISOString;
  let tick = 0;
  Date.prototype.toISOString = function () {
    return original.call(new Date(Date.UTC(2026, 11, 12, 0, 0, tick++)));
  };
  try {
    core.deleteSavingsGoal(id);
  } finally {
    Date.prototype.toISOString = original;
  }
  const row = core.data.savingsGoals.find((goal) => goal.id === id);
  assert.equal(row.deletedAt, row.updatedAt);
  assert.equal(row.status, "archived");
});
test("frozen 07C oracle is preserved; one approved command now rejects before legacy import", async () => {
  assert.equal(
    createHash("sha256")
      .update(readFileSync(new URL("../../../tests/parity/native-baseline.json", import.meta.url)))
      .digest("hex"),
    "5569e467caba089a9347628e36a99e5d1f826f9a8c5c91a7d25b41db9c1b6c37"
  );
  const api = await nativeRepository();
  try {
    const frozen = baseline.find((row) => row.label === "revisions-and-savings").backup.data;
    const result = await runHistoricalOracle(api, {
      transaction: frozen.transactions.find((t) => t.occurredOn === "2026-11-30"),
      goal: frozen.savingsGoals[0],
    });
    assert.deepEqual(result.trace, baseline);
    assert.deepEqual(result.differences, [
      { operation: "withdrawal-before-funding", result: "rejected", legacyLoadedViaBackup: true },
    ]);
  } finally {
    api.close();
  }
});
test("unchanged portable codec round trips and rejects unsupported/malformed/oversized data", () => {
  const backup = baseline.find((row) => row.label === "roundtrip").backup;
  assert.deepEqual(parseBackup(serializeBackup(backup)), backup);
  for (const change of [
    { formatVersion: 2 },
    { schemaVersion: 4 },
    { application: "foreign" },
    { extra: true },
  ])
    assert.throws(() => validateBackup({ ...structuredClone(backup), ...change }));
  assert.throws(() => parseBackup("bad-json"));
  assert.throws(() => parseBackup(" ".repeat(MAX_BACKUP_BYTES + 1)));
  const duplicate = structuredClone(backup);
  duplicate.data.transactions.push({ ...duplicate.data.transactions[0] });
  assert.throws(() => validateBackup(duplicate));
  const overlap = structuredClone(backup);
  overlap.data.budgets.push({ ...overlap.data.budgets[0], id: "overlap" });
  assert.throws(() => validateBackup(overlap));
  const boundary = structuredClone(backup);
  const existing = Object.values(boundary.data).reduce((count, rows) => count + rows.length, 0);
  boundary.data.appMetadata = Array.from({ length: 50000 - existing }, (_, i) => ({
    key: `fixture-${i}`,
    value: "",
    updatedAt: backup.exportedAt,
  }));
  assert.equal(validateBackup(boundary).data.appMetadata.length, 50000 - existing);
  boundary.data.appMetadata.push({ key: "too-many", value: "", updatedAt: backup.exportedAt });
  assert.throws(() => validateBackup(boundary), /50,000/);
});
