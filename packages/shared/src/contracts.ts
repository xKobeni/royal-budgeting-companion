import type { RbcCategoryIconName, RbcCategoryTone } from "./icons.ts";
import type { BudgetPeriod } from "./preferences.ts";
import type { FinancialEntry, FinancialEntryKind, LedgerSummary } from "./ledger.ts";
import type { BudgetUsage } from "./budgets.ts";
import type { FinancialAnalytics, FinancialInsight } from "./analytics.ts";
export interface CategoryRecord {
  id: string;
  kind: "income" | "expense";
  name: string;
  icon: RbcCategoryIconName;
  tone: RbcCategoryTone;
  expenseClassification: "needs" | "wants" | "other" | null;
  archivedAt: string | null;
}

export interface CategoryDraft {
  kind: "income" | "expense";
  name: string;
  icon: RbcCategoryIconName;
  tone: RbcCategoryTone;
  expenseClassification?: "needs" | "wants" | "other" | null;
}

export interface SavingsGoalRecord {
  id: string;
  name: string;
  targetCentavos: number;
  targetDate: string | null;
  icon: RbcCategoryIconName;
  balanceCentavos: number;
  status: "active" | "completed" | "archived";
  hiddenAt: string | null;
  deletedAt: string | null;
}

export interface BudgetDefinition extends BudgetUsage {
  startsOn: string;
  endsOn: string | null;
}

export interface FinancialTransaction extends FinancialEntry {
  profileId: string;
  categoryId: string | null;
  goalId: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  categoryName: string | null;
  categoryIcon: RbcCategoryIconName | null;
  categoryTone: RbcCategoryTone | null;
  categoryClassification: "needs" | "wants" | "other" | null;
  goalName: string | null;
}

export interface DashboardSnapshot {
  summary: LedgerSummary;
  periodSummary: {
    incomeCentavos: number;
    expenseCentavos: number;
    savingsContributionsCentavos: number;
    savingsWithdrawalsCentavos: number;
  };
  periodLabel: string;
  recentTransactions: FinancialTransaction[];
  budgetCount: number;
  budgets: BudgetDefinition[];
  savingsGoals: SavingsGoalRecord[];
}

export interface AnalyticsSnapshot {
  analytics: FinancialAnalytics;
  budgets: BudgetDefinition[];
  savingsGoals: SavingsGoalRecord[];
  insights: FinancialInsight[];
}

export interface TransactionDraft {
  kind: Exclude<FinancialEntryKind, "opening">;
  amountCentavos: number;
  occurredOn: string;
  note?: string | null;
  categoryId?: string | null;
  goalId?: string | null;
}

export interface BudgetDraft {
  period: BudgetPeriod;
  categoryId: string | null;
  limitCentavos: number;
}

export interface SavingsGoalDraft {
  name: string;
  targetCentavos: number;
  targetDate?: string | null;
  icon: RbcCategoryIconName;
}
