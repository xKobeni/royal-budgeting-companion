import { useMemo, useState } from "react";
import { Link } from "expo-router";
import { BarChart3, ChevronLeft, ChevronRight } from "lucide-react-native";
import type {
  AnalyticsBreakdown,
  SpendingTrendPoint,
} from "../../../../packages/shared/src/analytics.ts";
import type { FinancialCore } from "../../../../packages/shared/src/financialCore.ts";
import { formatCentavos } from "../../../../packages/shared/src/currency.ts";
import {
  getDateRange,
  getPeriodLabel,
  shiftPeriodAnchor,
} from "../../../../packages/shared/src/periods.ts";
import { useApplication } from "./Application";
import { BudgetCard, budgetPeriods } from "./Budget";
import {
  RbcCard,
  RbcEmptyState,
  RbcProgressBar,
  RbcSectionHeader,
  RbcSegmentedControl,
} from "./components";
import { FinancialReadState, useFinancialView } from "./FinancialViews";
import { GoalIcon } from "./GoalIcon";
import { DetailPage } from "./ProfilePages";
import { SavingsGoalCard } from "./Savings";

export function Insights() {
  const { snapshot } = useApplication();
  const preferences = snapshot!.preferences;
  const [period, setPeriod] = useState(preferences.preferredBudgetPeriod);
  const [anchor, setAnchor] = useState(() => new Date());
  const read = useMemo(
    () => (core: FinancialCore) => core.getAnalyticsSnapshot(period, anchor),
    [period, anchor]
  );
  const { data, error } = useFinancialView(read);
  const currentRange = getDateRange(period);
  const selectedRange = getDateRange(period, anchor);
  function step(offset: number) {
    const next = shiftPeriodAnchor(period, anchor, offset);
    setAnchor(getDateRange(period, next).startDate === currentRange.startDate ? new Date() : next);
  }
  const hidden = preferences.hideBalances;
  const analytics = data?.analytics;
  const money = (value: number) => formatCentavos(value, { hidden });

  return (
    <DetailPage
      title="Financial insights"
      className="rbc-insights-screen"
      subtitle="A clear view of your recorded money activity"
    >
      <RbcSegmentedControl
        label="Insights period"
        options={budgetPeriods}
        value={period}
        onChange={(value) => {
          setPeriod(value);
          setAnchor(new Date());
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
          disabled={selectedRange.startDate >= currentRange.startDate}
          onClick={() => step(1)}
        >
          Next
          <ChevronRight size={16} color="currentColor" />
        </button>
      </div>
      {!data || !analytics ? (
        <FinancialReadState error={error} title="Insights are unavailable" />
      ) : (
        <>
          {!(
            analytics.incomeCentavos ||
            analytics.expenseCentavos ||
            analytics.savingsContributionsCentavos ||
            analytics.savingsWithdrawalsCentavos
          ) && (
            <RbcEmptyState
              title="No activity in this period"
              icon={<BarChart3 color="currentColor" />}
              description="Recorded income, expenses, and savings transfers will appear here."
            />
          )}
          <section className="rbc-financial-stack">
            <RbcSectionHeader
              title="Income and expenses"
              subtitle={getPeriodLabel(period, anchor)}
            />
            <RbcCard aria-label="Income and expenses" className="rbc-financial-stack">
              <Metric label="Income" value={money(analytics.incomeCentavos)} tone="income" />
              <Metric label="Expenses" value={money(analytics.expenseCentavos)} tone="expense" />
              <small>Starting funds and savings transfers are excluded from these totals.</small>
            </RbcCard>
          </section>
          <section className="rbc-financial-stack">
            <RbcSectionHeader
              title="Spending trend"
              subtitle={
                !hidden && analytics.expenseCentavos > 0
                  ? "Select a date to inspect its expenses."
                  : undefined
              }
            />
            <RbcCard aria-label="Spending trend" className="rbc-financial-stack">
              {hidden ? (
                <p>Spending amounts are hidden.</p>
              ) : analytics.expenseCentavos === 0 ? (
                <p>No expenses were recorded for this period.</p>
              ) : (
                <Trend key={analytics.range.startDate} points={analytics.spendingTrend} />
              )}
            </RbcCard>
          </section>
          <section className="rbc-financial-stack">
            <RbcSectionHeader title="Period comparison" />
            <RbcCard aria-label="Period comparison" className="rbc-financial-stack">
              {analytics.previousPeriodTransactionCount > 0 ? (
                <>
                  <Metric
                    label="Selected period expenses"
                    value={money(analytics.expenseCentavos)}
                  />
                  <Metric
                    label={`Previous · ${getPeriodLabel(period, shiftPeriodAnchor(period, anchor, -1))}`}
                    value={money(analytics.previousExpenseCentavos)}
                  />
                </>
              ) : (
                <p>No income or expenses were recorded in the previous period.</p>
              )}
            </RbcCard>
          </section>
          <Breakdown
            title="Expense categories"
            rows={analytics.expenseCategories}
            hidden={hidden}
            empty="No expenses to break down for this period."
          />
          <Breakdown
            title="Needs, wants and other"
            rows={analytics.expenseClassifications}
            hidden={hidden}
            empty="No classified expenses for this period."
          />
          <Breakdown
            title="Income sources"
            rows={analytics.incomeSources}
            hidden={hidden}
            empty="No income sources recorded for this period."
          />
          <section className="rbc-financial-stack">
            <RbcSectionHeader title="Savings transfers" />
            <RbcCard aria-label="Savings transfers" className="rbc-financial-stack">
              <Metric label="Contributions" value={money(analytics.savingsContributionsCentavos)} />
              <Metric label="Withdrawals" value={money(analytics.savingsWithdrawalsCentavos)} />
            </RbcCard>
          </section>
          <section className="rbc-financial-stack">
            <RbcSectionHeader title="Budget utilization" />
            {data.budgets.length ? (
              data.budgets.map((budget) => (
                <BudgetCard key={budget.id} budget={budget} hidden={hidden} />
              ))
            ) : (
              <RbcCard variant="muted" className="rbc-financial-stack">
                <p>No {period} budgets are set for this period.</p>
                <Link className="rbc-text-button" href="/budget">
                  Open budgets
                </Link>
              </RbcCard>
            )}
          </section>
          <section className="rbc-financial-stack">
            <RbcSectionHeader title="Savings goal progress" />
            {data.savingsGoals.length ? (
              data.savingsGoals
                .slice(0, 3)
                .map((goal) => <SavingsGoalCard key={goal.id} goal={goal} hidden={hidden} />)
            ) : (
              <RbcCard variant="muted" className="rbc-financial-stack">
                <p>No savings goals to show yet.</p>
                <Link className="rbc-text-button" href="/savings">
                  Open savings
                </Link>
              </RbcCard>
            )}
          </section>
          <section className="rbc-financial-stack">
            <RbcSectionHeader title="Helpful observations" />
            {data.insights.length ? (
              data.insights.map((tip) => (
                <RbcCard key={tip.id} variant="lavender" className="rbc-financial-stack">
                  <strong>{tip.title}</strong>
                  <p>
                    {hidden && tip.id === "budget-utilization"
                      ? "Review your recorded spending against your budget limit."
                      : tip.detail}
                  </p>
                </RbcCard>
              ))
            ) : (
              <RbcCard variant="muted">
                <p>More recorded activity is needed before RBC can offer an observation.</p>
              </RbcCard>
            )}
          </section>
        </>
      )}
    </DetailPage>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "income" | "expense";
}) {
  return (
    <div className="rbc-financial-line">
      <span>{label}</span>
      <strong className="rbc-insight-value" data-tone={tone}>
        {value}
      </strong>
    </div>
  );
}

function Breakdown({
  title,
  rows,
  hidden,
  empty,
}: {
  title: string;
  rows: AnalyticsBreakdown[];
  hidden: boolean;
  empty: string;
}) {
  return (
    <section className="rbc-financial-stack">
      <RbcSectionHeader title={title} />
      <RbcCard aria-label={title} className="rbc-financial-stack">
        {!rows.length ? (
          <p>{empty}</p>
        ) : (
          rows.map((row) => (
            <div className="rbc-financial-stack" key={row.id}>
              <div className="rbc-financial-line">
                <div className="rbc-plan-icon-label">
                  <GoalIcon icon={row.icon} tone={row.tone} />
                  <strong>{row.name}</strong>
                </div>
                <div className="rbc-breakdown-value">
                  <strong>{formatCentavos(row.amountCentavos, { hidden })}</strong>
                  {!hidden && <small>{row.percent}%</small>}
                </div>
              </div>
              {!hidden && (
                <RbcProgressBar height={6} percent={row.percent} label={`${row.name} share`} />
              )}
            </div>
          ))
        )}
      </RbcCard>
    </section>
  );
}

function Trend({ points }: { points: SpendingTrendPoint[] }) {
  const [selected, setSelected] = useState(0);
  const maximum = Math.max(1, ...points.map((point) => point.expenseCentavos));
  const line = points.map((point, index) => ({
    x: points.length === 1 ? 240 : 16 + (index / (points.length - 1)) * 448,
    y: 128 - (point.expenseCentavos / maximum) * 112,
  }));
  const active = line[selected];
  const date = (day: string) =>
    new Date(`${day}T00:00:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  return (
    <>
      <svg
        viewBox="0 0 480 150"
        role="img"
        aria-label="Recorded expenses over time"
        className="rbc-trend-chart"
      >
        {[16, 72, 128].map((y) => (
          <line key={y} x1="16" x2="464" y1={y} y2={y} stroke="var(--line)" />
        ))}
        <polyline
          points={line.map(({ x, y }) => `${x},${y}`).join(" ")}
          fill="none"
          stroke="var(--purple)"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        {active && <circle cx={active.x} cy={active.y} r={5} fill="var(--purple)" />}
        {points.map(
          (point, index) =>
            point.label && (
              <text
                key={point.date}
                x={line[index].x}
                y={146}
                textAnchor="middle"
                fill="var(--subtle)"
              >
                {point.label}
              </text>
            )
        )}
      </svg>
      <div
        className="rbc-trend-dates"
        role="group"
        aria-label="Spending trend dates"
        data-tab-swipe-ignore
      >
        {points.map((point, index) => (
          <button
            type="button"
            key={point.date}
            aria-pressed={index === selected}
            aria-label={`Expenses on ${point.date}`}
            onClick={() => setSelected(index)}
          >
            {date(point.date)}
          </button>
        ))}
      </div>
      {points[selected] && (
        <div aria-live="polite">
          <Metric
            label={date(points[selected].date)}
            value={formatCentavos(points[selected].expenseCentavos)}
          />
        </div>
      )}
    </>
  );
}
