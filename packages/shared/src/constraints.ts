import type { BackupData } from "./entities.ts";
import { assertValidAmount } from "./ledger.ts";

// Mirrors native SQLite CHECK, UNIQUE and foreign-key constraints. This is not
// backup validation, whose established rejection contract is deliberately stricter.
export function assertStorageConstraints(data: BackupData): void {
  const fail = (condition: unknown, message: string) => {
    if (!condition) throw new Error(message);
  };
  for (const rows of Object.values(data)) {
    const ids = new Set<string>();
    for (const row of rows) {
      const id = "id" in row ? row.id : row.key;
      fail(typeof id === "string" && !ids.has(id), "Duplicate or invalid record identifier.");
      ids.add(id);
    }
  }
  const profiles = new Set(data.userProfiles.map((row) => row.id));
  const categories = new Map(data.categories.map((row) => [row.id, row]));
  const goals = new Set(data.savingsGoals.map((row) => row.id));
  const periods = ["daily", "weekly", "monthly"];
  for (const p of data.userProfiles) {
    fail(["student", "teacher", "schoolStaff"].includes(p.role), "Invalid profile role.");
    fail(periods.includes(p.preferredPeriod), "Invalid profile period.");
    fail(["system", "light", "dark"].includes(p.appearance), "Invalid profile appearance.");
  }
  const names = new Set<string>();
  for (const c of data.categories) {
    fail(profiles.has(c.profileId), "Category profile is missing.");
    fail(["income", "expense"].includes(c.kind), "Invalid category kind.");
    fail(
      c.expenseClassification === null ||
        ["needs", "wants", "other"].includes(c.expenseClassification),
      "Invalid category classification."
    );
    const key = JSON.stringify([c.profileId, c.kind, c.name]);
    fail(!names.has(key), "Duplicate category name.");
    names.add(key);
  }
  for (const g of data.savingsGoals) {
    fail(profiles.has(g.profileId), "Goal profile is missing.");
    assertValidAmount(g.targetCentavos);
    fail(["active", "completed", "archived"].includes(g.status), "Invalid goal status.");
  }
  const sources = new Set<string>();
  for (const t of data.transactions) {
    fail(profiles.has(t.profileId), "Transaction profile is missing.");
    assertValidAmount(t.amountCentavos);
    fail(
      ["opening", "income", "expense", "contribution", "withdrawal"].includes(t.kind),
      "Invalid transaction kind."
    );
    fail(t.categoryId === null || categories.has(t.categoryId), "Transaction category is missing.");
    fail(t.goalId === null || goals.has(t.goalId), "Transaction goal is missing.");
    fail(
      (t.kind === "opening" && t.categoryId === null && t.goalId === null) ||
        (["income", "expense"].includes(t.kind) && t.categoryId !== null && t.goalId === null) ||
        (["contribution", "withdrawal"].includes(t.kind) &&
          t.categoryId === null &&
          t.goalId !== null),
      "Invalid transaction relationship."
    );
    fail(
      typeof t.occurredOn === "string" && Array.from(t.occurredOn).length === 10,
      "Invalid transaction date."
    );
    fail(
      t.note === null || (typeof t.note === "string" && Array.from(t.note).length <= 100),
      "Invalid transaction note."
    );
    if (t.sourceId !== null) {
      fail(!sources.has(t.sourceId), "Duplicate opening balance source.");
      sources.add(t.sourceId);
    }
  }
  for (const b of data.budgets) {
    fail(profiles.has(b.profileId), "Budget profile is missing.");
    fail(b.categoryId === null || categories.has(b.categoryId), "Budget category is missing.");
    fail(periods.includes(b.period), "Invalid budget period.");
    assertValidAmount(b.limitCentavos);
  }
}
