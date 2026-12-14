import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/expo-sqlite/driver";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { schema } from "../../src/core/database/schema.ts";
import * as repository from "../../src/core/financial/repository.ts";
import { initializeLocalProfile } from "../../src/core/database/initialize.ts";
import {
  captureBackup,
  replaceDatabase,
  finishPendingOperation,
} from "../../src/core/dataManagement/backup.ts";
import { createDefaultUserPreferences } from "../../src/storage/userPreferences.ts";
class ExpoStatementAdapter {
  constructor(statement) {
    this.statement = statement;
  }

  executeSync(params = []) {
    if (this.statement.columns().length > 0) {
      const rows = this.statement.all(...params);
      return {
        changes: 0,
        lastInsertRowId: 0,
        getAllSync: () => rows,
        getFirstSync: () => rows[0] ?? null,
      };
    }
    const result = this.statement.run(...params);
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
      getAllSync: () => [],
      getFirstSync: () => null,
    };
  }

  executeForRawResultSync(params = []) {
    this.statement.setReturnArrays(true);
    let rows;
    try {
      rows = this.statement.all(...params);
    } finally {
      this.statement.setReturnArrays(false);
    }
    return {
      getAllSync: () => rows,
      getFirstSync: () => rows[0] ?? null,
    };
  }
}

class ExpoDatabaseAdapter {
  constructor(database) {
    this.database = database;
  }

  prepareSync(sql) {
    return new ExpoStatementAdapter(this.database.prepare(sql));
  }
}

export async function nativeRepository() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  const db = drizzle(new ExpoDatabaseAdapter(sqlite), { schema });
  const base = new URL("../../src/core/database/migrations/", import.meta.url);
  const journal = JSON.parse(readFileSync(new URL("meta/_journal.json", base), "utf8"));
  await migrate(db, {
    journal,
    migrations: Object.fromEntries(
      journal.entries.map((e) => [
        "m" + String(e.idx).padStart(4, "0"),
        readFileSync(new URL(e.tag + ".sql", base), "utf8"),
      ])
    ),
  });
  let preferences = createDefaultUserPreferences();
  return {
    async initialize(p) {
      initializeLocalProfile(db, p);
      preferences = structuredClone(p);
      if (preferences.pendingStartingBalance) preferences.pendingStartingBalance.imported = true;
    },
    async call(name, ...args) {
      return repository[name](db, ...args);
    },
    async backup() {
      return captureBackup(db, preferences);
    },
    async replace(backup) {
      replaceDatabase(db, backup);
      await finishPendingOperation(db, {
        savePreferences: async (p) => {
          preferences = p;
        },
        cleanFiles: async () => {},
        scrubDeletedPages: async () => {},
      });
    },
    close() {
      sqlite.close();
    },
  };
}
