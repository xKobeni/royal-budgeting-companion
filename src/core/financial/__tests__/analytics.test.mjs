import assert from "node:assert/strict";
import test from "node:test";

import { calculateFinancialAnalytics, createFinancialInsights } from "../analytics.ts";

const transactions = [
  {
    id: "opening",
    kind: "opening",
    amountCentavos: 80_000,
    occurredOn: "2026-03-01",
  },
  {
    id: "prior-income",
    kind: "income",
    amountCentavos: 30_000,
    occurredOn: "2026-03-01",
    categoryId: "allowance",
    categoryName: "Allowance",
  },
  {
    id: "prior-expense",
    kind: "expense",
    amountCentavos: 2_000,
    occurredOn: "2026-03-01",
    categoryId: "food",
    categoryName: "Food",
    categoryClassification: "needs",
  },
  {
    id: "current-income",
    kind: "income",
    amountCentavos: 50_000,
    occurredOn: "2026-03-04",
    categoryId: "tutoring",
    categoryName: "Tutoring",
  },
  {
    id: "current-food",
    kind: "expense",
    amountCentavos: 6_000,
    occurredOn: "2026-03-04",
    categoryId: "food",
    categoryName: "Food",
    categoryClassification: "needs",
  },
  {
    id: "current-transport",
    kind: "expense",
    amountCentavos: 4_000,
    occurredOn: "2026-03-05",
    categoryId: "transport",
    categoryName: "Transport",
    categoryClassification: "needs",
  },
  {
    id: "contribution",
    kind: "contribution",
    amountCentavos: 10_000,
    occurredOn: "2026-03-04",
    goalId: "books",
  },
  {
    id: "withdrawal",
    kind: "withdrawal",
    amountCentavos: 2_000,
    occurredOn: "2026-03-04",
    goalId: "books",
  },
];

test("daily analytics use local-date boundaries and keep savings transfers out of income and expenses", () => {
  const result = calculateFinancialAnalytics(transactions, "daily", new Date(2026, 2, 4));

  assert.deepEqual(result.range, {
    startDate: "2026-03-04",
    endDateExclusive: "2026-03-05",
  });
  assert.equal(result.incomeCentavos, 50_000);
  assert.equal(result.expenseCentavos, 6_000);
  assert.deepEqual(result.expenseClassifications, [
    {
      id: "needs",
      name: "Needs",
      icon: "home",
      tone: "green",
      amountCentavos: 6_000,
      percent: 100,
    },
  ]);
  assert.equal(result.savingsContributionsCentavos, 10_000);
  assert.equal(result.savingsWithdrawalsCentavos, 2_000);
  assert.deepEqual(result.expenseCategories, [
    {
      id: "food",
      name: "Food",
      icon: "wallet",
      tone: "purple",
      amountCentavos: 6_000,
      percent: 100,
    },
  ]);
  assert.equal(result.incomeSources[0].name, "Tutoring");
  assert.equal(result.previousExpenseCentavos, 0);
  assert.equal(result.previousPeriodTransactionCount, 0);
  assert.equal(result.spendingTrend.length, 1);
});

test("weekly analytics start on Monday and include comparable prior-week activity", () => {
  const result = calculateFinancialAnalytics(transactions, "weekly", new Date(2026, 2, 4));

  assert.deepEqual(result.range, {
    startDate: "2026-03-02",
    endDateExclusive: "2026-03-09",
  });
  assert.deepEqual(result.previousRange, {
    startDate: "2026-02-23",
    endDateExclusive: "2026-03-02",
  });
  assert.equal(result.incomeCentavos, 50_000);
  assert.equal(result.expenseCentavos, 10_000);
  assert.equal(result.previousIncomeCentavos, 30_000);
  assert.equal(result.previousExpenseCentavos, 2_000);
  assert.equal(result.previousPeriodTransactionCount, 2);
  assert.equal(result.spendingTrend.length, 7);
});

test("monthly analytics include month boundaries without treating starting funds as income", () => {
  const result = calculateFinancialAnalytics(transactions, "monthly", new Date(2026, 2, 4));

  assert.deepEqual(result.range, {
    startDate: "2026-03-01",
    endDateExclusive: "2026-04-01",
  });
  assert.equal(result.incomeCentavos, 80_000);
  assert.equal(result.expenseCentavos, 12_000);
  assert.equal(result.previousRange.startDate, "2026-02-01");
  assert.equal(result.spendingTrend.length, 31);
  assert.equal(result.spendingTrend[0].expenseCentavos, 2_000);
});

test("insights describe only observed category, comparison, budget, goal, and cash-flow data", () => {
  const analytics = calculateFinancialAnalytics(transactions, "weekly", new Date(2026, 2, 4));
  const insights = createFinancialInsights(
    analytics,
    [
      {
        id: "food-budget",
        period: "weekly",
        categoryId: "food",
        categoryName: "Food",
        limitCentavos: 10_000,
        spentCentavos: 8_000,
        remainingCentavos: 2_000,
        utilizationPercent: 80,
        status: "approaching",
        startsOn: "2026-03-02",
        endsOn: null,
      },
    ],
    [
      {
        id: "books",
        name: "Books",
        targetCentavos: 20_000,
        targetDate: null,
        icon: "book",
        balanceCentavos: 5_000,
        status: "active",
      },
    ]
  );

  assert.deepEqual(
    insights.map((insight) => insight.id),
    [
      "highest-spending-category",
      "spending-increased",
      "budget-utilization",
      "savings-progress",
      "cash-flow",
      "responsible-spending",
      "realistic-savings",
    ]
  );

  const emptyAnalytics = calculateFinancialAnalytics([], "daily", new Date(2026, 2, 4));
  assert.deepEqual(createFinancialInsights(emptyAnalytics, [], []), []);
});
