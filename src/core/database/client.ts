import * as SQLite from "expo-sqlite";
import { drizzle } from "drizzle-orm/expo-sqlite";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";

import { userPreferencesRepository } from "@/storage/nativeUserPreferences";
import type { UserPreferences } from "@/storage/userPreferences";

import migrations from "./migrations/migrations";
import { initializeLocalProfile } from "./initialize";
import { schema } from "./schema";
import type { FinancialDatabase } from "./types";

const DATABASE_NAME = "rbc-finances.db";

let databasePromise: Promise<FinancialDatabase> | null = null;

export async function initializeFinancialStorage(preferences: UserPreferences): Promise<void> {
  if (!preferences.onboardingComplete || !preferences.role) {
    return;
  }

  const db = await getFinancialDatabase();
  const needsAcknowledgment = initializeLocalProfile(db, preferences);
  if (needsAcknowledgment && preferences.pendingStartingBalance) {
    await userPreferencesRepository.markStartingBalanceImported(
      preferences.pendingStartingBalance.sourceId
    );
  }
}

export function getFinancialDatabase(): Promise<FinancialDatabase> {
  if (!databasePromise) {
    databasePromise = openDatabase().catch((error: unknown) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

async function openDatabase(): Promise<FinancialDatabase> {
  const sqlite = await SQLite.openDatabaseAsync(DATABASE_NAME);
  try {
    await sqlite.execAsync(
      "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA secure_delete = ON;"
    );
    const db = drizzle(sqlite, { schema });
    await migrate(db, migrations);
    return db;
  } catch (error) {
    await sqlite.closeAsync();
    throw error;
  }
}
