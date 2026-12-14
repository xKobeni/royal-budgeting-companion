import { useMemo } from "react";
import { ArrowDownLeft, ArrowUpRight, PiggyBank, Wallet } from "lucide-react-native";
import { FinancialCore } from "../../../../packages/shared/src/financialCore.ts";
import type { FinancialTransaction } from "../../../../packages/shared/src/contracts.ts";
import { formatCentavos } from "../../../../packages/shared/src/currency.ts";
import type { UserPreferences } from "../../../../packages/shared/src/preferences.ts";
import { useApplication } from "./Application";
import { RbcEmptyState } from "./components";

export function useFinancialView<T>(
  select: (core: FinancialCore, preferences: UserPreferences) => T
) {
  const { snapshot } = useApplication();
  return useMemo(() => {
    if (!snapshot) return { data: null, error: false };
    try {
      return {
        data: select(new FinancialCore(snapshot.data), snapshot.preferences),
        error: false,
      };
    } catch {
      return { data: null, error: true };
    }
  }, [select, snapshot]);
}

export function FinancialReadState({ error, title }: { error: boolean; title: string }) {
  if (!error) return <p role="status">Loading your local records…</p>;
  return (
    <div role="alert">
      <RbcEmptyState
        title={title}
        description="Your saved records could not be loaded."
        actionLabel="Try again"
        onAction={() => window.location.reload()}
      />
    </div>
  );
}

export const transactionLabels = {
  opening: "Starting balance",
  income: "Income",
  expense: "Expense",
  contribution: "Savings contribution",
  withdrawal: "Savings withdrawal",
};

export function transactionTitle(row: FinancialTransaction) {
  if (row.kind === "contribution" || row.kind === "withdrawal") {
    return `${transactionLabels[row.kind]} · ${row.goalName ?? "Goal"}`;
  }
  return row.categoryName ?? transactionLabels[row.kind];
}

export function TransactionListRow({
  row,
  hidden,
  expanded,
  onClick,
}: {
  row: FinancialTransaction;
  hidden: boolean;
  expanded?: boolean;
  onClick: () => void;
}) {
  const Icon = {
    opening: Wallet,
    income: ArrowDownLeft,
    expense: ArrowUpRight,
    contribution: PiggyBank,
    withdrawal: PiggyBank,
  }[row.kind];
  const amount =
    row.kind === "expense" || row.kind === "contribution"
      ? -row.amountCentavos
      : row.amountCentavos;
  return (
    <button
      type="button"
      className="rbc-transaction-row"
      aria-expanded={expanded}
      onClick={onClick}
    >
      <span className="rbc-financial-icon" data-tone={row.categoryTone ?? "purple"}>
        <Icon size={19} color="currentColor" />
      </span>
      <span className="rbc-transaction-copy">
        <strong>{transactionTitle(row)}</strong>
        <small>
          {row.note ? `${row.note} · ` : ""}
          {row.occurredOn}
        </small>
      </span>
      <strong className="rbc-transaction-amount" data-kind={row.kind}>
        {formatCentavos(amount, { hidden, signed: true })}
      </strong>
    </button>
  );
}
