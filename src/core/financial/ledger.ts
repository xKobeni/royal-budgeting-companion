export type FinancialEntryKind =
  | "opening"
  | "income"
  | "expense"
  | "contribution"
  | "withdrawal";

export interface FinancialEntry {
  id: string;
  kind: FinancialEntryKind;
  amountCentavos: number;
  occurredOn: string;
  categoryId?: string | null;
  goalId?: string | null;
}

export interface LedgerSummary {
  openingBalanceCentavos: number;
  incomeCentavos: number;
  expenseCentavos: number;
  savingsContributionsCentavos: number;
  savingsWithdrawalsCentavos: number;
  savingsBalanceCentavos: number;
  availableBalanceCentavos: number;
  totalFundsCentavos: number;
}

export interface PeriodSummary {
  incomeCentavos: number;
  expenseCentavos: number;
  savingsContributionsCentavos: number;
  savingsWithdrawalsCentavos: number;
}

export const MAX_TRANSACTION_CENTAVOS = 99_999_999_999;

export function assertValidAmount(amountCentavos: number): void {
  if (
    !Number.isSafeInteger(amountCentavos) ||
    amountCentavos <= 0 ||
    amountCentavos > MAX_TRANSACTION_CENTAVOS
  ) {
    throw new Error("Enter an amount greater than zero within the supported limit.");
  }
}

export function assertValidLocalDate(value: string): void {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error("Enter a valid date in YYYY-MM-DD format.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error("Enter a valid calendar date.");
  }
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear().toString().padStart(4, "0");
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const day = date.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function calculateLedgerSummary(entries: readonly FinancialEntry[]): LedgerSummary {
  let openingBalanceCentavos = 0;
  let incomeCentavos = 0;
  let expenseCentavos = 0;
  let savingsContributionsCentavos = 0;
  let savingsWithdrawalsCentavos = 0;

  for (const entry of entries) {
    assertValidAmount(entry.amountCentavos);
    assertValidLocalDate(entry.occurredOn);

    switch (entry.kind) {
      case "opening":
        openingBalanceCentavos = checkedAdd(openingBalanceCentavos, entry.amountCentavos);
        break;
      case "income":
        incomeCentavos = checkedAdd(incomeCentavos, entry.amountCentavos);
        break;
      case "expense":
        expenseCentavos = checkedAdd(expenseCentavos, entry.amountCentavos);
        break;
      case "contribution":
        savingsContributionsCentavos = checkedAdd(
          savingsContributionsCentavos,
          entry.amountCentavos
        );
        break;
      case "withdrawal":
        savingsWithdrawalsCentavos = checkedAdd(
          savingsWithdrawalsCentavos,
          entry.amountCentavos
        );
        break;
      default:
        assertNever(entry.kind);
    }
  }

  const savingsBalanceCentavos = checkedSubtract(
    savingsContributionsCentavos,
    savingsWithdrawalsCentavos
  );
  const availableBalanceCentavos = checkedAdd(
    checkedSubtract(
      checkedAdd(
        checkedAdd(openingBalanceCentavos, incomeCentavos),
        savingsWithdrawalsCentavos
      ),
      expenseCentavos
    ),
    -savingsContributionsCentavos
  );

  return {
    openingBalanceCentavos,
    incomeCentavos,
    expenseCentavos,
    savingsContributionsCentavos,
    savingsWithdrawalsCentavos,
    savingsBalanceCentavos,
    availableBalanceCentavos,
    totalFundsCentavos: checkedAdd(availableBalanceCentavos, savingsBalanceCentavos),
  };
}

export function calculateGoalBalance(
  entries: readonly FinancialEntry[],
  goalId: string
): number {
  let contributions = 0;
  let withdrawals = 0;

  for (const entry of entries) {
    if (entry.goalId !== goalId) {
      continue;
    }
    if (entry.kind === "contribution") {
      contributions = checkedAdd(contributions, entry.amountCentavos);
    } else if (entry.kind === "withdrawal") {
      withdrawals = checkedAdd(withdrawals, entry.amountCentavos);
    }
  }

  return checkedSubtract(contributions, withdrawals);
}

export function calculatePeriodSummary(
  entries: readonly FinancialEntry[],
  startDate: string,
  endDateExclusive: string
): PeriodSummary {
  let incomeCentavos = 0;
  let expenseCentavos = 0;
  let savingsContributionsCentavos = 0;
  let savingsWithdrawalsCentavos = 0;

  for (const entry of entries) {
    if (entry.occurredOn < startDate || entry.occurredOn >= endDateExclusive) {
      continue;
    }
    if (entry.kind === "income") {
      incomeCentavos = checkedAdd(incomeCentavos, entry.amountCentavos);
    } else if (entry.kind === "expense") {
      expenseCentavos = checkedAdd(expenseCentavos, entry.amountCentavos);
    } else if (entry.kind === "contribution") {
      savingsContributionsCentavos = checkedAdd(
        savingsContributionsCentavos,
        entry.amountCentavos
      );
    } else if (entry.kind === "withdrawal") {
      savingsWithdrawalsCentavos = checkedAdd(
        savingsWithdrawalsCentavos,
        entry.amountCentavos
      );
    }
  }

  return {
    incomeCentavos,
    expenseCentavos,
    savingsContributionsCentavos,
    savingsWithdrawalsCentavos,
  };
}

function checkedAdd(left: number, right: number): number {
  const result = left + right;
  if (!Number.isSafeInteger(result)) {
    throw new Error("Financial total exceeds the supported integer range.");
  }
  return result;
}

function checkedSubtract(left: number, right: number): number {
  return checkedAdd(left, -right);
}

function assertNever(value: never): never {
  throw new Error(`Unsupported financial entry type: ${String(value)}`);
}
