import { useFocusEffect, useRouter } from "expo-router";
import { Typography, useThemeColor } from "heroui-native";
import { Archive, Pencil, RotateCcw } from "lucide-react-native";
import { useCallback, useRef, useState, type JSX } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { CategoryEditorSheet } from "@/components/financial/CategoryEditorSheet";
import { CategoryIcon } from "@/components/financial/CategoryIcon";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcConfirmationDialog } from "@/components/ui/RbcConfirmationDialog";
import { RbcEmptyState } from "@/components/ui/RbcEmptyState";
import { RbcSegmentedControl } from "@/components/ui/RbcSegmentedControl";
import { useRbcToast } from "@/components/ui/RbcToast";
import { RoyalScreenShell } from "@/components/RoyalScreenShell";
import type { RbcBottomSheetRef } from "@/components/ui/RbcBottomSheet";
import { getFinancialDatabase } from "@/core/database/client";
import { useFinancialDataRevision } from "@/core/financial/events";
import {
  archiveFinancialCategory,
  listCategories,
  restoreFinancialCategory,
  type CategoryRecord,
} from "@/core/financial/repository";

type CategoryKindFilter = "expense" | "income";
type CategoryStateFilter = "active" | "archived";

export default function CategoriesScreen(): JSX.Element {
  const router = useRouter();
  const foregroundColor = useThemeColor("foreground");
  const { showToast } = useRbcToast();
  const revision = useFinancialDataRevision();
  const editorRef = useRef<RbcBottomSheetRef>(null);
  const [kind, setKind] = useState<CategoryKindFilter>("expense");
  const [stateFilter, setStateFilter] = useState<CategoryStateFilter>("active");
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [editingCategory, setEditingCategory] = useState<CategoryRecord | null>(null);
  const [editingKind, setEditingKind] = useState<CategoryKindFilter>("expense");
  const [requestId, setRequestId] = useState(0);
  const [archiveTarget, setArchiveTarget] = useState<CategoryRecord | null>(null);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setLoadError(null);
      void getFinancialDatabase()
        .then((db) => [
          ...listCategories(db, "expense", true),
          ...listCategories(db, "income", true),
        ])
        .then((rows) => {
          if (active) setCategories(rows);
        })
        .catch((error: unknown) => {
          console.error("Unable to load financial categories.", error);
          if (active) setLoadError("Your categories could not be loaded.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [revision, reloadToken])
  );

  const visibleCategories = categories.filter(
    (category) =>
      category.kind === kind &&
      (stateFilter === "archived" ? category.archivedAt !== null : category.archivedAt === null)
  );

  const openEditor = (category: CategoryRecord | null) => {
    setEditingCategory(category);
    setEditingKind(category?.kind ?? kind);
    setRequestId((value) => value + 1);
    requestAnimationFrame(() => editorRef.current?.present());
  };

  const handleArchive = async () => {
    if (!archiveTarget || saving) return;
    setSaving(true);
    try {
      const db = await getFinancialDatabase();
      archiveFinancialCategory(db, archiveTarget.id);
      showToast({
        label: "Category archived",
        description: "Saved transactions keep their category history.",
        variant: "success",
      });
      setArchiveTarget(null);
    } catch (error) {
      console.error("Unable to archive financial category.", error);
      showToast({
        label: "Category was not archived",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "accent",
        duration: "persistent",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (category: CategoryRecord) => {
    if (saving) return;
    setSaving(true);
    try {
      const db = await getFinancialDatabase();
      restoreFinancialCategory(db, category.id);
      showToast({
        label: "Category restored",
        description: "It is available for new transactions again.",
        variant: "success",
      });
    } catch (error) {
      console.error("Unable to restore financial category.", error);
      showToast({
        label: "Category was not restored",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "accent",
        duration: "persistent",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <RoyalScreenShell
        title="Categories"
        subtitle="Organize income and spending"
        onBackPress={() => router.back()}
      >
        <View className="gap-3">
          <RbcSegmentedControl
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "expense", label: "Expenses" },
              { value: "income", label: "Income" },
            ]}
          />
          <RbcSegmentedControl
            value={stateFilter}
            onValueChange={setStateFilter}
            variant="secondary"
            options={[
              { value: "active", label: "Active" },
              { value: "archived", label: "Archived" },
            ]}
          />
          {stateFilter === "active" ? (
            <RbcButton
              label={`Add ${kind === "income" ? "income" : "expense"} category`}
              onPress={() => openEditor(null)}
              fullWidth
            />
          ) : null}
          <Typography.Paragraph type="body-xs" color="muted">
            Categories used by saved transactions are kept in history. They cannot be deleted.
          </Typography.Paragraph>
        </View>

        {loading && categories.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator />
          </View>
        ) : loadError ? (
          <RbcEmptyState
            title="Categories are unavailable"
            description={loadError}
            actionLabel="Try again"
            onActionPress={() => setReloadToken((token) => token + 1)}
          />
        ) : visibleCategories.length === 0 ? (
          <RbcEmptyState
            title={stateFilter === "archived" ? "No archived categories" : "No categories yet"}
            description={
              stateFilter === "archived"
                ? "Categories you archive will remain available to restore here."
                : "Create a category to organize future transactions."
            }
          />
        ) : (
          <View className="gap-2">
            {visibleCategories.map((category) => (
              <RbcCard key={category.id} variant="surface" className="flex-row items-center gap-3">
                <CategoryIcon icon={category.icon} tone={category.tone} size="md" />
                <View className="flex-1 gap-1">
                  <Typography.Paragraph type="body-sm">{category.name}</Typography.Paragraph>
                  <Typography.Paragraph type="body-xs" color="muted">
                    {category.kind === "income" ? "Income category" : "Expense category"}
                  </Typography.Paragraph>
                </View>
                {stateFilter === "archived" ? (
                  <View className="flex-row items-center gap-1">
                    <CategoryAction
                      label={`Edit archived ${category.name}`}
                      onPress={() => openEditor(category)}
                      icon={<Pencil size={17} color={foregroundColor} />}
                    />
                    <RbcButton
                      label="Restore"
                      size="sm"
                      variant="secondary"
                      leftIcon={<RotateCcw size={15} />}
                      isDisabled={saving}
                      onPress={() => void handleRestore(category)}
                    />
                  </View>
                ) : (
                  <View className="flex-row items-center gap-1">
                    <CategoryAction
                      label={`Edit ${category.name}`}
                      onPress={() => openEditor(category)}
                      icon={<Pencil size={17} color={foregroundColor} />}
                    />
                    <CategoryAction
                      label={`Archive ${category.name}`}
                      onPress={() => {
                        setArchiveTarget(category);
                        setArchiveDialogOpen(true);
                      }}
                      icon={<Archive size={17} color={foregroundColor} />}
                    />
                  </View>
                )}
              </RbcCard>
            ))}
          </View>
        )}
      </RoyalScreenShell>

      <CategoryEditorSheet
        ref={editorRef}
        requestId={requestId}
        kind={editingKind}
        category={editingCategory}
        onSaved={() => {
          setEditingCategory(null);
        }}
      />
      <RbcConfirmationDialog
        isOpen={archiveDialogOpen}
        onOpenChange={setArchiveDialogOpen}
        title="Archive this category?"
        description="It will be hidden from new transaction forms. Existing transactions and category history will remain unchanged."
        confirmLabel="Archive"
        destructive
        onConfirm={() => void handleArchive()}
      />
    </>
  );
}

function CategoryAction({
  label,
  onPress,
  icon,
}: {
  label: string;
  onPress: () => void;
  icon: JSX.Element;
}): JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-surface"
    >
      {icon}
    </Pressable>
  );
}
