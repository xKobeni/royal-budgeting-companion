import {
  USER_PREFERENCES_STORAGE_KEY,
  createDefaultUserPreferences,
  isValidPreferences,
  normalizeStoredPreferences,
  type UserPreferences,
  type KeyValueStorage,
  type UserPreferencesRepository,
} from "../../packages/shared/src/preferences.ts";
export * from "../../packages/shared/src/preferences.ts";
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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
