import { Typography } from "heroui-native";
import { forwardRef, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import {
  CategoryIcon,
  type RbcCategoryIconName,
  type RbcCategoryTone,
} from "@/components/financial/CategoryIcon";
import { RbcIconPicker } from "@/components/financial/RbcIconPicker";
import { RbcBottomSheet, type RbcBottomSheetRef } from "@/components/ui/RbcBottomSheet";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcTextField } from "@/components/ui/RbcTextField";
import { RbcSegmentedControl } from "@/components/ui/RbcSegmentedControl";
import { useRbcToast } from "@/components/ui/RbcToast";
import { getFinancialDatabase } from "@/core/database/client";
import {
  createFinancialCategory,
  updateFinancialCategory,
  type CategoryDraft,
  type CategoryRecord,
} from "@/core/financial/repository";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

const CATEGORY_TONES: readonly RbcCategoryTone[] = [
  "green",
  "orange",
  "blue",
  "pink",
  "gray",
  "purple",
];

export interface CategoryEditorSheetProps {
  requestId: number;
  kind: "income" | "expense";
  category: CategoryRecord | null;
  onSaved: () => void;
}

export const CategoryEditorSheet = forwardRef<RbcBottomSheetRef, CategoryEditorSheetProps>(
  function CategoryEditorSheet({ requestId, kind, category, onSaved }, ref) {
    const { showToast } = useRbcToast();
    const [name, setName] = useState("");
    const [icon, setIcon] = useState<RbcCategoryIconName>("wallet");
    const [tone, setTone] = useState<RbcCategoryTone>("purple");
  const [classification, setClassification] = useState<"needs" | "wants" | "other">("other");
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const submitLock = useRef(false);

    useEffect(() => {
      setName(category?.name ?? "");
      setIcon(category?.icon ?? (kind === "income" ? "wallet" : "utensils"));
      setTone(category?.tone ?? "purple");
      setClassification(category?.expenseClassification ?? "other");
      setError(null);
    }, [category, kind, requestId]);

    const canSave = name.trim().length > 0 && name.trim().length <= 40 && !saving;
    const handleSave = async () => {
      if (!canSave || submitLock.current) return;
      submitLock.current = true;
      setSaving(true);
      setError(null);
      try {
        const db = await getFinancialDatabase();
        const draft: CategoryDraft = {
          kind,
          name,
          icon,
          tone,
          expenseClassification: kind === "expense" ? classification : null,
        };
        if (category) updateFinancialCategory(db, category.id, draft);
        else createFinancialCategory(db, draft);
        showToast({
          label: category ? "Category updated" : "Category created",
          description: "Your category list is up to date.",
          variant: "success",
        });
        onSaved();
        if (ref && typeof ref !== "function") ref.current?.dismiss();
      } catch (saveError) {
        console.error("Unable to save financial category.", saveError);
        setError(
          saveError instanceof Error ? saveError.message : "This category could not be saved."
        );
      } finally {
        submitLock.current = false;
        setSaving(false);
      }
    };

    return (
      <RbcBottomSheet
        ref={ref}
        title={category ? "Edit category" : "Create category"}
        description={`Choose a name, icon and color for this ${kind} category.`}
        detents={["auto", 0.9]}
        footer={
          <RbcButton
            label={saving ? "Saving..." : category ? "Save changes" : "Create category"}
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
            label="Category name"
            value={name}
            onChangeText={setName}
            placeholder="For example, School supplies"
            maxLength={40}
            isRequired
          />
          {kind === "expense" ? (
            <RbcSegmentedControl
              value={classification}
              onValueChange={(value) =>
                setClassification(value as "needs" | "wants" | "other")
              }
              options={[
                { value: "needs", label: "Needs" },
                { value: "wants", label: "Wants" },
                { value: "other", label: "Other" },
              ]}
            />
          ) : null}
          <RbcIconPicker
            label="Category icon"
            value={icon}
            tone={tone}
            onValueChange={setIcon}
          />
          <Typography.Paragraph type="body-xs" color="muted">
            Color
          </Typography.Paragraph>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Category color"
            className="flex-row flex-wrap gap-2"
          >
            {CATEGORY_TONES.map((option) => (
              <Pressable
                key={option}
                onPress={() => setTone(option)}
                accessibilityRole="radio"
                accessibilityLabel={`${option} color`}
                accessibilityState={{ selected: tone === option }}
                className={`min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border ${
                  tone === option ? "border-accent bg-rbc-lavender" : "border-border bg-surface"
                }`}
              >
                <CategoryIcon icon={icon} tone={option} size="sm" />
              </Pressable>
            ))}
          </View>
          {error ? (
            <Typography.Paragraph type="body-xs" className="text-rbc-expense">
              {error}
            </Typography.Paragraph>
          ) : null}
          <Typography.Paragraph type="body-xs" color="muted">
            Categories used in saved transactions are kept in your history if archived.
          </Typography.Paragraph>
        </View>
      </RbcBottomSheet>
    );
  }
);
