import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, PieChart } from "lucide-react-native";
import type {
  BudgetDefinition,
  CategoryRecord,
} from "../../../../packages/shared/src/contracts.ts";
import type { BudgetRow } from "../../../../packages/shared/src/entities.ts";
import type { FinancialCore } from "../../../../packages/shared/src/financialCore.ts";
import type { BudgetPeriod } from "../../../../packages/shared/src/preferences.ts";
import { centavosToInputString, formatCentavos } from "../../../../packages/shared/src/currency.ts";
import { getLocalDateString } from "../../../../packages/shared/src/ledger.ts";
import {
  getDateRange,
  getPeriodLabel,
  shiftPeriodAnchor,
} from "../../../../packages/shared/src/periods.ts";
import { useApplication } from "./Application";
import {
  RbcBottomSheet,
  RbcButton,
  RbcCard,
  RbcEmptyState,
  RbcProgressBar,
  RbcSegmentedControl,
  RbcTextField,
} from "./components";
import { FinancialReadState, useFinancialView } from "./FinancialViews";
import {
  parsePesoAmount,
  PlanConfirmation,
  PlanError,
  RbcAmountField,
  useFinancialAction,
} from "./PlanningControls";

export const budgetPeriods = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
] as const;
const scopes = [
  { value: "overall", label: "Overall" },
  { value: "category", label: "By category" },
] as const;
const statusText = {
  normal: "used",
  approaching: "· Near limit",
  reached: "· Reached",
  overspent: "· Over",
};
type EditRequest = { budget: BudgetDefinition; original: BudgetRow };
type BudgetOverlay = { mode: "create" } | ({ mode: "edit" | "remove" } & EditRequest);

export function Budget() {
  const { snapshot, commitPlan } = useApplication();
  const [period, setPeriod] = useState<BudgetPeriod>(snapshot!.preferences.preferredBudgetPeriod);
  const [date, setDate] = useState("");
  const [overlay, setOverlay] = useState<BudgetOverlay | null>(null);
  const [status, setStatus] = useState("");
  const today = getLocalDateString();
  const selectedDate = date || today;
  const current = selectedDate === today;
  const anchor = useMemo(() => new Date(`${selectedDate}T00:00:00`), [selectedDate]);
  const read = useMemo(
    () => (core: FinancialCore) => ({
      budgets: core.listBudgetUsage(period, anchor),
      categories: core.listCategories("expense", true),
    }),
    [period, anchor]
  );
  const { data, error } = useFinancialView(read);
  const nextAnchor = shiftPeriodAnchor(period, anchor, 1);

  function step(offset: number) {
    const next = shiftPeriodAnchor(period, anchor, offset);
    setDate(
      getDateRange(period, next).startDate === getDateRange(period).startDate
        ? ""
        : getLocalDateString(next)
    );
  }
  function finish(message: string) {
    setOverlay(null);
    setStatus(message);
  }
  if (!data || !snapshot)
    return <FinancialReadState error={error} title="Budgets are unavailable" />;
  const { budgets, categories } = data;
  const hidden = snapshot.preferences.hideBalances;
  const warning = budgets.some((budget) => budget.status === "overspent")
    ? "One or more spending limits have been exceeded."
    : budgets.some((budget) => budget.status === "reached")
      ? "A spending limit has been reached."
      : budgets.some((budget) => budget.status === "approaching")
        ? "Spending is approaching a budget limit."
        : "";

  return (
    <div className="rbc-plan-page">
      <div className="rbc-financial-stack rbc-budget-controls">
        <RbcSegmentedControl
          label="Budget period"
          value={period}
          options={budgetPeriods}
          onChange={(value) => {
            setPeriod(value);
            setDate("");
          }}
        />
        <div className="rbc-period-navigation">
          <button type="button" onClick={() => step(-1)}>
            <ChevronLeft size={16} color="currentColor" />
            Previous
          </button>
          <strong aria-live="polite">{getPeriodLabel(period, anchor)}</strong>
          <button
            type="button"
            disabled={getLocalDateString(nextAnchor) > today}
            onClick={() => step(1)}
          >
            Next
            <ChevronRight size={16} color="currentColor" />
          </button>
        </div>
        <RbcTextField
          label="Budget date"
          type="date"
          max={today}
          value={selectedDate}
          onChange={(event) => {
            if (event.target.value <= today) setDate(event.target.value);
          }}
        />
        <RbcButton
          label="Create budget"
          disabled={!current}
          onPress={() => setOverlay({ mode: "create" })}
        />
        {!current && (
          <p>
            Past budget configurations are read-only. Current changes keep prior configurations in
            history.
          </p>
        )}
      </div>

      {warning && (
        <RbcCard variant="lavender" className="rbc-financial-stack">
          <strong>{warning}</strong>
          <small>Progress is based on saved expenses only. Savings transfers are excluded.</small>
        </RbcCard>
      )}
      {budgets.length ? (
        <div className="rbc-adaptive-cards">
          {budgets.map((budget) => (
            <BudgetCard
              key={budget.id}
              budget={budget}
              hidden={hidden}
              onEdit={
                current
                  ? () => {
                      const original = snapshot.data.budgets.find((item) => item.id === budget.id);
                      if (original) setOverlay({ mode: "edit", budget, original });
                    }
                  : undefined
              }
            />
          ))}
        </div>
      ) : (
        <RbcEmptyState
          title="No budget for this period"
          icon={<PieChart color="currentColor" />}
          description="Create an overall spending limit or set limits for specific expense categories."
          actionLabel={current ? "Create a budget" : undefined}
          onAction={current ? () => setOverlay({ mode: "create" }) : undefined}
        />
      )}
      <span role="status" className="rbc-financial-status">
        {status}
      </span>
      {overlay?.mode === "remove" ? (
        <PlanConfirmation
          title="Remove this budget?"
          label="Remove budget"
          destructive
          description="This stops the limit from applying today. Past configurations remain in history."
          onClose={() => setOverlay(null)}
          onConfirm={async () => {
            await commitPlan("removeBudgetDefinition", [overlay.budget.id], overlay.original);
            finish("Budget removed.");
          }}
        />
      ) : (
        overlay && (
          <BudgetEditor
            period={period}
            categories={categories}
            editing={overlay.mode === "edit" ? overlay : undefined}
            onClose={() => setOverlay(null)}
            onSaved={() => finish("Budget saved.")}
            onRemove={
              overlay.mode === "edit" ? () => setOverlay({ ...overlay, mode: "remove" }) : undefined
            }
          />
        )
      )}
    </div>
  );
}

export function BudgetCard({
  budget,
  hidden,
  onEdit,
}: {
  budget: BudgetDefinition;
  hidden: boolean;
  onEdit?: () => void;
}) {
  const title = budget.categoryName ?? "Overall spending";
  const money = (amount: number) => formatCentavos(amount, { hidden });
  const over = budget.status === "overspent";
  return (
    <RbcCard
      aria-label={title}
      className="rbc-financial-stack rbc-budget-card"
      data-status={budget.status}
    >
      <div className="rbc-financial-line">
        <div>
          <h2>{title}</h2>
          <small>{budget.categoryId ? "Category limit" : "All expense categories"}</small>
        </div>
        {!hidden && (
          <span className="rbc-plan-chip">
            {budget.utilizationPercent}% {statusText[budget.status]}
          </span>
        )}
      </div>
      <strong className="rbc-summary-amount">{money(budget.spentCentavos)}</strong>
      {!hidden && (
        <RbcProgressBar percent={budget.utilizationPercent} label={`${title} budget used`} />
      )}
      <div className="rbc-financial-line">
        <small>of {money(budget.limitCentavos)}</small>
        <small>
          {money(Math.abs(budget.remainingCentavos))} {over ? "over" : "left"}
        </small>
      </div>
      {onEdit && (
        <button
          type="button"
          className="rbc-budget-card-trigger"
          aria-label={`Edit ${title} budget`}
          onClick={onEdit}
        />
      )}
    </RbcCard>
  );
}

function BudgetEditor({
  period,
  categories,
  editing,
  onClose,
  onSaved,
  onRemove,
}: {
  period: BudgetPeriod;
  categories: CategoryRecord[];
  editing?: EditRequest;
  onClose: () => void;
  onSaved: () => void;
  onRemove?: () => void;
}) {
  const { commitPlan } = useApplication();
  const budget = editing?.budget;
  const [scope, setScope] = useState<(typeof scopes)[number]["value"]>(
    budget?.categoryId ? "category" : "overall"
  );
  const [category, setCategory] = useState(budget?.categoryId ?? "");
  const [amount, setAmount] = useState(budget ? centavosToInputString(budget.limitCentavos) : "");
  const { busy, error, run } = useFinancialAction();
  return (
    <RbcBottomSheet
      open
      title={budget ? "Edit budget" : "Create budget"}
      description="Set a spending limit for this period."
      onClose={onClose}
      closeDisabled={busy}
      footer={
        <div className="rbc-financial-stack">
          {onRemove && (
            <RbcButton label="Remove budget" variant="danger" disabled={busy} onPress={onRemove} />
          )}
          <RbcButton
            label={busy ? "Saving…" : budget ? "Save changes" : "Create budget"}
            disabled={busy || !amount.trim() || (scope === "category" && !category)}
            onPress={() =>
              void run(async () => {
                await commitPlan(
                  "saveBudgetDefinition",
                  [
                    {
                      period,
                      categoryId: scope === "category" ? category : null,
                      limitCentavos: parsePesoAmount(amount),
                    },
                    budget?.id,
                  ],
                  editing?.original
                );
                onSaved();
              })
            }
          />
        </div>
      }
    >
      <p className="rbc-period-name">{period} spending limit</p>
      <RbcSegmentedControl
        label="Budget scope"
        value={scope}
        options={scopes}
        onChange={setScope}
        disabled={busy || !!budget}
      />
      {scope === "category" && (
        <label className="rbc-field">
          Budget category
          <select
            disabled={busy || !!budget}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="" disabled>
              Choose an expense category
            </option>
            {categories
              .filter((item) => !item.archivedAt || item.id === category)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.archivedAt ? " (archived)" : ""}
                </option>
              ))}
          </select>
        </label>
      )}
      <RbcAmountField label="Spending limit" value={amount} onChange={setAmount} disabled={busy} />
      <PlanError error={error} />
    </RbcBottomSheet>
  );
}
