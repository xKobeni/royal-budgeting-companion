import { Typography } from "heroui-native";
import { forwardRef, useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { RbcIconPicker } from "@/components/financial/RbcIconPicker";
import { RbcDateField } from "@/components/ui/RbcDateField";
import { RbcBottomSheet, type RbcBottomSheetRef } from "@/components/ui/RbcBottomSheet";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcTextField } from "@/components/ui/RbcTextField";
import { useRbcToast } from "@/components/ui/RbcToast";
import { getFinancialDatabase } from "@/core/database/client";
import {
  createSavingsGoal,
  updateSavingsGoal,
  type SavingsGoalDraft,
  type SavingsGoalRecord,
} from "@/core/financial/repository";
import { assertValidLocalDate, MAX_TRANSACTION_CENTAVOS } from "@/core/financial/ledger";
import { centavosToInputString, parseAmountStringToCentavos } from "@/utils/currency";
import { resolveRbcCategoryIcon, type RbcCategoryIconName } from "@/utils/categoryIcons";

interface SavingsGoalEditorSheetProps {
  requestId: number;
  goal: SavingsGoalRecord | null;
  onSaved: () => void;
}

export const SavingsGoalEditorSheet = forwardRef<
  RbcBottomSheetRef,
  SavingsGoalEditorSheetProps
>(function SavingsGoalEditorSheet({ requestId, goal, onSaved }, ref) {
  const { showToast } = useRbcToast();
  const [name, setName] = useState("");
  const [amountText, setAmountText] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [icon, setIcon] = useState<RbcCategoryIconName>("piggy-bank");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    setName(goal?.name ?? "");
    setAmountText(goal ? centavosToInputString(goal.targetCentavos) : "");
    setTargetDate(goal?.targetDate ?? "");
    setIcon(resolveRbcCategoryIcon(goal?.icon ?? "piggy-bank"));
    setError(null);
  }, [requestId, goal]);

  const amountCentavos = parseAmountStringToCentavos(amountText);
  const validTargetDate = !targetDate.trim() || isValidLocalDate(targetDate.trim());
  const canSave =
    name.trim().length > 0 &&
    name.trim().length <= 50 &&
    amountCentavos > 0 &&
    amountCentavos <= MAX_TRANSACTION_CENTAVOS &&
    validTargetDate &&
    !saving;

  const handleSave = async () => {
    if (!canSave || submitLock.current) return;
    submitLock.current = true;
    setSaving(true);
    setError(null);
    try {
      const db = await getFinancialDatabase();
      const draft: SavingsGoalDraft = {
        name,
        targetCentavos: amountCentavos,
        targetDate: targetDate.trim() || null,
        icon,
      };
      if (goal) updateSavingsGoal(db, goal.id, draft);
      else createSavingsGoal(db, draft);
      showToast({
        label: goal ? "Savings goal updated" : "Savings goal created",
        description: "Your savings overview is up to date.",
        variant: "success",
      });
      onSaved();
      if (ref && typeof ref !== "function") ref.current?.dismiss();
    } catch (saveError) {
      console.error("Unable to save savings goal.", saveError);
      setError(saveError instanceof Error ? saveError.message : "This savings goal could not be saved.");
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };

  return (
    <RbcBottomSheet
      ref={ref}
      title={goal ? "Edit savings goal" : "Create savings goal"}
      description="Track money set aside without counting it as an expense."
      detents={["auto", 0.92]}
      footer={
        <RbcButton
          label={saving ? "Saving..." : goal ? "Save changes" : "Create goal"}
          variant="primary"
          size="lg"
          fullWidth
          isDisabled={!canSave}
          onPress={() => void handleSave()}
        />
      }
    >
      <View className="gap-3">
        <RbcTextField
          label="Goal name"
          value={name}
          onChangeText={setName}
          placeholder="For example, school books"
          maxLength={50}
          isRequired
        />
        <RbcDateField
          label="Target date"
          value={targetDate}
          onChange={setTargetDate}
          optional
          accessibilityLabel="Savings target date"
        />
        {!validTargetDate ? (
          <Typography.Paragraph type="body-xs" className="text-rbc-expense">
            Enter a valid date in YYYY-MM-DD format.
          </Typography.Paragraph>
        ) : null}
        <RbcIconPicker
          label="Savings goal icon"
          value={icon}
          tone="purple"
          onValueChange={setIcon}
        />
        <RbcTextField
          label="Target amount"
          value={amountText}
          onChangeText={setAmountText}
          placeholder="0.00"
          keyboardType="decimal-pad"
          isRequired
          error={
            amountText.length > 0 && amountCentavos <= 0
              ? "Enter an amount greater than zero."
              : amountCentavos > MAX_TRANSACTION_CENTAVOS
                ? "Amount exceeds the supported limit."
                : undefined
          }
        />
        {error ? (
          <Typography.Paragraph type="body-xs" className="text-rbc-expense">
            {error}
          </Typography.Paragraph>
        ) : null}
      </View>
    </RbcBottomSheet>
  );
});

function isValidLocalDate(value: string): boolean {
  try {
    assertValidLocalDate(value);
    return true;
  } catch {
    return false;
  }
}

