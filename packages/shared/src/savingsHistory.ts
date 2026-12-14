import { assertValidAmount, assertValidLocalDate, type FinancialEntry } from "./ledger.ts";

export interface SavingsHistoryDay {
  occurredOn: string;
  contributionsCentavos: number;
  withdrawalsCentavos: number;
  closingBalanceCentavos: number;
}
export interface SavingsHistory {
  goalId: string;
  balanceCentavos: number;
  minimumBalanceCentavos: number;
  firstInvalidDate: string | null;
  days: SavingsHistoryDay[];
}
function add(left: number, right: number): number {
  const value = left + right;
  if (!Number.isSafeInteger(value))
    throw new Error("Savings history exceeds the supported integer range.");
  return value;
}

// Dates have no intraday ordering. Contributions and withdrawals on a date form
// one day-end movement; neither identifiers nor creation timestamps decide funding.
export function getSavingsHistory(
  entries: readonly FinancialEntry[],
  goalId: string
): SavingsHistory {
  const dates = new Map<string, { contributions: number; withdrawals: number }>();
  for (const entry of entries) {
    if (entry.goalId !== goalId || (entry.kind !== "contribution" && entry.kind !== "withdrawal"))
      continue;
    assertValidAmount(entry.amountCentavos);
    assertValidLocalDate(entry.occurredOn);
    const day = dates.get(entry.occurredOn) ?? { contributions: 0, withdrawals: 0 };
    if (entry.kind === "contribution")
      day.contributions = add(day.contributions, entry.amountCentavos);
    else day.withdrawals = add(day.withdrawals, entry.amountCentavos);
    dates.set(entry.occurredOn, day);
  }
  let balance = 0,
    minimum = 0;
  let firstInvalidDate: string | null = null;
  const days = [...dates.keys()].sort().map((occurredOn) => {
    const day = dates.get(occurredOn)!;
    balance = add(balance, add(day.contributions, -day.withdrawals));
    minimum = Math.min(minimum, balance);
    if (balance < 0 && firstInvalidDate === null) firstInvalidDate = occurredOn;
    return {
      occurredOn,
      contributionsCentavos: day.contributions,
      withdrawalsCentavos: day.withdrawals,
      closingBalanceCentavos: balance,
    };
  });
  return {
    goalId,
    balanceCentavos: balance,
    minimumBalanceCentavos: minimum,
    firstInvalidDate,
    days,
  };
}

export class HistoricalSavingsError extends Error {
  readonly goalId: string;
  readonly occurredOn: string;
  constructor(goalId: string, occurredOn: string) {
    super(
      `This change would introduce or worsen a historical savings deficit on ${occurredOn}. Review this goal's dated contributions and withdrawals.`
    );
    this.name = "HistoricalSavingsError";
    this.goalId = goalId;
    this.occurredOn = occurredOn;
  }
}

// Compare on every boundary in the union of timelines, including days removed
// by an edit/delete. A legacy deficit is tolerated only at its old depth or better.
export function assertSavingsHistoryNotWorsened(
  before: readonly FinancialEntry[],
  after: readonly FinancialEntry[],
  goalId: string
): void {
  const old = getSavingsHistory(before, goalId),
    next = getSavingsHistory(after, goalId);
  const dates = [
    ...new Set([...old.days.map((d) => d.occurredOn), ...next.days.map((d) => d.occurredOn)]),
  ].sort();
  let i = 0,
    j = 0,
    oldBalance = 0,
    newBalance = 0;
  for (const date of dates) {
    if (old.days[i]?.occurredOn === date) oldBalance = old.days[i++].closingBalanceCentavos;
    if (next.days[j]?.occurredOn === date) newBalance = next.days[j++].closingBalanceCentavos;
    if (newBalance < Math.min(0, oldBalance)) throw new HistoricalSavingsError(goalId, date);
  }
}
