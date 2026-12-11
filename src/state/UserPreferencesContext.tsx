import { withUserWrite } from "@/core/dataManagement/operation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type JSX,
  type ReactNode,
} from "react";

import { userPreferencesRepository } from "@/storage/nativeUserPreferences";
import type { UserPreferences } from "@/storage/userPreferences";
import { initializeFinancialStorage } from "@/core/database/client";

interface UserPreferencesContextValue {
  preferences: UserPreferences;
  savePreferences: (preferences: UserPreferences) => Promise<void>;
}

const UserPreferencesContext = createContext<UserPreferencesContextValue | null>(null);

export function UserPreferencesProvider({
  initialPreferences,
  children,
}: {
  initialPreferences: UserPreferences;
  children: ReactNode;
}): JSX.Element {
  const [preferences, setPreferences] = useState(initialPreferences);

  const savePreferences = useCallback(
    async (nextPreferences: UserPreferences) =>
      withUserWrite(async () => {
        const balanceChanged =
          preferences.pendingStartingBalance?.sourceId !==
            nextPreferences.pendingStartingBalance?.sourceId ||
          preferences.pendingStartingBalance?.centavos !==
            nextPreferences.pendingStartingBalance?.centavos ||
          preferences.pendingStartingBalance?.imported !==
            nextPreferences.pendingStartingBalance?.imported;
        await userPreferencesRepository.save(nextPreferences);
        if (
          preferences.onboardingComplete !== nextPreferences.onboardingComplete ||
          preferences.role !== nextPreferences.role ||
          preferences.preferredName !== nextPreferences.preferredName ||
          preferences.preferredBudgetPeriod !== nextPreferences.preferredBudgetPeriod ||
          preferences.appearance !== nextPreferences.appearance ||
          balanceChanged
        ) {
          await initializeFinancialStorage(nextPreferences);
        }
        setPreferences(await userPreferencesRepository.load());
      }),
    [preferences]
  );

  const value = useMemo(() => ({ preferences, savePreferences }), [preferences, savePreferences]);

  return (
    <UserPreferencesContext.Provider value={value}>{children}</UserPreferencesContext.Provider>
  );
}

export function useUserPreferences(): UserPreferencesContextValue {
  const context = useContext(UserPreferencesContext);
  if (!context) {
    throw new Error("useUserPreferences must be used inside UserPreferencesProvider");
  }
  return context;
}
