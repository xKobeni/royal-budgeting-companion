import { useState } from "react";
import { Archive, Pencil, Tags } from "lucide-react-native";
import type { CategoryDraft, CategoryRecord } from "../../../../packages/shared/src/contracts.ts";
import type { CategoryRow } from "../../../../packages/shared/src/entities.ts";
import type { FinancialCore } from "../../../../packages/shared/src/financialCore.ts";
import type { RbcCategoryTone } from "../../../../packages/shared/src/icons.ts";
import { useApplication } from "./Application";
import {
  RbcBottomSheet,
  RbcButton,
  RbcCard,
  RbcEmptyState,
  RbcIconButton,
  RbcSegmentedControl,
  RbcTextField,
} from "./components";
import { FinancialReadState, useFinancialView } from "./FinancialViews";
import { GoalIcon, RbcIconPicker } from "./GoalIcon";
import { PlanConfirmation, PlanError, useFinancialAction } from "./PlanningControls";
import { DetailPage } from "./ProfilePages";

const kinds = [
  { value: "expense", label: "Expenses" },
  { value: "income", label: "Income" },
] as const;
const visibility = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
] as const;
const classifications = [
  { value: "needs", label: "Needs" },
  { value: "wants", label: "Wants" },
  { value: "other", label: "Other" },
] as const;
const tones: RbcCategoryTone[] = ["green", "orange", "blue", "pink", "gray", "purple"];
type Edit = { category: CategoryRecord; original: CategoryRow };
type Editor = { mode: "create" } | ({ mode: "edit" | "archive" } & Edit);

function readCategories(core: FinancialCore) {
  return {
    expense: core.listCategories("expense", true),
    income: core.listCategories("income", true),
  };
}

export function Categories() {
  const { snapshot, commitPlan } = useApplication();
  const { data, error } = useFinancialView(readCategories);
  const [kind, setKind] = useState<CategoryDraft["kind"]>("expense");
  const [view, setView] = useState<"active" | "archived">("active");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [status, setStatus] = useState("");
  const restore = useFinancialAction();
  const archived = view === "archived";
  const rows = data?.[kind].filter((row) => !!row.archivedAt === archived);
  const title = kind === "expense" ? "expense" : "income";
  const close = () => setEditor(null);
  function finish(message: string) {
    close();
    setStatus(message);
  }
  function open(mode: "edit" | "archive", category: CategoryRecord) {
    const original = snapshot?.data.categories.find((row) => row.id === category.id);
    if (original) setEditor({ mode, category, original });
  }

  return (
    <DetailPage
      title="Categories"
      className="rbc-categories-screen"
      subtitle="Organize income and spending"
    >
      <RbcSegmentedControl
        label="Category type"
        options={kinds}
        value={kind}
        onChange={setKind}
        disabled={restore.busy}
      />
      <RbcSegmentedControl
        label="Category status"
        options={visibility}
        value={view}
        onChange={setView}
        disabled={restore.busy}
      />
      {!archived && (
        <RbcButton
          label={`Add ${title} category`}
          disabled={!data || restore.busy}
          onPress={() => setEditor({ mode: "create" })}
        />
      )}
      <p>Archiving a category keeps its references in saved transactions.</p>
      {!rows ? (
        <FinancialReadState error={error} title="Categories are unavailable" />
      ) : rows.length === 0 ? (
        <RbcEmptyState
          title={archived ? "No archived categories" : "No categories yet"}
          icon={<Tags color="currentColor" />}
          description={
            archived
              ? "Archived categories can be restored from this list."
              : "Create categories to organize your records."
          }
        />
      ) : (
        <div className="rbc-adaptive-cards">
          {rows.map((row) => (
            <RbcCard key={row.id} aria-label={row.name} className="rbc-category-row">
              <div className="rbc-plan-icon-label">
                <GoalIcon icon={row.icon} tone={row.tone} />
                <div>
                  <strong>{row.name}</strong>
                  <small className="rbc-category-classification">
                    {row.kind === "expense" ? (row.expenseClassification ?? "other") : "income"}
                    {archived ? " · archived" : ""}
                  </small>
                </div>
              </div>
              <div className="rbc-category-actions">
                <RbcIconButton
                  label={`Edit ${row.name}`}
                  icon={<Pencil size={17} color="currentColor" />}
                  size="sm"
                  tone="ghost"
                  disabled={restore.busy}
                  onClick={() => open("edit", row)}
                />
                {archived ? (
                  <button
                    type="button"
                    className="rbc-text-button"
                    aria-label={`Restore ${row.name}`}
                    disabled={restore.busy}
                    onClick={() =>
                      void restore.run(async () => {
                        const original = snapshot?.data.categories.find(
                          (category) => category.id === row.id
                        );
                        if (!original) throw new Error("This category is no longer available.");
                        await commitPlan("restoreFinancialCategory", [row.id], original);
                        setStatus("Category restored.");
                      })
                    }
                  >
                    Restore
                  </button>
                ) : (
                  <RbcIconButton
                    label={`Archive ${row.name}`}
                    icon={<Archive size={18} color="currentColor" />}
                    size="sm"
                    tone="ghost"
                    disabled={restore.busy}
                    onClick={() => open("archive", row)}
                  />
                )}
              </div>
            </RbcCard>
          ))}
        </div>
      )}
      <PlanError error={restore.error} />
      <span role="status" className="rbc-financial-status">
        {status}
      </span>
      {editor?.mode === "archive" ? (
        <PlanConfirmation
          title="Archive this category?"
          label="Archive category"
          destructive
          description={`${editor.category.name} will be removed from new entry choices. Saved transactions will keep their category.`}
          onClose={close}
          onConfirm={async () => {
            await commitPlan("archiveFinancialCategory", [editor.category.id], editor.original);
            finish("Category archived.");
          }}
        />
      ) : (
        editor && (
          <CategoryEditor
            kind={kind}
            editing={editor.mode === "edit" ? editor : undefined}
            onClose={close}
            onSaved={() => finish("Category saved.")}
          />
        )
      )}
    </DetailPage>
  );
}

function CategoryEditor({
  kind,
  editing,
  onClose,
  onSaved,
}: {
  kind: CategoryDraft["kind"];
  editing?: Edit;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { commitPlan } = useApplication();
  const category = editing?.category;
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState(category?.icon ?? (kind === "income" ? "wallet" : "utensils"));
  const [tone, setTone] = useState(category?.tone ?? "purple");
  const [classification, setClassification] = useState(category?.expenseClassification ?? "other");
  const { busy, error, run } = useFinancialAction();
  return (
    <RbcBottomSheet
      open
      title={category ? "Edit category" : "Create category"}
      description={`Choose a name, icon and color for this ${kind} category.`}
      onClose={onClose}
      closeDisabled={busy}
      footer={
        <RbcButton
          label={busy ? "Saving…" : category ? "Save changes" : "Create category"}
          disabled={busy || !name.trim()}
          onPress={() =>
            void run(async () => {
              const draft: CategoryDraft = {
                name,
                kind: category?.kind ?? kind,
                icon,
                tone,
                expenseClassification: kind === "expense" ? classification : null,
              };
              if (editing)
                await commitPlan(
                  "updateFinancialCategory",
                  [editing.category.id, draft],
                  editing.original
                );
              else await commitPlan("createFinancialCategory", [draft]);
              onSaved();
            })
          }
        />
      }
    >
      <RbcTextField
        label="Category name"
        maxLength={40}
        placeholder="For example, School supplies"
        value={name}
        disabled={busy}
        onChange={(event) => setName(event.target.value)}
      />
      {kind === "expense" && (
        <RbcSegmentedControl
          label="Expense classification"
          value={classification}
          options={classifications}
          onChange={setClassification}
          disabled={busy}
        />
      )}
      <RbcIconPicker
        label="Category icon"
        icon={icon}
        tone={tone}
        onChange={setIcon}
        disabled={busy}
      />
      <fieldset className="rbc-category-colors" disabled={busy}>
        <legend>Category color</legend>
        <div>
          {tones.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="category-color"
                aria-label={`${option} color`}
                checked={option === tone}
                onChange={() => setTone(option)}
              />
              <GoalIcon icon={icon} tone={option} />
            </label>
          ))}
        </div>
      </fieldset>
      {category && kind === "expense" && (
        <small>Classification changes also apply to these categories in past insights.</small>
      )}
      <PlanError error={error} />
    </RbcBottomSheet>
  );
}
