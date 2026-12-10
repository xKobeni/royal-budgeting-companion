import { useFocusEffect } from "expo-router";
import { Typography, useThemeColor } from "heroui-native";
import { Archive, EyeOff, History, Pencil, PiggyBank, RotateCcw, Trash2 } from "lucide-react-native";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type JSX,
  type ReactNode,
} from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { AnimatedSuccess } from "@/components/animated/AnimatedSuccess";
import { CategoryIcon } from "@/components/financial/CategoryIcon";
import { SavingsGoalCard } from "@/components/financial/SavingsGoalCard";
import { TransactionRow } from "@/components/financial/TransactionRow";
import { SavingsGoalEditorSheet } from "@/components/financial/SavingsGoalEditorSheet";
import { CurrencyText } from "@/components/financial/CurrencyText";
import { RoyalScreenShell } from "@/components/RoyalScreenShell";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcConfirmationDialog } from "@/components/ui/RbcConfirmationDialog";
import { RbcEmptyState } from "@/components/ui/RbcEmptyState";
import { RbcBottomSheet } from "@/components/ui/RbcBottomSheet";
import { RbcSectionHeader } from "@/components/ui/RbcSectionHeader";
import { RbcSegmentedControl } from "@/components/ui/RbcSegmentedControl";
import { useRbcToast } from "@/components/ui/RbcToast";
import type { RbcBottomSheetRef } from "@/components/ui/RbcBottomSheet";
import { getFinancialDatabase } from "@/core/database/client";
import { useFinancialDataRevision } from "@/core/financial/events";
import {
  archiveSavingsGoal,
  deleteSavingsGoal,
  getLedgerSummary,
  hideSavingsGoal,
  listFinancialTransactions,
  listSavingsGoals,
  restoreSavingsGoal,
  type FinancialTransaction,
  type SavingsGoalRecord,
} from "@/core/financial/repository";
import { useQuickAdd } from "@/state/QuickAddContext";
import { formatCentavos } from "@/utils/currency";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { TutorialTarget } from "@/components/tutorial/AppTutorial";

type GoalMenuAction = "history" | "edit" | "visibility" | "restore" | "delete";

export default function SavingsTab(): JSX.Element {
  const { preferences } = useUserPreferences();
  const { openQuickAdd } = useQuickAdd();
  const { showToast } = useRbcToast();
  const revision = useFinancialDataRevision();
  const sheetRef = useRef<RbcBottomSheetRef>(null);
  const actionMenuRef = useRef<RbcBottomSheetRef>(null);
  const actionGoalRef = useRef<SavingsGoalRecord | null>(null);
  const pendingGoalActionRef = useRef<GoalMenuAction | null>(null);
  const previousStatuses = useRef<Map<string, string> | null>(null);
  const [goals, setGoals] = useState<SavingsGoalRecord[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [savingsBalance, setSavingsBalance] = useState(0);
  const [editingGoal, setEditingGoal] = useState<SavingsGoalRecord | null>(null);
  const [actionGoal, setActionGoal] = useState<SavingsGoalRecord | null>(null);
  const [requestId, setRequestId] = useState(0);
  const [selectedHistoryGoalId, setSelectedHistoryGoalId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<SavingsGoalRecord | null>(null);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoalRecord | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [restoringGoalId, setRestoringGoalId] = useState<string | null>(null);
  const [goalView, setGoalView] = useState<"active" | "achieved" | "hidden">("active");
  const [celebrationId, setCelebrationId] = useState(0);
  const [showCelebration, setShowCelebration] = useState(false);
  const accentColor = useThemeColor("accent");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!showCelebration) return;
    const timer = setTimeout(() => setShowCelebration(false), 2400);
    return () => clearTimeout(timer);
  }, [showCelebration, celebrationId]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setLoadError(null);
      void getFinancialDatabase()
        .then((db) => ({
          goals: listSavingsGoals(db, true, true),
          transactions: listFinancialTransactions(db),
          savingsBalance: getLedgerSummary(db).savingsBalanceCentavos,
        }))
        .then((snapshot) => {
          if (!active) return;
          const nextStatuses = new Map(snapshot.goals.map((goal) => [goal.id, goal.status]));
          const previous = previousStatuses.current;
          if (
            previous &&
            snapshot.goals.some(
              (goal) => goal.status === "completed" && previous.get(goal.id) !== "completed"
            )
          ) {
            setCelebrationId((id) => id + 1);
            setShowCelebration(true);
            showToast({
              label: "Savings goal reached",
              description: "Your progress has been saved.",
              variant: "success",
            });
          }
          previousStatuses.current = nextStatuses;
          setGoals(snapshot.goals);
          setTransactions(snapshot.transactions);
          setSavingsBalance(snapshot.savingsBalance);
        })
        .catch((error: unknown) => {
          console.error("Unable to load savings goals.", error);
          if (active) setLoadError("Your savings details could not be loaded.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [revision, reloadToken, showToast])
  );

  const visibleGoals = goals.filter((goal) => {
    if (goalView === "hidden") return goal.status === "archived" || goal.hiddenAt !== null;
    if (goal.status === "archived" || goal.hiddenAt !== null) return false;
    return goalView === "active" ? goal.status === "active" : goal.status === "completed";
  });
  const openEditor = (goal: SavingsGoalRecord | null) => {
    setEditingGoal(goal);
    setRequestId((value) => value + 1);
    requestAnimationFrame(() => sheetRef.current?.present());
  };
  const openGoalActionMenu = (goal: SavingsGoalRecord) => {
    actionGoalRef.current = goal;
    pendingGoalActionRef.current = null;
    setActionGoal(goal);
    requestAnimationFrame(() => actionMenuRef.current?.present());
  };
  const goalHistory = useMemo(
    () =>
      selectedHistoryGoalId
        ? transactions.filter((transaction) => transaction.goalId === selectedHistoryGoalId)
        : [],
    [selectedHistoryGoalId, transactions]
  );

  const handleArchive = async () => {
    if (!archiveTarget || archiving) return;
    setArchiving(true);
    try {
      const db = await getFinancialDatabase();
      if (archiveTarget.status === "completed") {
        hideSavingsGoal(db, archiveTarget.id);
      } else {
        archiveSavingsGoal(db, archiveTarget.id);
      }
      setArchiveTarget(null);
      showToast({
        label: archiveTarget.status === "completed" ? "Goal hidden" : "Goal archived",
        description:
          archiveTarget.status === "completed"
            ? "Only its visibility changed; its balance and history remain unchanged."
            : "Its balance and transaction history remain in your records.",
        variant: "success",
      });
    } catch (error) {
      console.error("Unable to change savings goal visibility.", error);
      showToast({
        label: "Goal visibility was not changed",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "accent",
        duration: "persistent",
      });
    } finally {
      setArchiving(false);
    }
  };

  const handleRestore = async (goal: SavingsGoalRecord) => {
    if (restoringGoalId) return;
    setRestoringGoalId(goal.id);
    try {
      const db = await getFinancialDatabase();
      restoreSavingsGoal(db, goal.id);
      showToast({
        label: "Goal restored",
        description: "It is available in its active or achieved view again.",
        variant: "success",
      });
    } catch (error) {
      console.error("Unable to restore savings goal.", error);
      showToast({
        label: "Goal was not restored",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "accent",
        duration: "persistent",
      });
    } finally {
      setRestoringGoalId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    if (deleteTarget.balanceCentavos !== 0) {
      const goalId = deleteTarget.id;
      const wasArchived = deleteTarget.status === "archived";
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
      showToast({
        label: "Withdraw allocated savings first",
        description: "Record an explicit withdrawal before deleting this goal. No funds were moved.",
        variant: "accent",
        duration: "persistent",
      });
      if (wasArchived) {
        try {
          const db = await getFinancialDatabase();
          restoreSavingsGoal(db, goalId);
        } catch (error) {
          console.error("Unable to restore the goal before withdrawal.", error);
          showToast({
            label: "Goal was not restored",
            description: error instanceof Error ? error.message : "Restore it before withdrawing.",
            variant: "accent",
            duration: "persistent",
          });
          return;
        }
      }
      requestAnimationFrame(() => openQuickAdd("savings", null, "withdrawal", goalId));
      return;
    }

    setDeleting(true);
    try {
      const db = await getFinancialDatabase();
      deleteSavingsGoal(db, deleteTarget.id);
      if (selectedHistoryGoalId === deleteTarget.id) setSelectedHistoryGoalId(null);
      showToast({
        label: "Savings goal deleted",
        description: "The goal is hidden; its transaction history remains on this device.",
        variant: "success",
      });
      setDeleteTarget(null);
    } catch (error) {
      console.error("Unable to delete savings goal.", error);
      showToast({
        label: "Goal was not deleted",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "accent",
        duration: "persistent",
      });
    } finally {
      setDeleting(false);
    }
  };

  const chooseGoalAction = (action: GoalMenuAction) => {
    pendingGoalActionRef.current = action;
    void actionMenuRef.current?.dismiss();
  };

  const handleGoalActionDismiss = () => {
    const action = pendingGoalActionRef.current;
    const goal = actionGoalRef.current;
    pendingGoalActionRef.current = null;
    actionGoalRef.current = null;
    setActionGoal(null);
    if (!action || !goal) return;

    switch (action) {
      case "history":
        setSelectedHistoryGoalId((current) => (current === goal.id ? null : goal.id));
        break;
      case "edit":
        openEditor(goal);
        break;
      case "visibility":
        setArchiveTarget(goal);
        setArchiveDialogOpen(true);
        break;
      case "restore":
        void handleRestore(goal);
        break;
      case "delete":
        setDeleteTarget(goal);
        setDeleteDialogOpen(true);
        break;
    }
  };

  const renderGoal = (goal: SavingsGoalRecord) => (
    <View key={goal.id} className="gap-2">
      <SavingsGoalCard
        title={goal.name}
        goalIcon={goal.icon}
        targetDateLabel={goal.targetDate ?? undefined}
        savedCentavos={goal.balanceCentavos}
        targetCentavos={goal.targetCentavos}
        hideAmounts={preferences.hideBalances}
        onMenuPress={() => openGoalActionMenu(goal)}
        onContributePress={
          goal.status !== "archived"
            ? () => openQuickAdd("savings", null, "contribution", goal.id)
            : undefined
        }
      />
      {selectedHistoryGoalId === goal.id ? (
        <GoalContributionHistory
          transactions={goalHistory}
          hideAmounts={preferences.hideBalances}
        />
      ) : null}
    </View>
  );

  return (
    <>
      <RoyalScreenShell
        title="Savings"
        subtitle="Goals and money set aside"
        mainTabHeader
      >
        <RbcCard variant="lavender" className="flex-row items-center justify-between gap-3">
          <View className="flex-1 gap-1">
            <Typography.Paragraph type="body-xs" color="muted">
              Total allocated savings
            </Typography.Paragraph>
            <CurrencyText centavos={savingsBalance} hidden={preferences.hideBalances} size="lg" />
          </View>
          {showCelebration ? (
            <AnimatedSuccess
              key={celebrationId}
              size={40}
              autoPlay={false}
              playTrigger={celebrationId}
              accessibilityLabel="Savings goal completion"
            />
          ) : (
            <CategoryIcon icon="piggy-bank" tone="purple" size="md" />
          )}
        </RbcCard>

        <View className="gap-3">
          <TutorialTarget targetId="savings-goals">
            <RbcSectionHeader
              title="Your goals"
              actionLabel="Create goal"
              onActionPress={() => openEditor(null)}
            />
          </TutorialTarget>
          <RbcSegmentedControl
            value={goalView}
            onValueChange={setGoalView}
            options={[
              { value: "active", label: "Active" },
              { value: "achieved", label: "Achieved" },
              { value: "hidden", label: "Hidden" },
            ]}
          />
          {loading && goals.length === 0 ? (
            <View className="items-center py-10">
              <ActivityIndicator />
            </View>
          ) : loadError ? (
            <RbcEmptyState
              title="Savings are unavailable"
              description={loadError}
              actionLabel="Try again"
              onActionPress={() => setReloadToken((token) => token + 1)}
            />
          ) : visibleGoals.length === 0 ? (
            <RbcEmptyState
              icon={
                goalView === "active" ? (
                  <PiggyBank size={28} color={accentColor} />
                ) : undefined
              }
              title={
                goalView === "active"
                  ? "No active savings goals"
                  : goalView === "achieved"
                    ? "No achieved savings goals"
                    : "No hidden savings goals"
              }
              description={
                goalView === "active"
                  ? "Create a goal to give money you set aside a clear purpose."
                  : goalView === "achieved"
                    ? "Goals appear here when their allocated savings reach the target."
                    : "Goals you hide or archive will appear here."
              }
              actionLabel={goalView === "active" ? "Create a goal" : undefined}
              onActionPress={goalView === "active" ? () => openEditor(null) : undefined}
            />
          ) : (
            <View className="gap-3">{visibleGoals.map(renderGoal)}</View>
          )}
        </View>

        {goals.length === 0 ? (
          <Typography.Paragraph type="body-xs" color="muted" align="center">
            Contributions reduce available spending funds, but do not count as expenses.
          </Typography.Paragraph>
        ) : null}
      </RoyalScreenShell>

      <RbcBottomSheet
        ref={actionMenuRef}
        title="Goal actions"
        description={actionGoal?.name}
        detents={["auto"]}
        onDismiss={handleGoalActionDismiss}
      >
        {actionGoal ? (
          <View className="gap-1">
            <GoalActionMenuItem
              label="Savings history"
              icon={<History size={20} color={accentColor} />}
              onPress={() => chooseGoalAction("history")}
            />
            <GoalActionMenuItem
              label="Edit goal"
              icon={<Pencil size={20} color={accentColor} />}
              onPress={() => chooseGoalAction("edit")}
            />
            {actionGoal.status === "archived" || actionGoal.hiddenAt !== null ? (
              <GoalActionMenuItem
                label={restoringGoalId === actionGoal.id ? "Restoring goal..." : "Restore goal"}
                icon={<RotateCcw size={20} color={accentColor} />}
                isDisabled={restoringGoalId !== null}
                onPress={() => chooseGoalAction("restore")}
              />
            ) : (
              <GoalActionMenuItem
                label={actionGoal.status === "completed" ? "Hide goal" : "Archive goal"}
                icon={
                  actionGoal.status === "completed" ? (
                    <EyeOff size={20} color={accentColor} />
                  ) : (
                    <Archive size={20} color={accentColor} />
                  )
                }
                onPress={() => chooseGoalAction("visibility")}
              />
            )}
            <GoalActionMenuItem
              label="Delete goal"
              icon={<Trash2 size={20} color={accentColor} />}
              destructive
              isDisabled={deleting}
              onPress={() => chooseGoalAction("delete")}
            />
          </View>
        ) : null}
      </RbcBottomSheet>

      <SavingsGoalEditorSheet
        ref={sheetRef}
        requestId={requestId}
        goal={editingGoal}
        onSaved={() => setReloadToken((token) => token + 1)}
      />
      <RbcConfirmationDialog
        isOpen={archiveDialogOpen}
        onOpenChange={setArchiveDialogOpen}
        title={archiveTarget?.status === "completed" ? "Hide achieved goal?" : "Archive this goal?"}
        description={
          archiveTarget?.status === "completed"
            ? "Only its visibility will change. Its balance and transaction history remain unchanged."
            : archiveTarget && archiveTarget.balanceCentavos > 0
              ? `${formatCentavos(archiveTarget.balanceCentavos, { hidden: preferences.hideBalances })} remains allocated. The archived goal and its transactions will be retained.`
              : "The archived goal and its transaction history will be retained."
        }
        confirmLabel={
          archiving
            ? "Saving..."
            : archiveTarget?.status === "completed"
              ? "Hide goal"
              : "Archive goal"
        }
        onConfirm={() => void handleArchive()}
      />
      <RbcConfirmationDialog
        isOpen={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete this savings goal?"
        description={
          deleteTarget && deleteTarget.balanceCentavos !== 0
            ? `${formatCentavos(deleteTarget.balanceCentavos, { hidden: preferences.hideBalances })} remains allocated. Confirming opens a withdrawal form; the goal will not be deleted until its balance is zero.`
            : "The goal will be removed from your views. Its historical transactions will remain linked and will not be deleted."
        }
        confirmLabel={
          deleting
            ? "Deleting..."
            : deleteTarget && deleteTarget.balanceCentavos !== 0
              ? "Withdraw funds first"
              : "Delete goal"
        }
        destructive={deleteTarget?.balanceCentavos === 0}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}

function GoalContributionHistory({
  transactions,
  hideAmounts,
}: {
  transactions: FinancialTransaction[];
  hideAmounts: boolean;
}): JSX.Element {
  if (transactions.length === 0) {
    return (
      <Typography.Paragraph type="body-xs" color="muted">
        No contributions or withdrawals recorded yet.
      </Typography.Paragraph>
    );
  }

  return (
    <View className="gap-2">
      {transactions.map((transaction) => (
        <TransactionRow
          key={transaction.id}
          title={transaction.kind === "withdrawal" ? "Withdrawal" : "Contribution"}
          subtitle={transaction.note ?? transaction.occurredOn}
          amountCentavos={transaction.amountCentavos}
          kind={transaction.kind}
          icon={transaction.goalId ? "piggy-bank" : "wallet"}
          tone="purple"
          hideAmounts={hideAmounts}
        />
      ))}
    </View>
  );
}

function GoalActionMenuItem({
  label,
  icon,
  onPress,
  destructive = false,
  isDisabled = false,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
  destructive?: boolean;
  isDisabled?: boolean;
}): JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      android_ripple={{ color: "rgba(157, 0, 157, 0.12)" }}
      className={`min-h-[52px] flex-row items-center gap-3 rounded-xl px-3 ${
        isDisabled ? "opacity-50" : ""
      }`}
    >
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-rbc-lavender">{icon}</View>
      <Typography.Paragraph
        type="body-sm"
        className={destructive ? "text-rbc-expense" : "text-foreground"}
      >
        {label}
      </Typography.Paragraph>
    </Pressable>
  );
}
