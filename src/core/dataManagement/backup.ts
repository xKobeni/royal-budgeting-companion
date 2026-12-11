import { eq, ne } from "drizzle-orm";
import { schema, appMetadata } from "../database/schema.ts";
import type { FinancialDatabase } from "../database/types.ts";
import {
  assertValidAmount,
  assertValidLocalDate,
  calculateLedgerSummary,
  type FinancialEntry,
} from "../financial/ledger.ts";
import {
  createDefaultUserPreferences,
  INITIAL_BALANCE_SOURCE_ID,
  isValidPreferences,
  type UserPreferences,
} from "../../storage/userPreferences.ts";
import { isRbcCategoryIconName } from "../../utils/categoryIcons.ts";

export const BACKUP_APP = "com.rbc.royalbudgetingcompanion";
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
export const JOURNAL_KEY = "rbc.data-operation";
export const LAST_BACKUP_KEY = "rbc.last-backup-created";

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

export interface BackupData {
  userProfiles: (typeof schema.userProfiles.$inferSelect)[];
  categories: (typeof schema.categories.$inferSelect)[];
  savingsGoals: (typeof schema.savingsGoals.$inferSelect)[];
  transactions: (typeof schema.transactions.$inferSelect)[];
  budgets: (typeof schema.budgets.$inferSelect)[];
  appMetadata: (typeof schema.appMetadata.$inferSelect)[];
}
export interface RbcBackup {
  application: typeof BACKUP_APP;
  formatVersion: 1;
  schemaVersion: 3;
  exportedAt: string;
  preferences: UserPreferences;
  data: BackupData;
}
const periods = ["daily", "weekly", "monthly"];
const appearances = ["system", "light", "dark"];
type Validator = (value: unknown) => boolean;
const string: Validator = (v) => typeof v === "string" && v.length > 0 && v.length <= 200;
const text =
  (max: number): Validator =>
  (v) =>
    typeof v === "string" && v.length <= max;
const oneOf =
  (values: readonly string[]): Validator =>
  (v) =>
    typeof v === "string" && values.includes(v);
const nullable =
  (check: Validator): Validator =>
  (v) =>
    v === null || check(v);
const amount: Validator = (v) => {
  try {
    assertValidAmount(v as number);
    return true;
  } catch {
    return false;
  }
};
const date: Validator = (v) => {
  try {
    if (typeof v !== "string") return false;
    assertValidLocalDate(v);
    return true;
  } catch {
    return false;
  }
};
const timestamp: Validator = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString() === v;
const icon: Validator = (v) => typeof v === "string" && isRbcCategoryIconName(v);
const common = { id: string, profileId: oneOf(["local"]), createdAt: timestamp };
const shapes: Record<keyof BackupData, Record<string, Validator>> = {
  userProfiles: {
    id: oneOf(["local"]),
    role: oneOf(["student", "teacher", "schoolStaff"]),
    preferredName: nullable(text(50)),
    currency: oneOf(["PHP"]),
    preferredPeriod: oneOf(periods),
    appearance: oneOf(appearances),
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  categories: {
    ...common,
    kind: oneOf(["income", "expense"]),
    name: string,
    icon,
    tone: oneOf(["green", "orange", "blue", "pink", "gray", "purple"]),
    expenseClassification: nullable(oneOf(["needs", "wants", "other"])),
    sortOrder: (v) => Number.isSafeInteger(v),
    archivedAt: nullable(timestamp),
  },
  savingsGoals: {
    ...common,
    name: string,
    targetCentavos: amount,
    targetDate: nullable(date),
    icon,
    status: oneOf(["active", "completed", "archived"]),
    hiddenAt: nullable(timestamp),
    deletedAt: nullable(timestamp),
    updatedAt: timestamp,
  },
  transactions: {
    ...common,
    categoryId: nullable(string),
    goalId: nullable(string),
    kind: oneOf(["opening", "income", "expense", "contribution", "withdrawal"]),
    amountCentavos: amount,
    occurredOn: date,
    note: nullable(text(100)),
    sourceId: nullable(string),
    updatedAt: timestamp,
  },
  budgets: {
    ...common,
    categoryId: nullable(string),
    period: oneOf(periods),
    limitCentavos: amount,
    startsOn: date,
    endsOn: nullable(date),
    updatedAt: timestamp,
  },
  appMetadata: { key: string, value: text(10000), updatedAt: timestamp },
};
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function exact(value: Record<string, unknown>, keys: string[]): boolean {
  return (
    Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key))
  );
}
export function utf8ByteLength(raw: string): number {
  let bytes = 0;
  for (let index = 0; index < raw.length; index++) {
    const code = raw.charCodeAt(index);
    if (code < 0x80) bytes++;
    else if (code < 0x800) bytes += 2;
    else if (
      code >= 0xd800 &&
      code <= 0xdbff &&
      index + 1 < raw.length &&
      raw.charCodeAt(index + 1) >= 0xdc00 &&
      raw.charCodeAt(index + 1) <= 0xdfff
    ) {
      bytes += 4;
      index++;
    } else bytes += 3;
  }
  return bytes;
}
export function parseBackup(raw: string): RbcBackup {
  check(utf8ByteLength(raw) <= MAX_BACKUP_BYTES, "Backup exceeds the 10 MB limit.");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  return validateBackup(value);
}

export async function readPickedBackup(file: {
  size: number;
  text(): Promise<string>;
}): Promise<RbcBackup> {
  check(file.size <= MAX_BACKUP_BYTES, "Backup exceeds the 10 MB limit.");
  return parseBackup(await file.text());
}
export function validateBackup(value: unknown): RbcBackup {
  check(object(value), "This is not an RBC backup.");
  check(value.application === BACKUP_APP, "This file belongs to another application.");
  check(
    value.formatVersion === 1 && value.schemaVersion === 3,
    "This backup version is unsupported. Use a compatible RBC version."
  );
  check(
    exact(value, [
      "application",
      "formatVersion",
      "schemaVersion",
      "exportedAt",
      "preferences",
      "data",
    ]) && timestamp(value.exportedAt),
    "Backup header is incomplete or invalid."
  );
  const p = value.preferences;
  check(
    object(p) &&
      exact(p, Object.keys(createDefaultUserPreferences())) &&
      isValidPreferences(p as unknown as UserPreferences),
    "Backup preferences are incomplete or unsupported."
  );
  if (p.pendingStartingBalance !== null)
    check(
      object(p.pendingStartingBalance) &&
        exact(p.pendingStartingBalance, ["sourceId", "centavos", "imported"]),
      "Invalid opening balance preferences."
    );
  check(
    object(value.data) && exact(value.data, Object.keys(shapes)),
    "Backup records are incomplete."
  );
  let count = 0;
  for (const [name, shape] of Object.entries(shapes)) {
    const rows = value.data[name];
    check(Array.isArray(rows), `Invalid ${name} records.`);
    count += rows.length;
    check(count <= 50000, "Backup exceeds the 50,000 record limit.");
    const ids = new Set<string>();
    for (const row of rows) {
      check(object(row) && exact(row, Object.keys(shape)), `Incomplete ${name} record.`);
      for (const [field, validator] of Object.entries(shape))
        check(validator(row[field]), `Invalid ${name}.${field}.`);
      const id = (row.id ?? row.key) as string;
      check(!ids.has(id), `Duplicate ${name} identifier.`);
      ids.add(id);
    }
  }
  const backup = value as unknown as RbcBackup;
  const d = backup.data;
  check(
    d.userProfiles.length === (backup.preferences.onboardingComplete ? 1 : 0),
    "Profile and onboarding records disagree."
  );
  if (!d.userProfiles.length)
    check(
      !d.categories.length && !d.savingsGoals.length && !d.transactions.length && !d.budgets.length,
      "Financial records require a local profile."
    );
  const profile = d.userProfiles[0];
  if (profile)
    check(
      profile.role === p.role &&
        profile.preferredName === p.preferredName &&
        profile.appearance === p.appearance &&
        profile.preferredPeriod === p.preferredBudgetPeriod,
      "Profile and preferences disagree."
    );
  const categoryMap = new Map(d.categories.map((c) => [c.id, c]));
  const categoryNames = new Set<string>();
  for (const c of d.categories) {
    const name = `${c.kind}:${c.name.trim().toLowerCase()}`;
    check(
      c.name.trim().length > 0 && c.name.length <= 40 && !categoryNames.has(name),
      "Invalid or duplicate category name."
    );
    categoryNames.add(name);
    check(
      c.kind !== "income" || c.expenseClassification === null,
      "Income category classification is invalid."
    );
  }
  const goals = new Set(d.savingsGoals.map((g) => g.id));
  const sources = new Set<string>();
  const entries = d.transactions as FinancialEntry[];
  const goalBalances = new Map<string, number>();
  for (const t of d.transactions) {
    if (t.kind === "income" || t.kind === "expense")
      check(
        t.categoryId &&
          categoryMap.get(t.categoryId)?.kind === t.kind &&
          t.goalId === null &&
          t.sourceId === null,
        "Invalid transaction category relationship."
      );
    else if (t.kind === "contribution" || t.kind === "withdrawal")
      check(
        t.categoryId === null && t.goalId && goals.has(t.goalId) && t.sourceId === null,
        "Invalid savings relationship."
      );
    else
      check(
        t.categoryId === null &&
          t.goalId === null &&
          t.sourceId === INITIAL_BALANCE_SOURCE_ID &&
          t.id === `opening:${INITIAL_BALANCE_SOURCE_ID}`,
        "Invalid opening balance record."
      );
    if (t.goalId) {
      const balance =
        (goalBalances.get(t.goalId) ?? 0) +
        (t.kind === "contribution" ? t.amountCentavos : -t.amountCentavos);
      check(Number.isSafeInteger(balance), "Savings total exceeds the safe integer range.");
      goalBalances.set(t.goalId, balance);
    }
    if (t.sourceId) {
      check(!sources.has(t.sourceId), "Duplicate opening balance source.");
      sources.add(t.sourceId);
    }
  }
  const pending = backup.preferences.pendingStartingBalance;
  if (pending)
    check(
      d.transactions.some((t) => t.kind === "opening" && t.amountCentavos === pending.centavos),
      "Opening balance preferences disagree with the ledger."
    );
  calculateLedgerSummary(entries);
  for (const g of d.savingsGoals) {
    const balance = goalBalances.get(g.id) ?? 0;
    check(
      g.name.trim().length > 0 && g.name.length <= 50 && balance >= 0,
      "Invalid goal name or negative savings balance."
    );
    check(
      g.status === "archived" ||
        g.status === (balance >= g.targetCentavos ? "completed" : "active"),
      "Goal status disagrees with its ledger."
    );
    check(
      !g.deletedAt || (g.status === "archived" && balance === 0),
      "Deleted goal still contains savings."
    );
  }
  const budgetScopes = new Map<string, BackupData["budgets"]>();
  for (const b of d.budgets) {
    check(
      b.categoryId === null || categoryMap.get(b.categoryId)?.kind === "expense",
      "Invalid budget category relationship."
    );
    check(b.endsOn === null || b.endsOn >= b.startsOn, "Invalid budget date range.");
    const key = JSON.stringify([b.period, b.categoryId]);
    const rows = budgetScopes.get(key) ?? [];
    rows.push(b);
    budgetScopes.set(key, rows);
  }
  for (const rows of budgetScopes.values()) {
    rows.sort((a, b) => a.startsOn.localeCompare(b.startsOn));
    for (let i = 1; i < rows.length; i++)
      check(
        rows[i - 1].endsOn !== null && rows[i - 1].endsOn! < rows[i].startsOn,
        "Budget revision date ranges overlap."
      );
  }
  for (const m of d.appMetadata)
    check(
      m.key !== JOURNAL_KEY && m.key !== LAST_BACKUP_KEY,
      "Backup contains temporary operation metadata."
    );
  return backup;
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
  for (const rows of Object.values(data))
    rows.sort((a, b) => {
      const left = "id" in a ? a.id : a.key;
      const right = "id" in b ? b.id : b.key;
      return left < right ? -1 : left > right ? 1 : 0;
    });
  return validateBackup({
    application: BACKUP_APP,
    formatVersion: 1,
    schemaVersion: 3,
    exportedAt,
    preferences,
    data,
  });
}
export function serializeBackup(backup: RbcBackup): string {
  const raw = JSON.stringify(validateBackup(backup), null, 2);
  check(utf8ByteLength(raw) <= MAX_BACKUP_BYTES, "Backup exceeds the 10 MB limit.");
  return raw;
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
