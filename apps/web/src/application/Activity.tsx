import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Receipt } from "lucide-react-native";
import type { FinancialTransaction } from "../../../../packages/shared/src/contracts.ts";
import type { FinancialCore } from "../../../../packages/shared/src/financialCore.ts";
import { getLocalDateString } from "../../../../packages/shared/src/ledger.ts";
import { getDateRange } from "../../../../packages/shared/src/periods.ts";
import { useApplication } from "./Application";
import {
  RbcButton,
  RbcCard,
  RbcDialog,
  RbcEmptyState,
  RbcSectionHeader,
  RbcSegmentedControl,
  RbcTextField,
} from "./components";
import {
  FinancialReadState,
  TransactionListRow,
  transactionLabels,
  transactionTitle,
  useFinancialView,
} from "./FinancialViews";
import { useQuickAdd } from "./TransactionSheet";

const types = [
  { value: "all", label: "All" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
  { value: "savings", label: "Savings" },
] as const;
const dateFilters = [
  ["all", "All dates"],
  ["today", "Today"],
  ["week", "This week"],
  ["month", "This month"],
  ["custom", "Custom range"],
] as const;

function readActivity(core: FinancialCore) {
  return {
    rows: core.listFinancialTransactions(),
    categories: [...core.listCategories("income", true), ...core.listCategories("expense", true)],
  };
}

export function Activity() {
  const { snapshot } = useApplication();
  const { data, error } = useFinancialView(readActivity);
  const quickAdd = useQuickAdd();
  const params = useLocalSearchParams<{ transaction?: string }>();
  const [selected, setSelected] = useState(params.transaction ?? "");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<(typeof types)[number]["value"]>("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [category, setCategory] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<FinancialTransaction | null>(null);
  const [status, setStatus] = useState("");
  const linkedRow = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!params.transaction) return;
    setSelected(params.transaction);
    linkedRow.current?.scrollIntoView({ block: "center" });
    linkedRow.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [params.transaction]);

  if (!data || !snapshot)
    return <FinancialReadState error={error} title="Activity is unavailable" />;

  const today = getLocalDateString();
  const weekStart = getDateRange("weekly").startDate;
  const month = getDateRange("monthly");
  const query = search.trim().toLocaleLowerCase();
  const categoryId = data.categories.some((item) => item.id === category) ? category : "";
  const invalidRange = dateFilter === "custom" && !!start && !!end && end < start;
  const filtered = data.rows.filter((row) => {
    if (categoryId && row.categoryId !== categoryId) return false;
    if (kind === "savings") {
      if (row.kind !== "contribution" && row.kind !== "withdrawal") return false;
    } else if (kind !== "all" && row.kind !== kind) return false;
    const date = row.occurredOn;
    if (dateFilter === "today" && date !== today) return false;
    if (dateFilter === "week" && (date < weekStart || date > today)) return false;
    if (dateFilter === "month" && (date < month.startDate || date >= month.endDateExclusive))
      return false;
    if (dateFilter === "custom" && ((start && date < start) || (end && date > end))) return false;
    return (
      !query ||
      [transactionTitle(row), row.categoryName, row.goalName, row.note, row.kind, date].some(
        (value) => value?.toLocaleLowerCase().includes(query)
      )
    );
  });
  const groups = new Map<string, FinancialTransaction[]>();
  for (const row of filtered) {
    const group = groups.get(row.occurredOn);
    if (group) group.push(row);
    else groups.set(row.occurredOn, [row]);
  }

  return (
    <div className="rbc-activity">
      <div className="rbc-financial-stack rbc-activity-filters">
        <RbcTextField
          label="Search transactions"
          type="search"
          value={search}
          placeholder="Search category, note, or date"
          onChange={(event) => setSearch(event.target.value)}
        />
        <RbcSegmentedControl label="Type" options={types} value={kind} onChange={setKind} />
        <label className="rbc-field">
          Date
          <select
            aria-label="Activity date filter"
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value)}
          >
            {dateFilters.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {dateFilter === "custom" && (
          <div className="rbc-financial-pair">
            <RbcTextField
              label="Start date"
              type="date"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
            <RbcTextField
              label="End date"
              type="date"
              value={end}
              error={invalidRange ? "Choose an end date on or after the start date." : undefined}
              onChange={(event) => setEnd(event.target.value)}
            />
          </div>
        )}
        <label className="rbc-field">
          Category
          <select
            aria-label="Activity category filter"
            value={categoryId}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">All categories</option>
            {data.categories.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
                {item.archivedAt ? " (archived)" : ""}
              </option>
            ))}
          </select>
        </label>
        {(query || kind !== "all" || dateFilter !== "all" || categoryId) && (
          <RbcButton
            label="Clear filters"
            size="sm"
            variant="ghost"
            onPress={() => {
              setSearch("");
              setKind("all");
              setDateFilter("all");
              setCategory("");
              setStart("");
              setEnd("");
            }}
          />
        )}
      </div>
      {data.rows.length === 0 ? (
        <RbcEmptyState
          title="No transactions yet"
          icon={<Receipt color="currentColor" />}
          description="Saved income, expenses, and savings transfers will appear here."
          actionLabel="Add a transaction"
          onAction={() => quickAdd({ kind: "expense" })}
        />
      ) : groups.size === 0 && !invalidRange ? (
        <RbcEmptyState
          title="No matching transactions"
          description="Try another search or choose a different filter."
        />
      ) : (
        [...groups].map(([date, rows]) => (
          <section key={date} className="rbc-financial-stack">
            <RbcSectionHeader
              title={
                date === today
                  ? "Today"
                  : new Date(`${date}T00:00:00`).toLocaleDateString("en-PH", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })
              }
            />
            {rows.map((row) => (
              <div
                key={row.id}
                className="rbc-financial-stack"
                ref={row.id === params.transaction ? linkedRow : undefined}
              >
                <TransactionListRow
                  row={row}
                  hidden={snapshot.preferences.hideBalances}
                  expanded={row.id === selected}
                  onClick={() => setSelected(selected === row.id ? "" : row.id)}
                />
                {selected === row.id && (
                  <RbcCard className="rbc-financial-stack" aria-label="Transaction details">
                    <strong>{transactionLabels[row.kind]}</strong>
                    <p>
                      {row.occurredOn}
                      {row.note ? ` · ${row.note}` : ""}
                    </p>
                    {row.kind === "opening" ? (
                      <p>This one-time amount is included in your available balance.</p>
                    ) : (
                      <div className="rbc-financial-pair">
                        <RbcButton
                          label="Edit"
                          size="sm"
                          variant="secondary"
                          onPress={() =>
                            quickAdd({
                              original: {
                                ...row,
                                kind: row.kind as Exclude<typeof row.kind, "opening">,
                              },
                            })
                          }
                        />
                        <RbcButton
                          label="Delete"
                          size="sm"
                          variant="danger"
                          onPress={() => {
                            setStatus("");
                            setDeleteTarget(row);
                          }}
                        />
                      </div>
                    )}
                  </RbcCard>
                )}
              </div>
            ))}
          </section>
        ))
      )}
      <span role="status" className="rbc-financial-status">
        {status}
      </span>
      {deleteTarget && (
        <DeleteTransaction
          original={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => {
            setDeleteTarget(null);
            setSelected("");
            setStatus("Transaction deleted.");
          }}
        />
      )}
    </div>
  );
}

function DeleteTransaction({
  original,
  onClose,
  onDeleted,
}: {
  original: FinancialTransaction;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { commitTransaction } = useApplication();
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const locked = useRef(false);
  const confirm = async () => {
    if (locked.current) return;
    locked.current = true;
    setDeleting(true);
    setError("");
    try {
      await commitTransaction({ original });
      onDeleted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not delete this transaction.");
    } finally {
      locked.current = false;
      setDeleting(false);
    }
  };
  return (
    <RbcDialog
      open
      title="Delete this transaction?"
      description="This removes the record from your local ledger and updates affected summaries."
      onClose={onClose}
      closeDisabled={deleting}
      footer={(dismiss) => (
        <div className="rbc-financial-pair">
          <RbcButton label="Cancel" variant="secondary" disabled={deleting} onPress={dismiss} />
          <RbcButton
            label={deleting ? "Deleting…" : "Delete"}
            variant="danger"
            disabled={deleting}
            onPress={() => void confirm()}
          />
        </div>
      )}
    >
      <p>
        {transactionTitle(original)} · {original.occurredOn}
      </p>
      {error && (
        <p role="alert" className="rbc-form-error">
          {error}
        </p>
      )}
    </RbcDialog>
  );
}
