// Phase 07B synthetic proof only. Not the Android ledger or the Phase 07C repository.
export const DATABASE_NAME = "rbc-phase07b-synthetic";
export const DATABASE_VERSION = 2;
export type Appearance = "light" | "dark" | "system";
export interface Preferences {
  appearance: Appearance;
  reducedMotion: boolean;
  note: string;
  visits: number;
}
export interface Entry {
  id: string;
  amountCentavos: number;
  occurredOn: string;
}
export interface State {
  generation: number;
  revision: number;
}
export interface Snapshot {
  state: State;
  preferences: Preferences;
  entries: Entry[];
}
export const defaultPreferences = (): Preferences => ({
  appearance: "light",
  reducedMotion: false,
  note: "",
  visits: 0,
});

export function storageMessage(error: unknown): string {
  const name = error instanceof DOMException || error instanceof Error ? error.name : "";
  if (name === "QuotaExceededError")
    return "Browser storage is full. Free space and retry; no write was confirmed.";
  if (name === "StaleWriterError")
    return "This tab is out of date after a reset. Reload before writing.";
  if (name === "ConstraintError") return "Duplicate identifier: the entire write was rolled back.";
  if (name === "VersionError") return "A newer database exists. Reload the current app version.";
  return "Browser storage is unavailable or the operation failed. Retry without clearing your data.";
}

function request<T>(value: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    value.onsuccess = () => resolve(value.result);
    value.onerror = () => reject(value.error);
  });
}

// Resolve only after transaction completion, never at request success.
function transaction<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T>
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["control", "preferences", "entries"], mode);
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
          /* The failed request may already have aborted it. */
        }
      }
    );
  });
}

export function openDatabase(
  name = DATABASE_NAME,
  version = DATABASE_VERSION,
  onBlocked: () => void = () => {},
  onVersionChange: () => void = () => {},
  factory?: IDBFactory
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let opening: IDBOpenDBRequest;
    try {
      const availableFactory = factory ?? globalThis.indexedDB;
      if (!availableFactory) throw new DOMException("IndexedDB unavailable", "SecurityError");
      opening = availableFactory.open(name, version);
    } catch (error) {
      reject(error);
      return;
    }
    opening.onerror = () => reject(opening.error);
    opening.onblocked = onBlocked;
    opening.onupgradeneeded = (event) => {
      const db = opening.result;
      if (event.oldVersion < 1) {
        db.createObjectStore("entries", { keyPath: "id" });
        db.createObjectStore("preferences").put(defaultPreferences(), "main");
        db.createObjectStore("control").put(
          { generation: 1, revision: 0 } satisfies State,
          "state"
        );
      }
      // Non-destructive v1 -> v2 proof; preserve all records/preferences.
      if (event.oldVersion < 2 && version >= 2)
        db.createObjectStore("migrations").put("v2-preserves-v1", "proof");
    };
    opening.onsuccess = () => {
      const db = opening.result;
      db.onversionchange = () => {
        db.close();
        onVersionChange();
      };
      resolve(db);
    };
  });
}

export class ProofDatabase {
  constructor(readonly connection: IDBDatabase) {}
  close() {
    this.connection.close();
  }
  snapshot(): Promise<Snapshot> {
    return transaction(this.connection, "readonly", async (tx) => {
      const stateRequest = request<State>(tx.objectStore("control").get("state"));
      const prefsRequest = request<Preferences>(tx.objectStore("preferences").get("main"));
      const entriesRequest = request<Entry[]>(tx.objectStore("entries").getAll());
      const [state, preferences, entries] = await Promise.all([
        stateRequest,
        prefsRequest,
        entriesRequest,
      ]);
      return { state, preferences, entries };
    });
  }
  private mutate<T>(generation: number, work: (tx: IDBTransaction) => Promise<T>): Promise<T> {
    return transaction(this.connection, "readwrite", async (tx) => {
      const state = await request<State>(tx.objectStore("control").get("state"));
      if (state.generation !== generation)
        throw new DOMException("Stale generation", "StaleWriterError");
      const result = await work(tx);
      await request(
        tx.objectStore("control").put({ ...state, revision: state.revision + 1 }, "state")
      );
      return result;
    });
  }
  appendBatch(entries: Entry[], generation: number): Promise<void> {
    return this.mutate(generation, async (tx) => {
      for (const entry of entries) {
        if (
          !entry.id ||
          !Number.isSafeInteger(entry.amountCentavos) ||
          entry.amountCentavos <= 0 ||
          entry.amountCentavos > 99_999_999_999 ||
          !/^\d{4}-\d{2}-\d{2}$/.test(entry.occurredOn)
        )
          throw new Error("Invalid synthetic record");
        const [year, month, day] = entry.occurredOn.split("-").map(Number);
        const date = new Date(year, month - 1, day);
        if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
          throw new Error("Invalid date");
        await request(tx.objectStore("entries").add(entry));
      }
    });
  }
  savePreferences(preferences: Preferences, generation: number): Promise<void> {
    return this.mutate(generation, async (tx) => {
      if (
        !["light", "dark", "system"].includes(preferences.appearance) ||
        typeof preferences.reducedMotion !== "boolean" ||
        typeof preferences.note !== "string" ||
        preferences.note.length > 200 ||
        !Number.isSafeInteger(preferences.visits) ||
        preferences.visits < 0
      )
        throw new Error("Invalid preferences");
      await request(tx.objectStore("preferences").put(preferences, "main"));
    });
  }
  incrementVisits(generation: number): Promise<void> {
    return this.mutate(generation, async (tx) => {
      const preferences = await request<Preferences>(tx.objectStore("preferences").get("main"));
      if (!Number.isSafeInteger(preferences.visits + 1)) throw new Error("Counter overflow");
      await request(
        tx
          .objectStore("preferences")
          .put({ ...preferences, visits: preferences.visits + 1 }, "main")
      );
    });
  }
  reset(generation: number, confirmation: string): Promise<void> {
    if (confirmation !== "DELETE")
      return Promise.reject(new Error("Type DELETE to reset test data"));
    return transaction(this.connection, "readwrite", async (tx) => {
      const state = await request<State>(tx.objectStore("control").get("state"));
      if (state.generation !== generation)
        throw new DOMException("Stale generation", "StaleWriterError");
      await request(tx.objectStore("entries").clear());
      await request(tx.objectStore("preferences").put(defaultPreferences(), "main"));
      // Keep the tombstone generation; deleting the DB would permit old generation 1 writers.
      await request(
        tx
          .objectStore("control")
          .put({ generation: state.generation + 1, revision: state.revision + 1 }, "state")
      );
    });
  }
}

export { subscribeInvalidation } from "./invalidation";
