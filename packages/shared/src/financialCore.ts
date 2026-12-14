import type { BackupData, TransactionRow } from "./entities.ts";
import type { UserPreferences, BudgetPeriod } from "./preferences.ts";
import { INITIAL_BALANCE_SOURCE_ID } from "./preferences.ts";
import { getDefaultCategories } from "./categories.ts";
import {
  assertValidAmount,
  calculateLedgerSummary,
  calculateGoalBalance,
  calculatePeriodSummary,
  getLocalDateString,
  type FinancialEntry,
} from "./ledger.ts";
import { calculateBudgetUsage } from "./budgets.ts";
import { getDateRange, getPeriodLabel } from "./periods.ts";
import { calculateFinancialAnalytics, createFinancialInsights } from "./analytics.ts";
import * as rules from "./rules.ts";
import {
  assertSavingsHistoryNotWorsened,
  getSavingsHistory,
  HistoricalSavingsError,
} from "./savingsHistory.ts";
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
} from "./contracts.ts";

const local = "local";
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const timestamp = () => new Date().toISOString();

// A transaction-scoped working set, never an alternative persistence backend.
// Adapters must discard it on failure and commit its changes atomically.
export class FinancialCore {
  readonly data: BackupData;
  constructor(data: BackupData) {
    this.data = data;
  }
  initializeLocalProfile(preferences: UserPreferences): boolean {
    if (!preferences.onboardingComplete || !preferences.role)
      throw new Error("Complete the local profile before initializing financial storage.");
    const starting =
      preferences.pendingStartingBalance?.imported === false
        ? preferences.pendingStartingBalance
        : null;
    if (starting) {
      if (starting.sourceId !== INITIAL_BALANCE_SOURCE_ID)
        throw new Error("The starting-balance import key is not recognized.");
      assertValidAmount(starting.centavos);
    }
    const now = timestamp();
    const values = {
      role: preferences.role,
      preferredName: preferences.preferredName,
      currency: "PHP",
      preferredPeriod: preferences.preferredBudgetPeriod,
      appearance: preferences.appearance,
    };
    const profile = this.data.userProfiles.find((row) => row.id === local);
    if (profile) {
      if (
        profile.role !== values.role ||
        profile.preferredName !== values.preferredName ||
        profile.preferredPeriod !== values.preferredPeriod ||
        profile.appearance !== values.appearance
      )
        Object.assign(profile, values, { updatedAt: now });
    } else this.data.userProfiles.push({ id: local, ...values, createdAt: now, updatedAt: now });
    for (const row of getDefaultCategories(preferences.role)) {
      if (
        !this.data.categories.some(
          (c) =>
            c.id === row.id || (c.profileId === local && c.kind === row.kind && c.name === row.name)
        )
      )
        this.data.categories.push({
          ...row,
          expenseClassification: row.expenseClassification ?? null,
          profileId: local,
          archivedAt: null,
          createdAt: now,
        });
    }
    if (
      starting &&
      !this.data.transactions.some(
        (row) => row.id === `opening:${starting.sourceId}` || row.sourceId === starting.sourceId
      )
    )
      this.data.transactions.push({
        id: `opening:${starting.sourceId}`,
        profileId: local,
        categoryId: null,
        goalId: null,
        kind: "opening",
        amountCentavos: starting.centavos,
        occurredOn: getLocalDateString(),
        note: "Starting balance",
        sourceId: starting.sourceId,
        createdAt: now,
        updatedAt: now,
      });
    return starting !== null;
  }
  private profile() {
    if (!this.data.userProfiles.some((row) => row.id === local))
      throw new Error("The local profile is not initialized.");
  }
  private category(id: string) {
    return this.data.categories.find((row) => row.id === id && row.profileId === local);
  }
  private goal(id: string) {
    return this.data.savingsGoals.find((row) => row.id === id && row.profileId === local);
  }
  private uniqueCategory(kind: string, name: string, exceptId?: string) {
    if (
      this.data.categories.some(
        (row) =>
          row.profileId === local &&
          row.kind === kind &&
          row.id !== exceptId &&
          row.name.trim().toLowerCase() === name.trim().toLowerCase()
      )
    )
      throw new Error("A category with this name already exists, including archived categories.");
  }
  listCategories(kind: "income" | "expense", includeArchived = false): CategoryRecord[] {
    return this.data.categories
      .filter(
        (row) =>
          row.profileId === local &&
          row.kind === kind &&
          (includeArchived || row.archivedAt === null)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder || compare(a.name, b.name))
      .map((row) => ({
        id: row.id,
        kind: rules.asCategoryKind(row.kind),
        name: row.name,
        icon: rules.asCategoryIcon(row.icon),
        tone: rules.asCategoryTone(row.tone),
        expenseClassification:
          row.expenseClassification === "needs" ||
          row.expenseClassification === "wants" ||
          row.expenseClassification === "other"
            ? row.expenseClassification
            : null,
        archivedAt: row.archivedAt,
      }));
  }
  createFinancialCategory(draft: CategoryDraft): string {
    rules.validateCategoryDraft(draft);
    const id = rules.createRecordId("category");
    this.profile();
    this.uniqueCategory(draft.kind, draft.name);
    this.data.categories.push({
      id,
      profileId: local,
      kind: draft.kind,
      name: draft.name.trim(),
      icon: draft.icon,
      tone: draft.tone,
      expenseClassification:
        draft.kind === "expense" ? (draft.expenseClassification ?? "other") : null,
      sortOrder: 0,
      archivedAt: null,
      createdAt: timestamp(),
    });
    return id;
  }
  updateFinancialCategory(id: string, draft: CategoryDraft): void {
    rules.validateCategoryDraft(draft);
    const row = this.category(id);
    if (!row || rules.asCategoryKind(row.kind) !== draft.kind)
      throw new Error("This category is no longer available to edit.");
    this.uniqueCategory(draft.kind, draft.name, id);
    Object.assign(row, {
      name: draft.name.trim(),
      icon: draft.icon,
      tone: draft.tone,
      expenseClassification:
        draft.kind === "expense" ? (draft.expenseClassification ?? "other") : null,
    });
  }
  archiveFinancialCategory(id: string): void {
    const row = this.category(id);
    if (!row || row.archivedAt !== null)
      throw new Error("This category is no longer available to archive.");
    row.archivedAt = timestamp();
  }
  restoreFinancialCategory(id: string): void {
    const row = this.category(id);
    if (!row || row.archivedAt === null)
      throw new Error("This archived category is no longer available to restore.");
    this.uniqueCategory(row.kind, row.name, id);
    row.archivedAt = null;
  }
  listLedgerEntries(): FinancialEntry[] {
    return this.data.transactions
      .filter((row) => row.profileId === local)
      .map(({ id, kind, amountCentavos, occurredOn, categoryId, goalId }) => ({
        id,
        kind: rules.asFinancialEntryKind(kind),
        amountCentavos,
        occurredOn,
        categoryId,
        goalId,
      }));
  }
  listFinancialTransactions(): FinancialTransaction[] {
    return this.data.transactions
      .filter((row) => row.profileId === local)
      .sort((a, b) => compare(b.occurredOn, a.occurredOn) || compare(b.createdAt, a.createdAt))
      .map((row) => {
        const c = row.categoryId ? this.category(row.categoryId) : undefined;
        return {
          id: row.id,
          profileId: row.profileId,
          categoryId: row.categoryId,
          goalId: row.goalId,
          kind: rules.asFinancialEntryKind(row.kind),
          amountCentavos: row.amountCentavos,
          occurredOn: row.occurredOn,
          note: row.note,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          categoryName: c?.name ?? null,
          categoryIcon: c ? rules.asCategoryIcon(c.icon) : null,
          categoryTone: c ? rules.asCategoryTone(c.tone) : null,
          categoryClassification:
            c?.expenseClassification === "needs" ||
            c?.expenseClassification === "wants" ||
            c?.expenseClassification === "other"
              ? c.expenseClassification
              : null,
          goalName: row.goalId ? (this.goal(row.goalId)?.name ?? null) : null,
        };
      });
  }
  getLedgerSummary() {
    return calculateLedgerSummary(this.listLedgerEntries());
  }
  private references(draft: TransactionDraft, old?: TransactionRow) {
    if (draft.kind === "income" || draft.kind === "expense") {
      if (!draft.categoryId || draft.goalId)
        throw new Error("Choose a category for this transaction.");
      const c = this.category(draft.categoryId);
      if (
        !c ||
        c.kind !== draft.kind ||
        (c.archivedAt !== null && draft.categoryId !== old?.categoryId)
      )
        throw new Error("Choose an available category for this transaction.");
    } else {
      if (!draft.goalId || draft.categoryId)
        throw new Error("Choose a savings goal for this transaction.");
      const g = this.goal(draft.goalId);
      if (!g || (g.status === "archived" && draft.goalId !== old?.goalId))
        throw new Error("Choose an active savings goal for this transaction.");
    }
  }
  private refreshGoal(id: string) {
    const goal = this.goal(id);
    if (!goal || goal.status === "archived") return;
    const status =
      calculateGoalBalance(this.listLedgerEntries(), id) >= goal.targetCentavos
        ? "completed"
        : "active";
    if (goal.status !== status) Object.assign(goal, { status, updatedAt: timestamp() });
  }
  getSavingsHistoryDiagnostics() {
    const entries = this.listLedgerEntries();
    return this.data.savingsGoals
      .filter((g) => g.profileId === local)
      .map((goal) => ({
        ...getSavingsHistory(entries, goal.id),
        goalName: goal.name,
        archived: goal.status === "archived",
        hidden: goal.hiddenAt !== null,
        deleted: goal.deletedAt !== null,
      }))
      .filter((history) => history.firstInvalidDate !== null);
  }
  private requireValidGoalHistory(id: string) {
    const history = getSavingsHistory(this.listLedgerEntries(), id);
    if (history.firstInvalidDate !== null)
      throw new HistoricalSavingsError(id, history.firstInvalidDate);
  }
  private validateGoal(id: string, before: readonly FinancialEntry[]) {
    if (calculateGoalBalance(this.listLedgerEntries(), id) < 0)
      throw new Error("This change would withdraw more than the savings goal contains.");
    assertSavingsHistoryNotWorsened(before, this.listLedgerEntries(), id);
    this.refreshGoal(id);
  }
  createFinancialTransaction(draft: TransactionDraft) {
    rules.validateDraft(draft);
    const id = rules.createRecordId();
    const now = timestamp();
    this.profile();
    this.references(draft);
    const before = draft.goalId ? this.listLedgerEntries() : [];
    this.data.transactions.push({
      id,
      profileId: local,
      categoryId: draft.categoryId ?? null,
      goalId: draft.goalId ?? null,
      kind: draft.kind,
      amountCentavos: draft.amountCentavos,
      occurredOn: draft.occurredOn,
      note: rules.normalizeNote(draft.note),
      sourceId: null,
      createdAt: now,
      updatedAt: now,
    });
    if (draft.goalId) this.validateGoal(draft.goalId, before);
    return this.getLedgerSummary();
  }
  updateFinancialTransaction(id: string, draft: TransactionDraft) {
    rules.validateDraft(draft);
    const row = this.data.transactions.find((t) => t.id === id && t.profileId === local);
    if (!row) throw new Error("This transaction is no longer available.");
    if (row.kind === "opening") throw new Error("Starting balance records cannot be edited.");
    this.references(draft, row);
    const oldGoal = row.goalId;
    const before = oldGoal || draft.goalId ? this.listLedgerEntries() : [];
    Object.assign(row, {
      categoryId: draft.categoryId ?? null,
      goalId: draft.goalId ?? null,
      kind: draft.kind,
      amountCentavos: draft.amountCentavos,
      occurredOn: draft.occurredOn,
      note: rules.normalizeNote(draft.note),
      updatedAt: timestamp(),
    });
    for (const goal of new Set([oldGoal, draft.goalId]))
      if (typeof goal === "string") this.validateGoal(goal, before);
    return this.getLedgerSummary();
  }
  deleteFinancialTransaction(id: string) {
    const row = this.data.transactions.find((t) => t.id === id && t.profileId === local);
    if (!row) throw new Error("This transaction is no longer available.");
    if (row.kind === "opening") throw new Error("Starting balance records cannot be deleted.");
    const before = row.goalId ? this.listLedgerEntries() : [];
    this.data.transactions = this.data.transactions.filter((t) => t !== row);
    if (row.goalId) this.validateGoal(row.goalId, before);
    return this.getLedgerSummary();
  }
  createSavingsGoal(draft: SavingsGoalDraft): string {
    rules.validateSavingsGoalDraft(draft);
    const id = rules.createRecordId("goal");
    const now = timestamp();
    this.profile();
    this.data.savingsGoals.push({
      id,
      profileId: local,
      name: draft.name.trim(),
      targetCentavos: draft.targetCentavos,
      targetDate: draft.targetDate?.trim() || null,
      icon: draft.icon,
      status: "active",
      hiddenAt: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    return id;
  }
  updateSavingsGoal(id: string, draft: SavingsGoalDraft): void {
    rules.validateSavingsGoalDraft(draft);
    const g = this.goal(id);
    if (!g || g.deletedAt !== null || g.status === "archived")
      throw new Error("This savings goal is no longer available to edit.");
    Object.assign(g, {
      name: draft.name.trim(),
      targetCentavos: draft.targetCentavos,
      targetDate: draft.targetDate?.trim() || null,
      icon: draft.icon,
      updatedAt: timestamp(),
    });
    this.refreshGoal(id);
  }
  archiveSavingsGoal(id: string): void {
    const g = this.goal(id);
    if (!g || g.deletedAt !== null || g.status === "archived")
      throw new Error("This savings goal is no longer available.");
    Object.assign(g, { status: "archived", updatedAt: timestamp() });
  }
  hideSavingsGoal(id: string): void {
    const g = this.goal(id);
    if (!g || g.deletedAt !== null || g.status !== "completed" || g.hiddenAt !== null)
      throw new Error("Only an available achieved savings goal can be hidden.");
    this.requireValidGoalHistory(id);
    const now = timestamp();
    Object.assign(g, { hiddenAt: now, updatedAt: now });
  }
  restoreSavingsGoal(id: string): void {
    const g = this.goal(id);
    if (!g || g.deletedAt !== null || (g.status !== "archived" && g.hiddenAt === null))
      throw new Error("This hidden savings goal is no longer available to restore.");
    Object.assign(g, {
      status:
        g.status === "archived"
          ? calculateGoalBalance(this.listLedgerEntries(), id) >= g.targetCentavos
            ? "completed"
            : "active"
          : g.status,
      hiddenAt: null,
      updatedAt: timestamp(),
    });
  }
  deleteSavingsGoal(id: string): void {
    const g = this.goal(id);
    if (!g || g.deletedAt !== null)
      throw new Error("This savings goal is no longer available to delete.");
    if (calculateGoalBalance(this.listLedgerEntries(), id) !== 0)
      throw new Error("Withdraw all allocated savings before deleting this goal.");
    this.requireValidGoalHistory(id);
    const now = timestamp();
    Object.assign(g, {
      status: "archived",
      hiddenAt: null,
      deletedAt: now,
      updatedAt: now,
    });
  }
  listSavingsGoals(
    includeArchived = true,
    includeHidden = false,
    includeDeleted = false
  ): SavingsGoalRecord[] {
    return this.data.savingsGoals
      .filter(
        (g) =>
          g.profileId === local &&
          (includeDeleted || g.deletedAt === null) &&
          (includeArchived || g.status !== "archived") &&
          (includeHidden || g.hiddenAt === null)
      )
      .sort((a, b) => compare(b.createdAt, a.createdAt))
      .map((g) => ({
        id: g.id,
        name: g.name,
        targetCentavos: g.targetCentavos,
        targetDate: g.targetDate,
        icon: rules.asCategoryIcon(g.icon),
        status: rules.asSavingsGoalStatus(g.status),
        hiddenAt: g.hiddenAt,
        deletedAt: g.deletedAt,
        balanceCentavos: calculateGoalBalance(this.listLedgerEntries(), g.id),
      }));
  }
  listActiveSavingsGoals() {
    return this.listSavingsGoals(false, true);
  }
  private effective(period: BudgetPeriod, categoryId: string | null, day: string) {
    return this.data.budgets
      .filter(
        (b) =>
          b.profileId === local &&
          b.period === period &&
          b.categoryId === categoryId &&
          b.startsOn <= day &&
          (b.endsOn === null || b.endsOn >= day)
      )
      .sort((a, b) => compare(b.startsOn, a.startsOn))[0];
  }
  saveBudgetDefinition(draft: BudgetDraft, editingId?: string): void {
    assertValidAmount(draft.limitCentavos);
    if (!rules.isBudgetPeriod(draft.period)) throw new Error("Choose a supported budget period.");
    const today = getLocalDateString();
    const now = timestamp();
    this.profile();
    if (draft.categoryId) {
      const c = this.category(draft.categoryId);
      if (!c || c.kind !== "expense" || c.archivedAt !== null)
        throw new Error("Choose an available expense category.");
    }
    const active = this.effective(draft.period, draft.categoryId, today);
    if (editingId && active?.id !== editingId)
      throw new Error("This budget is no longer available to edit.");
    if (!editingId && active)
      throw new Error("A budget already exists for this period and category.");
    if (active?.startsOn === today)
      Object.assign(active, { limitCentavos: draft.limitCentavos, updatedAt: now });
    else {
      if (active) Object.assign(active, { endsOn: rules.previousLocalDate(today), updatedAt: now });
      this.data.budgets.push({
        id: rules.createRecordId("budget"),
        profileId: local,
        categoryId: draft.categoryId,
        period: draft.period,
        limitCentavos: draft.limitCentavos,
        startsOn: today,
        endsOn: null,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  removeBudgetDefinition(id: string): void {
    const b = this.data.budgets.find((b) => b.id === id && b.profileId === local);
    const today = getLocalDateString();
    if (!b) throw new Error("This budget is no longer available.");
    if (b.endsOn !== null && b.endsOn < today)
      throw new Error("Historical budget configurations cannot be removed.");
    if (b.startsOn >= today) this.data.budgets = this.data.budgets.filter((row) => row !== b);
    else Object.assign(b, { endsOn: rules.previousLocalDate(today), updatedAt: timestamp() });
  }
  listBudgetUsage(period: BudgetPeriod, anchor = new Date()): BudgetDefinition[] {
    const day = getLocalDateString(anchor);
    const selected = new Map<string, BackupData["budgets"][number]>();
    for (const row of this.data.budgets
      .filter(
        (b) =>
          b.profileId === local &&
          b.period === period &&
          b.startsOn <= day &&
          (b.endsOn === null || b.endsOn >= day)
      )
      .sort((a, b) => compare(b.startsOn, a.startsOn)))
      if (!selected.has(row.categoryId ?? "overall"))
        selected.set(row.categoryId ?? "overall", row);
    return calculateBudgetUsage(
      [...selected.values()].map((row) => ({
        id: row.id,
        period: rules.asBudgetPeriod(row.period),
        categoryId: row.categoryId,
        categoryName: row.categoryId ? (this.category(row.categoryId)?.name ?? null) : null,
        limitCentavos: row.limitCentavos,
      })),
      this.listLedgerEntries(),
      period,
      anchor
    ).map((usage) => ({
      ...usage,
      startsOn: selected.get(usage.categoryId ?? "overall")!.startsOn,
      endsOn: selected.get(usage.categoryId ?? "overall")!.endsOn,
    }));
  }
  getDashboardSnapshot(period: BudgetPeriod): DashboardSnapshot {
    const transactions = this.listFinancialTransactions();
    const range = getDateRange(period);
    const budgets = this.listBudgetUsage(period);
    return {
      summary: this.getLedgerSummary(),
      periodSummary: calculatePeriodSummary(
        this.listLedgerEntries(),
        range.startDate,
        range.endDateExclusive
      ),
      periodLabel: getPeriodLabel(period),
      recentTransactions: transactions.slice(0, 5),
      budgetCount: budgets.length,
      budgets,
      savingsGoals: this.listActiveSavingsGoals(),
    };
  }
  getAnalyticsSnapshot(period: BudgetPeriod, anchor = new Date()): AnalyticsSnapshot {
    const analytics = calculateFinancialAnalytics(this.listFinancialTransactions(), period, anchor);
    const budgets = this.listBudgetUsage(period, anchor);
    const savingsGoals = this.listSavingsGoals(false);
    return {
      analytics,
      budgets,
      savingsGoals,
      insights: createFinancialInsights(analytics, budgets, savingsGoals),
    };
  }
}

export type FinancialMethod = Exclude<keyof FinancialCore, "data">;
export const mutationMethods = new Set<FinancialMethod>([
  "initializeLocalProfile",
  "createFinancialCategory",
  "updateFinancialCategory",
  "archiveFinancialCategory",
  "restoreFinancialCategory",
  "createSavingsGoal",
  "updateSavingsGoal",
  "archiveSavingsGoal",
  "hideSavingsGoal",
  "restoreSavingsGoal",
  "deleteSavingsGoal",
  "saveBudgetDefinition",
  "removeBudgetDefinition",
  "createFinancialTransaction",
  "updateFinancialTransaction",
  "deleteFinancialTransaction",
]);
