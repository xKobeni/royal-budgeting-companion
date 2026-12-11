import type { SQLiteDatabase } from "expo-sqlite";

export function scrubDeletedDatabasePages(
  sqlite: Pick<SQLiteDatabase, "getFirstSync" | "execSync">
): void {
  const checkpoint = () => {
    // Expo's convenience helper finalizes its statement; Drizzle.get leaves
    // this one-row PRAGMA cursor active, preventing VACUUM on the connection.
    const result = sqlite.getFirstSync<{ busy: number }>("PRAGMA wal_checkpoint(TRUNCATE)");
    if (!result || result.busy !== 0) {
      throw new Error("Local data cleanup is busy. Restart RBC to finish recovery.");
    }
  };
  checkpoint();
  sqlite.execSync("VACUUM");
  checkpoint();
}
