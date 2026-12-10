import { Switch, Typography } from "heroui-native";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState, type JSX, type ReactNode } from "react";
import { View } from "react-native";
import { Uniwind } from "uniwind";

import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcSegmentedControl } from "@/components/ui/RbcSegmentedControl";
import { RbcTextField } from "@/components/ui/RbcTextField";
import { useRbcToast } from "@/components/ui/RbcToast";
import { RoyalScreenShell } from "@/components/RoyalScreenShell";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import type {
  AppearancePreference,
  BudgetPeriod,
  MotionPreference,
  UserRole,
} from "@/storage/userPreferences";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { setHapticFeedbackEnabled } from "@/utils/haptics";

export default function SettingsScreen(): JSX.Element {
  const router = useRouter();
  const { preferences, savePreferences } = useUserPreferences();
  const { setOverrideMode } = useMotionPreference();
  const { showToast } = useRbcToast();
  const [preferredName, setPreferredName] = useState(preferences.preferredName ?? "");
  const [role, setRole] = useState<UserRole>(preferences.role ?? "student");
  const [period, setPeriod] = useState<BudgetPeriod>(preferences.preferredBudgetPeriod);
  const [appearance, setAppearance] = useState<AppearancePreference>(preferences.appearance);
  const [hideBalances, setHideBalances] = useState(preferences.hideBalances);
  const [hapticsEnabled, setHapticsEnabled] = useState(preferences.hapticsEnabled);
  const [motionPreference, setMotionPreference] = useState<MotionPreference>(
    preferences.motionPreference
  );
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);

  useEffect(() => {
    setPreferredName(preferences.preferredName ?? "");
    setRole(preferences.role ?? "student");
    setPeriod(preferences.preferredBudgetPeriod);
    setAppearance(preferences.appearance);
    setHideBalances(preferences.hideBalances);
    setHapticsEnabled(preferences.hapticsEnabled);
    setMotionPreference(preferences.motionPreference);
  }, [preferences]);

  const handleSave = async () => {
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    try {
      const nextPreferences = {
        ...preferences,
        preferredName: preferredName.trim() || null,
        role,
        preferredBudgetPeriod: period,
        appearance,
        hideBalances,
        hapticsEnabled,
        motionPreference,
      };
      await savePreferences(nextPreferences);
      Uniwind.setTheme(appearance);
      setHapticFeedbackEnabled(hapticsEnabled);
      setOverrideMode(motionPreference);
      showToast({
        label: "Settings saved",
        description: "Your profile and app preferences are updated.",
        variant: "success",
      });
    } catch (error) {
      console.error("Unable to save RBC settings.", error);
      showToast({
        label: "Settings were not saved",
        description:
          error instanceof Error ? error.message : "Try again without leaving this screen.",
        variant: "accent",
        duration: "persistent",
      });
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  return (
    <RoyalScreenShell
      title="Settings"
      subtitle="Profile, appearance and privacy preferences"
      onBackPress={() => router.back()}
    >
      <View className="gap-3">
        <RbcTextField
          label="Preferred name"
          value={preferredName}
          onChangeText={setPreferredName}
          placeholder="How should RBC greet you?"
          maxLength={50}
        />
        <PreferenceSection label="School role">
          <RbcSegmentedControl
            value={role}
            onValueChange={setRole}
            options={[
              { value: "student", label: "Student" },
              { value: "teacher", label: "Teacher" },
              { value: "schoolStaff", label: "Staff" },
            ]}
          />
        </PreferenceSection>
        <PreferenceSection label="Preferred budget period">
          <RbcSegmentedControl
            value={period}
            onValueChange={setPeriod}
            options={[
              { value: "daily", label: "Daily" },
              { value: "weekly", label: "Weekly" },
              { value: "monthly", label: "Monthly" },
            ]}
          />
        </PreferenceSection>
        <PreferenceSection label="Appearance">
          <RbcSegmentedControl
            value={appearance}
            onValueChange={setAppearance}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </PreferenceSection>
      </View>

      <View className="gap-2">
        <Typography.Heading type="h6">Privacy and comfort</Typography.Heading>
        <RbcCard variant="surface" className="gap-4">
          <PreferenceToggle
            label="Hide balances and totals"
            detail="Mask amounts in summaries and transaction lists. Entry forms remain visible while you edit."
            value={hideBalances}
            onChange={setHideBalances}
          />
          <PreferenceToggle
            label="Haptic feedback"
            detail="Use light touch feedback for supported interactions."
            value={hapticsEnabled}
            onChange={setHapticsEnabled}
          />
          <PreferenceSection label="Motion">
            <RbcSegmentedControl
              value={motionPreference}
              onValueChange={setMotionPreference}
              options={[
                { value: "system", label: "System" },
                { value: "reduced", label: "Reduced" },
                { value: "full", label: "Full" },
              ]}
            />
            <Typography.Paragraph type="body-xs" color="muted">
              Reduced motion turns off decorative movement while keeping essential feedback.
            </Typography.Paragraph>
          </PreferenceSection>
        </RbcCard>
      </View>

      <RbcButton
        label={saving ? "Saving..." : "Save settings"}
        size="lg"
        fullWidth
        isDisabled={saving}
        onPress={() => void handleSave()}
      />
    </RoyalScreenShell>
  );
}

function PreferenceSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <View className="gap-2">
      <Typography.Paragraph type="body-sm">{label}</Typography.Paragraph>
      {children}
    </View>
  );
}

function PreferenceToggle({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail: string;
  value: boolean;
  onChange: (value: boolean) => void;
}): JSX.Element {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="flex-1 gap-0.5">
        <Typography.Paragraph type="body-sm">{label}</Typography.Paragraph>
        <Typography.Paragraph type="body-xs" color="muted">
          {detail}
        </Typography.Paragraph>
      </View>
      <Switch accessibilityLabel={label} isSelected={value} onSelectedChange={onChange} />
    </View>
  );
}
