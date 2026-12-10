import assert from "node:assert/strict";
import test from "node:test";

import {
  assertValidLocalDate,
  calculateGoalBalance,
  calculateLedgerSummary,
  calculatePeriodSummary,
} from "../ledger.ts";
import { getDateRange } from "../periods.ts";

const day = "2026-03-04";

test("derives available balance and current-period totals without counting opening funds as income", () => {
  const entries = [
    { id: "opening", kind: "opening", amountCentavos: 100_000, occurredOn: day },
    { id: "income", kind: "income", amountCentavos: 25_050, occurredOn: day },
    { id: "expense", kind: "expense", amountCentavos: 8_025, occurredOn: day },
  ];

  const summary = calculateLedgerSummary(entries);
  assert.equal(summary.openingBalanceCentavos, 100_000);
  assert.equal(summary.availableBalanceCentavos, 117_025);
  assert.equal(summary.totalFundsCentavos, 117_025);
  assert.deepEqual(calculatePeriodSummary(entries, "2026-03-01", "2026-04-01"), {
    incomeCentavos: 25_050,
    expenseCentavos: 8_025,
    savingsContributionsCentavos: 0,
    savingsWithdrawalsCentavos: 0,
  });
});

test("savings contributions and withdrawals move available funds without changing total funds", () => {
  const entries = [
    { id: "income", kind: "income", amountCentavos: 500_000, occurredOn: day },
    {
      id: "save",
      kind: "contribution",
      amountCentavos: 50_000,
      occurredOn: day,
      goalId: "books",
    },
    {
      id: "withdraw",
      kind: "withdrawal",
      amountCentavos: 12_500,
      occurredOn: day,
      goalId: "books",
    },
  ];

  const summary = calculateLedgerSummary(entries);
  assert.equal(summary.availableBalanceCentavos, 462_500);
  assert.equal(summary.savingsBalanceCentavos, 37_500);
  assert.equal(summary.totalFundsCentavos, 500_000);
  assert.equal(calculateGoalBalance(entries, "books"), 37_500);
  assert.equal(calculateGoalBalance(entries, "other"), 0);
  assert.deepEqual(calculatePeriodSummary(entries, "2026-03-01", "2026-04-01"), {
    incomeCentavos: 500_000,
    expenseCentavos: 0,
    savingsContributionsCentavos: 50_000,
    savingsWithdrawalsCentavos: 12_500,
  });
});

test("editing or deleting entries is reflected by recalculating the complete ledger", () => {
  const initial = [
    { id: "income", kind: "income", amountCentavos: 10_000, occurredOn: day },
    { id: "expense", kind: "expense", amountCentavos: 8_000, occurredOn: day },
  ];
  const edited = initial.map((entry) =>
    entry.id === "expense" ? { ...entry, amountCentavos: 3_000 } : entry
  );
  const deleted = edited.filter((entry) => entry.id !== "income");

  assert.equal(calculateLedgerSummary(initial).availableBalanceCentavos, 2_000);
  assert.equal(calculateLedgerSummary(edited).availableBalanceCentavos, 7_000);
  assert.equal(calculateLedgerSummary(deleted).availableBalanceCentavos, -3_000);
});

test("uses local Monday-based weeks and half-open date ranges", () => {
  const range = getDateRange("weekly", new Date(2026, 2, 4));
  assert.deepEqual(range, { startDate: "2026-03-02", endDateExclusive: "2026-03-09" });
  assert.deepEqual(
    calculatePeriodSummary(
      [
        { id: "before", kind: "income", amountCentavos: 100, occurredOn: "2026-03-01" },
        { id: "start", kind: "income", amountCentavos: 200, occurredOn: range.startDate },
        { id: "end", kind: "expense", amountCentavos: 300, occurredOn: range.endDateExclusive },
      ],
      range.startDate,
      range.endDateExclusive
    ),
    {
      incomeCentavos: 200,
      expenseCentavos: 0,
      savingsContributionsCentavos: 0,
      savingsWithdrawalsCentavos: 0,
    }
  );
});

test("rejects malformed dates, unsupported amounts, and totals outside safe integer arithmetic", () => {
  assert.throws(() => assertValidLocalDate("2026-02-29"), /calendar date/);
  assert.throws(
    () =>
      calculateLedgerSummary([
        { id: "one", kind: "income", amountCentavos: 100_000_000_000, occurredOn: day },
      ]),
    /supported limit/
  );
  assert.throws(
    () =>
      calculateLedgerSummary(
        Array.from({ length: 90_072 }, (_, index) => ({
          id: String(index),
          kind: "income",
          amountCentavos: 99_999_999_999,
          occurredOn: day,
        }))
      ),
    /supported integer range/
  );
});
