export type DataOperation = "backup" | "select" | "restore" | "delete" | "recovery";
let operation: DataOperation | null = null;
let writers = 0;
let recoveryRequired = false;
const listeners = new Set<() => void>();
const reloadListeners = new Set<() => void>();
const idleWaiters = new Set<() => void>();
let recoveryPromise: Promise<void> | null = null;

function notifyIdle(): void {
  if (operation || writers) return;
  for (const resolve of idleWaiters) resolve();
  idleWaiters.clear();
}

export function runDataRecovery(work: () => Promise<void>): Promise<void> {
  if (recoveryPromise) return recoveryPromise;
  // Assign before starting work so synchronous/repeated startup calls share it.
  recoveryPromise = Promise.resolve()
    .then(async () => {
      while (operation || writers) {
        await new Promise<void>((resolve) => idleWaiters.add(resolve));
      }
      await withDataOperation("recovery", work);
    })
    .finally(() => {
      recoveryPromise = null;
    });
  return recoveryPromise;
}
export const getDataOperation = () => operation;
export function subscribeDataOperation(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function subscribeProfileReload(listener: () => void): () => void {
  reloadListeners.add(listener);
  return () => {
    reloadListeners.delete(listener);
  };
}
export function requestProfileReload(): void {
  reloadListeners.forEach((listener) => listener());
}
export function requireRecovery(required: boolean): void {
  recoveryRequired = required;
}
export function assertUserMutationAllowed(): void {
  if (operation || recoveryRequired)
    throw new Error("Data management is in progress. Please wait.");
}
export async function withUserWrite<T>(work: () => Promise<T>): Promise<T> {
  assertUserMutationAllowed();
  if (writers) throw new Error("Another change is being saved. Please try again.");
  writers++;
  try {
    return await work();
  } finally {
    writers--;
    notifyIdle();
  }
}
export async function withDataOperation<T>(
  kind: DataOperation,
  work: () => Promise<T>
): Promise<T> {
  if (operation || writers || (recoveryRequired && kind !== "recovery")) {
    throw new Error("Another data operation is in progress. Please wait and try again.");
  }
  operation = kind;
  listeners.forEach((listener) => listener());
  try {
    return await work();
  } finally {
    operation = null;
    listeners.forEach((listener) => listener());
    notifyIdle();
  }
}
