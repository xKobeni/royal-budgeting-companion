import {
  FinancialCore,
  mutationMethods,
  type FinancialMethod,
} from "../../../../packages/shared/src/financialCore.ts";
import {
  emptyData,
  type BackupData,
  type BudgetRow,
  type CategoryRow,
  type GoalRow,
} from "../../../../packages/shared/src/entities.ts";
import {
  createDefaultUserPreferences,
  isValidPreferences,
  type UserPreferences,
} from "../../../../packages/shared/src/preferences.ts";
import {
  createBackup,
  validateBackup,
  type RbcBackup,
} from "../../../../packages/shared/src/backup.ts";
import { assertStorageConstraints } from "../../../../packages/shared/src/constraints.ts";
import { subscribeInvalidation } from "./invalidation";
import { reviewBackup } from "./backupReview";
import type {
  FinancialTransaction,
  TransactionDraft,
} from "../../../../packages/shared/src/contracts.ts";

export type TransactionChange =
  | { draft: TransactionDraft; original?: FinancialTransaction }
  | { original: FinancialTransaction; draft?: never };

export type PlanMethod =
  | "saveBudgetDefinition"
  | "removeBudgetDefinition"
  | "createSavingsGoal"
  | "updateSavingsGoal"
  | "archiveSavingsGoal"
  | "hideSavingsGoal"
  | "restoreSavingsGoal"
  | "deleteSavingsGoal"
  | "createFinancialCategory"
  | "updateFinancialCategory"
  | "archiveFinancialCategory"
  | "restoreFinancialCategory";

export type PlanRecord = BudgetRow | GoalRow | CategoryRow;

const editablePreferences = [
  "preferredName",
  "role",
  "preferredBudgetPeriod",
  "appearance",
  "hideBalances",
  "hapticsEnabled",
  "motionPreference",
  "tutorialCompleted",
  "tutorialDismissed",
] as const;
type PreferencesPatch = Partial<Pick<UserPreferences, (typeof editablePreferences)[number]>>;

export const FINANCIAL_DATABASE_NAME = "rbc-finances-browser";
export const FINANCIAL_DATABASE_VERSION = 2;
const tables = Object.keys(emptyData()) as (keyof BackupData)[];
const stores = [...tables, "preferences", "control"];
interface Control {
  generation: number;
  revision: number;
}
export interface RestoreReview {
  revision: number;
  acknowledgeHistory: boolean;
  emptyReplacementConfirmation?: string;
}
export interface FinancialSnapshot extends Control {
  data: BackupData;
  preferences: UserPreferences;
}
interface OpenOptions {
  name?: string;
  version?: number;
  factory?: IDBFactory;
  onBlocked?: () => void;
  onVersionChange?: () => void;
  onInvalidated?: () => void;
}
function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function openFinancialRepository(
  options: OpenOptions = {}
): Promise<BrowserFinancialRepository> {
  const connection = await new Promise<IDBDatabase>((resolve, reject) => {
    let opening: IDBOpenDBRequest;
    try {
      const factory = options.factory ?? globalThis.indexedDB;
      if (!factory) throw new DOMException("IndexedDB unavailable", "SecurityError");
      opening = factory.open(
        options.name ?? FINANCIAL_DATABASE_NAME,
        options.version ?? FINANCIAL_DATABASE_VERSION
      );
    } catch (error) {
      reject(error);
      return;
    }
    opening.onerror = () => reject(opening.error);
    opening.onblocked = () => options.onBlocked?.();
    opening.onupgradeneeded = (event) => {
      const db = opening.result;
      if (event.oldVersion < 1) {
        for (const name of tables)
          db.createObjectStore(name, { keyPath: name === "appMetadata" ? "key" : "id" });
        db.createObjectStore("preferences").put(createDefaultUserPreferences(), "main");
        db.createObjectStore("control").put(
          { generation: 1, revision: 0 } satisfies Control,
          "state"
        );
      }
      if (event.oldVersion < 2 && (options.version ?? FINANCIAL_DATABASE_VERSION) >= 2) {
        const tx = opening.transaction!;
        tx.objectStore("transactions").createIndex("occurredOn", "occurredOn");
        tx.objectStore("categories").createIndex("profileKind", ["profileId", "kind"]);
      }
    };
    opening.onsuccess = () => resolve(opening.result);
  });
  const repository = new BrowserFinancialRepository(connection, options);
  connection.onversionchange = () => {
    repository.close();
    options.onVersionChange?.();
  };
  try {
    const state = await repository.snapshot();
    repository.generation = state.generation;
    if (!state.preferences.onboardingComplete) repository.clearInvalidationHint();
    return repository;
  } catch (error) {
    repository.close();
    throw error;
  }
}

export class BrowserFinancialRepository {
  readonly connection: IDBDatabase;
  generation = 0;
  private invalidation: ReturnType<typeof subscribeInvalidation>;
  private readonly invalidationKey: string;
  constructor(connection: IDBDatabase, options: OpenOptions = {}) {
    this.connection = connection;
    this.invalidationKey = `rbc.financial.${connection.name}`;
    // Namespaced transport; no prototype records/database access is shared.
    this.invalidation = subscribeInvalidation(
      options.onInvalidated ?? (() => {}),
      this.invalidationKey
    );
  }
  close() {
    this.invalidation.close();
    this.connection.close();
  }
  clearInvalidationHint() {
    try {
      localStorage.removeItem(this.invalidationKey);
    } catch {
      // The token carries no user data. IndexedDB remains authoritative.
    }
  }
  private transact<T>(
    mode: IDBTransactionMode,
    work: (tx: IDBTransaction) => Promise<T>,
    strict = false
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const tx = strict
        ? this.connection.transaction(stores, mode, { durability: "strict" })
        : this.connection.transaction(stores, mode);
      let result: T;
      let failure: unknown;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(failure ?? tx.error ?? new DOMException("Transaction aborted", "AbortError"));
      tx.onerror = () => {
        failure ??= tx.error;
      };
      work(tx).then(
        (value) => {
          result = value;
        },
        (error) => {
          failure = error;
          try {
            tx.abort();
          } catch {
            /* An IDB request may already have aborted it. */
          }
        }
      );
    });
  }
  private async read(tx: IDBTransaction): Promise<FinancialSnapshot> {
    const rows = Promise.all(tables.map((name) => request(tx.objectStore(name).getAll())));
    const preferences = request<UserPreferences>(tx.objectStore("preferences").get("main"));
    const control = request<Control>(tx.objectStore("control").get("state"));
    const [values, p, c] = await Promise.all([rows, preferences, control]);
    if (
      !c ||
      !Number.isSafeInteger(c.generation) ||
      !Number.isSafeInteger(c.revision) ||
      c.generation < 1 ||
      c.revision < 0 ||
      !p ||
      !isValidPreferences(p)
    )
      throw new Error("Stored financial state is invalid. Retry without clearing records.");
    return {
      data: Object.fromEntries(tables.map((name, i) => [name, values[i]])) as unknown as BackupData,
      preferences: p,
      ...c,
    };
  }
  snapshot() {
    return this.transact("readonly", (tx) => this.read(tx));
  }
  private async write(tx: IDBTransaction, before: BackupData, after: BackupData) {
    assertStorageConstraints(after);
    for (const name of tables) {
      const key = (row: BackupData[keyof BackupData][number]) => ("id" in row ? row.id : row.key);
      const previous = new Map(before[name].map((row) => [key(row), JSON.stringify(row)]));
      const next = new Set(after[name].map(key));
      for (const row of before[name])
        if (!next.has(key(row))) await request(tx.objectStore(name).delete(key(row)));
      for (const row of after[name])
        if (previous.get(key(row)) !== JSON.stringify(row))
          await request(tx.objectStore(name).put(row));
    }
  }
  private async mutate<T>(
    work: (core: FinancialCore, state: FinancialSnapshot) => T,
    replace = false,
    expectedRevision?: number
  ): Promise<T> {
    const expectedGeneration = this.generation;
    const result = await this.transact(
      "readwrite",
      async (tx) => {
        const state = await this.read(tx);
        if (state.generation !== expectedGeneration)
          throw new DOMException("Reload after replacement or reset", "StaleWriterError");
        if (expectedRevision !== undefined && state.revision !== expectedRevision)
          throw new Error(
            "Local records changed during this review. Close and reopen it before continuing."
          );
        const working = Object.fromEntries(
          tables.map((name) => [name, state.data[name].map((row) => ({ ...row }))])
        ) as unknown as BackupData;
        const core = new FinancialCore(working);
        const result = work(core, state);
        await this.write(tx, state.data, core.data);
        await request(tx.objectStore("preferences").put(state.preferences, "main"));
        const control = {
          generation: state.generation + (replace ? 1 : 0),
          revision: state.revision + 1,
        };
        if (!Number.isSafeInteger(control.generation) || !Number.isSafeInteger(control.revision))
          throw new Error("Storage revision overflow");
        await request(tx.objectStore("control").put(control, "state"));
        return { result, generation: control.generation };
      },
      replace
    );
    this.generation = result.generation;
    this.invalidation.publish();
    return result.result;
  }
  async call<K extends FinancialMethod>(
    method: K,
    ...args: Parameters<FinancialCore[K]>
  ): Promise<ReturnType<FinancialCore[K]>> {
    if (method === "initializeLocalProfile")
      throw new Error("Use initialize to commit browser preferences and profile atomically.");
    const capturedArgs = structuredClone(args);
    const invoke = (core: FinancialCore) => {
      const fn = core[method] as (
        ...values: Parameters<FinancialCore[K]>
      ) => ReturnType<FinancialCore[K]>;
      return fn.apply(core, capturedArgs);
    };
    if (mutationMethods.has(method)) return this.mutate((core) => invoke(core));
    return invoke(new FinancialCore((await this.snapshot()).data));
  }
  async commitTransaction({ draft, original }: TransactionChange) {
    if (!original && draft) return this.call("createFinancialTransaction", draft);
    if (!original) throw new Error("Choose a transaction first.");
    return this.mutate((core) => {
      const row = core.data.transactions.find((entry) => entry.id === original.id);
      if (
        !row ||
        row.updatedAt !== original.updatedAt ||
        row.kind !== original.kind ||
        row.amountCentavos !== original.amountCentavos ||
        row.occurredOn !== original.occurredOn ||
        row.categoryId !== original.categoryId ||
        row.goalId !== original.goalId ||
        row.note !== original.note
      ) {
        throw new Error(
          "This transaction changed in another view. Close and reopen it to continue."
        );
      }
      return draft
        ? core.updateFinancialTransaction(original.id, draft)
        : core.deleteFinancialTransaction(original.id);
    });
  }
  async commitPlan<K extends PlanMethod>(
    method: K,
    args: Parameters<FinancialCore[K]>,
    original?: PlanRecord
  ) {
    if (!original) return this.call(method, ...args);
    return this.mutate((core) => {
      const rows =
        "period" in original
          ? core.data.budgets
          : "sortOrder" in original
            ? core.data.categories
            : core.data.savingsGoals;
      const current = rows.find((row) => row.id === original.id);
      if (JSON.stringify(current) !== JSON.stringify(original)) {
        throw new Error("This record changed in another view. Close and reopen it to continue.");
      }
      const apply = core[method] as (
        ...values: Parameters<FinancialCore[K]>
      ) => ReturnType<FinancialCore[K]>;
      return apply.apply(core, args);
    });
  }
  async initialize(preferences: UserPreferences, onlyNew = false): Promise<void> {
    const captured = structuredClone(preferences);
    return this.mutate((core, state) => {
      if (onlyNew && (core.data.userProfiles.length || state.preferences.onboardingComplete))
        throw new DOMException(
          "A local profile already exists. Reload to continue.",
          "ProfileExistsError"
        );
      if (!isValidPreferences(captured))
        throw new Error("Refusing to persist invalid RBC preferences.");
      state.preferences = {
        ...captured,
        pendingStartingBalance: captured.pendingStartingBalance
          ? { ...captured.pendingStartingBalance }
          : null,
      };
      if (captured.onboardingComplete) {
        core.initializeLocalProfile(captured);
        if (state.preferences.pendingStartingBalance)
          state.preferences.pendingStartingBalance.imported = true;
      } else if (core.data.userProfiles.length)
        throw new Error("Reset the local ledger before removing its profile.");
    });
  }
  savePreferences(preferences: UserPreferences) {
    return this.initialize(preferences);
  }
  createProfile(preferences: UserPreferences) {
    if (!preferences.onboardingComplete)
      return Promise.reject(new Error("Complete the local profile before saving."));
    return this.initialize(preferences, true);
  }
  patchPreferences(patch: PreferencesPatch) {
    const captured = structuredClone(patch);
    return this.mutate((core, state) => {
      if (!state.preferences.onboardingComplete || !core.data.userProfiles.length)
        throw new Error("A local profile is required.");
      if (Object.keys(captured).some((key) => !editablePreferences.some((field) => field === key)))
        throw new Error("Unsupported preference change.");
      const next = { ...state.preferences, ...captured };
      if (!isValidPreferences(next)) throw new Error("Invalid preferences.");
      core.initializeLocalProfile(next);
      state.preferences = next;
    });
  }
  async backup(exportedAt = new Date().toISOString()): Promise<RbcBackup> {
    const s = await this.snapshot();
    return createBackup(s.data, s.preferences, exportedAt);
  }
  async replaceBackup(backup: RbcBackup, review?: RestoreReview): Promise<void> {
    const valid = validateBackup(structuredClone(backup));
    if (review && reviewBackup(valid).length && !review.acknowledgeHistory)
      throw new Error("Acknowledge the historical savings warning before restoring.");
    return this.mutate(
      (core, state) => {
        if (
          review &&
          state.preferences.onboardingComplete &&
          !valid.preferences.onboardingComplete &&
          review.emptyReplacementConfirmation !== "DELETE"
        )
          throw new Error("Type DELETE to replace your local profile with an empty backup.");
        for (const name of tables)
          core.data[name] = valid.data[name].map((row) => ({ ...row })) as never;
        state.preferences = {
          ...valid.preferences,
          pendingStartingBalance: valid.preferences.pendingStartingBalance
            ? { ...valid.preferences.pendingStartingBalance }
            : null,
        };
      },
      true,
      review?.revision
    );
  }
  async reset(confirmation: string, expectedRevision?: number): Promise<void> {
    if (confirmation !== "DELETE")
      return Promise.reject(new Error("Type DELETE to confirm local account deletion."));
    await this.mutate(
      (core, state) => {
        for (const name of tables) core.data[name] = [];
        state.preferences = createDefaultUserPreferences();
      },
      true,
      expectedRevision
    );
    this.clearInvalidationHint();
  }
}
