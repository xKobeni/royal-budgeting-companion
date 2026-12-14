import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getSavingsHistory, assertSavingsHistoryNotWorsened } from "../src/savingsHistory.ts";
import { nativeRepository } from "../../../tests/parity/nativeHarness.mjs";
import { runSavingsIntegrity } from "../../../tests/parity/savingsIntegrity.mjs";

const entry = (id, kind, amountCentavos, occurredOn) => ({
  id,
  kind,
  amountCentavos,
  occurredOn,
  goalId: "goal",
});
test("same-day savings are unordered, integer-exact and permit zero day-end balance", () => {
  const rows = [
    entry("z", "withdrawal", 101, "2026-12-12"),
    entry("b", "contribution", 100, "2026-12-12"),
    entry("a", "contribution", 1, "2026-12-12"),
  ];
  const original = structuredClone(rows);
  const history = getSavingsHistory(rows, "goal");
  assert.equal(history.minimumBalanceCentavos, 0);
  assert.equal(history.balanceCentavos, 0);
  assert.equal(history.firstInvalidDate, null);
  assert.deepEqual(getSavingsHistory([...rows].reverse(), "goal"), history);
  assert.deepEqual(rows, original);
  assert.throws(() =>
    getSavingsHistory(
      [entry("unsafe", "contribution", Number.MAX_SAFE_INTEGER, "2026-12-12")],
      "goal"
    )
  );
});
test("legacy comparison is pointwise, including removed dates, not only the worst deficit", () => {
  const old = [
    entry("w", "withdrawal", 100, "2026-12-01"),
    entry("c", "contribution", 200, "2026-12-02"),
  ];
  assert.doesNotThrow(() =>
    assertSavingsHistoryNotWorsened(
      old,
      [...old, entry("repair", "contribution", 50, "2026-12-01")],
      "goal"
    )
  );
  assert.doesNotThrow(() =>
    assertSavingsHistoryNotWorsened(
      old,
      [...old, entry("future", "contribution", 1, "2026-12-03")],
      "goal"
    )
  );
  assert.throws(
    () =>
      assertSavingsHistoryNotWorsened(
        old,
        [old[0], { ...old[1], occurredOn: "2026-12-03" }],
        "goal"
      ),
    { name: "HistoricalSavingsError" }
  );
  assert.throws(
    () =>
      assertSavingsHistoryNotWorsened(
        old,
        [{ ...old[0], occurredOn: "2026-11-30" }, old[1]],
        "goal"
      ),
    { name: "HistoricalSavingsError" }
  );
  const repaired = [...old, entry("repair", "contribution", 100, "2026-12-01")];
  assert.throws(() => assertSavingsHistoryNotWorsened(repaired, old, "goal"), {
    name: "HistoricalSavingsError",
  });
});
test("SQLite historical integrity, rollback, legacy diagnostics and correction expectations", async () => {
  const baseline = JSON.parse(
    readFileSync(new URL("../../../tests/parity/native-baseline.json", import.meta.url), "utf8")
  );
  const expected = JSON.parse(
    readFileSync(
      new URL("../../../tests/parity/savings-integrity-expectations.json", import.meta.url),
      "utf8"
    )
  );
  const api = await nativeRepository();
  try {
    assert.deepEqual(
      await runSavingsIntegrity(api, baseline.find((x) => x.label === "roundtrip").backup),
      expected
    );
  } finally {
    api.close();
  }
});
