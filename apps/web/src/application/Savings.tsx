import { useState } from "react";
import { useRouter } from "expo-router";
import { MoreVertical, PiggyBank } from "lucide-react-native";
import type {
  FinancialTransaction,
  SavingsGoalRecord,
} from "../../../../packages/shared/src/contracts.ts";
import type { GoalRow } from "../../../../packages/shared/src/entities.ts";
import type { FinancialCore } from "../../../../packages/shared/src/financialCore.ts";
import { centavosToInputString, formatCentavos } from "../../../../packages/shared/src/currency.ts";
import { type RbcCategoryIconName } from "../../../../packages/shared/src/icons.ts";
import { useApplication } from "./Application";
import {
  RbcBottomSheet,
  RbcButton,
  RbcCard,
  RbcEmptyState,
  RbcIconButton,
  RbcProgressBar,
  RbcSectionHeader,
  RbcSegmentedControl,
  RbcTextField,
} from "./components";
import { FinancialReadState, TransactionListRow, useFinancialView } from "./FinancialViews";
import { GoalIcon, RbcIconPicker } from "./GoalIcon";
import {
  parsePesoAmount,
  PlanConfirmation,
  PlanError,
  RbcAmountField,
  useFinancialAction,
} from "./PlanningControls";
import { useQuickAdd } from "./TransactionSheet";

const views = [
  { value: "active", label: "Active" },
  { value: "achieved", label: "Achieved" },
  { value: "hidden", label: "Hidden" },
] as const;

type GoalRequest = { goal: SavingsGoalRecord; original: GoalRow };
type GoalOverlay =
  | { mode: "create" }
  | { mode: "history"; goalId: string }
  | ({ mode: "menu" | "edit" | "visibility" | "delete" } & GoalRequest);

function readSavings(core: FinancialCore) {
  return {
    balance: core.getLedgerSummary().savingsBalanceCentavos,
    goals: core.listSavingsGoals(true, true, true),
    history: core.listFinancialTransactions().filter((transaction) => transaction.goalId),
    diagnostics: core.getSavingsHistoryDiagnostics(),
  };
}

export function Savings() {
  const { snapshot, commitPlan } = useApplication();
  const { data, error } = useFinancialView(readSavings);
  const router = useRouter();
  const quickAdd = useQuickAdd();
  const [view, setView] = useState<(typeof views)[number]["value"]>("active");
  const [expandedGoal, setExpandedGoal] = useState("");
  const [overlay, setOverlay] = useState<GoalOverlay | null>(null);
  const [status, setStatus] = useState("");
  if (!data || !snapshot)
    return <FinancialReadState error={error} title="Savings are unavailable" />;

  const hidden = snapshot.preferences.hideBalances;
  const visibleGoals = data.goals.filter((goal) => {
    if (goal.deletedAt) return false;
    const unavailable = goal.status === "archived" || !!goal.hiddenAt;
    if (view === "hidden") return unavailable;
    return !unavailable && goal.status === (view === "active" ? "active" : "completed");
  });
  const close = () => setOverlay(null);
  function finish(message: string) {
    close();
    setStatus(message);
  }
  function openRecord(transaction: FinancialTransaction) {
    close();
    router.navigate({ pathname: "/activity", params: { transaction: transaction.id } });
  }
  function requestGoal(goal: SavingsGoalRecord) {
    const original = snapshot!.data.savingsGoals.find((row) => row.id === goal.id);
    if (original) setOverlay({ mode: "menu", goal, original });
  }
  const historyGoal =
    overlay?.mode === "history" ? data.goals.find(({ id }) => id === overlay.goalId) : null;

  return (
    <div className="rbc-plan-page">
      <RbcCard variant="lavender" aria-label="Savings balance" className="rbc-financial-line">
        <div>
          <small>Total allocated savings</small>
          <strong className="rbc-summary-amount">{formatCentavos(data.balance, { hidden })}</strong>
        </div>
        <GoalIcon icon="piggy-bank" />
      </RbcCard>
      {data.diagnostics.length > 0 && (
        <RbcCard
          variant="lavender"
          className="rbc-financial-stack"
          aria-label="Historical savings discrepancies"
        >
          <h2>Review dated savings transfers</h2>
          <p>
            Some withdrawals are dated before available savings. Your records have been kept.
            Changes that worsen the discrepancy are blocked.
          </p>
          <small>Contributions and withdrawals on the same date are combined.</small>
          {data.diagnostics.map((item) => {
            const firstDay = item.days.find((day) => day.occurredOn === item.firstInvalidDate);
            return (
              <div className="rbc-financial-line rbc-savings-review" key={item.goalId}>
                <div>
                  <strong>{item.goalName}</strong>
                  <small>
                    {item.deleted
                      ? "Deleted · "
                      : item.archived
                        ? "Archived · "
                        : item.hidden
                          ? "Hidden · "
                          : ""}
                    First affected date {item.firstInvalidDate}
                    {firstDay && !hidden
                      ? ` · ${formatCentavos(-firstDay.closingBalanceCentavos)} short`
                      : ""}
                  </small>
                </div>
                <button
                  type="button"
                  className="rbc-text-button"
                  aria-label={`Review history for ${item.goalName}`}
                  onClick={() => setOverlay({ mode: "history", goalId: item.goalId })}
                >
                  Review history
                </button>
              </div>
            );
          })}
        </RbcCard>
      )}
      <section className="rbc-financial-stack">
        <RbcSectionHeader
          title="Your goals"
          actionLabel="Create goal"
          onAction={() => setOverlay({ mode: "create" })}
        />
        <RbcSegmentedControl label="Goal status" value={view} options={views} onChange={setView} />
        {visibleGoals.length ? (
          <div className="rbc-adaptive-cards">
            {visibleGoals.map((goal) => (
              <div key={goal.id} className="rbc-financial-stack">
                <SavingsGoalCard
                  goal={goal}
                  hidden={hidden}
                  onMenu={() => requestGoal(goal)}
                  onContribute={
                    goal.status !== "archived"
                      ? () => quickAdd({ kind: "contribution", goalId: goal.id })
                      : undefined
                  }
                />
                {expandedGoal === goal.id && (
                  <RbcCard
                    className="rbc-financial-stack"
                    aria-label={`Savings history for ${goal.name}`}
                  >
                    <h2>Savings history</h2>
                    <GoalHistory
                      rows={data.history.filter((row) => row.goalId === goal.id)}
                      hidden={hidden}
                      onSelect={openRecord}
                    />
                  </RbcCard>
                )}
              </div>
            ))}
          </div>
        ) : (
          <RbcEmptyState
            title={`No ${view} savings goals`}
            icon={view === "active" ? <PiggyBank color="currentColor" /> : undefined}
            description={
              {
                active: "Create a goal to give money you set aside a purpose.",
                achieved: "Goals appear here when their allocated savings reach the target.",
                hidden: "Goals you hide or archive appear here.",
              }[view]
            }
            actionLabel={view === "active" ? "Create a goal" : undefined}
            onAction={view === "active" ? () => setOverlay({ mode: "create" }) : undefined}
          />
        )}
      </section>

      <span role="status" className="rbc-financial-status">
        {status}
      </span>
      {overlay?.mode === "menu" && (
        <GoalMenu
          goal={overlay.goal}
          onClose={close}
          onHistory={() => {
            setExpandedGoal(expandedGoal === overlay.goal.id ? "" : overlay.goal.id);
            close();
          }}
          onEdit={() => setOverlay({ ...overlay, mode: "edit" })}
          onVisibility={() => setOverlay({ ...overlay, mode: "visibility" })}
          onDelete={() => setOverlay({ ...overlay, mode: "delete" })}
          onWithdraw={() => {
            close();
            quickAdd({ kind: "withdrawal", goalId: overlay.goal.id });
          }}
          onRestore={async () => {
            await commitPlan("restoreSavingsGoal", [overlay.goal.id], overlay.original);
            finish("Goal restored.");
          }}
        />
      )}
      {(overlay?.mode === "edit" || overlay?.mode === "create") && (
        <GoalEditor
          editing={overlay.mode === "edit" ? overlay : undefined}
          onClose={close}
          onSaved={() => finish("Savings goal saved.")}
        />
      )}
      {overlay?.mode === "visibility" && (
        <PlanConfirmation
          title={overlay.goal.status === "completed" ? "Hide achieved goal?" : "Archive this goal?"}
          description="Its allocated money and transaction history stay in your records."
          label={overlay.goal.status === "completed" ? "Hide goal" : "Archive goal"}
          onClose={close}
          onConfirm={async () => {
            const completed = overlay.goal.status === "completed";
            await commitPlan(
              completed ? "hideSavingsGoal" : "archiveSavingsGoal",
              [overlay.goal.id],
              overlay.original
            );
            finish(completed ? "Goal hidden." : "Goal archived.");
          }}
        />
      )}
      {overlay?.mode === "delete" && (
        <PlanConfirmation
          title="Delete this savings goal?"
          description={
            overlay.goal.balanceCentavos > 0
              ? "Withdraw the allocated savings before deleting this goal."
              : "The goal will be removed from your lists. Its transaction history stays in your records."
          }
          label={
            overlay.goal.balanceCentavos > 0
              ? overlay.goal.status === "archived"
                ? "Restore and withdraw"
                : "Withdraw savings"
              : "Delete goal"
          }
          destructive={overlay.goal.balanceCentavos <= 0}
          onClose={close}
          onConfirm={async () => {
            const { goal, original } = overlay;
            if (goal.balanceCentavos > 0) {
              if (goal.status === "archived")
                await commitPlan("restoreSavingsGoal", [goal.id], original);
              close();
              quickAdd({ kind: "withdrawal", goalId: goal.id });
              return;
            }
            await commitPlan("deleteSavingsGoal", [goal.id], original);
            finish("Savings goal deleted.");
          }}
        />
      )}
      {historyGoal && (
        <RbcBottomSheet open title={`Savings history for ${historyGoal.name}`} onClose={close}>
          <GoalHistory
            rows={data.history.filter((row) => row.goalId === historyGoal.id)}
            hidden={hidden}
            onSelect={openRecord}
          />
        </RbcBottomSheet>
      )}
    </div>
  );
}

function GoalHistory({
  rows,
  hidden,
  onSelect,
}: {
  rows: FinancialTransaction[];
  hidden: boolean;
  onSelect: (row: FinancialTransaction) => void;
}) {
  return rows.length ? (
    rows.map((row) => (
      <TransactionListRow key={row.id} row={row} hidden={hidden} onClick={() => onSelect(row)} />
    ))
  ) : (
    <p>No transfers recorded for this goal.</p>
  );
}

export function SavingsGoalCard({
  goal,
  hidden,
  onMenu,
  onContribute,
}: {
  goal: SavingsGoalRecord;
  hidden: boolean;
  onMenu?: () => void;
  onContribute?: () => void;
}) {
  const percent = Math.max(
    0,
    Math.min(100, Math.round((goal.balanceCentavos / goal.targetCentavos) * 100))
  );
  const reached = goal.balanceCentavos >= goal.targetCentavos;
  const money = (amount: number) => formatCentavos(amount, { hidden });
  return (
    <RbcCard
      aria-label={goal.name}
      className="rbc-financial-stack rbc-savings-goal"
      data-status={reached ? "complete" : undefined}
    >
      <div className="rbc-financial-line">
        <div className="rbc-plan-icon-label">
          <GoalIcon icon={goal.icon} />
          <h2>{goal.name}</h2>
        </div>
        <div className="rbc-plan-icon-label">
          {goal.status === "archived" ? (
            <span className="rbc-plan-chip">Archived</span>
          ) : goal.hiddenAt ? (
            <span className="rbc-plan-chip">Hidden</span>
          ) : reached ? (
            <span className="rbc-plan-chip">Reached</span>
          ) : !hidden ? (
            <span className="rbc-plan-chip">{percent}%</span>
          ) : null}
          {onMenu && (
            <RbcIconButton
              size="sm"
              tone="ghost"
              label={`Actions for ${goal.name}`}
              icon={<MoreVertical size={20} color="currentColor" />}
              onClick={onMenu}
            />
          )}
        </div>
      </div>
      {goal.targetDate && (
        <small>
          Target{" "}
          {new Date(`${goal.targetDate}T00:00:00`).toLocaleDateString("en-PH", {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </small>
      )}
      <div className="rbc-financial-line">
        <strong className="rbc-summary-amount">{money(goal.balanceCentavos)}</strong>
        <small>Goal {money(goal.targetCentavos)}</small>
      </div>
      {!hidden && <RbcProgressBar percent={percent} label={`${goal.name} savings progress`} />}
      {onContribute && (
        <RbcButton
          label={reached ? "Add to goal" : "Add savings"}
          variant="secondary"
          size="sm"
          onPress={onContribute}
        />
      )}
    </RbcCard>
  );
}

function GoalMenu({
  goal,
  onClose,
  onHistory,
  onEdit,
  onVisibility,
  onDelete,
  onWithdraw,
  onRestore,
}: {
  goal: SavingsGoalRecord;
  onClose: () => void;
  onHistory: () => void;
  onEdit: () => void;
  onVisibility: () => void;
  onDelete: () => void;
  onWithdraw: () => void;
  onRestore: () => Promise<void>;
}) {
  const { busy, error, run } = useFinancialAction();
  const archived = goal.status === "archived";
  const hidden = archived || !!goal.hiddenAt;
  return (
    <RbcBottomSheet
      open
      title="Goal actions"
      description={goal.name}
      onClose={onClose}
      closeDisabled={busy}
    >
      <RbcButton label="Savings history" variant="secondary" disabled={busy} onPress={onHistory} />
      {!archived && (
        <RbcButton label="Edit goal" variant="secondary" disabled={busy} onPress={onEdit} />
      )}
      {!archived && goal.balanceCentavos > 0 && (
        <RbcButton
          label="Withdraw savings"
          variant="secondary"
          disabled={busy}
          onPress={onWithdraw}
        />
      )}
      {hidden ? (
        <RbcButton
          label="Restore goal"
          variant="secondary"
          disabled={busy}
          onPress={() => void run(onRestore)}
        />
      ) : (
        <RbcButton
          label={goal.status === "completed" ? "Hide goal" : "Archive goal"}
          variant="secondary"
          disabled={busy}
          onPress={onVisibility}
        />
      )}
      <RbcButton label="Delete goal" variant="danger" disabled={busy} onPress={onDelete} />
      <PlanError error={error} />
    </RbcBottomSheet>
  );
}

function GoalEditor({
  editing,
  onClose,
  onSaved,
}: {
  editing?: GoalRequest;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { commitPlan } = useApplication();
  const goal = editing?.goal;
  const [name, setName] = useState(goal?.name ?? "");
  const [date, setDate] = useState(goal?.targetDate ?? "");
  const [icon, setIcon] = useState<RbcCategoryIconName>(goal?.icon ?? "piggy-bank");
  const [amount, setAmount] = useState(goal ? centavosToInputString(goal.targetCentavos) : "");
  const { busy, error, run } = useFinancialAction();
  return (
    <RbcBottomSheet
      open
      title={goal ? "Edit savings goal" : "Create savings goal"}
      description="Track money set aside for a goal."
      onClose={onClose}
      closeDisabled={busy}
      footer={
        <RbcButton
          label={busy ? "Saving…" : goal ? "Save changes" : "Create goal"}
          disabled={busy || !name.trim() || !amount.trim()}
          onPress={() =>
            void run(async () => {
              const draft = {
                name,
                targetDate: date || null,
                icon,
                targetCentavos: parsePesoAmount(amount),
              };
              if (editing)
                await commitPlan("updateSavingsGoal", [editing.goal.id, draft], editing.original);
              else await commitPlan("createSavingsGoal", [draft]);
              onSaved();
            })
          }
        />
      }
    >
      <RbcTextField
        label="Goal name"
        maxLength={50}
        placeholder="For example, school books"
        value={name}
        disabled={busy}
        onChange={(event) => setName(event.target.value)}
      />
      <RbcTextField
        label="Target date"
        type="date"
        hint="Optional"
        value={date}
        disabled={busy}
        onChange={(event) => setDate(event.target.value)}
      />
      <RbcIconPicker label="Savings goal icon" icon={icon} onChange={setIcon} disabled={busy} />
      <RbcAmountField label="Target amount" value={amount} onChange={setAmount} disabled={busy} />
      <PlanError error={error} />
    </RbcBottomSheet>
  );
}
