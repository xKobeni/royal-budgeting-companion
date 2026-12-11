import { useRouter } from "expo-router";
import { Typography, useThemeColor } from "heroui-native";
import { LockKeyhole } from "lucide-react-native";
import type { JSX, ReactNode } from "react";
import { View } from "react-native";

import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcSectionHeader } from "@/components/ui/RbcSectionHeader";
import { RoyalScreenShell } from "@/components/RoyalScreenShell";

export default function PrivacyScreen(): JSX.Element {
  const router = useRouter();
  const accentColor = useThemeColor("accent");

  return (
    <RoyalScreenShell
      title="Privacy"
      subtitle="What happens to your budgeting records"
      onBackPress={() => router.back()}
    >
      <RbcCard variant="lavender" className="gap-2">
        <LockKeyhole size={22} color={accentColor} />
        <Typography.Paragraph type="body-sm">
          RBC is designed for local, personal bookkeeping.
        </Typography.Paragraph>
      </RbcCard>
      <ViewSection title="Your records">
        <RbcCard variant="surface" className="gap-3">
          <Typography.Paragraph type="body-sm">
            Your personal financial records are stored in the local SQLite database on this device.
          </Typography.Paragraph>
          <Typography.Paragraph type="body-sm">
            No account or sign-in is required. RBC does not send personal budgeting records to the
            school through the app.
          </Typography.Paragraph>
          <Typography.Paragraph type="body-sm">
            Participation is voluntary. You choose what income, expenses and savings information to
            enter, and personal financial details do not need to be disclosed to use the app.
          </Typography.Paragraph>
          <Typography.Paragraph type="body-sm">
            This app does not claim database encryption or biometric protection. Anyone with access
            to your unlocked device may be able to open its local records.
          </Typography.Paragraph>
        </RbcCard>
      </ViewSection>
      <ViewSection title="Backups, restoration and deletion">
        <RbcCard variant="surface" className="gap-3">
          <Typography.Paragraph type="body-sm">
            Backups are manually created and managed by you. JSON backups are unencrypted and may
            contain sensitive personal and financial information, including hidden balances. RBC
            does not automatically upload backup files.
          </Typography.Paragraph>
          <Typography.Paragraph type="body-sm">
            Restoration replaces current local records and preferences. Export your current data
            first if you want to keep a copy.
          </Typography.Paragraph>
          <Typography.Paragraph type="body-sm">
            Delete account removes the local profile and application-owned records and preferences.
            Copies you previously exported to external locations are not automatically deleted.
            Deletion is not forensic-grade secure erasure.
          </Typography.Paragraph>
        </RbcCard>
      </ViewSection>
      <ViewSection title="What RBC is">
        <RbcCard variant="surface" className="gap-2">
          <Typography.Paragraph type="body-sm">
            Royal Budgeting Companion is an educational bookkeeping tool. It is not a bank, banking
            service, payment account or financial institution.
          </Typography.Paragraph>
        </RbcCard>
      </ViewSection>
      <RbcButton
        label="Privacy preferences"
        variant="secondary"
        fullWidth
        onPress={() => router.push("/settings")}
      />
    </RoyalScreenShell>
  );
}

function ViewSection({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <View className="gap-2">
      <RbcSectionHeader title={title} />
      {children}
    </View>
  );
}
