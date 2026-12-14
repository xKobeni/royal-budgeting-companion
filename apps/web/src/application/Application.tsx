import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from "react";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { Uniwind } from "uniwind";
import {
  openFinancialRepository,
  type BrowserFinancialRepository,
  type FinancialSnapshot,
  type TransactionChange,
  type PlanMethod,
  type PlanRecord,
  type RestoreReview,
} from "../storage/financialRepository";
import type { RbcBackup } from "../../../../packages/shared/src/backup.ts";
import type { FinancialCore } from "../../../../packages/shared/src/financialCore.ts";
import type { UserPreferences } from "../../../../packages/shared/src/preferences.ts";
import { Brand, Crest, Primary } from "./ui";

type Phase =
  "opening" | "preferences" | "new" | "ready" | "blocked" | "external" | "incompatible" | "error";
interface AppState {
  phase: Phase;
  snapshot: FinancialSnapshot | null;
  message: string;
}
interface ApplicationValue extends AppState {
  draft: SetupDraft;
  setDraft: Dispatch<SetStateAction<SetupDraft>>;
  transitionAt: RefObject<number>;
  complete: (p: UserPreferences) => Promise<void>;
  patch: (p: Parameters<BrowserFinancialRepository["patchPreferences"]>[0]) => Promise<void>;
  commitTransaction: (change: TransactionChange) => Promise<void>;
  commitPlan: <K extends PlanMethod>(
    method: K,
    args: Parameters<FinancialCore[K]>,
    original?: PlanRecord
  ) => Promise<void>;
  exportBackup: () => Promise<RbcBackup>;
  restoreBackup: (backup: RbcBackup, review: RestoreReview) => Promise<void>;
  deleteAccount: (confirmation: string, revision: number) => Promise<void>;
}
interface SetupDraft {
  direction: 1 | -1;
  role: UserPreferences["role"];
  name: string;
  period: UserPreferences["preferredBudgetPeriod"];
  appearance: UserPreferences["appearance"];
  amount: string;
}
const emptyDraft: SetupDraft = {
  direction: 1,
  role: null,
  name: "",
  period: "monthly",
  appearance: "light",
  amount: "",
};
const ApplicationContext = createContext<ApplicationValue | null>(null);
export function useApplication() {
  const value = useContext(ApplicationContext);
  if (!value) throw new Error("Application provider required");
  return value;
}
function classify(snapshot: FinancialSnapshot): "new" | "ready" {
  const initialized = snapshot.preferences.onboardingComplete;
  if (
    initialized !== (snapshot.data.userProfiles.length === 1) ||
    (!initialized &&
      Object.entries(snapshot.data).some(([name, rows]) => name !== "appMetadata" && rows.length))
  )
    throw new Error("Stored profile and records disagree. Retry without clearing your records.");
  return initialized ? "ready" : "new";
}
export function Application({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>({
    phase: "opening",
    snapshot: null,
    message: "Opening your local records…",
  });
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<SetupDraft>(emptyDraft);
  const transitionAt = useRef(0);
  const [held, setHeld] = useState(false);
  const [splashExiting, setSplashExiting] = useState(false);
  const [fonts, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  const repository = useRef<BrowserFinancialRepository | null>(null);
  const current = useRef<FinancialSnapshot | null>(null);
  const replacing = useRef(false);
  const recoveryUrl = useRef<string | null>(null);
  const epoch = useRef(0);
  useEffect(() => {
    const exit = setTimeout(() => setSplashExiting(true), 2200);
    const timer = setTimeout(() => setHeld(true), 2500);
    return () => {
      clearTimeout(exit);
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    document
      .querySelector('meta[name="viewport"]')
      ?.setAttribute(
        "content",
        "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"
      );
  }, []);
  useEffect(() => {
    const resume = (event: PageTransitionEvent) => {
      if (event.persisted && replacing.current) window.location.reload();
    };
    window.addEventListener("pageshow", resume);
    return () => window.removeEventListener("pageshow", resume);
  }, []);
  const fail = useCallback((error: unknown) => {
    const name = error instanceof Error ? error.name : "Error";
    if (name === "StaleWriterError") recoveryUrl.current ??= window.location.href;
    setState({
      phase:
        name === "StaleWriterError"
          ? "external"
          : name === "VersionError" || name === "InvalidStateError"
            ? "incompatible"
            : "error",
      snapshot: null,
      message:
        name === "StaleWriterError"
          ? "Your local records were reset or restored in another tab. Reload before continuing."
          : error instanceof Error
            ? error.message
            : "Local storage could not be opened.",
    });
  }, []);
  const refresh = useCallback(
    async (db: BrowserFinancialRepository) => {
      if (replacing.current) return;
      const next = await db.snapshot();
      if (replacing.current || repository.current !== db) return;
      if (current.current && current.current.generation !== next.generation) {
        db.close();
        repository.current = null;
        fail(new DOMException("External reset or restoration", "StaleWriterError"));
        return;
      }
      if (current.current && next.revision < current.current.revision) return;
      const phase = classify(next);
      current.current = next;
      setState({ phase, snapshot: next, message: "" });
    },
    [fail]
  );
  useEffect(() => {
    const turn = ++epoch.current;
    let opened: BrowserFinancialRepository | null = null;
    let stopped = false;
    current.current = null;
    const timeout = setTimeout(() => {
      if (epoch.current === turn && !opened) {
        stopped = true;
        fail(
          new Error("Opening local storage is taking too long. Close other RBC tabs, then retry.")
        );
      }
    }, 15000);
    void openFinancialRepository({
      onBlocked: () => {
        if (!stopped) {
          clearTimeout(timeout);
          setState({
            phase: "blocked",
            snapshot: null,
            message: "A database upgrade is blocked. Close other RBC tabs, then retry.",
          });
        }
      },
      onVersionChange: () => {
        if (!stopped) {
          repository.current = null;
          setState({
            phase: "incompatible",
            snapshot: null,
            message: "The local database connection changed. Reload to use the current version.",
          });
        }
      },
      onInvalidated: () => {
        if (!stopped && opened && repository.current === opened) void refresh(opened).catch(fail);
      },
    })
      .then(async (db) => {
        if (stopped || epoch.current !== turn) {
          db.close();
          return;
        }
        opened = db;
        repository.current = db;
        clearTimeout(timeout);
        setState({
          phase: "preferences",
          snapshot: null,
          message: "Loading your profile and preferences…",
        });
        await refresh(db);
      })
      .catch((error) => {
        if (!stopped && epoch.current === turn) fail(error);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      stopped = true;
      clearTimeout(timeout);
      opened?.close();
      if (repository.current === opened) repository.current = null;
    };
  }, [attempt, fail, refresh]);
  useEffect(() => {
    const p = state.snapshot?.preferences;
    const appearance = p?.appearance ?? "light";
    document.documentElement.dataset.appearance = appearance;
    document.documentElement.dataset.motion = p?.motionPreference ?? "system";
    Uniwind.setTheme(appearance);
  }, [state.snapshot?.preferences]);
  const complete = async (p: UserPreferences) => {
    const db = repository.current;
    if (!db) throw new Error("Reload your local profile before continuing.");
    try {
      await db.createProfile(p);
      await refresh(db);
    } catch (error) {
      if (error instanceof Error && error.name === "ProfileExistsError") {
        await refresh(db);
        return;
      }
      if (error instanceof Error && error.name === "StaleWriterError") fail(error);
      throw error;
    }
  };
  const patch: ApplicationValue["patch"] = async (p) => {
    const db = repository.current;
    if (!db) throw new Error("Reload your local profile before continuing.");
    try {
      await db.patchPreferences(p);
      await refresh(db);
    } catch (error) {
      if (error instanceof Error && error.name === "StaleWriterError") fail(error);
      throw error;
    }
  };
  const commitTransaction: ApplicationValue["commitTransaction"] = async (change) => {
    const db = repository.current;
    if (!db) throw new Error("Reload your local profile before continuing.");
    try {
      await db.commitTransaction(change);
    } catch (error) {
      if (error instanceof Error && error.name === "StaleWriterError") fail(error);
      throw error;
    }
    await refresh(db).catch(fail);
  };
  const commitPlan: ApplicationValue["commitPlan"] = async (method, args, original) => {
    const db = repository.current;
    if (!db) throw new Error("Reload your local profile before continuing.");
    try {
      await db.commitPlan(method, args, original);
    } catch (error) {
      if (error instanceof Error && error.name === "StaleWriterError") fail(error);
      throw error;
    }
    await refresh(db).catch(fail);
  };
  const exportBackup = () => {
    const db = repository.current;
    if (!db || replacing.current) throw new Error("Local records are unavailable.");
    return db.backup();
  };
  async function replaceLocalData(
    destination: "/home" | "/setup",
    commit: (db: BrowserFinancialRepository) => Promise<void>
  ) {
    const db = repository.current;
    if (!db || replacing.current) throw new Error("Local records are unavailable.");
    replacing.current = true;
    try {
      await commit(db);
    } catch (error) {
      replacing.current = false;
      if (error instanceof Error && error.name === "StaleWriterError") {
        fail(error);
      } else {
        void refresh(db).catch(fail);
      }
      throw error;
    }
    // Discard in-memory drafts and route state after the durable commit.
    current.current = null;
    setDraft(emptyDraft);
    setState({ phase: "opening", snapshot: null, message: "Reloading local records…" });
    window.location.replace(destination);
  }
  const error = ["error", "blocked", "external", "incompatible"].includes(state.phase) || fontError;
  const loading = !held || !fonts || ["opening", "preferences"].includes(state.phase);
  return (
    <ApplicationContext.Provider
      value={{
        ...state,
        draft,
        setDraft,
        transitionAt,
        phase:
          loading && (state.phase === "new" || state.phase === "ready")
            ? "preferences"
            : state.phase,
        complete,
        patch,
        commitTransaction,
        commitPlan,
        exportBackup,
        restoreBackup: (backup, review) =>
          replaceLocalData(backup.preferences.onboardingComplete ? "/home" : "/setup", (db) =>
            db.replaceBackup(backup, review)
          ),
        deleteAccount: (confirmation, revision) =>
          replaceLocalData("/setup", (db) => db.reset(confirmation, revision)),
      }}
    >
      {/* Keep Expo Router mounted; route guards withhold records until readiness. */}
      <div hidden={!!error || loading}>{children}</div>
      {error ? (
        <main className="rbc-error" role="alert">
          <Brand />
          <h1>
            {state.phase === "blocked"
              ? "Close another RBC tab"
              : state.phase === "external"
                ? "Your local records changed"
                : state.phase === "incompatible"
                  ? "Reload your connection"
                  : "Unable to open local records"}
          </h1>
          <p>{fontError ? "A bundled font could not load. Reload to retry." : state.message}</p>
          <p>Your records have not been replaced. No new profile will be created here.</p>
          <Primary
            onPress={() => {
              if (state.phase === "external" && recoveryUrl.current) {
                window.location.replace(recoveryUrl.current);
                return;
              }
              if (fontError) {
                window.location.reload();
                return;
              }
              setDraft(emptyDraft);
              transitionAt.current = 0;
              setState({
                phase: "opening",
                snapshot: null,
                message: "Opening your local records…",
              });
              setAttempt((n) => n + 1);
            }}
          >
            Reload local profile
          </Primary>
        </main>
      ) : loading ? (
        <div
          className={`rbc-splash ${splashExiting && !held && fonts && ["new", "ready"].includes(state.phase) ? "is-exiting" : ""}`}
          role="status"
          aria-label="Starting RBC"
        >
          <svg className="rbc-splash-background" width="100%" height="100%" aria-hidden="true">
            <defs>
              <linearGradient id="rbc-splash-gradient" x1="10%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor="var(--splash-start)" />
                <stop offset="56%" stopColor="var(--splash-middle)" />
                <stop offset="100%" stopColor="var(--splash-end)" />
              </linearGradient>
            </defs>
            <rect width="100%" height="100%" fill="url(#rbc-splash-gradient)" />
          </svg>
          <div className="rbc-splash-crest">
            <Crest size={104} />
          </div>
          <h1>RBC</h1>
          <strong>Royal Budgeting Companion</strong>
          <p>Make every peso count.</p>
          <div className="rbc-splash-track" aria-hidden="true">
            <span />
          </div>
          {held && (
            <p className="rbc-real-loading">{!fonts ? "Loading bundled fonts…" : state.message}</p>
          )}
        </div>
      ) : null}
    </ApplicationContext.Provider>
  );
}
