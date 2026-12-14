import type { RbcBackup } from "../../../../packages/shared/src/backup.ts";
import type { FinancialEntry } from "../../../../packages/shared/src/ledger.ts";
import { getSavingsHistory } from "../../../../packages/shared/src/savingsHistory.ts";

// The portable codec accepts aggregate-valid legacy histories. Review the dated
// balances with the shared rules and preserve those records as-is when confirmed.
export function reviewBackup(backup: RbcBackup) {
  const entriesByGoal = new Map<string, FinancialEntry[]>();
  for (const { id, kind, goalId, occurredOn, amountCentavos } of backup.data.transactions) {
    if (!goalId || (kind !== "contribution" && kind !== "withdrawal")) continue;
    const entry: FinancialEntry = { id, kind, goalId, occurredOn, amountCentavos };
    const entries = entriesByGoal.get(goalId);
    if (entries) entries.push(entry);
    else entriesByGoal.set(goalId, [entry]);
  }

  const issues: { id: string; name: string; date: string }[] = [];
  for (const goal of backup.data.savingsGoals) {
    const entries = entriesByGoal.get(goal.id);
    if (!entries) continue;
    const { firstInvalidDate } = getSavingsHistory(entries, goal.id);
    if (firstInvalidDate) issues.push({ id: goal.id, name: goal.name, date: firstInvalidDate });
  }
  return issues;
}
