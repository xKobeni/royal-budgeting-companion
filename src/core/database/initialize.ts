import { callFinancialCore } from "./sharedAdapter.ts";
import type { FinancialDatabase } from "./types.ts";
import type { UserPreferences } from "../../../packages/shared/src/preferences.ts";
export function initializeLocalProfile(
  db: FinancialDatabase,
  preferences: UserPreferences
): boolean {
  return callFinancialCore(db, "initializeLocalProfile", preferences);
}
