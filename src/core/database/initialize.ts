import { assertUserMutationAllowed } from "../dataManagement/operation.ts";
import { eq } from "drizzle-orm";

import { assertValidAmount } from "../financial/ledger.ts";
import { INITIAL_BALANCE_SOURCE_ID, type UserPreferences } from "../../storage/userPreferences.ts";

import { getDefaultCategories } from "./categories.ts";
import type { FinancialDatabase } from "./types";
import { categories, transactions, userProfiles } from "./schema.ts";

const LOCAL_PROFILE_ID = "local";

export function initializeLocalProfile(
  db: FinancialDatabase,
  preferences: UserPreferences
): boolean {
  assertUserMutationAllowed();
  if (!preferences.onboardingComplete || !preferences.role) {
    throw new Error("Complete the local profile before initializing financial storage.");
  }
  const role = preferences.role;

  const timestamp = new Date().toISOString();
  const startingBalance =
    preferences.pendingStartingBalance?.imported === false
      ? preferences.pendingStartingBalance
      : null;
  const needsStartingBalanceAcknowledgment = startingBalance !== null;

  if (startingBalance) {
    if (startingBalance.sourceId !== INITIAL_BALANCE_SOURCE_ID) {
      throw new Error("The starting-balance import key is not recognized.");
    }
    assertValidAmount(startingBalance.centavos);
  }

  db.transaction((tx) => {
    const existingProfile = tx
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.id, LOCAL_PROFILE_ID))
      .get();

    const profileValues = {
      role,
      preferredName: preferences.preferredName,
      currency: "PHP",
      preferredPeriod: preferences.preferredBudgetPeriod,
      appearance: preferences.appearance,
      updatedAt: timestamp,
    };

    if (existingProfile) {
      if (
        existingProfile.role !== role ||
        existingProfile.preferredName !== preferences.preferredName ||
        existingProfile.preferredPeriod !== preferences.preferredBudgetPeriod ||
        existingProfile.appearance !== preferences.appearance
      ) {
        tx.update(userProfiles)
          .set(profileValues)
          .where(eq(userProfiles.id, LOCAL_PROFILE_ID))
          .run();
      }
    } else {
      tx.insert(userProfiles)
        .values({
          id: LOCAL_PROFILE_ID,
          ...profileValues,
          createdAt: timestamp,
        })
        .run();
    }

    const defaults = getDefaultCategories(role).map((category) => ({
      ...category,
      profileId: LOCAL_PROFILE_ID,
      createdAt: timestamp,
    }));
    tx.insert(categories).values(defaults).onConflictDoNothing().run();

    if (startingBalance) {
      tx.insert(transactions)
        .values({
          id: `opening:${startingBalance.sourceId}`,
          profileId: LOCAL_PROFILE_ID,
          categoryId: null,
          goalId: null,
          kind: "opening",
          amountCentavos: startingBalance.centavos,
          occurredOn: getToday(),
          note: "Starting balance",
          sourceId: startingBalance.sourceId,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .onConflictDoNothing()
        .run();
    }
  });

  return needsStartingBalanceAcknowledgment;
}

function getToday(): string {
  const now = new Date();
  return [
    now.getFullYear().toString().padStart(4, "0"),
    (now.getMonth() + 1).toString().padStart(2, "0"),
    now.getDate().toString().padStart(2, "0"),
  ].join("-");
}
