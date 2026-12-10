import { useFocusEffect, useRouter } from "expo-router";
import { Typography } from "heroui-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useCallback, useEffect, useState, type JSX } from "react";
import { ActivityIndicator, View } from "react-native";

import { CategoryIcon } from "@/components/financial/CategoryIcon";
import { CurrencyText } from "@/components/financial/CurrencyText";
import { FinancialTrendChart } from "@/components/financial/FinancialTrendChart";
import { PeriodSelector } from "@/components/financial/PeriodSelector";
import { SavingsGoalCard } from "@/components/financial/SavingsGoalCard";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcEmptyState } from "@/components/ui/RbcEmptyState";
import { RbcSectionHeader } from "@/components/ui/RbcSectionHeader";
import { RbcProgressBar } from "@/components/ui/RbcProgressBar";
import { RoyalScreenShell } from "@/components/RoyalScreenShell";
import { getFinancialDatabase } from "@/core/database/client";
import { useFinancialDataRevision } from "@/core/financial/events";
import type { AnalyticsBreakdown } from "@/core/financial/analytics";
import type { AnalyticsSnapshot } from "@/core/financial/repository";
import { getAnalyticsSnapshot } from "@/core/financial/repository";
import { getDateRange, getPeriodLabel, shiftPeriodAnchor } from "@/core/financial/periods";
import type { BudgetPeriod } from "@/storage/userPreferences";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";
import { formatCentavos } from "@/utils/currency";
import { TutorialTarget } from "@/components/tutorial/AppTutorial";

export default function AnalyticsScreen(): JSX.Element {
  const router = useRouter();
  const revision = useFinancialDataRevision();
  const { preferences } = useUserPreferences();
  const [period, setPeriod] = useState<BudgetPeriod>(preferences.preferredBudgetPeriod);
  const [anchor, setAnchor] = useState(() => new Date());
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    setPeriod(preferences.preferredBudgetPeriod);
  }, [preferences.preferredBudgetPeriod]);

  const selectedRange = getDateRange(period, anchor);
  const currentRange = getDateRange(period);
  const canGoForward = selectedRange.startDate < currentRange.startDate;
  const previousAnchor = shiftPeriodAnchor(period, anchor, -1);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setLoadError(null);
      void getFinancialDatabase()
        .then((db) => getAnalyticsSnapshot(db, period, anchor))
        .then((result) => {
          if (active) setSnapshot(result);
        })
        .catch((error: unknown) => {
          console.error("Unable to load financial analytics.", error);
          if (active) setLoadError("Your financial insights could not be loaded.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [anchor, period, reloadToken, revision])
  );

  const analytics = snapshot?.analytics;
  const incomeCentavos = analytics?.incomeCentavos ?? 0;
  const expenseCentavos = analytics?.expenseCentavos ?? 0;
  const largestCashFlow = Math.max(incomeCentavos, expenseCentavos);
  const incomeShare =
    largestCashFlow === 0
      ? 0
      : Math.round(
          (incomeCentavos /
            largestCashFlow /
            (incomeCentavos / largestCashFlow + expenseCentavos / largestCashFlow)) *
            100
        );
  const expenseShare = largestCashFlow === 0 ? 0 : 100 - incomeShare;
  const hasActivity = Boolean(
    analytics &&
    (analytics.incomeCentavos > 0 ||
      analytics.expenseCentavos > 0 ||
      analytics.savingsContributionsCentavos > 0 ||
      analytics.savingsWithdrawalsCentavos > 0)
  );

  return (
    <RoyalScreenShell
      title="Financial insights"
      subtitle="A clear view of your recorded money activity"
      onBackPress={() => router.back()}
    >
      <View className="gap-3">
        <PeriodSelector
          value={period}
          onValueChange={(nextPeriod) => {
            setPeriod(nextPeriod);
            setAnchor(new Date());
          }}
        />
        <View className="flex-row items-center justify-between gap-2">
          <RbcButton
            label="Previous"
            variant="outline"
            size="sm"
            leftIcon={<ChevronLeft size={16} />}
            onPress={() => setAnchor((current) => shiftPeriodAnchor(period, current, -1))}
          />
          <Typography.Paragraph type="body-xs" className="flex-1 text-center">
            {getPeriodLabel(period, anchor)}
          </Typography.Paragraph>
          <RbcButton
            label="Next"
            variant="outline"
            size="sm"
            rightIcon={<ChevronRight size={16} />}
            isDisabled={!canGoForward}
            onPress={() => setAnchor((current) => shiftPeriodAnchor(period, current, 1))}
          />
        </View>
      </View>

      {loading && !snapshot ? (
        <View className="items-center py-10">
          <ActivityIndicator />
        </View>
      ) : loadError ? (
        <RbcEmptyState
          title="Insights are unavailable"
          description={loadError}
          actionLabel="Try again"
          onActionPress={() => setReloadToken((token) => token + 1)}
        />
      ) : snapshot && analytics ? (
        <>
          {!hasActivity ? (
            <RbcEmptyState
              title="No activity in this period"
              description="Recorded income, expenses and savings transfers will appear in these insights."
            />
          ) : null}

          <TutorialTarget targetId="financial-insights">
            <View className="gap-3">
              <RbcSectionHeader
                title="Income and expenses"
                subtitle={getPeriodLabel(period, anchor)}
              />
              <RbcCard variant="surface" className="gap-4">
              <View className="gap-1">
                <View className="flex-row items-center justify-between gap-3">
                  <Typography.Paragraph type="body-sm">Income</Typography.Paragraph>
                  <CurrencyText
                    centavos={analytics.incomeCentavos}
                    hidden={preferences.hideBalances}
                    size="md"
                    tone="income"
                  />
                </View>
                <RbcProgressBar
                  percent={incomeShare}
                  tone="success"
                  height={8}
                  accessibilityLabel="Income share"
                />
              </View>
              <View className="gap-1">
                <View className="flex-row items-center justify-between gap-3">
                  <Typography.Paragraph type="body-sm">Expenses</Typography.Paragraph>
                  <CurrencyText
                    centavos={analytics.expenseCentavos}
                    hidden={preferences.hideBalances}
                    size="md"
                    tone="expense"
                  />
                </View>
                <RbcProgressBar
                  percent={expenseShare}
                  tone="danger"
                  height={8}
                  accessibilityLabel="Expense share"
                />
              </View>
              <Typography.Paragraph type="body-xs" color="muted">
                Starting funds and savings transfers are not counted as income or expenses.
              </Typography.Paragraph>
              </RbcCard>
            </View>
          </TutorialTarget>

          <View className="gap-3">
            <RbcSectionHeader
              title="Spending trend"
              subtitle="Choose a date below the chart to inspect its recorded expenses."
            />
            <FinancialTrendChart
              period={period}
              points={analytics.spendingTrend}
              hideAmounts={preferences.hideBalances}
            />
          </View>

          <View className="gap-3">
            <RbcSectionHeader title="Period comparison" />
            {analytics.previousPeriodTransactionCount === 0 ? (
              <RbcCard variant="muted">
                <Typography.Paragraph type="body-sm">
                  Not enough previous activity for a comparison yet.
                </Typography.Paragraph>
              </RbcCard>
            ) : (
              <RbcCard variant="surface" className="gap-3">
                <ComparisonRow
                  label="Selected period"
                  value={analytics.expenseCentavos}
                  hidden={preferences.hideBalances}
                />
                <ComparisonRow
                  label={`Previous · ${getPeriodLabel(period, previousAnchor)}`}
                  value={analytics.previousExpenseCentavos}
                  hidden={preferences.hideBalances}
                />
                <Typography.Paragraph type="body-xs" color="muted">
                  This comparison uses recorded expenses only.
                </Typography.Paragraph>
              </RbcCard>
            )}
          </View>

          <BreakdownSection
            title="Expense categories"
            rows={analytics.expenseCategories}
            hidden={preferences.hideBalances}
            emptyLabel="No expenses to break down for this period."
          />
          <BreakdownSection
            title="Needs, wants and other"
            rows={analytics.expenseClassifications}
            hidden={preferences.hideBalances}
            emptyLabel="No classified expenses for this period."
          />
          <BreakdownSection
            title="Income sources"
            rows={analytics.incomeSources}
            hidden={preferences.hideBalances}
            emptyLabel="No income sources recorded for this period."
          />

          <View className="gap-3">
            <RbcSectionHeader title="Savings transfers" />
            <RbcCard variant="surface" className="gap-3">
              <ComparisonRow
                label="Contributions"
                value={analytics.savingsContributionsCentavos}
                hidden={preferences.hideBalances}
              />
              <ComparisonRow
                label="Withdrawals"
                value={analytics.savingsWithdrawalsCentavos}
                hidden={preferences.hideBalances}
              />
              <Typography.Paragraph type="body-xs" color="muted">
                Contributions are not expenses, and withdrawals are not income.
              </Typography.Paragraph>
            </RbcCard>
          </View>

          <View className="gap-3">
            <RbcSectionHeader title="Budget utilization" />
            {snapshot.budgets.length === 0 ? (
              <RbcCard variant="muted">
                <Typography.Paragraph type="body-sm">
                  No {period} budgets are set. Create a budget to see how recorded expenses compare
                  with your limits.
                </Typography.Paragraph>
                <RbcButton
                  label="Open budgets"
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onPress={() => router.navigate("/(tabs)/budget")}
                />
              </RbcCard>
            ) : (
              <View className="gap-2">
                {snapshot.budgets.map((budget) => (
                  <RbcCard key={budget.id} variant="surface" className="gap-1">
                    <View className="flex-row items-center justify-between gap-2">
                      <Typography.Paragraph type="body-sm">
                        {budget.categoryName ?? "Overall budget"}
                      </Typography.Paragraph>
                      <Typography.Paragraph
                        type="body-xs"
                        style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
                      >
                        {budget.utilizationPercent}% used
                      </Typography.Paragraph>
                    </View>
                    <Typography.Paragraph type="body-xs" color="muted">
                      {preferences.hideBalances
                        ? "Amounts hidden"
                        : `${formatCentavos(budget.spentCentavos)} of ${formatCentavos(budget.limitCentavos)}`}
                      {budget.status === "overspent"
                        ? " · Over limit"
                        : budget.status === "reached"
                          ? " · Limit reached"
                          : budget.status === "approaching"
                            ? " · Near limit"
                            : ""}
                    </Typography.Paragraph>
                  </RbcCard>
                ))}
              </View>
            )}
          </View>

          {snapshot.savingsGoals.length > 0 ? (
            <View className="gap-3">
              <RbcSectionHeader title="Savings goal progress" />
              {snapshot.savingsGoals.slice(0, 3).map((goal) => (
                <SavingsGoalCard
                  key={goal.id}
                  title={goal.name}
                  goalIcon={goal.icon}
                  targetDateLabel={goal.targetDate ?? undefined}
                  savedCentavos={goal.balanceCentavos}
                  targetCentavos={goal.targetCentavos}
                  hideAmounts={preferences.hideBalances}
                />
              ))}
            </View>
          ) : null}

          <View className="gap-3">
            <RbcSectionHeader title="Helpful observations" />
            {snapshot.insights.length === 0 ? (
              <RbcCard variant="muted">
                <Typography.Paragraph type="body-sm">
                  More recorded activity is needed before RBC can offer a useful observation.
                </Typography.Paragraph>
              </RbcCard>
            ) : (
              snapshot.insights.map((insight) => (
                <RbcCard key={insight.id} variant="lavender" className="gap-1">
                  <Typography.Paragraph
                    type="body-sm"
                    style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
                  >
                    {insight.title}
                  </Typography.Paragraph>
                  <Typography.Paragraph type="body-xs" color="muted">
                    {insight.detail}
                  </Typography.Paragraph>
                </RbcCard>
              ))
            )}
          </View>
        </>
      ) : null}
    </RoyalScreenShell>
  );
}

function ComparisonRow({
  label,
  value,
  hidden,
}: {
  label: string;
  value: number;
  hidden: boolean;
}): JSX.Element {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Typography.Paragraph type="body-sm">{label}</Typography.Paragraph>
      <CurrencyText centavos={value} hidden={hidden} size="md" />
    </View>
  );
}

function BreakdownSection({
  title,
  rows,
  hidden,
  emptyLabel,
}: {
  title: string;
  rows: AnalyticsBreakdown[];
  hidden: boolean;
  emptyLabel: string;
}): JSX.Element {
  return (
    <View className="gap-3">
      <RbcSectionHeader title={title} />
      {rows.length === 0 ? (
        <RbcCard variant="muted">
          <Typography.Paragraph type="body-sm">{emptyLabel}</Typography.Paragraph>
        </RbcCard>
      ) : (
        <View className="gap-2">
          {rows.map((row) => (
            <RbcCard key={row.id} variant="surface" className="gap-2">
              <View className="flex-row items-center gap-3">
                <CategoryIcon icon={row.icon} tone={row.tone} size="sm" />
                <Typography.Paragraph
                  type="body-sm"
                  className="flex-1"
                  style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
                  numberOfLines={1}
                >
                  {row.name}
                </Typography.Paragraph>
                <CurrencyText centavos={row.amountCentavos} hidden={hidden} size="sm" />
              </View>
              <View className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
                <View
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${row.percent}%` }}
                />
              </View>
              <Typography.Paragraph type="body-xs" color="muted">
                {row.percent}% of this period's {title.toLocaleLowerCase()}
              </Typography.Paragraph>
            </RbcCard>
          ))}
        </View>
      )}
    </View>
  );
}
