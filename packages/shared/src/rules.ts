import {
  assertValidAmount,
  assertValidLocalDate,
  getLocalDateString,
  type FinancialEntryKind,
} from "./ledger.ts";
import type { BudgetPeriod } from "./preferences.ts";
import type {
  CategoryDraft,
  SavingsGoalDraft,
  SavingsGoalRecord,
  TransactionDraft,
} from "./contracts.ts";
import {
  isRbcCategoryIconName,
  resolveRbcCategoryIcon,
  type RbcCategoryTone,
  type RbcCategoryIconName,
} from "./icons.ts";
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

export function validateCategoryDraft(draft: CategoryDraft): void {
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

export function validateSavingsGoalDraft(draft: SavingsGoalDraft): void {
  if (!draft.name.trim() || draft.name.trim().length > 50) {
    throw new Error("Goal names must be between 1 and 50 characters.");
  }
  assertValidAmount(draft.targetCentavos);
  if (!isCategoryIconName(draft.icon)) {
    throw new Error("Choose a supported savings goal icon.");
  }
  if (draft.targetDate?.trim()) assertValidLocalDate(draft.targetDate.trim());
}

export function previousLocalDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return getLocalDateString(new Date(year, month - 1, day - 1));
}

export function isBudgetPeriod(value: string): value is BudgetPeriod {
  return value === "daily" || value === "weekly" || value === "monthly";
}

export function asBudgetPeriod(value: string): BudgetPeriod {
  if (!isBudgetPeriod(value)) throw new Error(`Unsupported saved budget period: ${value}`);
  return value;
}

export function asSavingsGoalStatus(value: string): SavingsGoalRecord["status"] {
  if (value !== "active" && value !== "completed" && value !== "archived") {
    throw new Error(`Unsupported saved savings goal status: ${value}`);
  }
  return value;
}

export function validateDraft(draft: TransactionDraft): void {
  assertValidAmount(draft.amountCentavos);
  assertValidLocalDate(draft.occurredOn);
  if (draft.note !== undefined && draft.note !== null && draft.note.trim().length > 100) {
    throw new Error("Notes must be 100 characters or fewer.");
  }
}

export function normalizeNote(note: string | null | undefined): string | null {
  const normalized = note?.trim() ?? "";
  return normalized.length > 0 ? normalized : null;
}

export function createRecordId(prefix = "tx"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function asCategoryIcon(value: string): RbcCategoryIconName {
  return resolveRbcCategoryIcon(value);
}

export function asCategoryTone(value: string): RbcCategoryTone {
  if (!isCategoryTone(value)) {
    throw new Error(`Unsupported saved category tone: ${value}`);
  }
  return value;
}

export function isCategoryIconName(value: string): value is RbcCategoryIconName {
  return isRbcCategoryIconName(value);
}

export function isCategoryTone(value: string): value is RbcCategoryTone {
  return CATEGORY_TONES.some((tone) => tone === value);
}

export function asCategoryKind(value: string): "income" | "expense" {
  if (value !== "income" && value !== "expense") {
    throw new Error(`Unsupported saved category kind: ${value}`);
  }
  return value;
}

export function asFinancialEntryKind(value: string): FinancialEntryKind {
  if (!isFinancialEntryKind(value)) {
    throw new Error(`Unsupported saved transaction kind: ${value}`);
  }
  return value;
}

export function isFinancialEntryKind(value: string): value is FinancialEntryKind {
  return FINANCIAL_ENTRY_KINDS.some((kind) => kind === value);
}
