import { useFocusEffect, useRouter } from "expo-router";
import { Typography, useThemeColor } from "heroui-native";
import { ArrowDownLeft, ArrowUpRight, PieChart, PiggyBank } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type JSX } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useCSSVariable } from "uniwind";

import {
  EmptyBudgetsIllustration,
  EmptyTransactionsIllustration,
} from "@/components/animated/EmptyStateIllustrations";
import { BalanceHeader } from "@/components/financial/BalanceHeader";
import { BudgetProgressCard } from "@/components/financial/BudgetProgressCard";
import { CurrencyText } from "@/components/financial/CurrencyText";
import { FinancialTipCard } from "@/components/financial/FinancialTipCard";
import { SavingsGoalCard } from "@/components/financial/SavingsGoalCard";
import { TransactionRow } from "@/components/financial/TransactionRow";
import { RbcMainTabHeader } from "@/components/ui/RbcMainTabHeader";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcEmptyState } from "@/components/ui/RbcEmptyState";
import { RbcSectionHeader } from "@/components/ui/RbcSectionHeader";
import { TutorialScrollView, TutorialTarget } from "@/components/tutorial/AppTutorial";
import { getFinancialDatabase } from "@/core/database/client";
import { getDashboardSnapshot, type DashboardSnapshot } from "@/core/financial/repository";
import { useFinancialDataRevision } from "@/core/financial/events";
import type { BudgetPeriod } from "@/storage/userPreferences";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { useQuickAdd } from "@/state/QuickAddContext";
import { RBC_SPACING } from "@/theme/tokens";
import { useRbcToast } from "@/components/ui/RbcToast";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";

export default function HomeTab(): JSX.Element {
  const router = useRouter();
  const { preferences, savePreferences } = useUserPreferences();
  const { openQuickAdd } = useQuickAdd();
  const { showToast } = useRbcToast();
  const accentColor = useThemeColor("accent");
  const revision = useFinancialDataRevision();
  const [period, setPeriod] = useState<BudgetPeriod>(preferences.preferredBudgetPeriod);
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const visibilityLock = useRef(false);

  useEffect(() => {
    setPeriod(preferences.preferredBudgetPeriod);
  }, [preferences.preferredBudgetPeriod]);

  const toggleBalanceVisibility = async () => {
    if (visibilityLock.current) return;
    visibilityLock.current = true;
    try {
      await savePreferences({ ...preferences, hideBalances: !preferences.hideBalances });
    } catch (error) {
      console.error("Unable to save balance visibility preference.", error);
      showToast({
        label: "Preference was not saved",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "accent",
        duration: "persistent",
      });
    } finally {
      visibilityLock.current = false;
    }
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setLoadError(null);
      void getFinancialDatabase()
        .then((db) => getDashboardSnapshot(db, period))
        .then((nextSnapshot) => {
          if (active) setSnapshot(nextSnapshot);
        })
        .catch((error: unknown) => {
          console.error("Unable to load the Home financial summary.", error);
          if (active) setLoadError("Your financial summary could not be loaded.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [period, reloadToken, revision])
  );

  const greetingName = preferences.preferredName;
  const greeting = getGreeting(greetingName);
  const todayLabel = new Date().toLocaleDateString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <View className="flex-1 bg-background">
      {snapshot ? (
        <BalanceHeader
          greeting={greeting}
          dateLabel={todayLabel}
          balanceCentavos={snapshot.summary.availableBalanceCentavos}
          savingsCentavos={snapshot.summary.savingsBalanceCentavos}
          hideAmounts={preferences.hideBalances}
          onToggleHideAmounts={() => void toggleBalanceVisibility()}
          safeAreaTop
          incomeCentavos={snapshot.periodSummary.incomeCentavos}
          expenseCentavos={snapshot.periodSummary.expenseCentavos}
        />
      ) : (
        <SafeAreaView edges={["top"]} className="bg-background">
          <RbcMainTabHeader title={greeting} eyebrow={todayLabel} />
        </SafeAreaView>
      )}

      <TutorialScrollView
        className="flex-1 bg-background"
        contentContainerStyle={{
          padding: RBC_SPACING.screen,
          paddingBottom: 112,
          gap: RBC_SPACING.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        {loading && !snapshot ? (
          <View className="items-center py-10">
            <ActivityIndicator />
          </View>
        ) : loadError ? (
          <RbcEmptyState
            title="Your summary is unavailable"
            description={loadError}
            actionLabel="Try again"
            onActionPress={() => setReloadToken((token) => token + 1)}
          />
        ) : snapshot ? (
          <>
            <View className="gap-2">
              <RbcSectionHeader title="Quick actions" />
              <View className="flex-row gap-3">
                {[
                  {
                    label: "Income",
                    targetId: "add-income",
                    icon: ArrowDownLeft,
                    tone: "green" as const,
                    onPress: () => openQuickAdd("income"),
                  },
                  {
                    label: "Expense",
                    targetId: "add-expense",
                    icon: ArrowUpRight,
                    tone: "pink" as const,
                    onPress: () => openQuickAdd("expense"),
                  },
                  {
                    label: "Save",
                    targetId: undefined,
                    icon: PiggyBank,
                    tone: "purple" as const,
                    onPress: () => openQuickAdd("savings"),
                  },
                  {
                    label: "Insights",
                    targetId: undefined,
                    icon: PieChart,
                    tone: "blue" as const,
                    onPress: () => router.navigate("/analytics"),
                  },
                ].map((action) => {
                  const quickAction = (
                    <HomeQuickAction
                      label={action.label}
                      icon={action.icon}
                      tone={action.tone}
                      onPress={action.onPress}
                    />
                  );
                  return action.targetId ? (
                    <TutorialTarget
                      key={action.label}
                      targetId={action.targetId}
                      style={{ flex: 1 }}
                    >
                      {quickAction}
                    </TutorialTarget>
                  ) : (
                    <View key={action.label} style={{ flex: 1 }}>
                      {quickAction}
                    </View>
                  );
                })}
              </View>
            </View>

            {snapshot.summary.availableBalanceCentavos < 0 ? (
              <RbcCard variant="lavender" className="gap-1">
                <Typography.Paragraph type="body-sm" className="text-rbc-warning">
                  Your available balance is below zero.
                </Typography.Paragraph>
                <Typography.Paragraph type="body-xs" color="muted">
                  Review recent entries if this does not look right.
                </Typography.Paragraph>
              </RbcCard>
            ) : null}

            <View className="gap-3">
              <RbcSectionHeader title="Savings" />
              <RbcCard variant="surface" className="flex-row items-center justify-between gap-3">
                <View className="flex-1 gap-1">
                  <Typography.Paragraph type="body-xs" color="muted">
                    Money set aside
                  </Typography.Paragraph>
                  <CurrencyText
                    centavos={snapshot.summary.savingsBalanceCentavos}
                    hidden={preferences.hideBalances}
                    size="lg"
                  />
                </View>
                <Typography.Paragraph type="body-xs" color="muted">
                  {snapshot.savingsGoals.length}{" "}
                  {snapshot.savingsGoals.length === 1 ? "goal" : "goals"}
                </Typography.Paragraph>
              </RbcCard>
              {snapshot.savingsGoals.length === 0 ? (
                <RbcEmptyState
                  icon={<PiggyBank size={28} color={accentColor} />}
                  title="No savings goals yet"
                  description="Create a goal to track the money you set aside for something important."
                  actionLabel="Create a savings goal"
                  onActionPress={() => router.navigate("/(tabs)/savings")}
                />
              ) : (
                <View className="gap-3">
                  {snapshot.savingsGoals.slice(0, 2).map((goal) => (
                    <SavingsGoalCard
                      key={goal.id}
                      title={goal.name}
                      goalIcon={goal.icon}
                      targetDateLabel={goal.targetDate ?? undefined}
                      savedCentavos={goal.balanceCentavos}
                      targetCentavos={goal.targetCentavos}
                      hideAmounts={preferences.hideBalances}
                      onContributePress={() =>
                        openQuickAdd("savings", null, "contribution", goal.id)
                      }
                    />
                  ))}
                  {snapshot.savingsGoals.length > 2 ? (
                    <RbcButton
                      label="View all savings goals"
                      variant="secondary"
                      size="sm"
                      onPress={() => router.navigate("/(tabs)/savings")}
                    />
                  ) : null}
                </View>
              )}
            </View>

            <View className="gap-3">
              <RbcSectionHeader title="Budgets" />
              {snapshot.budgetCount === 0 ? (
                <RbcEmptyState
                  illustration={
                    <EmptyBudgetsIllustration size={96} autoPlay={false} loop={false} />
                  }
                  title="No budgets yet"
                  description="Set a spending limit to see current-period use and remaining amounts."
                  actionLabel="Create a budget"
                  onActionPress={() => router.navigate("/(tabs)/budget")}
                />
              ) : (
                <View className="gap-3">
                  {snapshot.budgets.slice(0, 3).map((budget) => (
                    <BudgetProgressCard
                      key={budget.id}
                      title={
                        budget.categoryName ??
                        `${period[0].toUpperCase()}${period.slice(1)} overall`
                      }
                      subtitle={snapshot.periodLabel}
                      spentCentavos={budget.spentCentavos}
                      limitCentavos={budget.limitCentavos}
                      hideAmounts={preferences.hideBalances}
                      onPress={() => router.navigate("/(tabs)/budget")}
                    />
                  ))}
                  <RbcButton
                    label="Manage budgets"
                    variant="secondary"
                    size="sm"
                    onPress={() => router.navigate("/(tabs)/budget")}
                  />
                </View>
              )}
            </View>

            <View className="gap-3">
              <RbcSectionHeader
                title="Recent activity"
                actionLabel="See all"
                onActionPress={() => router.navigate("/(tabs)/activity")}
              />
              {snapshot.recentTransactions.length === 0 ? (
                <RbcEmptyState
                  illustration={
                    <EmptyTransactionsIllustration size={96} autoPlay={false} loop={false} />
                  }
                  title="Your activity starts here"
                  description="Add an income or expense to see an accurate view of your money."
                  actionLabel="Add a transaction"
                  onActionPress={() => openQuickAdd("expense")}
                />
              ) : (
                <View className="gap-2">
                  {snapshot.recentTransactions.map((transaction) => (
                    <TransactionRow
                      key={transaction.id}
                      title={
                        transaction.kind === "contribution"
                          ? `Savings contribution · ${transaction.goalName ?? "Goal"}`
                          : transaction.kind === "withdrawal"
                            ? `Savings withdrawal · ${transaction.goalName ?? "Goal"}`
                            : (transaction.categoryName ?? "Starting balance")
                      }
                      subtitle={transaction.note ?? transaction.occurredOn}
                      amountCentavos={transaction.amountCentavos}
                      kind={transaction.kind}
                      icon={transaction.categoryIcon ?? "wallet"}
                      tone={transaction.categoryTone ?? "purple"}
                      hideAmounts={preferences.hideBalances}
                      onPress={() => router.navigate("/(tabs)/activity")}
                    />
                  ))}
                </View>
              )}
            </View>

            <FinancialTipCard body={getContextualTip(snapshot)} animateIcon={false} />
          </>
        ) : null}
      </TutorialScrollView>
    </View>
  );
}

type HomeQuickActionTone = "green" | "pink" | "purple" | "blue";

const HOME_ACTION_TONE = {
  green: { background: "bg-rbc-cat-green-bg", foreground: "--rbc-cat-green-fg" },
  pink: { background: "bg-rbc-cat-pink-bg", foreground: "--rbc-cat-pink-fg" },
  purple: { background: "bg-rbc-lavender", foreground: "--accent" },
  blue: { background: "bg-rbc-cat-blue-bg", foreground: "--rbc-cat-blue-fg" },
} satisfies Record<HomeQuickActionTone, { background: string; foreground: string }>;

function HomeQuickAction({
  label,
  icon: Icon,
  tone,
  onPress,
}: {
  label: string;
  icon: typeof ArrowDownLeft;
  tone: HomeQuickActionTone;
  onPress: () => void;
}): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();
  const iconColor = useCSSVariable(HOME_ACTION_TONE[tone].foreground);
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const animatePress = (pressed: boolean) => {
    scale.value = effectiveReducedMotion
      ? 1
      : withTiming(pressed ? 0.96 : 1, {
          duration: pressed ? 90 : 150,
          easing: Easing.out(Easing.cubic),
        });
  };

  return (
    <Animated.View style={[animatedStyle, { flex: 1 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onPressIn={() => animatePress(true)}
        onPressOut={() => animatePress(false)}
        android_ripple={{ color: "transparent" }}
        className="min-h-[82px] flex-1 items-center justify-center gap-2 rounded-2xl bg-surface px-1"
      >
        <View
          className={`h-[50px] w-[50px] items-center justify-center rounded-2xl ${HOME_ACTION_TONE[tone].background}`}
        >
          <Icon
            size={22}
            color={typeof iconColor === "string" ? iconColor : "#9D009D"}
          />
        </View>
        <Typography.Paragraph type="body-xs" numberOfLines={1} align="center">
          {label}
        </Typography.Paragraph>
      </Pressable>
    </Animated.View>
  );
}

function getGreeting(name: string | null): string {
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return name ? `${timeGreeting}, ${name}` : timeGreeting;
}

function getContextualTip(snapshot: DashboardSnapshot): string {
  if (snapshot.periodSummary.expenseCentavos > snapshot.periodSummary.incomeCentavos) {
    return "Recorded spending is higher than recorded income for this period. Check that each entry is complete and accurate.";
  }
  if (snapshot.summary.savingsBalanceCentavos > 0) {
    return "Small, consistent savings contributions can help you make progress toward a goal.";
  }
  return "Recording money as it comes in and goes out helps make your available balance more useful.";
}
