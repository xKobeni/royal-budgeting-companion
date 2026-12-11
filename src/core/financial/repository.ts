import { assertUserMutationAllowed } from "../dataManagement/operation.ts";
import { and, desc, eq, gte, isNull, lte, ne, or } from "drizzle-orm";

import type { RbcCategoryIconName, RbcCategoryTone } from "@/components/financial/CategoryIcon";
import type { BudgetPeriod } from "@/storage/userPreferences";

import {
  budgets,
  categories,
  savingsGoals,
  transactions,
  userProfiles,
} from "../database/schema.ts";
import { calculateBudgetUsage, type BudgetUsage } from "./budgets.ts";
import {
  calculateFinancialAnalytics,
  createFinancialInsights,
  type FinancialAnalytics,
  type FinancialInsight,
} from "./analytics.ts";
import type { FinancialDatabase } from "@/core/database/types";
import { notifyFinancialDataChanged } from "./events.ts";
import {
  assertValidAmount,
  assertValidLocalDate,
  calculateGoalBalance,
  calculateLedgerSummary,
  calculatePeriodSummary,
  type FinancialEntry,
  type FinancialEntryKind,
  type LedgerSummary,
  getLocalDateString,
} from "./ledger.ts";
import { getDateRange, getPeriodLabel } from "./periods.ts";
import { isRbcCategoryIconName, resolveRbcCategoryIcon } from "../../utils/categoryIcons.ts";

const LOCAL_PROFILE_ID = "local";
const FINANCIAL_ENTRY_KINDS: readonly FinancialEntryKind[] = [
  "opening",
  "income",
  "expense",
  "contribution",
  "withdrawal",
];
const CATEGORY_TONES: readonly RbcCategoryTone[] = [
  "green",
  "orange",
  "blue",
  "pink",
  "gray",
  "purple",
];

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

export function listCategories(
  db: FinancialDatabase,
  kind: "income" | "expense",
  includeArchived = false
): CategoryRecord[] {
  return db
    .select({
      id: categories.id,
      kind: categories.kind,
      name: categories.name,
      icon: categories.icon,
      tone: categories.tone,
      expenseClassification: categories.expenseClassification,
      archivedAt: categories.archivedAt,
    })
    .from(categories)
    .where(
      includeArchived
        ? and(eq(categories.profileId, LOCAL_PROFILE_ID), eq(categories.kind, kind))
        : and(
            eq(categories.profileId, LOCAL_PROFILE_ID),
            eq(categories.kind, kind),
            isNull(categories.archivedAt)
          )
    )
    .orderBy(categories.sortOrder, categories.name)
    .all()
    .map((category) => ({
      ...category,
      kind: asCategoryKind(category.kind),
      icon: asCategoryIcon(category.icon),
      tone: asCategoryTone(category.tone),
      expenseClassification:
        category.expenseClassification === "needs" ||
        category.expenseClassification === "wants" ||
        category.expenseClassification === "other"
          ? category.expenseClassification
          : null,
    }));
}

export function createFinancialCategory(db: FinancialDatabase, draft: CategoryDraft): string {
  assertUserMutationAllowed();
  validateCategoryDraft(draft);
  const id = createRecordId("category");
  db.transaction((tx) => {
    assertProfileExists(tx);
    assertCategoryNameUnique(tx, draft.kind, draft.name);
    tx.insert(categories)
      .values({
        id,
        profileId: LOCAL_PROFILE_ID,
        kind: draft.kind,
        name: draft.name.trim(),
        icon: draft.icon,
        tone: draft.tone,
        expenseClassification:
          draft.kind === "expense" ? (draft.expenseClassification ?? "other") : null,
        createdAt: new Date().toISOString(),
      })
      .run();
  });
  notifyFinancialDataChanged();
  return id;
}

export function updateFinancialCategory(
  db: FinancialDatabase,
  id: string,
  draft: CategoryDraft
): void {
  assertUserMutationAllowed();
  validateCategoryDraft(draft);
  db.transaction((tx) => {
    const existing = tx
      .select({ kind: categories.kind })
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.profileId, LOCAL_PROFILE_ID)))
      .get();
    if (!existing || asCategoryKind(existing.kind) !== draft.kind) {
      throw new Error("This category is no longer available to edit.");
    }
    assertCategoryNameUnique(tx, draft.kind, draft.name, id);
    tx.update(categories)
      .set({
        name: draft.name.trim(),
        icon: draft.icon,
        tone: draft.tone,
        expenseClassification:
          draft.kind === "expense" ? (draft.expenseClassification ?? "other") : null,
      })
      .where(and(eq(categories.id, id), eq(categories.profileId, LOCAL_PROFILE_ID)))
      .run();
  });
  notifyFinancialDataChanged();
}

export function archiveFinancialCategory(db: FinancialDatabase, id: string): void {
  assertUserMutationAllowed();
  const archivedAt = new Date().toISOString();
  db.transaction((tx) => {
    const existing = tx
      .select({ archivedAt: categories.archivedAt })
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.profileId, LOCAL_PROFILE_ID)))
      .get();
    if (!existing || existing.archivedAt !== null) {
      throw new Error("This category is no longer available to archive.");
    }
    tx.update(categories)
      .set({ archivedAt })
      .where(and(eq(categories.id, id), eq(categories.profileId, LOCAL_PROFILE_ID)))
      .run();
  });
  notifyFinancialDataChanged();
}

export function restoreFinancialCategory(db: FinancialDatabase, id: string): void {
  assertUserMutationAllowed();
  db.transaction((tx) => {
    const existing = tx
      .select({ kind: categories.kind, name: categories.name, archivedAt: categories.archivedAt })
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.profileId, LOCAL_PROFILE_ID)))
      .get();
    if (!existing || existing.archivedAt === null) {
      throw new Error("This archived category is no longer available to restore.");
    }
    assertCategoryNameUnique(tx, asCategoryKind(existing.kind), existing.name, id);
    tx.update(categories)
      .set({ archivedAt: null })
      .where(and(eq(categories.id, id), eq(categories.profileId, LOCAL_PROFILE_ID)))
      .run();
  });
  notifyFinancialDataChanged();
}

export function listActiveSavingsGoals(db: FinancialDatabase): SavingsGoalRecord[] {
  return listSavingsGoals(db, false, true);
}

export function listSavingsGoals(
  db: FinancialDatabase,
  includeArchived = true,
  includeHidden = false,
  includeDeleted = false
): SavingsGoalRecord[] {
  const filters = [eq(savingsGoals.profileId, LOCAL_PROFILE_ID)];
  if (!includeDeleted) filters.push(isNull(savingsGoals.deletedAt));
  if (!includeArchived) filters.push(ne(savingsGoals.status, "archived"));
  if (!includeHidden) filters.push(isNull(savingsGoals.hiddenAt));
  const goals = db
    .select({
      id: savingsGoals.id,
      name: savingsGoals.name,
      targetCentavos: savingsGoals.targetCentavos,
      targetDate: savingsGoals.targetDate,
      icon: savingsGoals.icon,
      status: savingsGoals.status,
      hiddenAt: savingsGoals.hiddenAt,
      deletedAt: savingsGoals.deletedAt,
    })
    .from(savingsGoals)
    .where(and(...filters))
    .orderBy(desc(savingsGoals.createdAt))
    .all();

  const entries = listLedgerEntries(db);
  return goals.map((goal) => ({
    ...goal,
    icon: asCategoryIcon(goal.icon),
    status: asSavingsGoalStatus(goal.status),
    balanceCentavos: calculateGoalBalance(entries, goal.id),
  }));
}

export function listBudgetUsage(
  db: FinancialDatabase,
  period: BudgetPeriod,
  anchor = new Date()
): BudgetDefinition[] {
  const referenceDate = getLocalDateString(anchor);
  const rows = db
    .select({
      id: budgets.id,
      period: budgets.period,
      categoryId: budgets.categoryId,
      categoryName: categories.name,
      limitCentavos: budgets.limitCentavos,
      startsOn: budgets.startsOn,
      endsOn: budgets.endsOn,
    })
    .from(budgets)
    .leftJoin(categories, eq(budgets.categoryId, categories.id))
    .where(
      and(
        eq(budgets.profileId, LOCAL_PROFILE_ID),
        eq(budgets.period, period),
        lte(budgets.startsOn, referenceDate),
        or(isNull(budgets.endsOn), gte(budgets.endsOn, referenceDate))
      )
    )
    .orderBy(desc(budgets.startsOn))
    .all();
  const latestByScope = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const scope = row.categoryId ?? "overall";
    if (!latestByScope.has(scope)) latestByScope.set(scope, row);
  }
  const entries = listLedgerEntries(db);
  return calculateBudgetUsage(
    Array.from(latestByScope.values(), (row) => ({
      ...row,
      period: asBudgetPeriod(row.period),
    })),
    entries,
    period,
    anchor
  ).map((usage) => {
    const source = latestByScope.get(usage.categoryId ?? "overall");
    if (!source) throw new Error("Budget history could not be resolved.");
    return { ...usage, startsOn: source.startsOn, endsOn: source.endsOn };
  });
}

export function saveBudgetDefinition(
  db: FinancialDatabase,
  draft: BudgetDraft,
  editingId?: string
): void {
  assertUserMutationAllowed();
  assertValidAmount(draft.limitCentavos);
  if (!isBudgetPeriod(draft.period)) {
    throw new Error("Choose a supported budget period.");
  }
  const today = getLocalDateString();
  const timestamp = new Date().toISOString();
  db.transaction((tx) => {
    assertProfileExists(tx);
    if (draft.categoryId) assertExpenseCategory(tx, draft.categoryId);
    const activeRecord = findEffectiveBudget(tx, draft.period, draft.categoryId, today);
    if (editingId && activeRecord?.id !== editingId) {
      throw new Error("This budget is no longer available to edit.");
    }
    if (!editingId && activeRecord) {
      throw new Error("A budget already exists for this period and category.");
    }

    if (activeRecord?.startsOn === today) {
      tx.update(budgets)
        .set({ limitCentavos: draft.limitCentavos, updatedAt: timestamp })
        .where(eq(budgets.id, activeRecord.id))
        .run();
    } else {
      if (activeRecord) {
        tx.update(budgets)
          .set({ endsOn: previousLocalDate(today), updatedAt: timestamp })
          .where(eq(budgets.id, activeRecord.id))
          .run();
      }
      tx.insert(budgets)
        .values({
          id: createRecordId("budget"),
          profileId: LOCAL_PROFILE_ID,
          categoryId: draft.categoryId,
          period: draft.period,
          limitCentavos: draft.limitCentavos,
          startsOn: today,
          endsOn: null,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();
    }
  });
  notifyFinancialDataChanged();
}

export function removeBudgetDefinition(db: FinancialDatabase, id: string): void {
  assertUserMutationAllowed();
  const today = getLocalDateString();
  const timestamp = new Date().toISOString();
  db.transaction((tx) => {
    const existing = tx
      .select({ id: budgets.id, startsOn: budgets.startsOn, endsOn: budgets.endsOn })
      .from(budgets)
      .where(and(eq(budgets.id, id), eq(budgets.profileId, LOCAL_PROFILE_ID)))
      .get();
    if (!existing) throw new Error("This budget is no longer available.");
    if (existing.endsOn !== null && existing.endsOn < today) {
      throw new Error("Historical budget configurations cannot be removed.");
    }
    if (existing.startsOn >= today) {
      tx.delete(budgets).where(eq(budgets.id, id)).run();
    } else {
      tx.update(budgets)
        .set({ endsOn: previousLocalDate(today), updatedAt: timestamp })
        .where(eq(budgets.id, id))
        .run();
    }
  });
  notifyFinancialDataChanged();
}

export function createSavingsGoal(db: FinancialDatabase, draft: SavingsGoalDraft): string {
  assertUserMutationAllowed();
  validateSavingsGoalDraft(draft);
  const id = createRecordId("goal");
  const timestamp = new Date().toISOString();
  db.transaction((tx) => {
    assertProfileExists(tx);
    tx.insert(savingsGoals)
      .values({
        id,
        profileId: LOCAL_PROFILE_ID,
        name: draft.name.trim(),
        targetCentavos: draft.targetCentavos,
        targetDate: draft.targetDate?.trim() || null,
        icon: draft.icon,
        status: "active",
        hiddenAt: null,
        deletedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
  });
  notifyFinancialDataChanged();
  return id;
}

export function updateSavingsGoal(
  db: FinancialDatabase,
  id: string,
  draft: SavingsGoalDraft
): void {
  assertUserMutationAllowed();
  validateSavingsGoalDraft(draft);
  db.transaction((tx) => {
    const existing = tx
      .select({ status: savingsGoals.status })
      .from(savingsGoals)
      .where(
        and(
          eq(savingsGoals.id, id),
          eq(savingsGoals.profileId, LOCAL_PROFILE_ID),
          isNull(savingsGoals.deletedAt)
        )
      )
      .get();
    if (!existing || existing.status === "archived") {
      throw new Error("This savings goal is no longer available to edit.");
    }
    tx.update(savingsGoals)
      .set({
        name: draft.name.trim(),
        targetCentavos: draft.targetCentavos,
        targetDate: draft.targetDate?.trim() || null,
        icon: draft.icon,
        updatedAt: new Date().toISOString(),
      })
      .where(and(eq(savingsGoals.id, id), isNull(savingsGoals.deletedAt)))
      .run();
    refreshGoalStatus(tx, id);
  });
  notifyFinancialDataChanged();
}

export function archiveSavingsGoal(db: FinancialDatabase, id: string): void {
  assertUserMutationAllowed();
  db.transaction((tx) => {
    const existing = tx
      .select({ id: savingsGoals.id, status: savingsGoals.status })
      .from(savingsGoals)
      .where(
        and(
          eq(savingsGoals.id, id),
          eq(savingsGoals.profileId, LOCAL_PROFILE_ID),
          isNull(savingsGoals.deletedAt)
        )
      )
      .get();
    if (!existing || existing.status === "archived") {
      throw new Error("This savings goal is no longer available.");
    }
    tx.update(savingsGoals)
      .set({ status: "archived", updatedAt: new Date().toISOString() })
      .where(and(eq(savingsGoals.id, id), isNull(savingsGoals.deletedAt)))
      .run();
  });
  notifyFinancialDataChanged();
}

export function hideSavingsGoal(db: FinancialDatabase, id: string): void {
  assertUserMutationAllowed();
  db.transaction((tx) => {
    const goal = tx
      .select({ status: savingsGoals.status, hiddenAt: savingsGoals.hiddenAt })
      .from(savingsGoals)
      .where(
        and(
          eq(savingsGoals.id, id),
          eq(savingsGoals.profileId, LOCAL_PROFILE_ID),
          isNull(savingsGoals.deletedAt)
        )
      )
      .get();
    if (!goal || goal.status !== "completed" || goal.hiddenAt !== null) {
      throw new Error("Only an available achieved savings goal can be hidden.");
    }
    const timestamp = new Date().toISOString();
    tx.update(savingsGoals)
      .set({ hiddenAt: timestamp, updatedAt: timestamp })
      .where(and(eq(savingsGoals.id, id), isNull(savingsGoals.deletedAt)))
      .run();
  });
  notifyFinancialDataChanged();
}

export function restoreSavingsGoal(db: FinancialDatabase, id: string): void {
  assertUserMutationAllowed();
  db.transaction((tx) => {
    const goal = tx
      .select({
        status: savingsGoals.status,
        targetCentavos: savingsGoals.targetCentavos,
        hiddenAt: savingsGoals.hiddenAt,
      })
      .from(savingsGoals)
      .where(
        and(
          eq(savingsGoals.id, id),
          eq(savingsGoals.profileId, LOCAL_PROFILE_ID),
          isNull(savingsGoals.deletedAt)
        )
      )
      .get();
    if (!goal || (goal.status !== "archived" && goal.hiddenAt === null)) {
      throw new Error("This hidden savings goal is no longer available to restore.");
    }
    const balanceCentavos = calculateGoalBalance(
      listLedgerEntries(tx).filter((entry) => entry.goalId === id),
      id
    );
    const status =
      goal.status === "archived"
        ? balanceCentavos >= goal.targetCentavos
          ? "completed"
          : "active"
        : goal.status;
    tx.update(savingsGoals)
      .set({ status, hiddenAt: null, updatedAt: new Date().toISOString() })
      .where(and(eq(savingsGoals.id, id), isNull(savingsGoals.deletedAt)))
      .run();
  });
  notifyFinancialDataChanged();
}

export function deleteSavingsGoal(db: FinancialDatabase, id: string): void {
  assertUserMutationAllowed();
  db.transaction((tx) => {
    const goal = tx
      .select({ id: savingsGoals.id })
      .from(savingsGoals)
      .where(
        and(
          eq(savingsGoals.id, id),
          eq(savingsGoals.profileId, LOCAL_PROFILE_ID),
          isNull(savingsGoals.deletedAt)
        )
      )
      .get();
    if (!goal) throw new Error("This savings goal is no longer available to delete.");
    const balanceCentavos = calculateGoalBalance(
      listLedgerEntries(tx).filter((entry) => entry.goalId === id),
      id
    );
    if (balanceCentavos !== 0) {
      throw new Error("Withdraw all allocated savings before deleting this goal.");
    }
    const timestamp = new Date().toISOString();
    tx.update(savingsGoals)
      .set({ status: "archived", hiddenAt: null, deletedAt: timestamp, updatedAt: timestamp })
      .where(and(eq(savingsGoals.id, id), isNull(savingsGoals.deletedAt)))
      .run();
  });
  notifyFinancialDataChanged();
}

export function listFinancialTransactions(db: FinancialDatabase): FinancialTransaction[] {
  return db
    .select({
      id: transactions.id,
      profileId: transactions.profileId,
      categoryId: transactions.categoryId,
      goalId: transactions.goalId,
      kind: transactions.kind,
      amountCentavos: transactions.amountCentavos,
      occurredOn: transactions.occurredOn,
      note: transactions.note,
      createdAt: transactions.createdAt,
      updatedAt: transactions.updatedAt,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      categoryTone: categories.tone,
      categoryClassification: categories.expenseClassification,
      goalName: savingsGoals.name,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(savingsGoals, eq(transactions.goalId, savingsGoals.id))
    .where(eq(transactions.profileId, LOCAL_PROFILE_ID))
    .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
    .all()
    .map((transaction) => ({
      ...transaction,
      kind: asFinancialEntryKind(transaction.kind),
      categoryIcon: transaction.categoryIcon ? asCategoryIcon(transaction.categoryIcon) : null,
      categoryTone: transaction.categoryTone ? asCategoryTone(transaction.categoryTone) : null,
      categoryClassification:
        transaction.categoryClassification === "needs" ||
        transaction.categoryClassification === "wants" ||
        transaction.categoryClassification === "other"
          ? transaction.categoryClassification
          : null,
    }));
}

export function getDashboardSnapshot(
  db: FinancialDatabase,
  period: BudgetPeriod
): DashboardSnapshot {
  const transactions = listFinancialTransactions(db);
  const entries = asEntries(transactions);
  const range = getDateRange(period);
  const goals = listActiveSavingsGoals(db);
  const budgetStatuses = listBudgetUsage(db, period);

  return {
    summary: calculateLedgerSummary(entries),
    periodSummary: calculatePeriodSummary(entries, range.startDate, range.endDateExclusive),
    periodLabel: getPeriodLabel(period),
    recentTransactions: transactions.slice(0, 5),
    budgetCount: budgetStatuses.length,
    budgets: budgetStatuses,
    savingsGoals: goals,
  };
}

export function getAnalyticsSnapshot(
  db: FinancialDatabase,
  period: BudgetPeriod,
  anchor = new Date()
): AnalyticsSnapshot {
  const transactions = listFinancialTransactions(db);
  const analytics = calculateFinancialAnalytics(transactions, period, anchor);
  const budgetsForPeriod = listBudgetUsage(db, period, anchor);
  const savingsGoals = listSavingsGoals(db, false);
  return {
    analytics,
    budgets: budgetsForPeriod,
    savingsGoals,
    insights: createFinancialInsights(analytics, budgetsForPeriod, savingsGoals),
  };
}

export function getLedgerSummary(db: FinancialDatabase): LedgerSummary {
  return calculateLedgerSummary(listLedgerEntries(db));
}

export function createFinancialTransaction(
  db: FinancialDatabase,
  draft: TransactionDraft
): LedgerSummary {
  assertUserMutationAllowed();
  validateDraft(draft);
  const transactionId = createRecordId();
  const timestamp = new Date().toISOString();
  const note = normalizeNote(draft.note);

  const summary = db.transaction((tx) => {
    assertProfileExists(tx);
    assertReferencesValid(tx, draft);
    tx.insert(transactions)
      .values({
        id: transactionId,
        profileId: LOCAL_PROFILE_ID,
        categoryId: draft.categoryId ?? null,
        goalId: draft.goalId ?? null,
        kind: draft.kind,
        amountCentavos: draft.amountCentavos,
        occurredOn: draft.occurredOn,
        note,
        sourceId: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();

    if (draft.goalId) {
      assertGoalBalanceNonNegative(tx, draft.goalId);
      refreshGoalStatus(tx, draft.goalId);
    }
    return calculateLedgerSummary(listLedgerEntries(tx));
  });

  notifyFinancialDataChanged();
  return summary;
}

export function updateFinancialTransaction(
  db: FinancialDatabase,
  id: string,
  draft: TransactionDraft
): LedgerSummary {
  assertUserMutationAllowed();
  validateDraft(draft);
  const timestamp = new Date().toISOString();
  const note = normalizeNote(draft.note);

  const summary = db.transaction((tx) => {
    const existing = tx
      .select({
        id: transactions.id,
        kind: transactions.kind,
        goalId: transactions.goalId,
        categoryId: transactions.categoryId,
      })
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.profileId, LOCAL_PROFILE_ID)))
      .get();
    if (!existing) {
      throw new Error("This transaction is no longer available.");
    }
    if (existing.kind === "opening") {
      throw new Error("Starting balance records cannot be edited.");
    }

    assertReferencesValid(tx, draft, existing.goalId, existing.categoryId);
    tx.update(transactions)
      .set({
        categoryId: draft.categoryId ?? null,
        goalId: draft.goalId ?? null,
        kind: draft.kind,
        amountCentavos: draft.amountCentavos,
        occurredOn: draft.occurredOn,
        note,
        updatedAt: timestamp,
      })
      .where(and(eq(transactions.id, id), eq(transactions.profileId, LOCAL_PROFILE_ID)))
      .run();

    for (const goalId of new Set([existing.goalId, draft.goalId].filter(isString))) {
      assertGoalBalanceNonNegative(tx, goalId);
      refreshGoalStatus(tx, goalId);
    }
    return calculateLedgerSummary(listLedgerEntries(tx));
  });

  notifyFinancialDataChanged();
  return summary;
}

export function deleteFinancialTransaction(db: FinancialDatabase, id: string): LedgerSummary {
  assertUserMutationAllowed();
  const summary = db.transaction((tx) => {
    const existing = tx
      .select({
        id: transactions.id,
        kind: transactions.kind,
        goalId: transactions.goalId,
      })
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.profileId, LOCAL_PROFILE_ID)))
      .get();
    if (!existing) {
      throw new Error("This transaction is no longer available.");
    }
    if (existing.kind === "opening") {
      throw new Error("Starting balance records cannot be deleted.");
    }

    tx.delete(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.profileId, LOCAL_PROFILE_ID)))
      .run();
    if (existing.goalId) {
      assertGoalBalanceNonNegative(tx, existing.goalId);
      refreshGoalStatus(tx, existing.goalId);
    }
    return calculateLedgerSummary(listLedgerEntries(tx));
  });

  notifyFinancialDataChanged();
  return summary;
}

export function listLedgerEntries(db: Pick<FinancialDatabase, "select">): FinancialEntry[] {
  return db
    .select({
      id: transactions.id,
      kind: transactions.kind,
      amountCentavos: transactions.amountCentavos,
      occurredOn: transactions.occurredOn,
      categoryId: transactions.categoryId,
      goalId: transactions.goalId,
    })
    .from(transactions)
    .where(eq(transactions.profileId, LOCAL_PROFILE_ID))
    .all()
    .map((entry) => ({ ...entry, kind: asFinancialEntryKind(entry.kind) }));
}

function assertProfileExists(db: Pick<FinancialDatabase, "select">): void {
  const profile = db
    .select({ id: userProfiles.id })
    .from(userProfiles)
    .where(eq(userProfiles.id, LOCAL_PROFILE_ID))
    .get();
  if (!profile) {
    throw new Error("The local profile is not initialized.");
  }
}

function assertReferencesValid(
  db: Pick<FinancialDatabase, "select">,
  draft: TransactionDraft,
  allowedArchivedGoalId?: string | null,
  allowedArchivedCategoryId?: string | null
): void {
  if (draft.kind === "income" || draft.kind === "expense") {
    if (!draft.categoryId || draft.goalId) {
      throw new Error("Choose a category for this transaction.");
    }
    const category = db
      .select({ id: categories.id, archivedAt: categories.archivedAt })
      .from(categories)
      .where(
        and(
          eq(categories.id, draft.categoryId),
          eq(categories.profileId, LOCAL_PROFILE_ID),
          eq(categories.kind, draft.kind)
        )
      )
      .get();
    if (
      !category ||
      (category.archivedAt !== null && draft.categoryId !== allowedArchivedCategoryId)
    ) {
      throw new Error("Choose an available category for this transaction.");
    }

    return;
  }

  if (!draft.goalId || draft.categoryId) {
    throw new Error("Choose a savings goal for this transaction.");
  }
  const goal = db
    .select({ id: savingsGoals.id, status: savingsGoals.status })
    .from(savingsGoals)
    .where(and(eq(savingsGoals.id, draft.goalId), eq(savingsGoals.profileId, LOCAL_PROFILE_ID)))
    .get();
  if (!goal || (goal.status === "archived" && draft.goalId !== allowedArchivedGoalId)) {
    throw new Error("Choose an active savings goal for this transaction.");
  }
}

function assertCategoryNameUnique(
  db: Pick<FinancialDatabase, "select">,
  kind: "income" | "expense",
  name: string,
  exceptId?: string
): void {
  const normalizedName = name.trim().toLowerCase();
  const duplicate = db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(and(eq(categories.profileId, LOCAL_PROFILE_ID), eq(categories.kind, kind)))
    .all()
    .some(
      (category) =>
        category.id !== exceptId && category.name.trim().toLowerCase() === normalizedName
    );
  if (duplicate) {
    throw new Error("A category with this name already exists, including archived categories.");
  }
}

function validateCategoryDraft(draft: CategoryDraft): void {
  if (draft.kind !== "income" && draft.kind !== "expense") {
    throw new Error("Choose income or expense for this category.");
  }
  if (!draft.name.trim() || draft.name.trim().length > 40) {
    throw new Error("Category names must be between 1 and 40 characters.");
  }
  if (!isCategoryIconName(draft.icon)) {
    throw new Error("Choose a supported category icon.");
  }
  if (!isCategoryTone(draft.tone)) {
    throw new Error("Choose a supported category color.");
  }
  if (
    draft.kind === "expense" &&
    draft.expenseClassification &&
    !["needs", "wants", "other"].includes(draft.expenseClassification)
  ) {
    throw new Error("Choose needs, wants or other for this expense category.");
  }
}

function assertGoalBalanceNonNegative(db: Pick<FinancialDatabase, "select">, goalId: string): void {
  const entries = db
    .select({
      id: transactions.id,
      kind: transactions.kind,
      amountCentavos: transactions.amountCentavos,
      occurredOn: transactions.occurredOn,
      goalId: transactions.goalId,
    })
    .from(transactions)
    .where(and(eq(transactions.goalId, goalId), eq(transactions.profileId, LOCAL_PROFILE_ID)))
    .all()
    .map((entry) => ({ ...entry, kind: asFinancialEntryKind(entry.kind) }));
  if (calculateGoalBalance(entries, goalId) < 0) {
    throw new Error("This change would withdraw more than the savings goal contains.");
  }
}

function findEffectiveBudget(
  db: Pick<FinancialDatabase, "select">,
  period: BudgetPeriod,
  categoryId: string | null,
  referenceDate: string
): { id: string; startsOn: string; endsOn: string | null } | undefined {
  const categoryFilter = categoryId
    ? eq(budgets.categoryId, categoryId)
    : isNull(budgets.categoryId);
  return db
    .select({ id: budgets.id, startsOn: budgets.startsOn, endsOn: budgets.endsOn })
    .from(budgets)
    .where(
      and(
        eq(budgets.profileId, LOCAL_PROFILE_ID),
        eq(budgets.period, period),
        categoryFilter,
        lte(budgets.startsOn, referenceDate),
        or(isNull(budgets.endsOn), gte(budgets.endsOn, referenceDate))
      )
    )
    .orderBy(desc(budgets.startsOn))
    .get();
}

function assertExpenseCategory(db: Pick<FinancialDatabase, "select">, categoryId: string): void {
  const category = db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(categories.id, categoryId),
        eq(categories.profileId, LOCAL_PROFILE_ID),
        eq(categories.kind, "expense"),
        isNull(categories.archivedAt)
      )
    )
    .get();
  if (!category) throw new Error("Choose an available expense category.");
}

function validateSavingsGoalDraft(draft: SavingsGoalDraft): void {
  if (!draft.name.trim() || draft.name.trim().length > 50) {
    throw new Error("Goal names must be between 1 and 50 characters.");
  }
  assertValidAmount(draft.targetCentavos);
  if (!isCategoryIconName(draft.icon)) {
    throw new Error("Choose a supported savings goal icon.");
  }
  if (draft.targetDate?.trim()) assertValidLocalDate(draft.targetDate.trim());
}

function refreshGoalStatus(db: Pick<FinancialDatabase, "select" | "update">, goalId: string): void {
  const goal = db
    .select({
      targetCentavos: savingsGoals.targetCentavos,
      status: savingsGoals.status,
    })
    .from(savingsGoals)
    .where(eq(savingsGoals.id, goalId))
    .get();
  if (!goal || goal.status === "archived") return;
  const balanceCentavos = calculateGoalBalance(
    listLedgerEntries(db).filter((entry) => entry.goalId === goalId),
    goalId
  );
  const status = balanceCentavos >= goal.targetCentavos ? "completed" : "active";
  if (goal.status !== status) {
    db.update(savingsGoals)
      .set({ status, updatedAt: new Date().toISOString() })
      .where(eq(savingsGoals.id, goalId))
      .run();
  }
}

function previousLocalDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return getLocalDateString(new Date(year, month - 1, day - 1));
}

function isBudgetPeriod(value: string): value is BudgetPeriod {
  return value === "daily" || value === "weekly" || value === "monthly";
}

function asBudgetPeriod(value: string): BudgetPeriod {
  if (!isBudgetPeriod(value)) throw new Error(`Unsupported saved budget period: ${value}`);
  return value;
}

function asSavingsGoalStatus(value: string): SavingsGoalRecord["status"] {
  if (value !== "active" && value !== "completed" && value !== "archived") {
    throw new Error(`Unsupported saved savings goal status: ${value}`);
  }
  return value;
}

function validateDraft(draft: TransactionDraft): void {
  assertValidAmount(draft.amountCentavos);
  assertValidLocalDate(draft.occurredOn);
  if (draft.note !== undefined && draft.note !== null && draft.note.trim().length > 100) {
    throw new Error("Notes must be 100 characters or fewer.");
  }
}

function normalizeNote(note: string | null | undefined): string | null {
  const normalized = note?.trim() ?? "";
  return normalized.length > 0 ? normalized : null;
}

function asEntries(transactions: readonly FinancialTransaction[]): FinancialEntry[] {
  return transactions.map(({ id, kind, amountCentavos, occurredOn, categoryId, goalId }) => ({
    id,
    kind,
    amountCentavos,
    occurredOn,
    categoryId,
    goalId,
  }));
}

function createRecordId(prefix = "tx"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isString(value: string | null | undefined): value is string {
  return typeof value === "string";
}

function asCategoryIcon(value: string): RbcCategoryIconName {
  return resolveRbcCategoryIcon(value);
}

function asCategoryTone(value: string): RbcCategoryTone {
  if (!isCategoryTone(value)) {
    throw new Error(`Unsupported saved category tone: ${value}`);
  }
  return value;
}

function isCategoryIconName(value: string): value is RbcCategoryIconName {
  return isRbcCategoryIconName(value);
}

function isCategoryTone(value: string): value is RbcCategoryTone {
  return CATEGORY_TONES.some((tone) => tone === value);
}

function asCategoryKind(value: string): "income" | "expense" {
  if (value !== "income" && value !== "expense") {
    throw new Error(`Unsupported saved category kind: ${value}`);
  }
  return value;
}

function asFinancialEntryKind(value: string): FinancialEntryKind {
  if (!isFinancialEntryKind(value)) {
    throw new Error(`Unsupported saved transaction kind: ${value}`);
  }
  return value;
}

function isFinancialEntryKind(value: string): value is FinancialEntryKind {
  return FINANCIAL_ENTRY_KINDS.some((kind) => kind === value);
}
