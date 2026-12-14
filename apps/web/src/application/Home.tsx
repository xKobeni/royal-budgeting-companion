import { useRef, useState } from "react";
import { useRouter } from "expo-router";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  PieChart,
  PiggyBank,
  Receipt,
  Wallet,
} from "lucide-react-native";
import { formatCentavos } from "../../../../packages/shared/src/currency.ts";
import type { FinancialCore } from "../../../../packages/shared/src/financialCore.ts";
import type { UserPreferences } from "../../../../packages/shared/src/preferences.ts";
import { useApplication } from "./Application";
import {
  RbcCard,
  RbcEmptyState,
  RbcIconButton,
  RbcProgressBar,
  RbcSectionHeader,
} from "./components";
import { FinancialReadState, TransactionListRow, useFinancialView } from "./FinancialViews";
import { useQuickAdd } from "./TransactionSheet";

function readHome(core: FinancialCore, preferences: UserPreferences) {
  return core.getDashboardSnapshot(preferences.preferredBudgetPeriod);
}

export function Home() {
  const router = useRouter();
  const openQuickAdd = useQuickAdd();
  const { snapshot, patch } = useApplication();
  const { data, error } = useFinancialView(readHome);
  const [saving, setSaving] = useState(false);
  const [visibilityError, setVisibilityError] = useState("");
  const lock = useRef(false);
  if (!snapshot || !data)
    return <FinancialReadState error={error} title="Your summary is unavailable" />;

  const { hideBalances: hidden, preferredBudgetPeriod: period } = snapshot.preferences;
  const { summary, periodSummary } = data;
  const amount = (value: number) => formatCentavos(value, { hidden });
  const toggleVisibility = async () => {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setVisibilityError("");
    try {
      await patch({ hideBalances: !hidden });
    } catch {
      setVisibilityError("Balance visibility could not be saved. Try again.");
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };
  const activity = () => router.navigate("/activity");
  const savings = () => router.navigate("/savings");
  const budgets = () => router.navigate("/budget");
  const actions = [
    {
      label: "Income",
      tone: "green",
      Icon: ArrowDownLeft,
      onClick: () => openQuickAdd({ kind: "income" }),
    },
    {
      label: "Expense",
      tone: "pink",
      Icon: ArrowUpRight,
      onClick: () => openQuickAdd({ kind: "expense" }),
    },
    {
      label: "Save",
      tone: "purple",
      Icon: PiggyBank,
      onClick: () => openQuickAdd({ kind: "contribution" }),
    },
    { label: "Insights", tone: "blue", Icon: PieChart, onClick: () => router.push("/analytics") },
  ];

  return (
    <div className="rbc-home">
      <section className="rbc-balance rbc-home-primary" aria-label="Balance summary">
        <div className="rbc-financial-line">
          <h2>Available balance</h2>
          <RbcIconButton
            size="sm"
            tone="hero"
            label={hidden ? "Show balances" : "Hide balances"}
            icon={hidden ? <EyeOff size={16} color="white" /> : <Eye size={16} color="white" />}
            disabled={saving}
            onClick={() => void toggleVisibility()}
          />
        </div>
        <strong className="rbc-balance-total">{amount(summary.availableBalanceCentavos)}</strong>
        <dl>
          <div>
            <dt>Income</dt>
            <dd>{amount(periodSummary.incomeCentavos)}</dd>
          </div>
          <div>
            <dt>Expenses</dt>
            <dd>{amount(periodSummary.expenseCentavos)}</dd>
          </div>
          <div>
            <dt>Savings</dt>
            <dd>{amount(summary.savingsBalanceCentavos)}</dd>
          </div>
        </dl>
      </section>
      {visibilityError && (
        <p role="alert" className="rbc-form-error">
          {visibilityError}
        </p>
      )}

      <section className="rbc-financial-stack rbc-home-primary">
        <RbcSectionHeader title="Quick actions" />
        <div className="rbc-home-actions">
          {actions.map(({ label, tone, Icon, onClick }) => (
            <button
              type="button"
              key={label}
              onClick={(event) => {
                event.currentTarget.focus({ preventScroll: true });
                onClick();
              }}
            >
              <span className="rbc-financial-icon" data-tone={tone}>
                <Icon size={22} color="currentColor" />
              </span>
              {label}
            </button>
          ))}
        </div>
      </section>
      {summary.availableBalanceCentavos < 0 && (
        <RbcCard variant="lavender">
          <p>Your available balance is below zero.</p>
        </RbcCard>
      )}

      <section className="rbc-financial-stack rbc-home-plan">
        <RbcSectionHeader title="Savings" actionLabel="View goals" onAction={savings} />
        <RbcCard className="rbc-financial-line">
          <div>
            <small>Money set aside</small>
            <strong className="rbc-summary-amount">{amount(summary.savingsBalanceCentavos)}</strong>
          </div>
          <small>
            {data.savingsGoals.length} {data.savingsGoals.length === 1 ? "goal" : "goals"}
          </small>
        </RbcCard>
        {data.savingsGoals.length ? (
          <>
            {data.savingsGoals.slice(0, 2).map((goal) => (
              <RbcCard key={goal.id} className="rbc-financial-stack">
                <div className="rbc-financial-line">
                  <strong>{goal.name}</strong>
                  {goal.targetDate && <small>{goal.targetDate}</small>}
                </div>
                <small>
                  {amount(goal.balanceCentavos)} of {amount(goal.targetCentavos)}
                </small>
              </RbcCard>
            ))}
            {data.savingsGoals.length > 2 && (
              <button type="button" className="rbc-text-button" onClick={savings}>
                View all savings goals
              </button>
            )}
          </>
        ) : (
          <RbcEmptyState
            title="No savings goals yet"
            icon={<PiggyBank color="currentColor" />}
            description="Savings goals help track money set aside for something important."
          />
        )}
      </section>

      <section className="rbc-financial-stack rbc-home-plan">
        <RbcSectionHeader title="Budgets" actionLabel="Manage budgets" onAction={budgets} />
        {data.budgets.length ? (
          data.budgets.slice(0, 3).map((budget) => {
            const title =
              budget.categoryName ?? `${period[0].toUpperCase()}${period.slice(1)} overall`;
            return (
              <RbcCard key={budget.id} className="rbc-financial-stack">
                <div className="rbc-financial-line">
                  <strong>{title}</strong>
                  <small>{data.periodLabel}</small>
                </div>
                {!hidden && (
                  <RbcProgressBar
                    percent={budget.utilizationPercent}
                    label={`${title} budget used`}
                  />
                )}
                <small>
                  {amount(budget.spentCentavos)} used of {amount(budget.limitCentavos)}
                </small>
              </RbcCard>
            );
          })
        ) : (
          <RbcEmptyState
            title="No budgets yet"
            icon={<Wallet color="currentColor" />}
            description="Current-period spending and limits appear here when a budget is available."
          />
        )}
      </section>

      <section className="rbc-financial-stack">
        <RbcSectionHeader title="Recent activity" actionLabel="See all" onAction={activity} />
        {data.recentTransactions.length ? (
          data.recentTransactions.map((row) => (
            <TransactionListRow
              key={row.id}
              row={row}
              hidden={hidden}
              onClick={() =>
                router.navigate({ pathname: "/activity", params: { transaction: row.id } })
              }
            />
          ))
        ) : (
          <RbcEmptyState
            title="Your activity starts here"
            icon={<Receipt color="currentColor" />}
            description="Add an income or expense to see where your money goes."
            actionLabel="Add a transaction"
            onAction={() => openQuickAdd({ kind: "expense" })}
          />
        )}
      </section>
    </div>
  );
}
