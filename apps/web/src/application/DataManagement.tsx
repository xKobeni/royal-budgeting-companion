import { useState } from "react";
import {
  MAX_BACKUP_BYTES,
  parseBackup,
  serializeBackup,
  type RbcBackup,
} from "../../../../packages/shared/src/backup.ts";
import { getLocalDateString } from "../../../../packages/shared/src/ledger.ts";
import { reviewBackup } from "../storage/backupReview";
import { useApplication } from "./Application";
import { RbcBottomSheet, RbcButton, RbcCard, RbcSectionHeader, RbcTextField } from "./components";
import { PlanError, useFinancialAction } from "./PlanningControls";

const titles = {
  backup: "Back up data",
  restore: "Restore backup",
  delete: "Delete local account",
};
type Operation = keyof typeof titles;

export function DataManagement({ onboarding = false }: { onboarding?: boolean }) {
  const [operation, setOperation] = useState<Operation | null>(null);
  const restore = (
    <RbcButton
      label={titles.restore}
      variant={onboarding ? "ghost" : "secondary"}
      size="sm"
      onPress={() => setOperation("restore")}
    />
  );
  return (
    <>
      {onboarding ? (
        restore
      ) : (
        <section className="rbc-financial-stack">
          <RbcSectionHeader title="Data management" />
          <RbcButton
            label={titles.backup}
            variant="secondary"
            size="sm"
            onPress={() => setOperation("backup")}
          />
          {restore}
          <RbcSectionHeader title="Account management" />
          <RbcButton
            label="Delete account"
            variant="outline"
            size="sm"
            onPress={() => setOperation("delete")}
          />
        </section>
      )}
      {operation && (
        <DataReview
          key={operation}
          operation={operation}
          onboarding={onboarding}
          onClose={() => setOperation(null)}
        />
      )}
    </>
  );
}

function DataReview({
  operation,
  onboarding,
  onClose,
}: {
  operation: Operation;
  onboarding: boolean;
  onClose: () => void;
}) {
  const { snapshot, exportBackup, restoreBackup, deleteAccount } = useApplication();
  const [revision] = useState(snapshot!.revision);
  const [selected, setSelected] = useState<{
    backup: RbcBackup;
    issues: ReturnType<typeof reviewBackup>;
  } | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [notice, setNotice] = useState("");
  const { busy, error, run } = useFinancialAction();

  function requestDownload() {
    setNotice("");
    void run(async () => {
      const backup = await exportBackup();
      const raw = serializeBackup(backup);
      const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `RBC-Backup-${getLocalDateString(new Date(backup.exportedAt))}.json`;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        // Give the browser time to take ownership of the file.
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
      setNotice("Download requested. Check your browser’s downloads for the JSON file.");
    });
  }

  function pick(file: File) {
    setSelected(null);
    setConfirmation("");
    setAcknowledged(false);
    setNotice("");
    void run(async () => {
      if (file.size > MAX_BACKUP_BYTES) throw new Error("Backup exceeds the 10 MB limit.");
      const bytes = await file.arrayBuffer();
      let raw: string;
      try {
        raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        throw new Error("This backup is not valid UTF-8 text.");
      }
      const backup = parseBackup(raw);
      setSelected({ backup, issues: reviewBackup(backup) });
    });
  }

  const title = operation === "restore" && selected ? "Replace local data" : titles[operation];
  const emptyBackup = selected?.backup.preferences.onboardingComplete === false;
  const needsDeleteConfirmation = operation === "delete" || (emptyBackup && !onboarding);
  return (
    <RbcBottomSheet
      open
      title={title}
      onClose={onClose}
      closeDisabled={busy}
      footer={
        operation === "backup" ? (
          <RbcButton label="Download JSON backup" disabled={busy} onPress={requestDownload} />
        ) : operation === "delete" ? (
          <RbcButton
            label="Delete account and local records"
            variant="danger"
            disabled={busy || confirmation !== "DELETE"}
            onPress={() => void run(() => deleteAccount(confirmation, revision))}
          />
        ) : selected ? (
          <RbcButton
            label="Replace with this backup"
            variant="danger"
            disabled={
              busy ||
              (selected.issues.length > 0 && !acknowledged) ||
              (needsDeleteConfirmation && confirmation !== "DELETE")
            }
            onPress={() =>
              void run(() =>
                restoreBackup(selected.backup, {
                  revision,
                  acknowledgeHistory: acknowledged,
                  emptyReplacementConfirmation: confirmation,
                })
              )
            }
          />
        ) : undefined
      }
    >
      {operation === "backup" && (
        <p>
          Your profile, preferences and financial records are exported in unencrypted JSON,
          including balances hidden in the app. Keep the file somewhere private.
        </p>
      )}
      {operation === "restore" && (
        <>
          <label className="rbc-field">
            Choose a JSON backup
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) pick(file);
              }}
            />
          </label>
          {selected && (
            <>
              <RbcCard aria-label="Backup summary" className="rbc-financial-stack">
                <strong>
                  {emptyBackup
                    ? "No saved profile"
                    : selected.backup.preferences.preferredName || "Local profile"}
                </strong>
                <p>Created {new Date(selected.backup.exportedAt).toLocaleString("en-PH")}</p>
                <p>
                  {selected.backup.data.userProfiles.length} profile ·{" "}
                  {selected.backup.data.transactions.length} ledger records ·{" "}
                  {selected.backup.data.categories.length} categories ·{" "}
                  {selected.backup.data.savingsGoals.length} savings goals ·{" "}
                  {selected.backup.data.budgets.length} budget revisions
                </p>
              </RbcCard>
              <p>
                Restoring replaces all local records and preferences with this backup. Download a
                copy of your current records first if you want to keep them.
              </p>
              {emptyBackup && <p>This empty backup returns RBC to onboarding.</p>}
              {selected.issues.length > 0 && (
                <RbcCard
                  aria-label="Historical savings warning"
                  variant="lavender"
                  className="rbc-financial-stack"
                >
                  <strong>Historical savings warning</strong>
                  <p>
                    {selected.issues.length}{" "}
                    {selected.issues.length === 1 ? "goal has" : "goals have"} withdrawals dated
                    before sufficient savings. RBC preserves these older records so you can review
                    them in Savings.
                  </p>
                  <ul>
                    {selected.issues.slice(0, 5).map((issue) => (
                      <li key={issue.id}>
                        {issue.name} · {issue.date}
                      </li>
                    ))}
                  </ul>
                  {selected.issues.length > 5 && (
                    <p>See Savings for the full list after restoring.</p>
                  )}
                  <label className="rbc-financial-line">
                    <span>I understand and want to restore this history.</span>
                    <input
                      type="checkbox"
                      checked={acknowledged}
                      disabled={busy}
                      onChange={(event) => setAcknowledged(event.target.checked)}
                    />
                  </label>
                </RbcCard>
              )}
              {!onboarding && (
                <RbcButton
                  label="Download current backup first"
                  variant="secondary"
                  disabled={busy}
                  onPress={requestDownload}
                />
              )}
            </>
          )}
        </>
      )}
      {operation === "delete" && (
        <>
          <p>
            This permanently removes your local profile, ledger, budgets, savings goals, categories,
            preferences and tutorial progress from this browser. You cannot undo this in RBC.
          </p>
          <p>Backups you already downloaded stay in your files.</p>
          <RbcButton
            label="Download a backup first"
            variant="secondary"
            disabled={busy}
            onPress={requestDownload}
          />
        </>
      )}
      {needsDeleteConfirmation && (
        <RbcTextField
          label="Type DELETE to confirm"
          value={confirmation}
          disabled={busy}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      )}
      <PlanError error={error} />
      {(busy || notice) && <p role="status">{busy ? "Processing local data…" : notice}</p>}
    </RbcBottomSheet>
  );
}
