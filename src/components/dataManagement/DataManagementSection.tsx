import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Typography, useThemeColor } from "heroui-native";
import {
  Download,
  FileUp,
  ShieldCheck,
  Trash2,
  ChevronRight,
  Share2,
  FolderDown,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { RbcBottomSheet, type RbcBottomSheetRef } from "../ui/RbcBottomSheet";
import { RbcButton } from "../ui/RbcButton";
import { RbcSectionHeader } from "../ui/RbcSectionHeader";
import { RbcCard } from "../ui/RbcCard";
import { RbcTextField } from "../ui/RbcTextField";
import {
  createNativeBackup,
  deleteLocalAccount,
  getLastBackupDate,
  restoreNativeBackup,
  selectNativeBackup,
  saveNativeBackup,
} from "../../core/dataManagement/nativeDataManagement";
import { getDataOperation, subscribeDataOperation } from "../../core/dataManagement/operation";
import type { RbcBackup } from "../../core/dataManagement/backup";

export function DataManagementSection({
  onboarding = false,
  disabled = false,
}: {
  onboarding?: boolean;
  disabled?: boolean;
}) {
  const router = useRouter();
  const sheet = useRef<RbcBottomSheetRef>(null);
  const operation = useSyncExternalStore(
    subscribeDataOperation,
    getDataOperation,
    getDataOperation
  );
  const [mode, setMode] = useState<"backup" | "restore" | "delete">("backup");
  const [preview, setPreview] = useState<RbcBackup | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);
  const clickLock = useRef(false);
  const [color, destructive, accent] = useThemeColor(["foreground", "danger", "accent"]);
  const busy = !!operation || working || disabled;
  useEffect(() => {
    void getLastBackupDate()
      .then(setLastBackup)
      .catch(() => setMessage("Backup history could not be loaded."));
  }, []);
  const run = async (work: () => Promise<void>) => {
    if (clickLock.current || getDataOperation() || disabled) return;
    clickLock.current = true;
    setWorking(true);
    setMessage("");
    try {
      await work();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The operation could not finish. Check free storage and try again."
      );
    } finally {
      clickLock.current = false;
      setWorking(false);
    }
  };
  const saveCurrent = () =>
    run(async () => {
      try {
        const saved = await saveNativeBackup();
        setMessage(
          saved
            ? `Saved ${saved.name} to your selected folder. Find it in your Files app.`
            : "Save cancelled. No backup was saved; your records are unchanged."
        );
      } finally {
        setLastBackup(await getLastBackupDate());
      }
    });
  const exportCurrent = () =>
    run(async () => {
      try {
        await createNativeBackup();
        setMessage(
          "Backup created. The share sheet cannot confirm external saving. Check that you kept your file before continuing."
        );
      } finally {
        setLastBackup(await getLastBackupDate());
      }
    });
  const choose = () =>
    run(async () => {
      const backup = await selectNativeBackup();
      if (!backup) {
        setMessage("Selection cancelled. Your records are unchanged.");
        return;
      }
      setPreview(backup);
      setMode("restore");
      await sheet.current?.present();
    });
  const open = (next: "backup" | "delete") => {
    if (busy) return;
    setMode(next);
    setConfirmation("");
    setMessage("");
    void sheet.current?.present();
  };
  return (
    <>
      {onboarding ? (
        <RbcButton
          label="Restore backup"
          variant="ghost"
          size="sm"
          isDisabled={busy}
          leftIcon={<FileUp size={17} color={color} />}
          onPress={() => void choose()}
        />
      ) : (
        <>
          <View className="gap-2">
            <RbcSectionHeader
              title="Data Management"
              subtitle="Your records stay in your control."
            />
            <RbcCard variant="surface" className="gap-0 overflow-hidden">
              <DataAction
                title="Back up data"
                detail="Save a copy to your device or share it."
                icon={<Download size={20} color={accent} />}
                disabled={busy}
                onPress={() => open("backup")}
              />
              <View className="border-t border-border" />
              <DataAction
                title="Restore backup"
                detail="Choose a backup to replace local records."
                icon={<FileUp size={20} color={accent} />}
                disabled={busy}
                onPress={() => void choose()}
              />
              <View className="border-t border-border" />
              <DataAction
                title="Privacy information"
                detail="How your records and backups are handled."
                icon={<ShieldCheck size={20} color={accent} />}
                disabled={busy}
                onPress={() => router.push("/privacy")}
              />
            </RbcCard>
            <Typography.Paragraph type="body-xs" color="muted">
              {lastBackup
                ? `Last file created ${new Date(lastBackup).toLocaleString()}. Shared copies may not have been saved.`
                : "No backup created yet. Keep a copy before changing devices."}
            </Typography.Paragraph>
          </View>
          <View className="gap-2">
            <RbcSectionHeader title="Account Management" />
            <RbcCard variant="surface" className="overflow-hidden">
              <DataAction
                title="Delete account"
                detail="Remove this local profile and its records."
                icon={<Trash2 size={20} color={destructive} />}
                disabled={busy}
                onPress={() => open("delete")}
                destructive
              />
            </RbcCard>
          </View>
        </>
      )}
      {busy ? (
        <Typography.Paragraph type="body-sm" accessibilityLiveRegion="polite">
          {operation === "select"
            ? "Selecting and validating backup…"
            : "Processing local data. Please wait…"}
        </Typography.Paragraph>
      ) : null}
      {message ? (
        <Typography.Paragraph type="body-sm" accessibilityLiveRegion="polite">
          {message}
        </Typography.Paragraph>
      ) : null}
      <RbcBottomSheet
        ref={sheet}
        title={
          mode === "backup"
            ? "Back up data"
            : mode === "restore"
              ? "Replace local data"
              : "Delete local account"
        }
      >
        <View className="gap-4 pb-3">
          {mode !== "backup" ? (
            <Typography.Paragraph type="body-xs" color="muted">
              Backups are unencrypted and contain sensitive personal and financial records,
              including hidden balances. Keep exported files private; RBC never uploads them
              automatically.
            </Typography.Paragraph>
          ) : null}
          {mode === "backup" ? (
            <>
              <Typography.Paragraph type="body-sm">
                This unencrypted JSON file contains your profile and sensitive financial records,
                even when balances are hidden. Keep it somewhere private. RBC never uploads it
                automatically. Save a file to a folder you choose, or share a copy through another
                app.
              </Typography.Paragraph>
              <RbcCard variant="lavender" className="gap-1">
                <Typography.Paragraph type="body-sm">
                  Choose where to keep your backup
                </Typography.Paragraph>
                <Typography.Paragraph type="body-xs" color="muted">
                  For a local copy, choose a writable folder under your device storage in the next
                  screen. Android may require creating an RBC folder rather than selecting the
                  Downloads root.
                </Typography.Paragraph>
              </RbcCard>
              <RbcButton
                label="Save to device"
                isDisabled={busy}
                isLoading={working}
                leftIcon={<FolderDown size={18} color={color} />}
                onPress={() => void saveCurrent()}
              />
              <RbcButton
                label="Share a copy"
                variant="secondary"
                isDisabled={busy}
                isLoading={working}
                leftIcon={<Share2 size={18} color={color} />}
                onPress={() => void exportCurrent()}
              />
            </>
          ) : mode === "restore" && preview ? (
            <>
              <Typography.Paragraph type="body-sm">
                Backup created: {new Date(preview.exportedAt).toLocaleString()}
              </Typography.Paragraph>
              <Typography.Paragraph type="body-sm">
                {preview.data.userProfiles.length} profile · {preview.data.transactions.length}{" "}
                ledger records · {preview.data.categories.length} categories ·{" "}
                {preview.data.savingsGoals.length} goals · {preview.data.budgets.length} budget
                revisions
              </Typography.Paragraph>
              <Typography.Paragraph type="body-sm">
                Restoration replaces all current local records and preferences. Histories are never
                merged. Back up your current data first if you want to keep it.
              </Typography.Paragraph>
              <RbcButton
                label="Save current backup first"
                variant="secondary"
                isDisabled={busy}
                onPress={() => void saveCurrent()}
              />
              <RbcButton
                label="Replace with this backup"
                isDisabled={busy}
                isLoading={working}
                onPress={() =>
                  void run(async () => {
                    await restoreNativeBackup(preview);
                  })
                }
              />
            </>
          ) : (
            <>
              <Typography.Paragraph type="body-sm">
                RBC uses a local profile, with no online account. Deletion removes your profile,
                ledger, budgets, savings history, categories, preferences, tutorial progress and
                app-controlled backup files from this app. Previously exported copies remain where
                you saved them. This cannot be undone here.
              </Typography.Paragraph>
              <RbcButton
                label="Save a backup first"
                variant="secondary"
                isDisabled={busy}
                onPress={() => void saveCurrent()}
              />
              <RbcTextField
                label="Type DELETE to confirm"
                value={confirmation}
                onChangeText={setConfirmation}
                isDisabled={busy}
                maxLength={6}
              />
              <RbcButton
                label="Delete account and local records"
                variant="danger"
                isDisabled={busy || confirmation !== "DELETE"}
                isLoading={working}
                onPress={() =>
                  void run(async () => {
                    await deleteLocalAccount(confirmation);
                  })
                }
              />
            </>
          )}
          {busy ? (
            <Typography.Paragraph type="body-sm" accessibilityLiveRegion="polite">
              Processing… please wait. If interrupted, RBC will finish recovery before opening your
              profile.
            </Typography.Paragraph>
          ) : null}
          {message ? (
            <Typography.Paragraph type="body-sm" accessibilityLiveRegion="polite">
              {message}
            </Typography.Paragraph>
          ) : null}
          <RbcButton
            label="Cancel / Close"
            variant="ghost"
            isDisabled={busy}
            onPress={() => {
              setPreview(null);
              void sheet.current?.dismiss();
            }}
          />
        </View>
      </RbcBottomSheet>
    </>
  );
}

function DataAction({
  title,
  detail,
  icon,
  disabled,
  onPress,
  destructive = false,
}: {
  title: string;
  detail: string;
  icon: ReactNode;
  disabled: boolean;
  onPress: () => void;
  destructive?: boolean;
}) {
  const muted = useThemeColor("muted");
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      accessibilityState={{ disabled }}
      className={`min-h-[64px] flex-row items-center gap-3 py-2 active:opacity-70 ${disabled ? "opacity-50" : ""}`}
    >
      <View
        className={`h-10 w-10 items-center justify-center rounded-xl ${destructive ? "bg-danger/10" : "bg-rbc-lavender"}`}
      >
        {icon}
      </View>
      <View className="flex-1 gap-1">
        <Typography.Paragraph
          type="body-sm"
          className={destructive ? "text-danger" : "text-foreground"}
        >
          {title}
        </Typography.Paragraph>
        <Typography.Paragraph type="body-xs" color="muted">
          {detail}
        </Typography.Paragraph>
      </View>
      <ChevronRight size={16} color={muted} />
    </Pressable>
  );
}
