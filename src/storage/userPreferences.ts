export const USER_PREFERENCES_STORAGE_KEY = "rbc.userPreferences";
export const USER_PREFERENCES_VERSION = 3;
export const INITIAL_BALANCE_SOURCE_ID = "rbc-initial-balance-v1";

export type UserRole = "student" | "teacher" | "schoolStaff";
export type BudgetPeriod = "daily" | "weekly" | "monthly";
export type AppearancePreference = "system" | "light" | "dark";
export type MotionPreference = "system" | "reduced" | "full";

export interface PendingStartingBalance {
  sourceId: typeof INITIAL_BALANCE_SOURCE_ID;
  centavos: number;
  imported: boolean;
}

export interface UserPreferences {
  version: typeof USER_PREFERENCES_VERSION;
  onboardingComplete: boolean;
  role: UserRole | null;
  preferredName: string | null;
  preferredBudgetPeriod: BudgetPeriod;
  appearance: AppearancePreference;
  hideBalances: boolean;
  hapticsEnabled: boolean;
  motionPreference: MotionPreference;
  tutorialCompleted: boolean;
  tutorialDismissed: boolean;
  pendingStartingBalance: PendingStartingBalance | null;
}

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface UserPreferencesRepository {
  load(): Promise<UserPreferences>;
  save(preferences: UserPreferences): Promise<void>;
  markStartingBalanceImported(sourceId: string): Promise<boolean>;
}

export function createDefaultUserPreferences(): UserPreferences {
  return {
    version: USER_PREFERENCES_VERSION,
    onboardingComplete: false,
    role: null,
    preferredName: null,
    preferredBudgetPeriod: "monthly",
    appearance: "light",
    hideBalances: false,
    hapticsEnabled: true,
    motionPreference: "system",
    tutorialCompleted: false,
    tutorialDismissed: false,
    pendingStartingBalance: null,
  };
}

export function getStartupDestination(onboardingComplete: boolean): "/setup" | "/(tabs)" {
  return onboardingComplete ? "/(tabs)" : "/setup";
}

export function createUserPreferencesRepository(
  storage: KeyValueStorage
): UserPreferencesRepository {
  const load = async (): Promise<UserPreferences> => {
    const raw = await storage.getItem(USER_PREFERENCES_STORAGE_KEY);
    if (raw === null) {
      return createDefaultUserPreferences();
    }

    let storedValue: unknown;
    try {
      storedValue = JSON.parse(raw);
    } catch (error) {
      console.warn("Stored RBC preferences could not be parsed; using safe defaults.", error);
      return createDefaultUserPreferences();
    }

    const preferences = normalizeStoredPreferences(storedValue);
    if (isRecord(storedValue) && (storedValue.version === 1 || storedValue.version === 2)) {
      await storage.setItem(USER_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    }
    return preferences;
  };

  const save = async (preferences: UserPreferences): Promise<void> => {
    if (!isValidPreferences(preferences)) {
      throw new Error("Refusing to persist invalid RBC preferences.");
    }

    await storage.setItem(USER_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
  };

  const markStartingBalanceImported = async (sourceId: string): Promise<boolean> => {
    const preferences = await load();
    const pendingBalance = preferences.pendingStartingBalance;
    if (!pendingBalance) {
      return false;
    }
    if (pendingBalance.sourceId !== sourceId) {
      throw new Error("The starting-balance import key does not match the saved profile.");
    }
    if (pendingBalance.imported) {
      return false;
    }

    await save({
      ...preferences,
      pendingStartingBalance: { ...pendingBalance, imported: true },
    });
    return true;
  };

  return { load, save, markStartingBalanceImported };
}

function normalizeStoredPreferences(value: unknown): UserPreferences {
  if (!isRecord(value)) {
    console.warn("Stored RBC preferences have an unsupported version; using safe defaults.");
    return createDefaultUserPreferences();
  }
  const versionTwoValue =
    value.version === 1
      ? {
          ...value,
          version: 2,
          hideBalances: false,
          hapticsEnabled: true,
          motionPreference: "system",
        }
      : value;
  const migratedValue =
    versionTwoValue.version === 2
      ? {
          ...versionTwoValue,
          version: USER_PREFERENCES_VERSION,
          tutorialCompleted: false,
          tutorialDismissed: false,
        }
      : versionTwoValue;
  if (migratedValue.version !== USER_PREFERENCES_VERSION) {
    console.warn("Stored RBC preferences have an unsupported version; using safe defaults.");
    return createDefaultUserPreferences();
  }

  let invalid = false;
  const defaults = createDefaultUserPreferences();
  const role = isUserRole(migratedValue.role) ? migratedValue.role : null;
  const preferredBudgetPeriod = isBudgetPeriod(migratedValue.preferredBudgetPeriod)
    ? migratedValue.preferredBudgetPeriod
    : defaults.preferredBudgetPeriod;
  const appearance = isAppearancePreference(migratedValue.appearance)
    ? migratedValue.appearance
    : defaults.appearance;
  const hideBalances =
    typeof migratedValue.hideBalances === "boolean"
      ? migratedValue.hideBalances
      : defaults.hideBalances;
  const hapticsEnabled =
    typeof migratedValue.hapticsEnabled === "boolean"
      ? migratedValue.hapticsEnabled
      : defaults.hapticsEnabled;
  const motionPreference = isMotionPreference(migratedValue.motionPreference)
    ? migratedValue.motionPreference
    : defaults.motionPreference;
  const tutorialCompleted =
    typeof migratedValue.tutorialCompleted === "boolean"
      ? migratedValue.tutorialCompleted
      : defaults.tutorialCompleted;
  const tutorialDismissed =
    typeof migratedValue.tutorialDismissed === "boolean"
      ? migratedValue.tutorialDismissed
      : defaults.tutorialDismissed;
  let preferredName: string | null = null;
  if (
    typeof migratedValue.preferredName === "string" &&
    migratedValue.preferredName.trim().length <= 50
  ) {
    preferredName = migratedValue.preferredName.trim() || null;
  } else if (migratedValue.preferredName !== null) {
    invalid = true;
  }
  const pendingStartingBalance = parsePendingStartingBalance(migratedValue.pendingStartingBalance);
  let onboardingComplete = migratedValue.onboardingComplete === true;

  if (migratedValue.onboardingComplete !== true && migratedValue.onboardingComplete !== false) {
    invalid = true;
  }
  if (migratedValue.role !== null && !isUserRole(migratedValue.role)) {
    invalid = true;
  }
  if (!isBudgetPeriod(migratedValue.preferredBudgetPeriod)) {
    invalid = true;
  }
  if (!isAppearancePreference(migratedValue.appearance)) {
    invalid = true;
  }
  if (typeof migratedValue.hideBalances !== "boolean") {
    invalid = true;
  }
  if (typeof migratedValue.hapticsEnabled !== "boolean") {
    invalid = true;
  }
  if (!isMotionPreference(migratedValue.motionPreference)) {
    invalid = true;
  }
  if (typeof migratedValue.tutorialCompleted !== "boolean") {
    invalid = true;
  }
  if (typeof migratedValue.tutorialDismissed !== "boolean") {
    invalid = true;
  }
  if (migratedValue.pendingStartingBalance !== null && pendingStartingBalance === null) {
    invalid = true;
  }
  if (onboardingComplete && role === null) {
    onboardingComplete = false;
    invalid = true;
  }

  if (invalid) {
    console.warn("Invalid RBC preference fields were reset to safe defaults.");
  }

  return {
    version: USER_PREFERENCES_VERSION,
    onboardingComplete,
    role,
    preferredName,
    preferredBudgetPeriod,
    appearance,
    hideBalances,
    hapticsEnabled,
    motionPreference,
    tutorialCompleted,
    tutorialDismissed,
    pendingStartingBalance: onboardingComplete ? pendingStartingBalance : null,
  };
}

function parsePendingStartingBalance(value: unknown): PendingStartingBalance | null {
  if (
    !isRecord(value) ||
    value.sourceId !== INITIAL_BALANCE_SOURCE_ID ||
    typeof value.centavos !== "number" ||
    !Number.isSafeInteger(value.centavos) ||
    value.centavos <= 0 ||
    value.centavos > 99999999999 ||
    typeof value.imported !== "boolean"
  ) {
    return null;
  }

  return {
    sourceId: INITIAL_BALANCE_SOURCE_ID,
    centavos: value.centavos,
    imported: value.imported,
  };
}

export function isValidPreferences(value: UserPreferences): boolean {
  return (
    value.version === USER_PREFERENCES_VERSION &&
    typeof value.onboardingComplete === "boolean" &&
    (value.role === null || isUserRole(value.role)) &&
    (!value.onboardingComplete || value.role !== null) &&
    (value.preferredName === null ||
      (typeof value.preferredName === "string" &&
        value.preferredName === value.preferredName.trim() &&
        value.preferredName.length <= 50)) &&
    isBudgetPeriod(value.preferredBudgetPeriod) &&
    isAppearancePreference(value.appearance) &&
    typeof value.hideBalances === "boolean" &&
    typeof value.hapticsEnabled === "boolean" &&
    isMotionPreference(value.motionPreference) &&
    typeof value.tutorialCompleted === "boolean" &&
    typeof value.tutorialDismissed === "boolean" &&
    (value.pendingStartingBalance === null ||
      (value.onboardingComplete &&
        parsePendingStartingBalance(value.pendingStartingBalance) !== null))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUserRole(value: unknown): value is UserRole {
  return value === "student" || value === "teacher" || value === "schoolStaff";
}

function isBudgetPeriod(value: unknown): value is BudgetPeriod {
  return value === "daily" || value === "weekly" || value === "monthly";
}

function isAppearancePreference(value: unknown): value is AppearancePreference {
  return value === "system" || value === "light" || value === "dark";
}

function isMotionPreference(value: unknown): value is MotionPreference {
  return value === "system" || value === "reduced" || value === "full";
}
