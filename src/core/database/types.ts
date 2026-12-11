import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";
import type { SQLiteDatabase } from "expo-sqlite";

import type { schema } from "./schema";

export type FinancialDatabase = ExpoSQLiteDatabase<typeof schema> & { $client: SQLiteDatabase };
