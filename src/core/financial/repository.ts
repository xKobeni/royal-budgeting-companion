// Native compatibility adapter: keep the public synchronous API and operation gate.
import type {
  CategoryDraft,
  CategoryRecord,
  TransactionDraft,
  FinancialTransaction,
  SavingsGoalDraft,
  SavingsGoalRecord,
  BudgetDraft,
  BudgetDefinition,
  DashboardSnapshot,
  AnalyticsSnapshot,
} from "../../../packages/shared/src/contracts.ts";
import type { BudgetPeriod } from "../../../packages/shared/src/preferences.ts";
import type { FinancialEntry, LedgerSummary } from "../../../packages/shared/src/ledger.ts";
import type { FinancialDatabase } from "../database/types.ts";
import { callFinancialCore } from "../database/sharedAdapter.ts";
import { transactions } from "../database/schema.ts";
import { eq } from "drizzle-orm";
import { asFinancialEntryKind } from "../../../packages/shared/src/rules.ts";
export type * from "../../../packages/shared/src/contracts.ts";
export function listCategories(
  db: FinancialDatabase,
  kind: "income" | "expense",
  includeArchived = false
): CategoryRecord[] {
  return callFinancialCore(db, "listCategories", kind, includeArchived);
}
export function createFinancialCategory(db: FinancialDatabase, draft: CategoryDraft): string {
  return callFinancialCore(db, "createFinancialCategory", draft);
}
export function updateFinancialCategory(
  db: FinancialDatabase,
  id: string,
  draft: CategoryDraft
): void {
  return callFinancialCore(db, "updateFinancialCategory", id, draft);
}
export function archiveFinancialCategory(db: FinancialDatabase, id: string): void {
  return callFinancialCore(db, "archiveFinancialCategory", id);
}
export function restoreFinancialCategory(db: FinancialDatabase, id: string): void {
  return callFinancialCore(db, "restoreFinancialCategory", id);
}
export function listActiveSavingsGoals(db: FinancialDatabase): SavingsGoalRecord[] {
  return callFinancialCore(db, "listActiveSavingsGoals");
}
export function listSavingsGoals(
  db: FinancialDatabase,
  includeArchived = true,
  includeHidden = false,
  includeDeleted = false
): SavingsGoalRecord[] {
  return callFinancialCore(db, "listSavingsGoals", includeArchived, includeHidden, includeDeleted);
}
export function listBudgetUsage(
  db: FinancialDatabase,
  period: BudgetPeriod,
  anchor = new Date()
): BudgetDefinition[] {
  return callFinancialCore(db, "listBudgetUsage", period, anchor);
}
export function saveBudgetDefinition(
  db: FinancialDatabase,
  draft: BudgetDraft,
  editingId?: string
): void {
  return callFinancialCore(db, "saveBudgetDefinition", draft, editingId);
}
export function removeBudgetDefinition(db: FinancialDatabase, id: string): void {
  return callFinancialCore(db, "removeBudgetDefinition", id);
}
export function createSavingsGoal(db: FinancialDatabase, draft: SavingsGoalDraft): string {
  return callFinancialCore(db, "createSavingsGoal", draft);
}
export function updateSavingsGoal(
  db: FinancialDatabase,
  id: string,
  draft: SavingsGoalDraft
): void {
  return callFinancialCore(db, "updateSavingsGoal", id, draft);
}
export function archiveSavingsGoal(db: FinancialDatabase, id: string): void {
  return callFinancialCore(db, "archiveSavingsGoal", id);
}
export function hideSavingsGoal(db: FinancialDatabase, id: string): void {
  return callFinancialCore(db, "hideSavingsGoal", id);
}
export function restoreSavingsGoal(db: FinancialDatabase, id: string): void {
  return callFinancialCore(db, "restoreSavingsGoal", id);
}
export function deleteSavingsGoal(db: FinancialDatabase, id: string): void {
  return callFinancialCore(db, "deleteSavingsGoal", id);
}
export function listFinancialTransactions(db: FinancialDatabase): FinancialTransaction[] {
  return callFinancialCore(db, "listFinancialTransactions");
}
export function getDashboardSnapshot(
  db: FinancialDatabase,
  period: BudgetPeriod
): DashboardSnapshot {
  return callFinancialCore(db, "getDashboardSnapshot", period);
}
export function getAnalyticsSnapshot(
  db: FinancialDatabase,
  period: BudgetPeriod,
  anchor = new Date()
): AnalyticsSnapshot {
  return callFinancialCore(db, "getAnalyticsSnapshot", period, anchor);
}
export function getLedgerSummary(db: FinancialDatabase): LedgerSummary {
  return callFinancialCore(db, "getLedgerSummary");
}
export function createFinancialTransaction(
  db: FinancialDatabase,
  draft: TransactionDraft
): LedgerSummary {
  return callFinancialCore(db, "createFinancialTransaction", draft);
}
export function updateFinancialTransaction(
  db: FinancialDatabase,
  id: string,
  draft: TransactionDraft
): LedgerSummary {
  return callFinancialCore(db, "updateFinancialTransaction", id, draft);
}
export function deleteFinancialTransaction(db: FinancialDatabase, id: string): LedgerSummary {
  return callFinancialCore(db, "deleteFinancialTransaction", id);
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
    .where(eq(transactions.profileId, "local"))
    .all()
    .map((row) => ({ ...row, kind: asFinancialEntryKind(row.kind) }));
}

export function getSavingsHistoryDiagnostics(db: FinancialDatabase) {
  return callFinancialCore(db, "getSavingsHistoryDiagnostics");
}
