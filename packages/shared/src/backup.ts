import {
  assertValidAmount,
  assertValidLocalDate,
  calculateLedgerSummary,
  type FinancialEntry,
} from "./ledger.ts";
import {
  createDefaultUserPreferences,
  INITIAL_BALANCE_SOURCE_ID,
  isValidPreferences,
  type UserPreferences,
} from "./preferences.ts";
import { isRbcCategoryIconName } from "./icons.ts";

import type { BackupData } from "./entities.ts";
export type { BackupData } from "./entities.ts";
export const BACKUP_APP = "com.rbc.royalbudgetingcompanion";
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
export const JOURNAL_KEY = "rbc.data-operation";
export const LAST_BACKUP_KEY = "rbc.last-backup-created";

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
export function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function check(condition: unknown, message: string): asserts condition {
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
export function serializeBackup(backup: RbcBackup): string {
  const raw = JSON.stringify(validateBackup(backup), null, 2);
  check(utf8ByteLength(raw) <= MAX_BACKUP_BYTES, "Backup exceeds the 10 MB limit.");
  return raw;
}

export function createBackup(
  data: BackupData,
  preferences: UserPreferences,
  exportedAt = new Date().toISOString()
): RbcBackup {
  const copy = Object.fromEntries(
    (Object.entries(data) as [keyof BackupData, BackupData[keyof BackupData]][]).map(
      ([name, rows]) => [
        name,
        rows
          .filter(
            (row) =>
              name !== "appMetadata" ||
              ((row as BackupData["appMetadata"][number]).key !== JOURNAL_KEY &&
                (row as BackupData["appMetadata"][number]).key !== LAST_BACKUP_KEY)
          )
          .map((row) => ({ ...row }))
          .sort((a, b) => {
            const left = "id" in a ? a.id : a.key;
            const right = "id" in b ? b.id : b.key;
            return left < right ? -1 : left > right ? 1 : 0;
          }),
      ]
    )
  ) as unknown as BackupData;
  return validateBackup({
    application: BACKUP_APP,
    formatVersion: 1,
    schemaVersion: 3,
    exportedAt,
    preferences,
    data: copy,
  });
}
