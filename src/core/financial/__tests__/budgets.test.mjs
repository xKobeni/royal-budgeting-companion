import assert from "node:assert/strict";
import test from "node:test";

import { calculateBudgetUsage } from "../budgets.ts";
import { getLocalDateString } from "../ledger.ts";
import { getDateRange, shiftPeriodAnchor } from "../periods.ts";

const anchor = new Date(2026, 2, 4);

test("daily, Monday-based weekly and monthly budgets use half-open local date ranges", () => {
  assert.deepEqual(getDateRange("daily", anchor), {
    startDate: "2026-03-04",
    endDateExclusive: "2026-03-05",
  });
  assert.deepEqual(getDateRange("weekly", anchor), {
    startDate: "2026-03-02",
    endDateExclusive: "2026-03-09",
  });
  assert.deepEqual(getDateRange("monthly", anchor), {
    startDate: "2026-03-01",
    endDateExclusive: "2026-04-01",
  });
  assert.equal(getLocalDateString(shiftPeriodAnchor("weekly", anchor, -1)), "2026-02-23");
  assert.equal(getLocalDateString(shiftPeriodAnchor("monthly", anchor, -1)), "2026-02-01");
});

test("overall and category limits include only matching expenses and return warning thresholds", () => {
  const limits = [
    { id: "overall", period: "monthly", categoryId: null, categoryName: null, limitCentavos: 10_000 },
    { id: "food", period: "monthly", categoryId: "food", categoryName: "Food", limitCentavos: 5_000 },
  ];
  const entries = [
    { id: "food-1", kind: "expense", amountCentavos: 4_000, occurredOn: "2026-03-02", categoryId: "food" },
    { id: "travel", kind: "expense", amountCentavos: 3_000, occurredOn: "2026-03-03", categoryId: "travel" },
    { id: "income", kind: "income", amountCentavos: 50_000, occurredOn: "2026-03-03", categoryId: null },
    { id: "outside", kind: "expense", amountCentavos: 20_000, occurredOn: "2026-04-01", categoryId: "food" },
  ];

  const results = calculateBudgetUsage(limits, entries, "monthly", anchor);
  assert.deepEqual(
    results.map(({ id, spentCentavos, remainingCentavos, utilizationPercent, status }) => ({
      id,
      spentCentavos,
      remainingCentavos,
      utilizationPercent,
      status,
    })),
    [
      { id: "overall", spentCentavos: 7_000, remainingCentavos: 3_000, utilizationPercent: 70, status: "normal" },
      { id: "food", spentCentavos: 4_000, remainingCentavos: 1_000, utilizationPercent: 80, status: "approaching" },
    ]
  );
});

test("budget utilization distinguishes reached and overspent limits and recalculates after edits", () => {
  const [limit] = [{ id: "food", period: "daily", categoryId: "food", categoryName: "Food", limitCentavos: 1_000 }];
  const expense = { id: "meal", kind: "expense", amountCentavos: 1_000, occurredOn: "2026-03-04", categoryId: "food" };
  assert.equal(calculateBudgetUsage([limit], [expense], "daily", anchor)[0].status, "reached");
  assert.equal(
    calculateBudgetUsage([limit], [{ ...expense, amountCentavos: 1_001 }], "daily", anchor)[0].status,
    "overspent"
  );
  assert.equal(
    calculateBudgetUsage([limit], [{ ...expense, amountCentavos: 500 }], "daily", anchor)[0].remainingCentavos,
    500
  );
  assert.equal(calculateBudgetUsage([limit], [], "daily", anchor)[0].spentCentavos, 0);
});
