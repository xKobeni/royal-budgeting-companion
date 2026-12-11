import { scrubDeletedDatabasePages } from "../../database/maintenance.ts";
import { Buffer } from "node:buffer";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/expo-sqlite/driver";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { schema, transactions, appMetadata } from "../../database/schema.ts";
import { initializeLocalProfile } from "../../database/initialize.ts";
import {
  createDefaultUserPreferences,
  INITIAL_BALANCE_SOURCE_ID,
} from "../../../storage/userPreferences.ts";
import {
  getLedgerSummary,
  getDashboardSnapshot,
  createFinancialCategory,
  createFinancialTransaction,
  createSavingsGoal,
  saveBudgetDefinition,
  archiveFinancialCategory,
} from "../../financial/repository.ts";
import { getLocalDateString } from "../../financial/ledger.ts";
import {
  captureBackup,
  deleteAccountDatabase,
  utf8ByteLength,
  parseBackup,
  readPickedBackup,
  serializeBackup,
  writeVerifiedBackup,
  saveBackupToFolder,
  replaceDatabase,
  finishPendingOperation,
  JOURNAL_KEY,
  MAX_BACKUP_BYTES,
} from "../backup.ts";
import {
  withDataOperation,
  runDataRecovery,
  getDataOperation,
  withUserWrite,
  assertUserMutationAllowed,
  requireRecovery,
} from "../operation.ts";
const databaseDirectory = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "database",
  "__tests__"
);
const migrationDirectory = join(databaseDirectory, "..", "migrations");
const journal = JSON.parse(readFileSync(join(migrationDirectory, "meta", "_journal.json"), "utf8"));
const migrationScripts = Object.fromEntries(
  journal.entries.map((entry) => [
    `m${entry.idx.toString().padStart(4, "0")}`,
    readFileSync(join(migrationDirectory, `${entry.tag}.sql`), "utf8"),
  ])
);
const migrationConfig = {
  journal,
  migrations: migrationScripts,
};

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

function createTestDatabase(t, name = "financial.sqlite") {
  const directory = mkdtempSync(join(tmpdir(), "rbc-ledger-test-"));
  const database = new DatabaseSync(join(directory, name));
  database.exec("PRAGMA foreign_keys = ON");
  const db = drizzle(new ExpoDatabaseAdapter(database), { schema });
  let closed = false;
  const closeDatabase = () => {
    if (!closed) {
      database.close();
      closed = true;
    }
  };
  t.after(() => {
    closeDatabase();
    rmSync(directory, { recursive: true, force: true });
  });
  return { db, database, directory, closeDatabase };
}

async function applyMigrations(db) {
  await migrate(db, migrationConfig);
}

function onboardedPreferences(startingBalance = null) {
  return {
    ...createDefaultUserPreferences(),
    onboardingComplete: true,
    role: "student",
    pendingStartingBalance: startingBalance,
  };
}

async function fixture(t) {
  const { db, database, directory, closeDatabase } = createTestDatabase(t);
  await applyMigrations(db);
  const preferences = {
    ...onboardedPreferences({
      sourceId: INITIAL_BALANCE_SOURCE_ID,
      centavos: 123456,
      imported: true,
    }),
    appearance: "dark",
    hideBalances: true,
    tutorialCompleted: true,
  };
  initializeLocalProfile(db, {
    ...preferences,
    pendingStartingBalance: { ...preferences.pendingStartingBalance, imported: false },
  });
  const cats = db.select().from(schema.categories).all();
  const income = cats.find((c) => c.kind === "income");
  const expense = {
    id: createFinancialCategory(db, {
      kind: "expense",
      name: "Custom lunch",
      icon: "utensils",
      tone: "orange",
      expenseClassification: "needs",
    }),
  };
  const occurredOn = getLocalDateString();
  const goalId = createSavingsGoal(db, { name: "Tuition", targetCentavos: 100000, icon: "book" });
  createFinancialTransaction(db, {
    kind: "income",
    amountCentavos: 56789,
    categoryId: income.id,
    occurredOn,
  });
  createFinancialTransaction(db, {
    kind: "expense",
    amountCentavos: 1234,
    categoryId: expense.id,
    occurredOn,
  });
  createFinancialTransaction(db, {
    kind: "contribution",
    amountCentavos: 20000,
    goalId,
    occurredOn,
  });
  createFinancialTransaction(db, { kind: "withdrawal", amountCentavos: 1001, goalId, occurredOn });
  saveBudgetDefinition(db, { period: "monthly", categoryId: expense.id, limitCentavos: 50000 });
  const currentBudget = db.select().from(schema.budgets).get();
  const previous = new Date();
  previous.setDate(previous.getDate() - 1);
  const previousDate = getLocalDateString(previous);
  const timestamp = new Date().toISOString();
  db.insert(schema.budgets)
    .values({
      ...currentBudget,
      id: "historical-budget",
      startsOn: previousDate,
      endsOn: previousDate,
      limitCentavos: 40000,
    })
    .run();
  db.insert(appMetadata)
    .values({ key: "financial-history-marker", value: "synthetic", updatedAt: timestamp })
    .run();
  archiveFinancialCategory(db, expense.id);
  return { db, database, directory, closeDatabase, preferences };
}
function actions(overrides = {}) {
  return {
    savePreferences: async () => {},
    cleanFiles: async () => {},
    scrubDeletedPages: async () => {},
    ...overrides,
  };
}
test("populated round-trip preserves IDs, centavos, historical references, budgets and savings; repeat restoration is replace-only", async (t) => {
  const { db, preferences } = await fixture(t);
  const before = getDashboardSnapshot(db, "monthly");
  const backup = captureBackup(db, preferences);
  const raw = serializeBackup(backup);
  assert.equal(serializeBackup(parseBackup(raw)), raw);
  let restoredPrefs;
  for (let i = 0; i < 2; i++) {
    replaceDatabase(db, parseBackup(raw));
    await finishPendingOperation(
      db,
      actions({
        savePreferences: async (p) => {
          restoredPrefs = p;
        },
      })
    );
    assert.deepEqual(captureBackup(db, restoredPrefs, backup.exportedAt), backup);
    assert.deepEqual(getDashboardSnapshot(db, "monthly"), before);
    assert.equal(db.select().from(transactions).all().length, 5);
  }
  initializeLocalProfile(db, restoredPrefs);
  assert.deepEqual(captureBackup(db, restoredPrefs, backup.exportedAt), backup);
  assert.equal(getLedgerSummary(db).savingsBalanceCentavos, 18999);
  assert.equal(getLedgerSummary(db).availableBalanceCentavos, 160012);
  assert.equal(restoredPrefs.appearance, "dark");
  assert.equal(restoredPrefs.hideBalances, true);
});
test("empty profile backup restores without a profile or opening funds", async (t) => {
  const { db } = createTestDatabase(t);
  await applyMigrations(db);
  const empty = captureBackup(db, createDefaultUserPreferences());
  replaceDatabase(db, parseBackup(serializeBackup(empty)));
  await finishPendingOperation(db, actions());
  assert.equal(db.select().from(schema.userProfiles).all().length, 0);
  assert.equal(getLedgerSummary(db).availableBalanceCentavos, 0);
});
test("malformed, oversized, foreign-application and unsupported version files rejected", async (t) => {
  const { db, preferences } = await fixture(t);
  const backup = captureBackup(db, preferences);
  assert.throws(() => parseBackup("{"), /JSON/);
  assert.throws(() => parseBackup(" ".repeat(MAX_BACKUP_BYTES + 1)), /10 MB/);
  for (const key of ["formatVersion", "schemaVersion"])
    assert.throws(() => parseBackup(JSON.stringify({ ...backup, [key]: 99 })), /version/);
  assert.throws(
    () => parseBackup(JSON.stringify({ ...backup, application: "other" })),
    /another application/
  );
});
test("invalid fields, references, duplicate IDs, unsafe cents, dates, preferences, overlapping budgets and negative savings rejected before modification", async (t) => {
  const { db, preferences } = await fixture(t);
  const backup = captureBackup(db, preferences);
  const edits = [
    (b) => {
      b.data.transactions[0].amountCentavos = 0;
    },
    (b) => {
      b.data.transactions[0].amountCentavos = 1.1;
    },
    (b) => {
      b.data.transactions[0].amountCentavos = Number.MAX_SAFE_INTEGER + 1;
    },
    (b) => {
      b.data.transactions[0].occurredOn = "2026-02-30";
    },
    (b) => {
      b.data.transactions.push(b.data.transactions[0]);
    },
    (b) => {
      b.data.transactions.find((x) => x.kind === "expense").categoryId = "missing";
    },
    (b) => {
      b.data.transactions.find((x) => x.kind === "withdrawal").amountCentavos = 999999;
    },
    (b) => {
      b.preferences.appearance = "unknown";
    },
    (b) => {
      delete b.data.budgets;
    },
    (b) => {
      b.data.categories[0].sql = "DROP TABLE transactions";
    },
    (b) => {
      b.data.budgets[0].categoryId = "missing";
    },
    (b) => {
      b.data.savingsGoals[0].updatedAt = "2026-02-30T00:00:00.000Z";
    },
    (b) => {
      b.data.budgets.push({ ...b.data.budgets[0], id: "overlap" });
    },
  ];
  for (const edit of edits) {
    const bad = structuredClone(backup);
    edit(bad);
    assert.throws(() => replaceDatabase(db, bad));
  }
  assert.deepEqual(captureBackup(db, preferences, backup.exportedAt), backup);
});
test("cancelled restore preview and unconfirmed account deletion preserve existing records", async (t) => {
  const { db, preferences } = await fixture(t);
  const backup = captureBackup(db, preferences);
  parseBackup(serializeBackup(backup)); // Preview validation has no mutation.
  for (const confirmation of ["", "delete", "DELET", " DELETE"])
    assert.throws(() => deleteAccountDatabase(db, confirmation), /Type DELETE/);
  assert.deepEqual(captureBackup(db, preferences, backup.exportedAt), backup);
  assert.equal(
    db.select().from(appMetadata).where(eq(appMetadata.key, JOURNAL_KEY)).get(),
    undefined
  );
});
test("SQLite insertion failure rolls back original records and journal", async (t) => {
  const { db, database, preferences } = await fixture(t);
  const backup = captureBackup(db, preferences);
  database.exec(
    "CREATE TRIGGER fail_restore BEFORE INSERT ON transactions BEGIN SELECT RAISE(ABORT, 'synthetic storage failure'); END;"
  );
  assert.throws(() => replaceDatabase(db, backup), /synthetic storage failure/);
  assert.deepEqual(captureBackup(db, preferences, backup.exportedAt), backup);
  assert.equal(
    db.select().from(appMetadata).where(eq(appMetadata.key, JOURNAL_KEY)).get(),
    undefined
  );
});
test("post-commit preference failure retains restore journal and retries safely", async (t) => {
  const { db, preferences } = await fixture(t);
  const backup = captureBackup(db, preferences);
  replaceDatabase(db, backup);
  await assert.rejects(
    finishPendingOperation(
      db,
      actions({
        savePreferences: async () => {
          throw Error("disk full");
        },
      })
    ),
    /disk full/
  );
  assert.ok(db.select().from(appMetadata).where(eq(appMetadata.key, JOURNAL_KEY)).get());
  let saved;
  await finishPendingOperation(
    db,
    actions({
      savePreferences: async (p) => {
        saved = p;
      },
    })
  );
  assert.deepEqual(saved, preferences);
  assert.deepEqual(captureBackup(db, saved, backup.exportedAt), backup);
  assert.equal(await finishPendingOperation(db, actions()), false);
});
test("deletion removes personal tables; cleanup recovery is idempotent, resets prefs and allows fresh zero-balance onboarding", async (t) => {
  const { db } = await fixture(t);
  deleteAccountDatabase(db, "DELETE");
  for (const key of ["userProfiles", "categories", "savingsGoals", "transactions", "budgets"])
    assert.equal(db.select().from(schema[key]).all().length, 0);
  let saved;
  let scrubbed = 0;
  await assert.rejects(
    finishPendingOperation(
      db,
      actions({
        savePreferences: async (p) => {
          saved = p;
        },
        cleanFiles: async () => {
          throw Error("cleanup failed");
        },
      })
    ),
    /cleanup failed/
  );
  assert.deepEqual(saved, createDefaultUserPreferences());
  await finishPendingOperation(
    db,
    actions({
      scrubDeletedPages: async () => {
        scrubbed++;
      },
    })
  );
  assert.equal(scrubbed, 1);
  assert.equal(db.select().from(appMetadata).all().length, 0);
  assert.equal(await finishPendingOperation(db, actions()), false);
  initializeLocalProfile(db, onboardedPreferences());
  assert.equal(db.select().from(transactions).all().length, 0);
  assert.equal(getLedgerSummary(db).availableBalanceCentavos, 0);
  assert.equal(db.select().from(schema.categories).all().length, 12);
});
test("operation gate blocks overlap and financial mutations; pending preferences block backup", async (t) => {
  const { db, preferences } = await fixture(t);
  await withDataOperation("backup", async () => {
    assert.throws(assertUserMutationAllowed, /progress/);
    assert.throws(() => initializeLocalProfile(db, preferences), /progress/);
    assert.throws(
      () => createSavingsGoal(db, { name: "Blocked", targetCentavos: 1, icon: "book" }),
      /progress/
    );
    await assert.rejects(
      withDataOperation("delete", async () => {}),
      /progress/
    );
    await assert.rejects(
      withUserWrite(async () => {}),
      /progress/
    );
  });
  await withUserWrite(async () => {
    await assert.rejects(
      withDataOperation("backup", async () => {}),
      /progress/
    );
  });
  requireRecovery(true);
  assert.throws(assertUserMutationAllowed, /progress/);
  await assert.rejects(
    withDataOperation("restore", async () => {}),
    /progress/
  );
  requireRecovery(false);
  assertUserMutationAllowed();
});
test("UTF-8 limits count multibyte and surrogate text without native polyfills", () => {
  for (const value of ["plain", "₱100", "你好", "😀", "\ud800", "\udc00", "é"])
    assert.equal(utf8ByteLength(value), Buffer.byteLength(value));
});
test("pending deletion survives connection closure and a failed residual cleanup", async (t) => {
  const { db, directory, closeDatabase } = await fixture(t);
  deleteAccountDatabase(db, "DELETE");
  closeDatabase();
  const reopened = new DatabaseSync(join(directory, "financial.sqlite"));
  try {
    const recovered = drizzle(new ExpoDatabaseAdapter(reopened), { schema });
    await assert.rejects(
      finishPendingOperation(
        recovered,
        actions({
          scrubDeletedPages: async () => {
            throw Error("checkpoint failed");
          },
        })
      ),
      /checkpoint failed/
    );
    assert.ok(recovered.select().from(appMetadata).where(eq(appMetadata.key, JOURNAL_KEY)).get());
    await finishPendingOperation(recovered, actions());
    assert.equal(recovered.select().from(appMetadata).all().length, 0);
    assert.equal(recovered.select().from(transactions).all().length, 0);
  } finally {
    reopened.close();
  }
});

test("file verification waits for the asynchronous write before reading", async () => {
  let finishWrite;
  let stored = "";
  let reads = 0;
  const raw = JSON.stringify({ name: "Synthetic", centavos: 12345 });
  const file = {
    write: (value) =>
      new Promise((resolve) => {
        finishWrite = () => {
          stored = value;
          resolve();
        };
      }),
    text: async () => {
      reads++;
      return stored;
    },
  };
  const pending = writeVerifiedBackup(file, raw);
  await Promise.resolve();
  assert.equal(reads, 0, "Reading before the write settles can falsely reject a good backup");
  finishWrite();
  await pending;
  assert.equal(reads, 1);
  assert.equal(stored, raw);
});

test("write failure propagates without reading; corrupted readback is rejected", async () => {
  let reads = 0;
  await assert.rejects(
    writeVerifiedBackup(
      {
        write: async () => {
          throw Error("storage full");
        },
        text: async () => {
          reads++;
          return "";
        },
      },
      "backup"
    ),
    /storage full/
  );
  assert.equal(reads, 0);
  await assert.rejects(
    writeVerifiedBackup({ write: async () => {}, text: async () => "truncated" }, "backup"),
    /could not be verified/
  );
});

test("startup recovery waits for an active operation and repeated calls share one recovery", async () => {
  let finishOperation;
  let firstRecovery;
  let secondRecovery;
  let runs = 0;
  const active = withDataOperation("restore", async () => {
    await new Promise((resolve) => {
      finishOperation = resolve;
    });
  });
  firstRecovery = runDataRecovery(async () => {
    assert.equal(getDataOperation(), "recovery");
    runs++;
  });
  secondRecovery = runDataRecovery(async () => {
    throw Error("duplicate recovery must not run");
  });
  assert.equal(firstRecovery, secondRecovery);
  await Promise.resolve();
  assert.equal(runs, 0);
  assert.equal(getDataOperation(), "restore");
  finishOperation();
  await active;
  await firstRecovery;
  assert.equal(runs, 1);
  assert.equal(getDataOperation(), null);
});

test("startup recovery waits for preference writes even if they fail", async () => {
  let finishWrite;
  let recovered = false;
  const active = withUserWrite(async () => {
    await new Promise((resolve) => {
      finishWrite = resolve;
    });
    throw Error("synthetic preference failure");
  });
  const failure = assert.rejects(active, /synthetic preference failure/);
  const recovery = runDataRecovery(async () => {
    recovered = true;
  });
  await Promise.resolve();
  assert.equal(recovered, false);
  finishWrite();
  await failure;
  await recovery;
  assert.equal(recovered, true);
  assert.equal(getDataOperation(), null);
});

test("failed recovery releases its lock and can be retried", async () => {
  await assert.rejects(
    runDataRecovery(async () => {
      throw Error("synthetic recovery failure");
    }),
    /synthetic recovery failure/
  );
  assert.equal(getDataOperation(), null);
  let retried = false;
  await runDataRecovery(async () => {
    retried = true;
  });
  assert.equal(retried, true);
});

test("direct device saving writes and verifies the chosen file; repeated saves preserve existing copies", async () => {
  const files = new Map([["RBC-Backup-2026-12-11.json", "existing backup"]]);
  const raw = JSON.stringify({ note: "Tuition ₱123.45", centavos: 12345 });
  const folder = {
    name: "RBC",
    list: () => [...files.keys()].map((name) => ({ name })),
    createFile: (name, mime) => {
      assert.equal(mime, "application/json");
      assert.equal(files.has(name), false);
      files.set(name, "");
      return {
        name,
        write: async (value) => {
          files.set(name, value);
        },
        text: async () => files.get(name),
        delete: () => files.delete(name),
      };
    },
  };
  const first = await saveBackupToFolder(async () => folder, raw, "RBC-Backup-2026-12-11.json");
  assert.deepEqual(first, { name: "RBC-Backup-2026-12-11 (2).json", folder: "RBC" });
  assert.equal(files.get(first.name), raw);
  const second = await saveBackupToFolder(async () => folder, raw, "RBC-Backup-2026-12-11.json");
  assert.equal(second.name, "RBC-Backup-2026-12-11 (3).json");
  assert.equal(files.get("RBC-Backup-2026-12-11.json"), "existing backup");
});

test("cancelled destination selection returns without saving; permission errors remain visible", async () => {
  for (const code of ["ERR_PICKER_CANCELLED", "ERR_FILE_PICKING_CANCELLED"]) {
    assert.equal(
      await saveBackupToFolder(
        async () => {
          throw Object.assign(Error("cancelled"), { code });
        },
        "{}",
        "backup.json"
      ),
      null
    );
  }
  await assert.rejects(
    saveBackupToFolder(
      async () => {
        throw Error("permission denied");
      },
      "{}",
      "backup.json"
    ),
    /permission denied/
  );
});

test("direct save failure removes only the newly created incomplete file", async () => {
  for (const failWrite of [true, false]) {
    const removed = [];
    const folder = {
      name: "RBC",
      list: () => [{ name: "backup.json" }],
      createFile: (name) => ({
        name,
        write: async () => {
          if (failWrite) throw Error("storage full");
        },
        text: async () => "truncated",
        delete: () => removed.push(name),
      }),
    };
    await assert.rejects(
      saveBackupToFolder(async () => folder, "{}", "backup.json"),
      failWrite ? /storage full/ : /could not be verified/
    );
    assert.deepEqual(removed, ["backup (2).json"]);
  }
});

test("deletion recovery finalizes checkpoint cursors before VACUUM and retains the journal on real cleanup failure", async (t) => {
  const { db, database } = await fixture(t);
  deleteAccountDatabase(db, "DELETE");
  const cursor = database.prepare("PRAGMA wal_checkpoint(TRUNCATE)").iterate();
  cursor.next();
  try {
    await assert.rejects(
      finishPendingOperation(
        db,
        actions({
          scrubDeletedPages: async () => {
            database.exec("VACUUM");
          },
        })
      ),
      /statements in progress|locked/
    );
    assert.ok(db.select().from(appMetadata).where(eq(appMetadata.key, JOURNAL_KEY)).get());
  } finally {
    cursor.return();
  }
  let activeReaders = 0;
  let vacuums = 0;
  const sqlite = {
    getFirstSync: (query) => {
      const reader = database.prepare(query).iterate();
      activeReaders++;
      try {
        return reader.next().value ?? null;
      } finally {
        reader.return();
        activeReaders--;
      }
    },
    execSync: (query) => {
      assert.equal(activeReaders, 0);
      database.exec(query);
      vacuums++;
    },
  };
  await finishPendingOperation(
    db,
    actions({ scrubDeletedPages: async () => scrubDeletedDatabasePages(sqlite) })
  );
  assert.equal(vacuums, 1);
  assert.equal(
    db.select().from(appMetadata).where(eq(appMetadata.key, JOURNAL_KEY)).get(),
    undefined
  );
  assert.equal(db.select().from(schema.userProfiles).all().length, 0);
  assert.equal(db.select().from(transactions).all().length, 0);
});

test("busy checkpoint still blocks cleanup success and does not run VACUUM", () => {
  let vacuumed = false;
  assert.throws(
    () =>
      scrubDeletedDatabasePages({
        getFirstSync: () => ({ busy: 1 }),
        execSync: () => {
          vacuumed = true;
        },
      }),
    /cleanup is busy/
  );
  assert.equal(vacuumed, false);
});

test("restore reads the picker-granted file directly without an out-of-sandbox cache copy", async (t) => {
  const { db, preferences } = await fixture(t);
  const backup = captureBackup(db, preferences);
  const raw = serializeBackup(backup);
  let reads = 0;
  const selected = {
    uri: "content://synthetic-provider/document/backup.json",
    size: Buffer.byteLength(raw),
    text: async () => {
      reads++;
      return raw;
    },
  };
  assert.deepEqual(await readPickedBackup(selected), backup);
  assert.equal(reads, 1);
  assert.deepEqual(captureBackup(db, preferences, backup.exportedAt), backup);
});

test("restore size/validation and permission failures remain nonmutating", async (t) => {
  const { db, preferences } = await fixture(t);
  const before = captureBackup(db, preferences);
  let reads = 0;
  await assert.rejects(
    readPickedBackup({
      size: MAX_BACKUP_BYTES + 1,
      text: async () => {
        reads++;
        return "";
      },
    }),
    /10 MB/
  );
  assert.equal(reads, 0);
  await assert.rejects(readPickedBackup({ size: 1, text: async () => "{" }), /JSON/);
  await assert.rejects(
    readPickedBackup({
      size: 1,
      text: async () => {
        throw Error("provider denied read");
      },
    }),
    /provider denied read/
  );
  assert.deepEqual(captureBackup(db, preferences, before.exportedAt), before);
});
