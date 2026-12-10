import { Typography, useThemeColor } from "heroui-native";
import { PiggyBank } from "lucide-react-native";
import { forwardRef, useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { Keyboard, Pressable, View } from "react-native";

import { RbcButton } from "@/components/ui/RbcButton";
import { RbcBottomSheet, type RbcBottomSheetRef } from "@/components/ui/RbcBottomSheet";
import { RbcDateField } from "@/components/ui/RbcDateField";
import { RbcSegmentedControl } from "@/components/ui/RbcSegmentedControl";
import { RbcSelectField, type RbcSelectOption } from "@/components/ui/RbcSelectField";
import { RbcTextField } from "@/components/ui/RbcTextField";
import { useRbcToast } from "@/components/ui/RbcToast";
import { getFinancialDatabase } from "@/core/database/client";
import { useFinancialDataRevision } from "@/core/financial/events";
import type {
  CategoryRecord,
  FinancialTransaction,
  SavingsGoalRecord,
} from "@/core/financial/repository";
import {
  createFinancialTransaction,
  listActiveSavingsGoals,
  listCategories,
  listSavingsGoals,
  updateFinancialTransaction,
} from "@/core/financial/repository";
import {
  assertValidAmount,
  assertValidLocalDate,
  getLocalDateString,
  MAX_TRANSACTION_CENTAVOS,
  type FinancialEntryKind,
} from "@/core/financial/ledger";
import type { QuickAddKind, QuickAddSavingsAction } from "@/state/QuickAddContext";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import {
  centavosToInputString,
  formatCentavos,
  parseAmountStringToCentavos,
  sanitizeAmountInput,
} from "@/utils/currency";

export interface QuickAddSheetProps {
  requestId: number;
  requestedKind: QuickAddKind;
  requestedSavingsAction?: QuickAddSavingsAction;
  requestedGoalId?: string | null;
  transactionToEdit?: FinancialTransaction | null;
  onVisibilityChange?: (visible: boolean) => void;
}

type SavingsAction = "contribution" | "withdrawal";

export const QuickAddSheet = forwardRef<RbcBottomSheetRef, QuickAddSheetProps>(
  function QuickAddSheet(
    {
      requestId,
      requestedKind,
      requestedSavingsAction = "contribution",
      requestedGoalId = null,
      transactionToEdit = null,
      onVisibilityChange,
    },
    ref
  ) {
    const router = useRouter();
    const { showToast } = useRbcToast();
    const { preferences } = useUserPreferences();
    const revision = useFinancialDataRevision();
    const accentColor = useThemeColor("accent");
    const [kind, setKind] = useState<QuickAddKind>("expense");
    const [savingsAction, setSavingsAction] = useState<SavingsAction>("contribution");
    const [amountText, setAmountText] = useState("");
    const [categoryId, setCategoryId] = useState("");
    const [goalId, setGoalId] = useState("");
    const [occurredOn, setOccurredOn] = useState(getLocalDateString());
    const [note, setNote] = useState("");
    const [noteExpanded, setNoteExpanded] = useState(false);
    const [categories, setCategories] = useState<CategoryRecord[]>([]);
    const [goals, setGoals] = useState<SavingsGoalRecord[]>([]);
    const [loadingOptions, setLoadingOptions] = useState(false);
    const [optionsError, setOptionsError] = useState<string | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const submitLock = useRef(false);
    const previousEditId = useRef<string | null>(null);

    useEffect(() => {
      if (transactionToEdit) {
        previousEditId.current = transactionToEdit.id;
        setKind(
          transactionToEdit.kind === "income" || transactionToEdit.kind === "expense"
            ? transactionToEdit.kind
            : "savings"
        );
        setSavingsAction(transactionToEdit.kind === "withdrawal" ? "withdrawal" : "contribution");
        setAmountText(centavosToInputString(transactionToEdit.amountCentavos));
        setCategoryId(transactionToEdit.categoryId ?? "");
        setGoalId(transactionToEdit.goalId ?? "");
        setOccurredOn(transactionToEdit.occurredOn);
        setNote(transactionToEdit.note ?? "");
        setNoteExpanded(Boolean(transactionToEdit.note));
      } else {
        if (previousEditId.current) {
          setAmountText("");
          setCategoryId("");
          setGoalId("");
          setOccurredOn(getLocalDateString());
          setNote("");
          setNoteExpanded(false);
          previousEditId.current = null;
        }
        setKind(requestedKind);
        setSavingsAction(requestedSavingsAction);
      }
      setFormError(null);
    }, [requestId, requestedKind, requestedSavingsAction, transactionToEdit]);

    useEffect(() => {
      let active = true;
      setLoadingOptions(true);
      setOptionsError(null);
      void getFinancialDatabase()
        .then((db) => {
          if (!active) return;
          if (kind === "savings") {
            const availableGoals = transactionToEdit
              ? listSavingsGoals(db, true, true, true)
              : listActiveSavingsGoals(db);
            setGoals(availableGoals);
            const preferredGoalId = transactionToEdit?.goalId ?? requestedGoalId ?? "";
            const eligibleGoals = transactionToEdit
              ? availableGoals
              : getEligibleSavingsGoals(availableGoals, savingsAction);
            setGoalId(
              eligibleGoals.find((goal) => goal.id === goalId)?.id ??
                eligibleGoals.find((goal) => goal.id === preferredGoalId)?.id ??
                eligibleGoals[0]?.id ??
                ""
            );
          } else {
            const availableCategories = listCategories(db, kind, Boolean(transactionToEdit)).filter(
              (category) =>
                category.archivedAt === null || category.id === transactionToEdit?.categoryId
            );
            setCategories(availableCategories);
            const requestedCategoryId = transactionToEdit?.categoryId ?? "";
            setCategoryId(
              availableCategories.find((category) => category.id === requestedCategoryId)?.id ??
                availableCategories[0]?.id ??
                ""
            );
          }
        })
        .catch((error: unknown) => {
          if (!active) return;
          console.error("Unable to load transaction choices.", error);
          setOptionsError("Transaction choices could not be loaded. Your entries are still here.");
        })
        .finally(() => {
          if (active) setLoadingOptions(false);
        });
      return () => {
        active = false;
      };
    }, [
      kind,
      requestId,
      requestedGoalId,
      revision,
      savingsAction,
      goalId,
      transactionToEdit?.categoryId,
      transactionToEdit?.goalId,
    ]);

    const amountCentavos = parseAmountStringToCentavos(amountText);
    const selectedCategory = categories.find((category) => category.id === categoryId);
    const selectedGoal = goals.find((goal) => goal.id === goalId);
    const eligibleSavingsGoals = transactionToEdit
      ? goals
      : getEligibleSavingsGoals(goals, savingsAction);
    const categoryOptions: RbcSelectOption[] = categories.map((category) => ({
      id: category.id,
      label: category.archivedAt ? `${category.name} (archived)` : category.name,
      icon: category.icon,
      tone: category.tone,
    }));
    const goalOptions: RbcSelectOption[] = eligibleSavingsGoals.map((goal) => ({
      id: goal.id,
      label: goal.deletedAt ? `${goal.name} (deleted)` : goal.name,
      icon: "piggy-bank",
      tone: "purple",
      disabled: goal.deletedAt !== null,
    }));
    const options = kind === "savings" ? goalOptions : categoryOptions;
    const selectedOptionId =
      kind === "savings"
        ? (eligibleSavingsGoals.some((goal) => goal.id === selectedGoal?.id)
            ? (selectedGoal?.id ?? "")
            : "")
        : (selectedCategory?.id ?? "");
    const isAmountFormatValid = amountText === sanitizeAmountInput(amountText);
    const isValidAmount =
      isAmountFormatValid &&
      Number.isSafeInteger(amountCentavos) &&
      amountCentavos > 0 &&
      amountCentavos <= MAX_TRANSACTION_CENTAVOS;
    const isValidDate = isValidLocalDate(occurredOn);
    const canSubmit =
      isValidAmount &&
      isValidDate &&
      !saving &&
      !loadingOptions &&
      !optionsError &&
      (kind === "savings"
        ? Boolean(
            selectedGoal &&
              selectedGoal.deletedAt === null &&
              (transactionToEdit || eligibleSavingsGoals.some((goal) => goal.id === goalId))
          )
        : Boolean(selectedCategory));
    const showNoEligibleSavingsGoals =
      kind === "savings" &&
      !transactionToEdit &&
      !loadingOptions &&
      !optionsError &&
      eligibleSavingsGoals.length === 0;

    const handleKindChange = (nextKind: QuickAddKind) => {
      Keyboard.dismiss();
      setKind(nextKind);
      setFormError(null);
    };

    const handleSavingsActionChange = (action: SavingsAction) => {
      setSavingsAction(action);
      setFormError(null);
      if (transactionToEdit) return;
      const eligibleGoals = getEligibleSavingsGoals(goals, action);
      setGoalId((current) =>
        eligibleGoals.some((goal) => goal.id === current) ? current : (eligibleGoals[0]?.id ?? "")
      );
    };

    const handleAmountChange = (value: string) => {
      const cleaned = value.replace(/[^0-9.]/g, "");
      const decimalIndex = cleaned.indexOf(".");
      const wholePart = decimalIndex === -1 ? cleaned : cleaned.slice(0, decimalIndex);
      const decimalPart =
        decimalIndex === -1 ? "" : cleaned.slice(decimalIndex + 1).replace(/\./g, "");
      const exceedsSupportedPrecision =
        wholePart.replace(/^0+/, "").length > 9 || decimalPart.length > 2;
      setAmountText(exceedsSupportedPrecision ? cleaned : sanitizeAmountInput(value));
      setFormError(null);
    };

    const handleSave = async () => {
      if (submitLock.current || saving) return;
      Keyboard.dismiss();
      submitLock.current = true;
      setSaving(true);
      setFormError(null);

      try {
        assertValidAmount(amountCentavos);
        assertValidLocalDate(occurredOn);
        const transactionKind: Exclude<FinancialEntryKind, "opening"> =
          kind === "savings" ? savingsAction : kind;
        const draft = {
          kind: transactionKind,
          amountCentavos,
          occurredOn,
          note,
          categoryId: kind === "savings" ? null : categoryId,
          goalId: kind === "savings" ? goalId : null,
        };

        const db = await getFinancialDatabase();
        const summary = transactionToEdit
          ? updateFinancialTransaction(db, transactionToEdit.id, draft)
          : createFinancialTransaction(db, draft);

        const label =
          kind === "savings"
            ? savingsAction === "contribution"
              ? "Savings contribution saved"
              : "Savings withdrawal saved"
            : `${kind === "income" ? "Income" : "Expense"} saved`;
        const balanceNotice =
          summary.availableBalanceCentavos < 0
            ? preferences.hideBalances
              ? " Available balance is below zero."
              : ` Available balance is now ${formatCentavos(summary.availableBalanceCentavos)}.`
            : "";
        showToast({
          label,
          description: preferences.hideBalances
            ? `Saved to your local ledger.${balanceNotice}`
            : `${formatCentavos(amountCentavos)}${balanceNotice}`,
          variant: "success",
        });
        setAmountText("");
        setCategoryId("");
        setGoalId("");
        setOccurredOn(getLocalDateString());
        setNote("");
        setNoteExpanded(false);
        if (ref && typeof ref !== "function") {
          ref.current?.dismiss();
        }
      } catch (error) {
        console.error("Unable to save financial transaction.", error);
        setFormError(
          error instanceof Error
            ? error.message
            : "This transaction could not be saved. Your entries are still here."
        );
      } finally {
        submitLock.current = false;
        setSaving(false);
      }
    };

    const handleCreateGoalPress = async () => {
      if (ref && typeof ref !== "function") await ref.current?.dismiss();
      router.navigate("/(tabs)/savings");
    };

    return (
      <RbcBottomSheet
        ref={ref}
        title={transactionToEdit ? "Edit transaction" : "Add transaction"}
        description="Record income, spending, or a savings transfer on this device."
        detents={["auto", 0.92]}
        onVisibilityChange={onVisibilityChange}
        footer={
          showNoEligibleSavingsGoals
            ? undefined
            : (
                <RbcButton
                  label={
                    saving
                      ? "Saving..."
                      : transactionToEdit
                        ? "Save changes"
                        : kind === "savings"
                          ? savingsAction === "contribution"
                            ? "Save contribution"
                            : "Save withdrawal"
                          : `Save ${kind}`
                  }
                  variant="primary"
                  size="lg"
                  fullWidth
                  isDisabled={!canSubmit}
                  onPress={() => void handleSave()}
                />
              )
        }
      >
        <View className="gap-3">
          <RbcSegmentedControl
            value={kind}
            onValueChange={handleKindChange}
            options={[
              { value: "expense", label: "Expense" },
              { value: "income", label: "Income" },
              { value: "savings", label: "Savings" },
            ]}
          />

          {kind === "savings" ? (
            <RbcSegmentedControl
              value={savingsAction}
              onValueChange={handleSavingsActionChange}
              options={[
                { value: "contribution", label: "Add to goal" },
                { value: "withdrawal", label: "Withdraw" },
              ]}
            />
          ) : null}

          {showNoEligibleSavingsGoals ? (
            <View className="items-center gap-2 rounded-2xl border border-border bg-surface px-4 py-4">
              <PiggyBank size={26} color={accentColor} />
              <Typography.Paragraph type="body-xs" color="muted" align="center">
                {savingsAction === "contribution"
                  ? "Create a savings goal to start setting money aside."
                  : "No savings funds are available to withdraw. Add money to a goal first."}
              </Typography.Paragraph>
              <RbcButton
                label={savingsAction === "contribution" ? "Create a savings goal" : "View savings goals"}
                variant="secondary"
                size="sm"
                onPress={handleCreateGoalPress}
              />
            </View>
          ) : (
            <>
              <RbcTextField
                label="Amount"
                value={amountText}
                onChangeText={handleAmountChange}
                placeholder="0.00"
                keyboardType="decimal-pad"
                inputMode="decimal"
                prefix="₱"
                accessibilityLabel="Amount in Philippine pesos"
                description={
                  amountText.length === 0
                    ? "Enter a positive amount, up to two decimal places."
                    : undefined
                }
                error={
                  amountText.length === 0
                    ? undefined
                    : !isAmountFormatValid
                      ? "Use up to nine whole digits and two decimal places."
                      : !isValidAmount
                        ? "Enter an amount greater than zero."
                        : undefined
                }
              />

              <View className="gap-2">
                {options.length > 0 ? (
                  <View onTouchStart={Keyboard.dismiss}>
                    <RbcSelectField
                      label={kind === "savings" ? "Savings goal" : "Category"}
                      value={selectedOptionId}
                      options={options}
                      onValueChange={kind === "savings" ? setGoalId : setCategoryId}
                      accessibilityLabel={
                        kind === "savings"
                          ? "Savings goal selector"
                          : `${kind} category selector`
                      }
                    />
                  </View>
                ) : loadingOptions ? (
                  <Typography.Paragraph type="body-xs" color="muted">
                    Loading choices...
                  </Typography.Paragraph>
                ) : null}
              </View>

              <View onTouchStart={Keyboard.dismiss}>
                <RbcDateField
                  label="Date"
                  value={occurredOn}
                  onChange={setOccurredOn}
                  accessibilityLabel="Transaction date"
                />
              </View>
              {occurredOn.length > 0 && !isValidDate ? (
                <Typography.Paragraph type="body-xs" className="text-rbc-expense">
                  Enter a valid local calendar date in YYYY-MM-DD format.
                </Typography.Paragraph>
              ) : null}

              <View className="gap-2">
                <Pressable
                  onPress={() => setNoteExpanded((expanded) => !expanded)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    noteExpanded ? "Hide optional note field" : "Add optional note"
                  }
                  accessibilityState={{ expanded: noteExpanded }}
                  className="min-h-[44px] justify-center rounded-xl px-1 active:opacity-70"
                >
                  <Typography.Paragraph type="body-sm" color="muted">
                    {noteExpanded
                      ? "Hide optional note"
                      : note
                        ? "Edit note"
                        : "Add a note (optional)"}
                  </Typography.Paragraph>
                </Pressable>
                {noteExpanded ? (
                  <RbcTextField
                    label="Note"
                    value={note}
                    onChangeText={setNote}
                    placeholder="What was it for?"
                    maxLength={100}
                  />
                ) : null}
              </View>
            </>
          )}

          {optionsError || formError ? (
            <Typography.Paragraph type="body-xs" className="text-rbc-expense">
              {optionsError ?? formError}
            </Typography.Paragraph>
          ) : null}
          {kind === "savings" && selectedGoal?.deletedAt ? (
            <Typography.Paragraph type="body-xs" className="text-rbc-expense">
              This goal was deleted from the Savings view. Its linked history is preserved and cannot be edited.
            </Typography.Paragraph>
          ) : kind === "savings" && eligibleSavingsGoals.length > 0 && !selectedGoal ? (
            <Typography.Paragraph type="body-xs" color="muted">
              Choose a savings goal to enable saving.
            </Typography.Paragraph>
          ) : kind !== "savings" && !selectedCategory && !loadingOptions ? (
            <Typography.Paragraph type="body-xs" color="muted">
              Choose a category to enable saving.
            </Typography.Paragraph>
          ) : null}
        </View>
      </RbcBottomSheet>
    );
  }
);

function isValidLocalDate(value: string): boolean {
  try {
    assertValidLocalDate(value);
    return true;
  } catch {
    return false;
  }
}

function getEligibleSavingsGoals(
  goals: SavingsGoalRecord[],
  action: SavingsAction
): SavingsGoalRecord[] {
  return action === "withdrawal"
    ? goals.filter((goal) => goal.deletedAt === null && goal.balanceCentavos > 0)
    : goals.filter((goal) => goal.deletedAt === null);
}
