export interface UserProfileRow {
  id: string;
  role: string;
  preferredName: string | null;
  currency: string;
  preferredPeriod: string;
  appearance: string;
  createdAt: string;
  updatedAt: string;
}
export interface CategoryRow {
  id: string;
  profileId: string;
  kind: string;
  name: string;
  icon: string;
  tone: string;
  expenseClassification: string | null;
  sortOrder: number;
  archivedAt: string | null;
  createdAt: string;
}
export interface GoalRow {
  id: string;
  profileId: string;
  name: string;
  targetCentavos: number;
  targetDate: string | null;
  icon: string;
  status: string;
  hiddenAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface TransactionRow {
  id: string;
  profileId: string;
  categoryId: string | null;
  goalId: string | null;
  kind: string;
  amountCentavos: number;
  occurredOn: string;
  note: string | null;
  sourceId: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface BudgetRow {
  id: string;
  profileId: string;
  categoryId: string | null;
  period: string;
  limitCentavos: number;
  startsOn: string;
  endsOn: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface MetadataRow {
  key: string;
  value: string;
  updatedAt: string;
}
export interface BackupData {
  userProfiles: UserProfileRow[];
  categories: CategoryRow[];
  savingsGoals: GoalRow[];
  transactions: TransactionRow[];
  budgets: BudgetRow[];
  appMetadata: MetadataRow[];
}
export function emptyData(): BackupData {
  return {
    userProfiles: [],
    categories: [],
    savingsGoals: [],
    transactions: [],
    budgets: [],
    appMetadata: [],
  };
}
