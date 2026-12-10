import { useFocusEffect } from "expo-router";
import { Typography } from "heroui-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type JSX } from "react";
import { ActivityIndicator, View } from "react-native";

import { EmptyBudgetsIllustration } from "@/components/animated/EmptyStateIllustrations";
import { BudgetEditorSheet } from "@/components/financial/BudgetEditorSheet";
import { BudgetProgressCard } from "@/components/financial/BudgetProgressCard";
import { PeriodSelector } from "@/components/financial/PeriodSelector";
import { RoyalScreenShell } from "@/components/RoyalScreenShell";
import type { RbcBottomSheetRef } from "@/components/ui/RbcBottomSheet";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcConfirmationDialog } from "@/components/ui/RbcConfirmationDialog";
import { RbcEmptyState } from "@/components/ui/RbcEmptyState";
import { RbcCard } from "@/components/ui/RbcCard";
import { useRbcToast } from "@/components/ui/RbcToast";
import { getFinancialDatabase } from "@/core/database/client";
import { useFinancialDataRevision } from "@/core/financial/events";
import {
  listBudgetUsage,
  removeBudgetDefinition,
  type BudgetDefinition,
} from "@/core/financial/repository";
import { getDateRange, getPeriodLabel, shiftPeriodAnchor } from "@/core/financial/periods";
import type { BudgetPeriod } from "@/storage/userPreferences";
import { RBC_SPACING } from "@/theme/tokens";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { TutorialTarget } from "@/components/tutorial/AppTutorial";

export default function BudgetTab(): JSX.Element {
  const { preferences } = useUserPreferences();
  const { showToast } = useRbcToast();
  const revision = useFinancialDataRevision();
  const sheetRef = useRef<RbcBottomSheetRef>(null);
  const [period, setPeriod] = useState<BudgetPeriod>(preferences.preferredBudgetPeriod);
  const [anchor, setAnchor] = useState(() => new Date());
  const [budgets, setBudgets] = useState<BudgetDefinition[]>([]);
  const [editingBudget, setEditingBudget] = useState<BudgetDefinition | null>(null);
  const [requestId, setRequestId] = useState(0);
  const [removeTarget, setRemoveTarget] = useState<BudgetDefinition | null>(null);
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const selectedRange = getDateRange(period, anchor);
  const currentRange = getDateRange(period);
  const isCurrentPeriod = selectedRange.startDate === currentRange.startDate;
  const nextAnchor = shiftPeriodAnchor(period, anchor, 1);
  const canGoForward = getDateRange(period, nextAnchor).startDate <= currentRange.startDate;

  useEffect(() => {
    setPeriod(preferences.preferredBudgetPeriod);
    setAnchor(new Date());
  }, [preferences.preferredBudgetPeriod]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setLoadError(null);
      void getFinancialDatabase()
        .then((db) => listBudgetUsage(db, period, anchor))
        .then((rows) => {
          if (active) setBudgets(rows);
        })
        .catch((error: unknown) => {
          console.error("Unable to load budget status.", error);
          if (active) setLoadError("Your budget details could not be loaded.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [period, anchor, revision, reloadToken])
  );

  const openEditor = (budget: BudgetDefinition | null) => {
    setEditingBudget(budget);
    setRequestId((value) => value + 1);
    requestAnimationFrame(() => sheetRef.current?.present());
  };

  const handleRemove = async () => {
    if (!removeTarget || removing) return;
    setRemoving(true);
    try {
      const db = await getFinancialDatabase();
      removeBudgetDefinition(db, removeTarget.id);
      setRemoveTarget(null);
      showToast({
        label: "Budget removed",
        description: "Its past configuration remains in history.",
        variant: "success",
      });
    } catch (error) {
      console.error("Unable to remove budget.", error);
      showToast({
        label: "Budget was not removed",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "accent",
        duration: "persistent",
      });
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      <RoyalScreenShell
        title="Budget"
        subtitle="Plan spending without changing your balance"
        mainTabHeader
        bottomPadding={RBC_SPACING.screen}
      >
        <View className="gap-3">
          <PeriodSelector
            value={period}
            onValueChange={(value) => {
              setPeriod(value);
              setAnchor(new Date());
            }}
          />
          <View className="flex-row items-center justify-between gap-2">
            <RbcButton
              label="Previous"
              variant="outline"
              size="sm"
              leftIcon={<ChevronLeft size={16} />}
              onPress={() => setAnchor((value) => shiftPeriodAnchor(period, value, -1))}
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
              onPress={() => setAnchor((value) => shiftPeriodAnchor(period, value, 1))}
            />
          </View>
          <TutorialTarget targetId="budget-management">
            <RbcButton
              label="Create budget"
              variant="primary"
              fullWidth
              isDisabled={!isCurrentPeriod}
              onPress={() => openEditor(null)}
            />
          </TutorialTarget>
          {!isCurrentPeriod ? (
            <Typography.Paragraph type="body-xs" color="muted" align="center">
              Past budget periods are read-only. Current changes keep prior configurations in
              history.
            </Typography.Paragraph>
          ) : null}
        </View>

        {loading && budgets.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator />
          </View>
        ) : loadError ? (
          <RbcEmptyState
            title="Budgets are unavailable"
            description={loadError}
            actionLabel="Try again"
            onActionPress={() => setReloadToken((token) => token + 1)}
          />
        ) : budgets.length === 0 ? (
          <RbcEmptyState
            illustration={<EmptyBudgetsIllustration size={96} autoPlay={false} loop={false} />}
            title="No budget for this period"
            description="Create an overall spending limit or set limits for specific expense categories. Limits never count as transactions."
            actionLabel={isCurrentPeriod ? "Create a budget" : undefined}
            onActionPress={isCurrentPeriod ? () => openEditor(null) : undefined}
          />
        ) : (
          <View className="gap-3">
            {budgets.some((budget) => budget.status !== "normal") ? (
              <RbcCard variant="lavender" className="gap-1">
                <Typography.Paragraph type="body-sm">
                  {budgets.some((budget) => budget.status === "overspent")
                    ? "One or more spending limits have been exceeded."
                    : budgets.some((budget) => budget.status === "reached")
                      ? "A spending limit has been reached."
                      : "Spending is approaching a budget limit."}
                </Typography.Paragraph>
                <Typography.Paragraph type="body-xs" color="muted">
                  Progress is based on saved expenses only. Contributions to savings are not
                  expenses.
                </Typography.Paragraph>
              </RbcCard>
            ) : null}
            {budgets.map((budget) => (
              <BudgetProgressCard
                key={budget.id}
                title={budget.categoryName ?? "Overall spending"}
                subtitle={budget.categoryId ? "Category limit" : "All expense categories"}
                spentCentavos={budget.spentCentavos}
                limitCentavos={budget.limitCentavos}
                hideAmounts={preferences.hideBalances}
                onPress={isCurrentPeriod ? () => openEditor(budget) : undefined}
              />
            ))}
          </View>
        )}
      </RoyalScreenShell>

      <BudgetEditorSheet
        ref={sheetRef}
        requestId={requestId}
        period={period}
        budget={editingBudget}
        onSaved={() => setReloadToken((token) => token + 1)}
        onRemove={
          editingBudget
            ? () => {
                setRemoveTarget(editingBudget);
                setRemoveDialogOpen(true);
                sheetRef.current?.dismiss();
              }
            : undefined
        }
      />
      <RbcConfirmationDialog
        isOpen={removeDialogOpen}
        onOpenChange={setRemoveDialogOpen}
        title="Remove this budget?"
        description="This stops the limit from applying to the current period. Past configurations remain preserved."
        confirmLabel={removing ? "Removing..." : "Remove budget"}
        destructive
        onConfirm={() => void handleRemove()}
      />
    </>
  );
}
