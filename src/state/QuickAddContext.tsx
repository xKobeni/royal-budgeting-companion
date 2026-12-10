import { createContext, useCallback, useContext, useMemo, useState, type JSX, type ReactNode } from "react";

import type { FinancialTransaction } from "@/core/financial/repository";

export type QuickAddKind = "expense" | "income" | "savings";
export type QuickAddSavingsAction = "contribution" | "withdrawal";

interface QuickAddRequest {
  id: number;
  kind: QuickAddKind;
  savingsAction: QuickAddSavingsAction;
  goalId: string | null;
  transactionToEdit: FinancialTransaction | null;
}

interface QuickAddContextValue {
  request: QuickAddRequest;
  openQuickAdd: (
    kind?: QuickAddKind,
    transactionToEdit?: FinancialTransaction | null,
    savingsAction?: QuickAddSavingsAction,
    goalId?: string | null
  ) => void;
}

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function QuickAddProvider({
  children,
  onOpenRequest,
}: {
  children: ReactNode;
  onOpenRequest: () => void;
}): JSX.Element {
  const [request, setRequest] = useState<QuickAddRequest>({
    id: 0,
    kind: "expense",
    savingsAction: "contribution",
    goalId: null,
    transactionToEdit: null,
  });
  const openQuickAdd = useCallback((
    kind: QuickAddKind = "expense",
    transactionToEdit: FinancialTransaction | null = null,
    savingsAction: QuickAddSavingsAction = "contribution",
    goalId: string | null = null
  ) => {
    setRequest((current) => ({
      id: current.id + 1,
      kind,
      savingsAction,
      goalId,
      transactionToEdit,
    }));
    onOpenRequest();
  }, [onOpenRequest]);
  const value = useMemo(() => ({ request, openQuickAdd }), [openQuickAdd, request]);

  return <QuickAddContext.Provider value={value}>{children}</QuickAddContext.Provider>;
}

export function useQuickAdd(): QuickAddContextValue {
  const context = useContext(QuickAddContext);
  if (!context) {
    throw new Error("useQuickAdd must be used inside QuickAddProvider");
  }
  return context;
}
