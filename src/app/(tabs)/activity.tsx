import { useFocusEffect } from "expo-router";
import { Typography } from "heroui-native";
import { useCallback, useMemo, useRef, useState, type JSX } from "react";
import { ActivityIndicator, View } from "react-native";

import { EmptyTransactionsIllustration } from "@/components/animated/EmptyStateIllustrations";
import { TransactionRow } from "@/components/financial/TransactionRow";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcConfirmationDialog } from "@/components/ui/RbcConfirmationDialog";
import { RbcEmptyState } from "@/components/ui/RbcEmptyState";
import { RbcSectionHeader } from "@/components/ui/RbcSectionHeader";
import { RbcTextField } from "@/components/ui/RbcTextField";
import { RoyalScreenShell } from "@/components/RoyalScreenShell";
import { getFinancialDatabase } from "@/core/database/client";
import { useFinancialDataRevision } from "@/core/financial/events";
import {
  deleteFinancialTransaction,
  listFinancialTransactions,
  type FinancialTransaction,
} from "@/core/financial/repository";
import { useQuickAdd } from "@/state/QuickAddContext";
import { useRbcToast } from "@/components/ui/RbcToast";
import { RbcSegmentedControl } from "@/components/ui/RbcSegmentedControl";
import { RbcDateField } from "@/components/ui/RbcDateField";
import { RbcSelectField, type RbcSelectOption } from "@/components/ui/RbcSelectField";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { listCategories, type CategoryRecord } from "@/core/financial/repository";
import { TutorialTarget } from "@/components/tutorial/AppTutorial";

type ActivityFilter = "all" | "income" | "expense" | "savings";
type DateFilter = "all" | "today" | "week" | "month" | "custom";

export default function ActivityTab(): JSX.Element {
  const { preferences } = useUserPreferences();
  const { openQuickAdd } = useQuickAdd();
  const { showToast } = useRbcToast();
  const revision = useFinancialDataRevision();
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FinancialTransaction | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteLock = useRef(false);
  const [reloadToken, setReloadToken] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setLoadError(null);
      void getFinancialDatabase()
        .then((db) => ({
          rows: listFinancialTransactions(db),
          categories: [
            ...listCategories(db, "income", true),
            ...listCategories(db, "expense", true),
          ],
        }))
        .then((snapshot) => {
          if (active) {
            setTransactions(snapshot.rows);
            setCategories(snapshot.categories);
          }
        })
        .catch((error: unknown) => {
          console.error("Unable to load transaction activity.", error);
          if (active) setLoadError("Your saved activity could not be loaded.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [reloadToken, revision])
  );

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return transactions.filter((transaction) => {
      if (categoryId !== "all" && transaction.categoryId !== categoryId) return false;
      const inDateRange = matchesDateFilter(
        transaction.occurredOn,
        dateFilter,
        customStart,
        customEnd
      );
      if (!inDateRange) return false;
      if (filter === "income" && transaction.kind !== "income") return false;
      if (filter === "expense" && transaction.kind !== "expense") return false;
      if (
        filter === "savings" &&
        transaction.kind !== "contribution" &&
        transaction.kind !== "withdrawal"
      ) {
        return false;
      }
      if (!query) return true;
      return [
        transaction.categoryName,
        transaction.goalName,
        transaction.note,
        transaction.kind,
        getActivityTitle(transaction),
        transaction.occurredOn,
      ]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLocaleLowerCase().includes(query));
    });
  }, [categoryId, customEnd, customStart, dateFilter, filter, search, transactions]);

  const selectedTransaction = transactions.find((transaction) => transaction.id === selectedId);
  const sections = useMemo(() => groupByDate(filteredTransactions), [filteredTransactions]);

  const handleDelete = async () => {
    if (!deleteTarget || deleteLock.current) return;
    deleteLock.current = true;
    setDeleting(true);
    try {
      const db = await getFinancialDatabase();
      deleteFinancialTransaction(db, deleteTarget.id);
      setSelectedId(null);
      setDeleteTarget(null);
      showToast({
        label: "Transaction deleted",
        description: "Your financial summaries have been updated.",
        variant: "success",
      });
    } catch (error) {
      console.error("Unable to delete financial transaction.", error);
      showToast({
        label: "Transaction was not deleted",
        description:
          error instanceof Error ? error.message : "Try again without leaving this screen.",
        variant: "accent",
        duration: "persistent",
      });
    } finally {
      deleteLock.current = false;
      setDeleting(false);
    }
  };

  return (
    <RoyalScreenShell
      title="Activity"
      subtitle="Your saved income and spending"
      mainTabHeader
    >
      <View className="gap-3">
        <TutorialTarget targetId="activity-history">
          <RbcTextField
            label="Search transactions"
            value={search}
            onChangeText={setSearch}
            placeholder="Search category, note, or date"
            accessibilityLabel="Search transactions"
          />
        </TutorialTarget>
        <RbcSegmentedControl
          value={filter}
          onValueChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "income", label: "Income" },
            { value: "expense", label: "Expense" },
            { value: "savings", label: "Savings" },
          ]}
        />
        <RbcSelectField
          label="Date"
          value={dateFilter}
          onValueChange={(value) => setDateFilter(value as DateFilter)}
          options={[
            { id: "all", label: "All dates", icon: "wallet", tone: "purple" },
            { id: "today", label: "Today", icon: "wallet", tone: "purple" },
            { id: "week", label: "This week", icon: "wallet", tone: "purple" },
            { id: "month", label: "This month", icon: "wallet", tone: "purple" },
            { id: "custom", label: "Custom range", icon: "wallet", tone: "purple" },
          ]}
          searchable={false}
          accessibilityLabel="Activity date filter"
        />
        {dateFilter === "custom" ? (
          <View className="flex-row gap-2">
            <View className="flex-1">
              <RbcDateField
                label="Start date"
                value={customStart}
                onChange={setCustomStart}
                optional
              />
            </View>
            <View className="flex-1">
              <RbcDateField label="End date" value={customEnd} onChange={setCustomEnd} optional />
            </View>
          </View>
        ) : null}
        <RbcSelectField
          label="Category"
          value={categoryId}
          onValueChange={setCategoryId}
          options={[
            { id: "all", label: "All categories", icon: "wallet", tone: "purple" },
            ...categories.map((category): RbcSelectOption => ({
              id: category.id,
              label: category.archivedAt ? `${category.name} (archived)` : category.name,
              icon: category.icon,
              tone: category.tone,
            })),
          ]}
          accessibilityLabel="Activity category filter"
        />
        {filter !== "all" || dateFilter !== "all" || categoryId !== "all" || search.trim() ? (
          <RbcButton
            label="Clear filters"
            variant="ghost"
            size="sm"
            onPress={() => {
              setFilter("all");
              setDateFilter("all");
              setCategoryId("all");
              setCustomStart("");
              setCustomEnd("");
              setSearch("");
            }}
          />
        ) : null}
      </View>

      {loading && transactions.length === 0 ? (
        <View className="items-center py-10">
          <ActivityIndicator />
        </View>
      ) : loadError ? (
        <RbcEmptyState
          title="Activity is unavailable"
          description={loadError}
          actionLabel="Try again"
          onActionPress={() => setReloadToken((token) => token + 1)}
        />
      ) : filteredTransactions.length === 0 ? (
        transactions.length === 0 ? (
          <RbcEmptyState
            illustration={
              <EmptyTransactionsIllustration size={104} autoPlay={false} loop={false} />
            }
            title="No transactions yet"
            description="Saved income, expenses, and savings transfers will appear here."
            actionLabel="Add a transaction"
            onActionPress={() => openQuickAdd("expense")}
          />
        ) : (
          <RbcEmptyState
            title="No matching transactions"
            description="Try another search or choose a different transaction filter."
          />
        )
      ) : (
        <View className="gap-5">
          {sections.map(([date, rows]) => (
            <View key={date} className="gap-2">
              <RbcSectionHeader title={formatGroupDate(date)} />
              {rows.map((transaction) => (
                <View key={transaction.id} className="gap-2">
                  <TransactionRow
                    title={getActivityTitle(transaction)}
                    subtitle={getTransactionSubtitle(transaction)}
                    amountCentavos={transaction.amountCentavos}
                    kind={transaction.kind}
                    icon={transaction.categoryIcon ?? "wallet"}
                    tone={transaction.categoryTone ?? "purple"}
                    hideAmounts={preferences.hideBalances}
                    onPress={() =>
                      setSelectedId((current) =>
                        current === transaction.id ? null : transaction.id
                      )
                    }
                  />
                  {selectedTransaction?.id === transaction.id ? (
                    <TransactionDetails
                      transaction={selectedTransaction}
                      onEdit={() => {
                        const kind =
                          selectedTransaction.kind === "income" ||
                          selectedTransaction.kind === "expense"
                            ? selectedTransaction.kind
                            : "savings";
                        openQuickAdd(kind, selectedTransaction);
                      }}
                      onDelete={() => {
                        setDeleteTarget(selectedTransaction);
                        setDeleteDialogOpen(true);
                      }}
                    />
                  ) : null}
                </View>
              ))}
            </View>
          ))}
        </View>
      )}

      <RbcConfirmationDialog
        isOpen={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete this transaction?"
        description="This record will be removed from your local ledger and all affected summaries will be recalculated."
        confirmLabel={deleting ? "Deleting..." : "Delete"}
        destructive
        onConfirm={() => void handleDelete()}
      />
    </RoyalScreenShell>
  );
}

function TransactionDetails({
  transaction,
  onEdit,
  onDelete,
}: {
  transaction: FinancialTransaction;
  onEdit: () => void;
  onDelete: () => void;
}): JSX.Element {
  const title =
    transaction.kind === "opening"
      ? "Starting balance"
      : transaction.kind === "income"
        ? "Income"
        : transaction.kind === "expense"
          ? "Expense"
          : transaction.kind === "contribution"
            ? "Savings contribution"
            : "Savings withdrawal";

  return (
    <RbcCard variant="surface" className="gap-3">
      <View className="gap-1">
        <Typography.Paragraph type="body-sm">{title}</Typography.Paragraph>
        <Typography.Paragraph type="body-xs" color="muted">
          {transaction.occurredOn}
          {transaction.note ? ` · ${transaction.note}` : ""}
        </Typography.Paragraph>
      </View>
      {transaction.kind === "opening" ? (
        <Typography.Paragraph type="body-xs" color="muted">
          This one-time starting amount is part of your available balance, not period income.
        </Typography.Paragraph>
      ) : (
        <View className="flex-row gap-2">
          <RbcButton
            label="Edit"
            variant="secondary"
            size="sm"
            className="flex-1"
            onPress={onEdit}
          />
          <RbcButton
            label="Delete"
            variant="danger"
            size="sm"
            className="flex-1"
            onPress={onDelete}
          />
        </View>
      )}
    </RbcCard>
  );
}

function groupByDate(transactions: FinancialTransaction[]): [string, FinancialTransaction[]][] {
  const grouped = new Map<string, FinancialTransaction[]>();
  for (const transaction of transactions) {
    const group = grouped.get(transaction.occurredOn) ?? [];
    group.push(transaction);
    grouped.set(transaction.occurredOn, group);
  }
  return [...grouped.entries()];
}

function formatGroupDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const today = new Date();
  if (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  ) {
    return "Today";
  }

  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return "Yesterday";
  }

  return date.toLocaleDateString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function getTransactionSubtitle(transaction: FinancialTransaction): string {
  if (transaction.kind === "opening") return "Starting balance";
  if (transaction.goalName) {
    return `${transaction.goalName} · ${transaction.occurredOn}${transaction.note ? ` · ${transaction.note}` : ""}`;
  }
  if (transaction.note) return `${transaction.note} · ${transaction.occurredOn}`;
  return transaction.occurredOn;
}

function getActivityTitle(transaction: FinancialTransaction): string {
  if (transaction.kind === "contribution") {
    return `Savings contribution · ${transaction.goalName ?? "Goal"}`;
  }
  if (transaction.kind === "withdrawal") {
    return `Savings withdrawal · ${transaction.goalName ?? "Goal"}`;
  }
  return transaction.categoryName ?? "Starting balance";
}

function matchesDateFilter(
  occurredOn: string,
  filter: DateFilter,
  customStart: string,
  customEnd: string
): boolean {
  if (filter === "all") return true;
  const today = new Date();
  const todayString = localDateString(today);
  if (filter === "today") return occurredOn === todayString;
  if (filter === "month") {
    return occurredOn.slice(0, 7) === todayString.slice(0, 7);
  }
  if (filter === "week") {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const day = start.getDay();
    start.setDate(start.getDate() - (day === 0 ? 6 : day - 1));
    return occurredOn >= localDateString(start) && occurredOn <= todayString;
  }
  if (filter === "custom") {
    if (customStart && occurredOn < customStart) return false;
    if (customEnd && occurredOn > customEnd) return false;
    return !customStart && !customEnd ? true : true;
  }
  return true;
}

function localDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
