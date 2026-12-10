import { useRouter } from "expo-router";
import { Typography, useThemeColor } from "heroui-native";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CircleHelp,
  FileText,
  Info,
  LayoutGrid,
  LockKeyhole,
  Settings2,
  Tags,
} from "lucide-react-native";
import type { JSX, ReactNode } from "react";
import { Pressable, View } from "react-native";

import { RbcCard } from "@/components/ui/RbcCard";
import { RbcChip } from "@/components/ui/RbcChip";
import { RbcSectionHeader } from "@/components/ui/RbcSectionHeader";
import { RoyalScreenShell } from "@/components/RoyalScreenShell";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";
import { useAppTutorial } from "@/components/tutorial/AppTutorial";

export default function MoreTab(): JSX.Element {
  const router = useRouter();
  const { preferences } = useUserPreferences();
  const { startTutorial } = useAppTutorial();
  const accentColor = useThemeColor("accent");
  const roleLabel = getRoleLabel(preferences.role);
  const firstName = preferences.preferredName ?? roleLabel;

  return (
    <RoyalScreenShell
      title="More"
      subtitle="Your profile, insights and app preferences"
      mainTabHeader
    >
      <RbcCard variant="lavender" className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-surface">
          <LayoutGrid size={21} color={accentColor} />
        </View>
        <View className="flex-1 gap-0.5">
          <Typography.Paragraph type="body-sm" style={{ fontFamily: RBC_FONT_FAMILIES.bold }}>
            {firstName}
          </Typography.Paragraph>
          <Typography.Paragraph type="body-xs" color="muted">
            {roleLabel} · Royal Budgeting Companion
          </Typography.Paragraph>
        </View>
      </RbcCard>

      <View className="gap-2">
        <RbcSectionHeader title="Financial tools" />
        <DestinationRow
          title="Financial insights"
          detail="Explore income, spending, savings and budget trends."
          icon={<BarChart3 size={20} color={accentColor} />}
          onPress={() => router.push("/analytics")}
        />
        <DestinationRow
          title="Manage categories"
          detail="Create, rename, archive or restore income and expense categories."
          icon={<Tags size={20} color={accentColor} />}
          onPress={() => router.push("/categories")}
        />
      </View>

      <View className="gap-2">
        <RbcSectionHeader title="Help & Support" />
        <DestinationRow
          title="App Tutorial"
          detail="Replay the guided tour of RBC's main features."
          icon={<CircleHelp size={20} color={accentColor} />}
          onPress={startTutorial}
        />
      </View>

      <View className="gap-2">
        <RbcSectionHeader title="Profile and app" />
        <DestinationRow
          title="Settings"
          detail="Update your profile, budget period, appearance and privacy preferences."
          icon={<Settings2 size={20} color={accentColor} />}
          onPress={() => router.push("/settings")}
        />
        <DestinationRow
          title="Privacy"
          detail="Learn where your records are stored and what RBC does not do."
          icon={<LockKeyhole size={20} color={accentColor} />}
          onPress={() => router.push("/privacy")}
        />
        <DestinationRow
          title="About RBC"
          detail="School identity, app version and project purpose."
          icon={<Info size={20} color={accentColor} />}
          onPress={() => router.push("/about")}
        />
      </View>

      <View className="gap-2">
        <RbcSectionHeader title="Coming later" subtitle="These tools are not available yet." />
        <RbcCard variant="muted" className="gap-3">
          <FutureFeature
            label="Financial learning"
            icon={<BookOpen size={16} color={accentColor} />}
          />
          <FutureFeature label="Calendar" icon={<CalendarDays size={16} color={accentColor} />} />
          <FutureFeature label="Reports" icon={<FileText size={16} color={accentColor} />} />
          <FutureFeature
            label="Backup and restore"
            icon={<LockKeyhole size={16} color={accentColor} />}
          />
        </RbcCard>
      </View>
    </RoyalScreenShell>
  );
}

function DestinationRow({
  title,
  detail,
  icon,
  onPress,
}: {
  title: string;
  detail: string;
  icon: ReactNode;
  onPress: () => void;
}): JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      className="active:opacity-80"
    >
      <RbcCard variant="surface" className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-rbc-lavender">
          {icon}
        </View>
        <View className="flex-1 gap-0.5">
          <Typography.Paragraph type="body-sm" style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}>
            {title}
          </Typography.Paragraph>
          <Typography.Paragraph type="body-xs" color="muted">
            {detail}
          </Typography.Paragraph>
        </View>
      </RbcCard>
    </Pressable>
  );
}

function FutureFeature({ label, icon }: { label: string; icon: ReactNode }): JSX.Element {
  return (
    <View className="flex-row items-center gap-2">
      {icon}
      <Typography.Paragraph type="body-xs" className="flex-1" color="muted">
        {label}
      </Typography.Paragraph>
      <RbcChip label="Planned" tone="default" />
    </View>
  );
}

function getRoleLabel(role: "student" | "teacher" | "schoolStaff" | null): string {
  if (role === "teacher") return "Teacher";
  if (role === "schoolStaff") return "School staff";
  return "Student";
}
