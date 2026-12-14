import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import type { FinancialTransaction } from "../../../../packages/shared/src/contracts.ts";
import type { FinancialCore } from "../../../../packages/shared/src/financialCore.ts";
import { centavosToInputString } from "../../../../packages/shared/src/currency.ts";
import { getLocalDateString } from "../../../../packages/shared/src/ledger.ts";
import { useApplication } from "./Application";
import {
  RbcBottomSheet,
  RbcButton,
  RbcEmptyState,
  RbcSegmentedControl,
  RbcTextField,
} from "./components";
import { useFinancialView } from "./FinancialViews";
import { parsePesoAmount, RbcAmountField } from "./PlanningControls";
import { lightHaptic } from "./ui";

const cashTypes = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
] as const;
const savingsTypes = [
  { value: "contribution", label: "Add to goal" },
  { value: "withdrawal", label: "Withdraw" },
] as const;
type CashType = (typeof cashTypes)[number]["value"];
type EditableTransaction = FinancialTransaction & {
  kind: Exclude<FinancialTransaction["kind"], "opening">;
};
type Request =
  | { kind: CashType; original?: never; goalId?: never }
  | { kind: "contribution" | "withdrawal"; goalId?: string; original?: never }
  | { original: EditableTransaction; kind?: never; goalId?: never };
const transactionTypes = [...cashTypes, { value: "savings", label: "Savings" }] as const;
const QuickAddContext = createContext<((request: Request) => void) | null>(null);
export function useQuickAdd() {
  const open = useContext(QuickAddContext);
  if (!open) throw new Error("Quick Add provider required.");
  return open;
}

export function QuickAdd({ children, showButton }: { children: ReactNode; showButton: boolean }) {
  const { snapshot } = useApplication();
  const [request, setRequest] = useState<Request | null>(null);
  const [status, setStatus] = useState("");
  function open(next: Request) {
    setStatus("");
    setRequest(next);
  }
  return (
    <QuickAddContext.Provider value={open}>
      {children}
      {showButton && (
        <button
          type="button"
          className="rbc-quick-add"
          aria-label="Quick add transaction"
          onClick={() => {
            lightHaptic(snapshot?.preferences.hapticsEnabled ?? false);
            open({ kind: "expense" });
          }}
        >
          <Plus size={26} color="currentColor" />
        </button>
      )}
      <span role="status" className="rbc-financial-status">
        {status}
      </span>
      {request && (
        <TransactionSheet
          request={request}
          onClose={() => setRequest(null)}
          onSaved={() => {
            setStatus(request.original ? "Transaction updated." : "Transaction saved.");
            setRequest(null);
          }}
        />
      )}
    </QuickAddContext.Provider>
  );
}

function readOptions(core: FinancialCore) {
  return {
    income: core.listCategories("income", true),
    expense: core.listCategories("expense", true),
    goals: core.listSavingsGoals(true, true, true),
  };
}

function TransactionSheet({
  request,
  onClose,
  onSaved,
}: {
  request: Request;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { original } = request;
  const router = useRouter();
  const { commitTransaction } = useApplication();
  const { data, error: readError } = useFinancialView(readOptions);
  const startingKind = original ? original.kind : request.kind;
  const [kind, setKind] = useState<CashType | "savings">(
    startingKind === "contribution" || startingKind === "withdrawal" ? "savings" : startingKind
  );
  const [savingsKind, setSavingsKind] = useState<"contribution" | "withdrawal">(
    startingKind === "withdrawal" ? "withdrawal" : "contribution"
  );
  const [choice, setChoice] = useState(
    original?.categoryId ?? original?.goalId ?? request.goalId ?? ""
  );
  const [amount, setAmount] = useState(
    original ? centavosToInputString(original.amountCentavos) : ""
  );
  const [date, setDate] = useState(original?.occurredOn ?? getLocalDateString());
  const [note, setNote] = useState(original?.note ?? "");
  const [showNote, setShowNote] = useState(!!original?.note);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const savings = kind === "savings";
  const options = !data
    ? []
    : savings
      ? data.goals.filter(
          (goal) =>
            goal.id === original?.goalId ||
            (goal.status !== "archived" &&
              !goal.deletedAt &&
              (!!original || savingsKind !== "withdrawal" || goal.balanceCentavos > 0))
        )
      : data[kind].filter(
          (category) => !category.archivedAt || category.id === original?.categoryId
        );
  const selectedId = options.some((option) => option.id === choice)
    ? choice
    : (savings && choice) || (original && original.categoryId === choice)
      ? ""
      : (options[0]?.id ?? "");

  const save = async () => {
    if (locked.current) return;
    setError("");
    locked.current = true;
    setSaving(true);
    try {
      await commitTransaction({
        original,
        draft: {
          kind: savings ? savingsKind : kind,
          amountCentavos: parsePesoAmount(amount),
          occurredOn: date,
          note,
          categoryId: savings ? null : selectedId,
          goalId: savings ? selectedId : null,
        },
      });
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save your transaction.");
    } finally {
      locked.current = false;
      setSaving(false);
    }
  };

  return (
    <RbcBottomSheet
      open
      title={original ? "Edit transaction" : "Add transaction"}
      description={
        original
          ? "Update this record on this device."
          : "Record income, spending, or a savings transfer on this device."
      }
      onClose={onClose}
      closeDisabled={saving}
      footer={
        <RbcButton
          label={
            saving ? "Saving…" : original ? "Save changes" : `Save ${savings ? savingsKind : kind}`
          }
          disabled={saving || !selectedId || !amount.trim() || !date}
          onPress={() => void save()}
        />
      }
    >
      {readError ? (
        <div role="alert">
          <RbcEmptyState
            title="Transaction choices unavailable"
            description="Close the sheet and reopen it to try again."
          />
        </div>
      ) : !data ? (
        <p role="status">Loading transaction choices…</p>
      ) : (
        <div className="rbc-financial-stack">
          <RbcSegmentedControl<CashType | "savings">
            label="Transaction type"
            value={kind}
            options={transactionTypes}
            disabled={saving}
            onChange={(next) => {
              setKind(next);
              setError("");
            }}
          />
          {savings && (
            <RbcSegmentedControl
              label="Savings action"
              value={savingsKind}
              options={savingsTypes}
              disabled={saving}
              onChange={setSavingsKind}
            />
          )}
          <RbcAmountField label="Amount" value={amount} disabled={saving} onChange={setAmount} />
          <label className="rbc-field">
            {savings ? "Savings goal" : "Category"}
            <select
              value={selectedId}
              disabled={saving || options.length === 0}
              onChange={(event) => setChoice(event.target.value)}
            >
              {!selectedId && (
                <option value="" disabled>
                  {options.length
                    ? "Choose an option"
                    : savings
                      ? "No savings goals available"
                      : "No categories available"}
                </option>
              )}
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
          {savings && !original && !options.length && (
            <RbcEmptyState
              title={
                savingsKind === "contribution"
                  ? "No available savings goals"
                  : "No savings available to withdraw"
              }
              description={
                savingsKind === "contribution"
                  ? "Create or restore a goal to add savings."
                  : "A goal needs allocated savings before you can withdraw."
              }
              actionLabel="View savings goals"
              onAction={() => {
                onClose();
                router.navigate("/savings");
              }}
            />
          )}
          <RbcTextField
            label="Date"
            type="date"
            value={date}
            disabled={saving}
            onChange={(event) => setDate(event.target.value)}
          />
          {showNote ? (
            <RbcTextField
              label="Note"
              maxLength={100}
              value={note}
              disabled={saving}
              onChange={(event) => setNote(event.target.value)}
            />
          ) : (
            <button
              type="button"
              className="rbc-text-button rbc-note-toggle"
              disabled={saving}
              onClick={() => setShowNote(true)}
            >
              Add a note (optional)
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="rbc-form-error">
          {error}
        </p>
      )}
    </RbcBottomSheet>
  );
}
