import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { eq } from "drizzle-orm";
import { Platform } from "react-native";
import { getFinancialDatabase } from "../database/client";
import { scrubDeletedDatabasePages } from "../database/maintenance";
import { appMetadata } from "../database/schema";
import { userPreferencesRepository } from "../../storage/nativeUserPreferences";
import { USER_PREFERENCES_STORAGE_KEY } from "../../storage/userPreferences";
import { getLocalDateString } from "../financial/ledger";
import {
  captureBackup,
  deleteAccountDatabase,
  finishPendingOperation,
  LAST_BACKUP_KEY,
  readPickedBackup,
  replaceDatabase,
  serializeBackup,
  saveBackupToFolder,
  validateBackup,
  writeVerifiedBackup,
  type RbcBackup,
} from "./backup";
import {
  requestProfileReload,
  requireRecovery,
  runDataRecovery,
  withDataOperation,
} from "./operation";

function nativeOnly(): void {
  if (Platform.OS === "web")
    throw new Error("Backup files are available in the Android and iOS app.");
}
export async function cleanDataFiles(): Promise<void> {
  nativeOnly();
  // Only these app-private directories belong to RBC export/import flows.
  for (const name of ["rbc-backups", "DocumentPicker"]) {
    const directory = new Directory(Paths.cache, name);
    if (directory.exists) directory.delete();
  }
}
async function recoveryActions() {
  const db = await getFinancialDatabase();
  return {
    savePreferences: async (preferences: RbcBackup["preferences"]) => {
      await AsyncStorage.setItem(USER_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    },
    cleanFiles: cleanDataFiles,
    scrubDeletedPages: async () => {
      scrubDeletedDatabasePages(db.$client);
    },
  };
}
export function recoverDataManagement(): Promise<void> {
  return runDataRecovery(async () => {
    const db = await getFinancialDatabase();
    requireRecovery(true);
    await finishPendingOperation(db, await recoveryActions());
    if (Platform.OS !== "web") await cleanDataFiles();
    requireRecovery(false);
  });
}
export async function createNativeBackup(): Promise<string> {
  nativeOnly();
  return withDataOperation("backup", async () => {
    if (!(await Sharing.isAvailableAsync()))
      throw new Error("File sharing is unavailable on this device.");
    const db = await getFinancialDatabase();
    const backup = captureBackup(db, await userPreferencesRepository.load());
    const raw = serializeBackup(backup);
    const directory = new Directory(
      Paths.cache,
      "rbc-backups",
      backup.exportedAt.replace(/[:.]/g, "-")
    );
    directory.create({ intermediates: true, idempotent: true });
    const file = new File(directory, `RBC-Backup-${getLocalDateString()}.json`);
    let shared = false;
    try {
      file.create({ overwrite: true });
      await writeVerifiedBackup(file, raw);
      db.insert(appMetadata)
        .values({ key: LAST_BACKUP_KEY, value: backup.exportedAt, updatedAt: backup.exportedAt })
        .onConflictDoUpdate({
          target: appMetadata.key,
          set: { value: backup.exportedAt, updatedAt: backup.exportedAt },
        })
        .run();
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        UTI: "public.json",
        dialogTitle: "Keep your RBC backup in a safe location",
      });
      shared = true;
      return backup.exportedAt;
    } finally {
      // Android can resolve at handoff, before the receiving app reads the URI.
      // Retain that cache copy until next startup or an explicit restore/delete.
      if (!shared && file.exists) file.delete();
    }
  });
}
export async function saveNativeBackup(): Promise<{ name: string; folder: string } | null> {
  nativeOnly();
  return withDataOperation("backup", async () => {
    const db = await getFinancialDatabase();
    const backup = captureBackup(db, await userPreferencesRepository.load());
    const saved = await saveBackupToFolder(
      () => Directory.pickDirectoryAsync(),
      serializeBackup(backup),
      `RBC-Backup-${getLocalDateString()}.json`
    );
    if (saved) {
      db.insert(appMetadata)
        .values({ key: LAST_BACKUP_KEY, value: backup.exportedAt, updatedAt: backup.exportedAt })
        .onConflictDoUpdate({
          target: appMetadata.key,
          set: { value: backup.exportedAt, updatedAt: backup.exportedAt },
        })
        .run();
    }
    return saved;
  });
}
export async function selectNativeBackup(): Promise<RbcBackup | null> {
  nativeOnly();
  return withDataOperation("select", async () => {
    // Use FileSystem's picker and its granted URI. DocumentPicker's Android
    // cache copy can sit outside the experience sandbox in Expo Go.
    const result = await File.pickFileAsync({
      mimeTypes: ["application/json", "text/plain", "application/octet-stream"],
      multipleFiles: false,
    });
    if (result.canceled) return null;
    const file = result.result;
    // Clean only an app-cache copy (if supplied by this platform's picker).
    // The selected external backup must never be deleted.
    const owned = file.uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/");
    try {
      return await readPickedBackup(file);
    } finally {
      if (owned && file.exists) file.delete();
    }
  });
}
export async function getLastBackupDate(): Promise<string | null> {
  const db = await getFinancialDatabase();
  return (
    db.select().from(appMetadata).where(eq(appMetadata.key, LAST_BACKUP_KEY)).get()?.value ?? null
  );
}
async function replace(backup: RbcBackup | null, confirmation?: string): Promise<void> {
  nativeOnly();
  let committed = false;
  try {
    await withDataOperation(backup ? "restore" : "delete", async () => {
      const db = await getFinancialDatabase();
      if (backup) replaceDatabase(db, backup);
      else deleteAccountDatabase(db, confirmation ?? "");
      committed = true;
      requireRecovery(true);
      await finishPendingOperation(db, await recoveryActions());
      requireRecovery(false);
    });
  } finally {
    // Startup recovery may begin immediately: release the operation lock first.
    if (committed) requestProfileReload();
  }
}
export async function restoreNativeBackup(backup: RbcBackup): Promise<void> {
  await replace(validateBackup(backup));
}
export async function deleteLocalAccount(confirmation: string): Promise<void> {
  if (confirmation !== "DELETE") throw new Error("Type DELETE to confirm local account deletion.");
  await replace(null, confirmation);
}
