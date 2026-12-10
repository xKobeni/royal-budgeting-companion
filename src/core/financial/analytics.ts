import type { BudgetPeriod } from "@/storage/userPreferences";
import type { RbcCategoryIconName, RbcCategoryTone } from "@/components/financial/CategoryIcon";

import type { BudgetDefinition, SavingsGoalRecord } from "./repository.ts";
import {
  assertValidAmount,
  assertValidLocalDate,
  getLocalDateString,
  type FinancialEntry,
} from "./ledger.ts";
import { getDateRange, shiftPeriodAnchor, type DateRange } from "./periods.ts";

export interface AnalyticsTransaction extends FinancialEntry {
  categoryName?: string | null;
  categoryIcon?: RbcCategoryIconName | null;
  categoryTone?: RbcCategoryTone | null;
  categoryClassification?: "needs" | "wants" | "other" | null;
}

export interface AnalyticsBreakdown {
  id: string;
  name: string;
  icon: RbcCategoryIconName;
  tone: RbcCategoryTone;
  amountCentavos: number;
  percent: number;
}

export interface SpendingTrendPoint {
  date: string;
  label: string;
  expenseCentavos: number;
}

export interface FinancialAnalytics {
  period: BudgetPeriod;
  range: DateRange;
  previousRange: DateRange;
  incomeCentavos: number;
  expenseCentavos: number;
  savingsContributionsCentavos: number;
  savingsWithdrawalsCentavos: number;
  previousIncomeCentavos: number;
  previousExpenseCentavos: number;
  previousPeriodTransactionCount: number;
  expenseCategories: AnalyticsBreakdown[];
  incomeSources: AnalyticsBreakdown[];
  spendingTrend: SpendingTrendPoint[];
  expenseClassifications: AnalyticsBreakdown[];
}

export interface FinancialInsight {
  id: string;
  title: string;
  detail: string;
}

export function calculateFinancialAnalytics(
  transactions: readonly AnalyticsTransaction[],
  period: BudgetPeriod,
  anchor = new Date()
): FinancialAnalytics {
  for (const transaction of transactions) {
    assertValidAmount(transaction.amountCentavos);
    assertValidLocalDate(transaction.occurredOn);
  }
  const range = getDateRange(period, anchor);
  const previousAnchor = shiftPeriodAnchor(period, anchor, -1);
  const previousRange = getDateRange(period, previousAnchor);
  const currentEntries = transactions.filter((entry) => isWithinRange(entry, range));
  const previousEntries = transactions.filter((entry) => isWithinRange(entry, previousRange));
  const currentTotals = sumPeriodEntries(currentEntries);
  const previousTotals = sumPeriodEntries(previousEntries);

  return {
    period,
    range,
    previousRange,
    incomeCentavos: currentTotals.incomeCentavos,
    expenseCentavos: currentTotals.expenseCentavos,
    savingsContributionsCentavos: currentTotals.savingsContributionsCentavos,
    savingsWithdrawalsCentavos: currentTotals.savingsWithdrawalsCentavos,
    previousIncomeCentavos: previousTotals.incomeCentavos,
    previousExpenseCentavos: previousTotals.expenseCentavos,
    previousPeriodTransactionCount: previousEntries.filter(
      (entry) => entry.kind === "income" || entry.kind === "expense"
    ).length,
    expenseCategories: makeBreakdown(currentEntries, "expense", currentTotals.expenseCentavos),
    incomeSources: makeBreakdown(currentEntries, "income", currentTotals.incomeCentavos),
    spendingTrend: makeSpendingTrend(currentEntries, period, range),
    expenseClassifications: makeClassificationBreakdown(
      currentEntries,
      currentTotals.expenseCentavos
    ),
  };
}

export function createFinancialInsights(
  analytics: FinancialAnalytics,
  budgets: readonly BudgetDefinition[],
  goals: readonly SavingsGoalRecord[]
): FinancialInsight[] {
  const insights: FinancialInsight[] = [];
  const topCategory = analytics.expenseCategories[0];
  if (topCategory) {
    insights.push({
      id: "highest-spending-category",
      title: "Your highest spending category",
      detail: `${topCategory.name} has the most recorded spending this period.`,
    });
  }

  if (analytics.previousPeriodTransactionCount > 0) {
    if (analytics.expenseCentavos > analytics.previousExpenseCentavos) {
      insights.push({
        id: "spending-increased",
        title: "Spending increased",
        detail: "Recorded expenses are higher than in the previous comparable period.",
      });
    } else if (analytics.expenseCentavos < analytics.previousExpenseCentavos) {
      insights.push({
        id: "spending-decreased",
        title: "Spending decreased",
        detail: "Recorded expenses are lower than in the previous comparable period.",
      });
    }
  }

  const pressuredBudget = budgets.find((budget) => budget.status !== "normal");
  if (pressuredBudget) {
    const subject = pressuredBudget.categoryName
      ? `${pressuredBudget.categoryName} budget`
      : "Overall budget";
    insights.push({
      id: "budget-utilization",
      title: "Budget check-in",
      detail: `${subject} is ${pressuredBudget.utilizationPercent}% used for this period.`,
    });
  }

  const progressingGoal = goals.find(
    (goal) => goal.status !== "archived" && goal.balanceCentavos > 0
  );
  if (progressingGoal) {
    insights.push({
      id: "savings-progress",
      title: "Savings progress",
      detail: `You have recorded savings toward ${progressingGoal.name}.`,
    });
  }

  if (analytics.incomeCentavos > 0 || analytics.expenseCentavos > 0) {
    insights.push({
      id: "cash-flow",
      title: "Income and spending",
      detail:
        analytics.incomeCentavos >= analytics.expenseCentavos
          ? "Recorded income is at least as high as recorded spending this period."
          : "Recorded spending is higher than recorded income this period.",
    });
  }

  if (analytics.expenseCentavos > 0) {
    insights.push({
      id: "responsible-spending",
      title: "Responsible spending tip",
      detail:
        "Review needs, wants and other expenses before the next spending period, and keep enough for essential costs.",
    });
  }
  if (analytics.savingsContributionsCentavos > 0) {
    insights.push({
      id: "realistic-savings",
      title: "Savings goal check",
      detail:
        "Review your contribution pace and adjust a goal only if its target still feels realistic for your current budget.",
    });
  }

  return insights;
}

function sumPeriodEntries(entries: readonly AnalyticsTransaction[]) {
  let incomeCentavos = 0;
  let expenseCentavos = 0;
  let savingsContributionsCentavos = 0;
  let savingsWithdrawalsCentavos = 0;

  for (const entry of entries) {
    if (entry.kind === "income") incomeCentavos = checkedAdd(incomeCentavos, entry.amountCentavos);
    if (entry.kind === "expense")
      expenseCentavos = checkedAdd(expenseCentavos, entry.amountCentavos);
    if (entry.kind === "contribution") {
      savingsContributionsCentavos = checkedAdd(savingsContributionsCentavos, entry.amountCentavos);
    }
    if (entry.kind === "withdrawal") {
      savingsWithdrawalsCentavos = checkedAdd(savingsWithdrawalsCentavos, entry.amountCentavos);
    }
  }

  return {
    incomeCentavos,
    expenseCentavos,
    savingsContributionsCentavos,
    savingsWithdrawalsCentavos,
  };
}

function makeClassificationBreakdown(
  entries: readonly AnalyticsTransaction[],
  totalCentavos: number
): AnalyticsBreakdown[] {
  const totals = new Map<"needs" | "wants" | "other", number>([
    ["needs", 0],
    ["wants", 0],
    ["other", 0],
  ]);
  for (const entry of entries) {
    if (entry.kind !== "expense") continue;
    const classification =
      entry.categoryClassification === "needs" ||
      entry.categoryClassification === "wants" ||
      entry.categoryClassification === "other"
        ? entry.categoryClassification
        : "other";
    totals.set(classification, checkedAdd(totals.get(classification) ?? 0, entry.amountCentavos));
  }
  const labels: Record<"needs" | "wants" | "other", string> = {
    needs: "Needs",
    wants: "Wants",
    other: "Other",
  };
  const tones: Record<"needs" | "wants" | "other", RbcCategoryTone> = {
    needs: "green",
    wants: "orange",
    other: "gray",
  };
  const icons: Record<"needs" | "wants" | "other", RbcCategoryIconName> = {
    needs: "home",
    wants: "shopping-bag",
    other: "receipt",
  };
  return (["needs", "wants", "other"] as const)
    .map((classification) => {
      const amountCentavos = totals.get(classification) ?? 0;
      return {
        id: classification,
        name: labels[classification],
        icon: icons[classification],
        tone: tones[classification],
        amountCentavos,
        percent: totalCentavos === 0 ? 0 : Math.round((amountCentavos / totalCentavos) * 100),
      };
    })
    .filter((row) => row.amountCentavos > 0);
}

function makeBreakdown(
  entries: readonly AnalyticsTransaction[],
  kind: "income" | "expense",
  totalCentavos: number
): AnalyticsBreakdown[] {
  const totals = new Map<
    string,
    {
      name: string;
      icon: RbcCategoryIconName;
      tone: RbcCategoryTone;
      amountCentavos: number;
    }
  >();
  for (const entry of entries) {
    if (entry.kind !== kind) continue;
    const id = entry.categoryId ?? "uncategorized";
    const existing = totals.get(id) ?? {
      name: entry.categoryName ?? "Uncategorized",
      icon: entry.categoryIcon ?? "wallet",
      tone: entry.categoryTone ?? "purple",
      amountCentavos: 0,
    };
    existing.amountCentavos = checkedAdd(existing.amountCentavos, entry.amountCentavos);
    totals.set(id, existing);
  }
  return [...totals.entries()]
    .map(([id, value]) => ({
      id,
      ...value,
      percent: totalCentavos === 0 ? 0 : Math.round((value.amountCentavos / totalCentavos) * 100),
    }))
    .sort((left, right) => right.amountCentavos - left.amountCentavos);
}

function makeSpendingTrend(
  entries: readonly AnalyticsTransaction[],
  period: BudgetPeriod,
  range: DateRange
): SpendingTrendPoint[] {
  const dateTotals = new Map<string, number>();
  for (const entry of entries) {
    if (entry.kind === "expense") {
      dateTotals.set(
        entry.occurredOn,
        checkedAdd(dateTotals.get(entry.occurredOn) ?? 0, entry.amountCentavos)
      );
    }
  }

  const start = new Date(`${range.startDate}T00:00:00`);
  const end = new Date(`${range.endDateExclusive}T00:00:00`);
  const points: SpendingTrendPoint[] = [];
  for (const date = new Date(start); date < end; date.setDate(date.getDate() + 1)) {
    const dateString = getLocalDateString(date);
    const day = date.getDate();
    points.push({
      date: dateString,
      label:
        period === "daily"
          ? dateString === getLocalDateString()
            ? "Today"
            : date.toLocaleDateString("en-PH", { month: "short", day: "numeric" })
          : period === "weekly"
            ? date.toLocaleDateString("en-PH", { weekday: "short" })
            : day === 1 || day % 7 === 0
              ? day.toString()
              : "",
      expenseCentavos: dateTotals.get(dateString) ?? 0,
    });
  }
  return points;
}

function isWithinRange(entry: AnalyticsTransaction, range: DateRange): boolean {
  return entry.occurredOn >= range.startDate && entry.occurredOn < range.endDateExclusive;
}

function checkedAdd(left: number, right: number): number {
  const result = left + right;
  if (!Number.isSafeInteger(result)) {
    throw new Error("Analytics totals exceed the supported integer range.");
  }
  return result;
}
