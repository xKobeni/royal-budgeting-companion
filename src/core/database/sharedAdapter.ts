import { sql, getTableColumns } from "drizzle-orm";
import {
  FinancialCore,
  mutationMethods,
  type FinancialMethod,
} from "../../../packages/shared/src/financialCore.ts";
import type { BackupData } from "../../../packages/shared/src/entities.ts";
import type { FinancialDatabase } from "./types.ts";
import { schema } from "./schema.ts";
import { assertUserMutationAllowed } from "../dataManagement/operation.ts";
import { notifyFinancialDataChanged } from "../financial/events.ts";
import { assertStorageConstraints } from "../../../packages/shared/src/constraints.ts";

export function readFinancialData(db: Pick<FinancialDatabase, "all">): BackupData {
  return Object.fromEntries(
    Object.entries(schema).map(([name, table]) => {
      const columns = getTableColumns(table);
      const rows = db.all<Record<string, unknown>>(sql`SELECT * FROM ${table}`);
      // Migration fixtures can exercise v1 records before optional columns exist.
      // Missing fields are represented as their later nullable defaults, never written unless changed.
      return [
        name,
        rows.map((row) =>
          Object.fromEntries(
            Object.entries(columns).map(([field, column]) => [field, row[column.name] ?? null])
          )
        ),
      ];
    })
  ) as unknown as BackupData;
}

function flush(db: Pick<FinancialDatabase, "run">, before: BackupData, after: BackupData): void {
  const deletionOrder = [
    "transactions",
    "budgets",
    "savingsGoals",
    "categories",
    "userProfiles",
    "appMetadata",
  ] as const;
  for (const name of deletionOrder) {
    const table = schema[name];
    const key = name === "appMetadata" ? "key" : "id";
    const next = new Set(
      after[name].map((row) =>
        key === "key"
          ? (row as BackupData["appMetadata"][number]).key
          : (row as BackupData["transactions"][number]).id
      )
    );
    for (const row of before[name]) {
      const id = "id" in row ? row.id : row.key;
      if (!next.has(id)) db.run(sql`DELETE FROM ${table} WHERE ${sql.identifier(key)} = ${id}`);
    }
  }
  for (const name of [
    "userProfiles",
    "categories",
    "savingsGoals",
    "transactions",
    "budgets",
    "appMetadata",
  ] as const) {
    const table = schema[name];
    const columns = getTableColumns(table) as Record<string, { name: string }>;
    const key = name === "appMetadata" ? "key" : "id";
    const previous = new Map(
      before[name].map((row) => ["id" in row ? row.id : row.key, JSON.stringify(row)])
    );
    for (const row of after[name]) {
      const id = "id" in row ? row.id : row.key;
      if (previous.get(id) === JSON.stringify(row)) continue;
      const fields = Object.entries(row);
      const columnName = (field: string) => sql.identifier(columns[field].name);
      const update = sql.join(
        fields
          .filter(([field]) => field !== key)
          .map(([field, value]) => sql`${columnName(field)} = ${value}`),
        sql`, `
      );
      db.run(
        sql`INSERT INTO ${table} (${sql.join(
          fields.map(([field]) => columnName(field)),
          sql`, `
        )}) VALUES (${sql.join(
          fields.map(([, value]) => sql`${value}`),
          sql`, `
        )}) ON CONFLICT (${sql.identifier(key)}) DO UPDATE SET ${update}`
      );
    }
  }
}

export function callFinancialCore<K extends FinancialMethod>(
  db: FinancialDatabase,
  method: K,
  ...args: Parameters<FinancialCore[K]>
): ReturnType<FinancialCore[K]> {
  const mutation = mutationMethods.has(method);
  if (mutation) assertUserMutationAllowed();
  const result = db.transaction((tx) => {
    const before = readFinancialData(tx);
    const working = JSON.parse(JSON.stringify(before)) as BackupData;
    const core = new FinancialCore(working);
    const invoke = core[method] as (
      ...values: Parameters<FinancialCore[K]>
    ) => ReturnType<FinancialCore[K]>;
    const value = invoke.apply(core, args);
    if (mutation) {
      assertStorageConstraints(core.data);
      flush(tx, before, core.data);
    }
    return value;
  });
  // Initialization historically didn't publish the UI mutation event.
  if (mutation && method !== "initializeLocalProfile") notifyFinancialDataChanged();
  return result;
}
