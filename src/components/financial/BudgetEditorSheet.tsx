import { Typography } from "heroui-native";
import { forwardRef, useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { RbcTextField } from "@/components/ui/RbcTextField";
import { RbcSelectField, type RbcSelectOption } from "@/components/ui/RbcSelectField";
import { RbcBottomSheet, type RbcBottomSheetRef } from "@/components/ui/RbcBottomSheet";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcSegmentedControl } from "@/components/ui/RbcSegmentedControl";
import { useRbcToast } from "@/components/ui/RbcToast";
import { getFinancialDatabase } from "@/core/database/client";
import {
  listCategories,
  saveBudgetDefinition,
  type BudgetDefinition,
  type CategoryRecord,
} from "@/core/financial/repository";
import type { BudgetPeriod } from "@/storage/userPreferences";
import { MAX_TRANSACTION_CENTAVOS } from "@/core/financial/ledger";
import { centavosToInputString, parseAmountStringToCentavos } from "@/utils/currency";

interface BudgetEditorSheetProps {
  requestId: number;
  period: BudgetPeriod;
  budget: BudgetDefinition | null;
  onSaved: () => void;
  onRemove?: () => void;
}

type BudgetScope = "overall" | "category";

export const BudgetEditorSheet = forwardRef<RbcBottomSheetRef, BudgetEditorSheetProps>(
  function BudgetEditorSheet({ requestId, period, budget, onSaved, onRemove }, ref) {
    const { showToast } = useRbcToast();
    const [scope, setScope] = useState<BudgetScope>("overall");
    const [categoryId, setCategoryId] = useState("");
    const [categories, setCategories] = useState<CategoryRecord[]>([]);
    const [amountText, setAmountText] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const submitLock = useRef(false);

    useEffect(() => {
      setScope(budget?.categoryId ? "category" : "overall");
      setCategoryId(budget?.categoryId ?? "");
      setAmountText(budget ? centavosToInputString(budget.limitCentavos) : "");
      setError(null);
      setLoading(true);
      void getFinancialDatabase()
        .then((db) => setCategories(listCategories(db, "expense")))
        .catch((loadError: unknown) => {
          console.error("Unable to load budget categories.", loadError);
          setError("Expense categories could not be loaded.");
        })
        .finally(() => {
          setLoading(false);
        });
    }, [requestId, budget]);

    const categoryOptions: RbcSelectOption[] = categories.map((category) => ({
      id: category.id,
      label: category.name,
      icon: category.icon,
      tone: category.tone,
      disabled: Boolean(budget),
    }));
    const amountCentavos = parseAmountStringToCentavos(amountText);
    const canSave =
      amountCentavos > 0 &&
      amountCentavos <= MAX_TRANSACTION_CENTAVOS &&
      !loading &&
      !(scope === "category" && !categoryId) &&
      !saving;

    const handleSave = async () => {
      if (!canSave || submitLock.current) return;
      submitLock.current = true;
      setSaving(true);
      setError(null);
      try {
        const db = await getFinancialDatabase();
        saveBudgetDefinition(
          db,
          {
            period,
            categoryId: scope === "category" ? categoryId : null,
            limitCentavos: amountCentavos,
          },
          budget?.id
        );
        showToast({ label: "Budget saved", description: "Spending summaries are up to date.", variant: "success" });
        onSaved();
        if (ref && typeof ref !== "function") ref.current?.dismiss();
      } catch (saveError) {
        console.error("Unable to save budget.", saveError);
        setError(saveError instanceof Error ? saveError.message : "This budget could not be saved.");
      } finally {
        submitLock.current = false;
        setSaving(false);
      }
    };

    return (
      <RbcBottomSheet
        ref={ref}
        title={budget ? "Edit budget" : "Create budget"}
        description="A spending limit is a plan, not a transaction."
        detents={["auto", 0.9]}
        footer={
          <View className="gap-2">
            {budget && onRemove ? (
              <RbcButton label="Remove budget" variant="danger" fullWidth onPress={onRemove} />
            ) : null}
            <RbcButton
              label={saving ? "Saving..." : budget ? "Save changes" : "Create budget"}
              variant="primary"
              size="lg"
              fullWidth
              isDisabled={!canSave}
              onPress={() => void handleSave()}
            />
          </View>
        }
      >
        <View className="gap-3">
          <Typography.Paragraph type="body-xs" color="muted">
            {period.charAt(0).toUpperCase() + period.slice(1)} spending limit
          </Typography.Paragraph>
          <RbcSegmentedControl
            value={scope}
            onValueChange={setScope}
            options={[
              { value: "overall", label: "Overall", disabled: Boolean(budget) && scope !== "overall" },
              { value: "category", label: "By category", disabled: Boolean(budget) && scope !== "category" },
            ]}
          />
          {scope === "category" ? (
            <RbcSelectField
              label="Budget category"
              value={categoryId}
              options={categoryOptions}
              onValueChange={setCategoryId}
              accessibilityLabel="Budget expense category"
            />
          ) : null}
          <RbcTextField
            label="Spending limit"
            value={amountText}
            onChangeText={setAmountText}
            placeholder="0.00"
            keyboardType="decimal-pad"
            isRequired
            description={`Maximum ${MAX_TRANSACTION_CENTAVOS.toLocaleString()} centavos`}
            error={amountCentavos > MAX_TRANSACTION_CENTAVOS ? "Amount exceeds the supported limit." : amountText.length > 0 && amountCentavos <= 0 ? "Enter an amount greater than zero." : undefined}
          />
          {scope === "category" && !categoryId ? (
            <Typography.Paragraph type="body-xs" className="text-rbc-expense">
              Choose a category to enable Save.
            </Typography.Paragraph>
          ) : amountText.length === 0 ? (
            <Typography.Paragraph type="body-xs" className="text-rbc-expense">
              Enter a spending limit to enable Save.
            </Typography.Paragraph>
          ) : null}
          {error ? (
            <Typography.Paragraph type="body-xs" className="text-rbc-expense">
              {error}
            </Typography.Paragraph>
          ) : null}
        </View>
      </RbcBottomSheet>
    );
  }
);
