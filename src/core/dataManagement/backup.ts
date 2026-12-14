import {
  createBackup,
  MAX_BACKUP_BYTES,
  parseBackup,
  JOURNAL_KEY,
  LAST_BACKUP_KEY,
  validateBackup,
  check,
  object,
  type RbcBackup,
} from "../../../packages/shared/src/backup.ts";
import { eq, ne } from "drizzle-orm";
import { schema, appMetadata } from "../database/schema.ts";
import type { FinancialDatabase } from "../database/types.ts";
import {
  createDefaultUserPreferences,
  isValidPreferences,
  type UserPreferences,
} from "../../storage/userPreferences.ts";
export * from "../../../packages/shared/src/backup.ts";
export async function readPickedBackup(file: {
  size: number;
  text(): Promise<string>;
}): Promise<RbcBackup> {
  check(file.size <= MAX_BACKUP_BYTES, "Backup exceeds the 10 MB limit.");
  return parseBackup(await file.text());
}
export async function writeVerifiedBackup(
  file: { write(content: string): Promise<void>; text(): Promise<string> },
  raw: string
): Promise<void> {
  // SDK 58 writes asynchronously; verification must wait for the native write.
  await file.write(raw);
  if ((await file.text()) !== raw) {
    throw new Error("Backup file could not be verified. Check free device storage.");
  }
}

export interface BackupOutputFile {
  name: string;
  write(content: string): Promise<void>;
  text(): Promise<string>;
  delete(): void;
}
export interface BackupFolder {
  name: string;
  list(): { name: string }[];
  createFile(name: string, mimeType: string): BackupOutputFile;
}
export async function saveBackupToFolder(
  pick: () => Promise<BackupFolder>,
  raw: string,
  filename: string
): Promise<{ name: string; folder: string } | null> {
  let folder: BackupFolder;
  try {
    folder = await pick();
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === "ERR_PICKER_CANCELLED" || code === "ERR_FILE_PICKING_CANCELLED") return null;
    throw error;
  }
  const names = new Set(folder.list().map((entry) => entry.name));
  let name = filename;
  for (let index = 2; names.has(name); index++) {
    name = `${filename.replace(/\.json$/, "")} (${index}).json`;
  }
  const file = folder.createFile(name, "application/json");
  try {
    await writeVerifiedBackup(file, raw);
  } catch (error) {
    // This is a newly created, incomplete export, never a pre-existing backup.
    try {
      file.delete();
    } catch {
      /* Preserve the write error if provider cleanup fails. */
    }
    throw error;
  }
  return { name: file.name, folder: folder.name };
}

export function captureBackup(
  db: FinancialDatabase,
  preferences: UserPreferences,
  exportedAt = new Date().toISOString()
): RbcBackup {
  const data = db.transaction((tx) => ({
    userProfiles: tx.select().from(schema.userProfiles).all(),
    categories: tx.select().from(schema.categories).all(),
    savingsGoals: tx.select().from(schema.savingsGoals).all(),
    transactions: tx.select().from(schema.transactions).all(),
    budgets: tx.select().from(schema.budgets).all(),
    appMetadata: tx
      .select()
      .from(appMetadata)
      .where(ne(appMetadata.key, JOURNAL_KEY))
      .all()
      .filter((r) => r.key !== LAST_BACKUP_KEY),
  }));
  return createBackup(data, preferences, exportedAt);
}
export function replaceDatabase(db: FinancialDatabase, backup: RbcBackup | null): void {
  if (backup) validateBackup(backup);
  const preferences = backup?.preferences ?? createDefaultUserPreferences();
  db.transaction((tx) => {
    tx.delete(schema.transactions).run();
    tx.delete(schema.budgets).run();
    tx.delete(schema.savingsGoals).run();
    tx.delete(schema.categories).run();
    tx.delete(schema.userProfiles).run();
    tx.delete(appMetadata).run();
    if (backup) {
      const d = backup.data;
      for (const row of d.userProfiles) tx.insert(schema.userProfiles).values(row).run();
      for (const row of d.categories) tx.insert(schema.categories).values(row).run();
      for (const row of d.savingsGoals) tx.insert(schema.savingsGoals).values(row).run();
      for (const row of d.transactions) tx.insert(schema.transactions).values(row).run();
      for (const row of d.budgets) tx.insert(schema.budgets).values(row).run();
      for (const row of d.appMetadata) tx.insert(appMetadata).values(row).run();
    }
    tx.insert(appMetadata)
      .values({
        key: JOURNAL_KEY,
        value: JSON.stringify({ kind: backup ? "restore" : "delete", preferences }),
        updatedAt: new Date().toISOString(),
      })
      .run();
  });
}
export interface RecoveryActions {
  savePreferences: (preferences: UserPreferences) => Promise<void>;
  cleanFiles: () => Promise<void>;
  scrubDeletedPages: () => Promise<void>;
}
export async function finishPendingOperation(
  db: FinancialDatabase,
  actions: RecoveryActions
): Promise<boolean> {
  const journal = db.select().from(appMetadata).where(eq(appMetadata.key, JOURNAL_KEY)).get();
  if (!journal) return false;
  const pending: unknown = JSON.parse(journal.value);
  check(
    object(pending) &&
      (pending.kind === "restore" || pending.kind === "delete") &&
      object(pending.preferences) &&
      isValidPreferences(pending.preferences as unknown as UserPreferences),
    "Data recovery could not be validated. Please retry."
  );
  await actions.savePreferences(pending.preferences as unknown as UserPreferences);
  await actions.cleanFiles();
  if (pending.kind === "delete") await actions.scrubDeletedPages();
  db.delete(appMetadata).where(eq(appMetadata.key, JOURNAL_KEY)).run();
  return true;
}

export function deleteAccountDatabase(db: FinancialDatabase, confirmation: string): void {
  if (confirmation !== "DELETE") throw new Error("Type DELETE to confirm local account deletion.");
  replaceDatabase(db, null);
}
