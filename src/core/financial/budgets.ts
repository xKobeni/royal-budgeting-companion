import type { BudgetPeriod } from "@/storage/userPreferences";

import { assertValidAmount, type FinancialEntry } from "./ledger.ts";
import { getDateRange } from "./periods.ts";

export interface BudgetLimit {
  id: string;
  period: BudgetPeriod;
  categoryId: string | null;
  categoryName: string | null;
  limitCentavos: number;
}

export interface BudgetUsage extends BudgetLimit {
  spentCentavos: number;
  remainingCentavos: number;
  utilizationPercent: number;
  status: "normal" | "approaching" | "reached" | "overspent";
}

export function calculateBudgetUsage(
  limits: readonly BudgetLimit[],
  entries: readonly FinancialEntry[],
  period: BudgetPeriod,
  anchor = new Date()
): BudgetUsage[] {
  const range = getDateRange(period, anchor);
  return limits
    .filter((budget) => budget.period === period)
    .map((budget) => {
      assertValidAmount(budget.limitCentavos);
      let spentCentavos = 0;
      for (const entry of entries) {
        if (
          entry.kind !== "expense" ||
          entry.occurredOn < range.startDate ||
          entry.occurredOn >= range.endDateExclusive ||
          (budget.categoryId !== null && entry.categoryId !== budget.categoryId)
        ) {
          continue;
        }
        assertValidAmount(entry.amountCentavos);
        const total = spentCentavos + entry.amountCentavos;
        if (!Number.isSafeInteger(total)) {
          throw new Error("Budget spending exceeds the supported integer range.");
        }
        spentCentavos = total;
      }

      const remainingCentavos = budget.limitCentavos - spentCentavos;
      const utilizationPercent = Math.round((spentCentavos / budget.limitCentavos) * 100);
      const status =
        remainingCentavos < 0
          ? "overspent"
          : spentCentavos >= budget.limitCentavos
            ? "reached"
            : spentCentavos * 100 >= budget.limitCentavos * 80
              ? "approaching"
              : "normal";

      return {
        ...budget,
        spentCentavos,
        remainingCentavos,
        utilizationPercent,
        status,
      };
    });
}
