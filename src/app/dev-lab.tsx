import { useRouter } from "expo-router";
import { Checkbox, Switch, Typography, useThemeColor } from "heroui-native";
import { Bell, Layers, Palette, ShieldCheck, Sparkles, Wallet } from "lucide-react-native";
import { useRef, useState, type JSX } from "react";
import { Pressable, View } from "react-native";
import { Uniwind, useUniwind } from "uniwind";

import { AnimationGallerySection } from "@/components/animated/AnimationGallerySection";
import {
  AmountKeypad,
  BalanceHeader,
  BudgetProgressCard,
  CategoryIcon,
  CategorySelector,
  CurrencyText,
  FinancialSummary,
  FinancialTipCard,
  PeriodSelector,
  QuickAddButton,
  SavingsGoalCard,
  TransactionRow,
  type BudgetPeriod,
  type CategoryOption,
} from "@/components/financial";
import { RbcCrest } from "@/components/RbcCrest";
import {
  RbcBottomSheet,
  RbcButton,
  RbcCard,
  RbcChip,
  RbcConfirmationDialog,
  RbcEmptyState,
  RbcIconButton,
  RbcScreen,
  RbcScreenHeader,
  RbcSectionHeader,
  RbcSegmentedControl,
  RbcTextField,
  useRbcToast,
  type RbcBottomSheetRef,
} from "@/components/ui";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_FONT_FAMILIES, RBC_TYPOGRAPHY } from "@/theme/tokens";
import { formatCentavos } from "@/utils/currency";
import { useSplashPreview } from "@/state/SplashPreviewContext";

type ThemeChoice = "light" | "dark" | "system";

const SAMPLE_CATEGORIES: CategoryOption[] = [
  { id: "food", label: "Food", icon: "utensils", tone: "orange" },
  { id: "transport", label: "Transport", icon: "bus", tone: "blue" },
  { id: "school", label: "School", icon: "book", tone: "purple" },
  { id: "allowance", label: "Allowance", icon: "wallet", tone: "green" },
  { id: "mobile", label: "Load", icon: "smartphone", tone: "pink" },
];

const SAMPLE_PERIOD_SUMMARY: Record<
  BudgetPeriod,
  { label: string; income: number; expense: number }
> = {
  daily: { label: "Sample today", income: 35000, expense: 14550 },
  weekly: { label: "Sample this week", income: 185000, expense: 96400 },
  monthly: { label: "Sample this month", income: 750000, expense: 412500 },
};

export default function ComponentLabScreen(): JSX.Element {
  const router = useRouter();
  const { showToast } = useRbcToast();
  const { theme, hasAdaptiveThemes } = useUniwind();
  const { systemReduceMotion, overrideMode, setOverrideMode, effectiveReducedMotion } =
    useMotionPreference();
  const replaySplash = useSplashPreview();

  const [accentColor, foregroundColor] = useThemeColor(["accent", "foreground"]);

  const sampleSheetRef = useRef<RbcBottomSheetRef>(null);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [period, setPeriod] = useState<BudgetPeriod>("monthly");
  const [selectedCategory, setSelectedCategory] = useState("food");
  const [keypadValue, setKeypadValue] = useState("245.50");
  const [enableHaptics, setEnableHaptics] = useState(true);
  const [sampleNote, setSampleNote] = useState("School canteen lunch");
  const [simulateFieldError, setSimulateFieldError] = useState(false);
  const [offlineCheck, setOfflineCheck] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!__DEV__) {
    return (
      <RbcScreen
        header={
          <RbcScreenHeader
            title="Unavailable"
            subtitle="Development component gallery"
            onBackPress={() => router.back()}
          />
        }
      >
        <RbcCard variant="surface" className="gap-3">
          <Typography.Paragraph>
            The RBC Component Lab is excluded from production builds.
          </Typography.Paragraph>
          <RbcButton label="Go back" onPress={() => router.back()} />
        </RbcCard>
      </RbcScreen>
    );
  }

  const themeValue: ThemeChoice = hasAdaptiveThemes
    ? "system"
    : theme === "dark"
      ? "dark"
      : "light";

  const activePeriodData = SAMPLE_PERIOD_SUMMARY[period];

  return (
    <RbcScreen
      bottomPadding={48}
      header={
        <RbcScreenHeader
          title="Component Lab"
          onBackPress={() => router.back()}
          rightSlot={<RbcChip label="DEV ONLY" tone="warning" />}
        />
      }
    >
      <RbcCard variant="surface" className="gap-2">
        <RbcSectionHeader
          title="Launch experience"
          subtitle="Development-only preview; does not change onboarding or tutorial preferences."
        />
        <RbcButton label="Replay Splash" variant="outline" onPress={replaySplash} />
      </RbcCard>

      {/* 1. Theme & Motion Controls */}
      <RbcCard variant="surface" className="gap-3">
        <RbcSectionHeader
          title="Appearance & Motion"
          subtitle={`Active: ${theme} (${hasAdaptiveThemes ? "system" : "manual"}) • System reduce motion: ${
            systemReduceMotion ? "on" : "off"
          }`}
          rightSlot={<Palette size={18} color={accentColor} />}
        />
        <RbcSegmentedControl<ThemeChoice>
          value={themeValue}
          onValueChange={(next) => Uniwind.setTheme(next)}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
            { value: "system", label: "System" },
          ]}
        />
        <View className="flex-row items-center justify-between pt-1">
          <View className="flex-1 pr-3">
            <Typography.Paragraph type="body-sm" style={{ fontFamily: RBC_FONT_FAMILIES.medium }}>
              Force reduced motion
            </Typography.Paragraph>
            <Typography.Paragraph type="body-xs" color="muted">
              Current state: {effectiveReducedMotion ? "reduced" : "animated"}
            </Typography.Paragraph>
          </View>
          <Switch
            accessibilityLabel="Force reduced motion"
            isSelected={overrideMode === "reduced"}
            onSelectedChange={(selected) => setOverrideMode(selected ? "reduced" : "system")}
          />
        </View>
      </RbcCard>

      {/* 2. Typography & Color Tokens */}
      <RbcCard variant="surface" className="gap-3">
        <RbcSectionHeader
          title="Typography & Color Tokens"
          subtitle="Plus Jakarta Sans + Royal Minimal palette"
          rightSlot={<RbcCrest size={34} withFrame={false} />}
        />
        <View className="gap-1.5">
          <Typography.Heading style={RBC_TYPOGRAPHY.balanceDisplay}>₱12,450.00</Typography.Heading>
          <Typography.Heading style={RBC_TYPOGRAPHY.headingMd}>
            Heading Medium (22sp)
          </Typography.Heading>
          <Typography.Paragraph style={RBC_TYPOGRAPHY.sectionLabel}>
            Section Label (17sp SemiBold)
          </Typography.Paragraph>
          <Typography.Paragraph style={RBC_TYPOGRAPHY.body} color="muted">
            Body copy (15sp Regular) • Local-first PHP budgeting
          </Typography.Paragraph>
        </View>
        <View className="flex-row flex-wrap gap-2 pt-1">
          <RbcChip label="Accent #9D009D" tone="accent" />
          <RbcChip label="+ Income" tone="success" />
          <RbcChip label="- Expense" tone="danger" />
          <RbcChip label="Warning" tone="warning" />
        </View>
        <View className="flex-row flex-wrap gap-2">
          <CategoryIcon icon="wallet" tone="green" size="sm" />
          <CategoryIcon icon="utensils" tone="orange" size="sm" />
          <CategoryIcon icon="bus" tone="blue" size="sm" />
          <CategoryIcon icon="smartphone" tone="pink" size="sm" />
          <CategoryIcon icon="receipt" tone="gray" size="sm" />
          <CategoryIcon icon="piggy-bank" tone="purple" size="sm" />
        </View>
      </RbcCard>

      {/* 3. Balance Header & Period Summary (Sample Data) */}
      <View className="gap-3">
        <RbcSectionHeader
          title="Balance Header & Summary"
          subtitle="Sample preview figures only"
          rightSlot={<RbcChip label="Sample" tone="default" />}
        />
        <BalanceHeader
          greeting="Hello, Student!"
          dateLabel="Wednesday, December 9"
          balanceCentavos={487550}
          savingsCentavos={150000}
          hideAmounts={hideAmounts}
          onToggleHideAmounts={() => setHideAmounts((prev) => !prev)}
          badgeLabel="Sample"
          rightAction={
            <RbcIconButton
              accessibilityLabel="Sample notification trigger"
              tone="hero"
              size="sm"
              onPress={() =>
                showToast({
                  label: "Notifications preview",
                  description: "Sample balance header action pressed.",
                })
              }
              icon={<Bell size={16} color="#FFFFFF" />}
            />
          }
        />
        <PeriodSelector value={period} onValueChange={setPeriod} />
        <FinancialSummary
          incomeCentavos={activePeriodData.income}
          expenseCentavos={activePeriodData.expense}
          periodLabel={activePeriodData.label}
          hideAmounts={hideAmounts}
          onChangePeriodPress={() =>
            setPeriod((prev) =>
              prev === "daily" ? "weekly" : prev === "weekly" ? "monthly" : "daily"
            )
          }
        />
      </View>

      {/* 4. Category Selection & Transaction Rows */}
      <View className="gap-3">
        <RbcSectionHeader title="Category Selector & Transactions" subtitle="Sample list items" />
        <CategorySelector
          categories={SAMPLE_CATEGORIES}
          selectedId={selectedCategory}
          onSelect={setSelectedCategory}
        />
        <View className="gap-2.5">
          <TransactionRow
            title="Weekly Allowance"
            subtitle="Sample • Today • Cash"
            amountCentavos={150000}
            kind="income"
            icon="wallet"
            tone="green"
            hideAmounts={hideAmounts}
            onPress={() => showToast({ label: "Tapped sample income row" })}
          />
          <TransactionRow
            title="School Canteen"
            subtitle="Sample • Today • Lunch & water"
            amountCentavos={14550}
            kind="expense"
            icon="utensils"
            tone="orange"
            hideAmounts={hideAmounts}
            onPress={() => showToast({ label: "Tapped sample expense row" })}
          />
          <TransactionRow
            title="Emergency Fund"
            subtitle="Sample • Savings allocation"
            amountCentavos={30000}
            kind="contribution"
            icon="piggy-bank"
            tone="purple"
            hideAmounts={hideAmounts}
          />
        </View>
      </View>

      {/* 5. Budget Progress, Savings Goal & Tip */}
      <View className="gap-3">
        <RbcSectionHeader title="Budgets, Goals & Tip" subtitle="Sample progress meters" />
        <BudgetProgressCard
          title="Monthly Food Budget (Sample)"
          subtitle="Includes canteen & snacks"
          spentCentavos={242000}
          limitCentavos={280000}
          hideAmounts={hideAmounts}
        />
        <BudgetProgressCard
          title="Load & Data Budget (Sample)"
          spentCentavos={54000}
          limitCentavos={50000}
          hideAmounts={hideAmounts}
        />
        <SavingsGoalCard
          title="Science Fair Project Kit (Sample)"
          targetDateLabel="Target: Jan 2027"
          savedCentavos={124000}
          targetCentavos={200000}
          hideAmounts={hideAmounts}
          onContributePress={() =>
            showToast({
              label: "Goal preview",
              description: "Contribution flow connects in Phase 05.",
            })
          }
        />
        <FinancialTipCard
          body="Keep savings allocations separate from expenses so your monthly budget reflects true spending."
          onActionPress={() =>
            showToast({
              label: "Learning link preview",
              description: "Education modules arrive in Phase 05.",
            })
          }
        />
      </View>

      {/* 6. Numeric Keypad */}
      <RbcCard variant="surface" className="gap-3">
        <RbcSectionHeader
          title="Numeric Keypad"
          subtitle="Safe string parsing -> integer centavos"
          rightSlot={<CurrencyText centavos={24550} tone="income" size="sm" />}
        />
        <View className="flex-row items-center justify-between">
          <Typography.Paragraph type="body-xs" color="muted">
            Key press haptics
          </Typography.Paragraph>
          <Switch
            accessibilityLabel="Enable keypad haptics"
            isSelected={enableHaptics}
            onSelectedChange={setEnableHaptics}
          />
        </View>
        <AmountKeypad
          value={keypadValue}
          onValueChange={(next) => setKeypadValue(next)}
          enableHaptics={enableHaptics}
          confirmLabel="Test Keypad Confirm"
          onConfirm={(centavos) =>
            showToast({
              label: "Keypad confirmed",
              description: `${formatCentavos(centavos)} (${centavos} centavos)`,
              variant: "success",
            })
          }
        />
      </RbcCard>

      {/* 7. Buttons, Inputs, Sheets, Dialogs & Empty States */}
      <RbcCard variant="surface" className="gap-4">
        <RbcSectionHeader
          title="General UI, Sheets & Dialogs"
          subtitle="HeroUI Native wrappers"
          rightSlot={<Layers size={18} color={accentColor} />}
        />

        <View className="flex-row flex-wrap gap-2">
          <RbcButton
            label="Primary"
            variant="primary"
            size="sm"
            onPress={() => showToast({ label: "Primary button pressed" })}
          />
          <RbcButton
            label="Secondary"
            variant="secondary"
            size="sm"
            onPress={() => showToast({ label: "Secondary button pressed" })}
          />
          <RbcButton
            label="Outline"
            variant="outline"
            size="sm"
            onPress={() => showToast({ label: "Outline button pressed" })}
          />
          <RbcButton
            label="Danger"
            variant="danger"
            size="sm"
            onPress={() => setConfirmOpen(true)}
          />
        </View>

        <View className="flex-row items-center gap-3">
          <RbcIconButton
            accessibilityLabel="Sample lavender icon button"
            tone="lavender"
            icon={<Sparkles size={18} color={accentColor} />}
            onPress={() => showToast({ label: "Icon button pressed" })}
          />
          <RbcIconButton
            accessibilityLabel="Sample surface icon button"
            tone="surface"
            icon={<Wallet size={18} color={foregroundColor} />}
            onPress={() => showToast({ label: "Surface icon button pressed" })}
          />
          <QuickAddButton
            floating={false}
            onPress={() => sampleSheetRef.current?.present()}
            accessibilityLabel="Open sample bottom sheet"
          />
          <Typography.Paragraph type="body-xs" color="muted" className="flex-1">
            Tap QuickAddButton to open RbcBottomSheet (TrueSheet)
          </Typography.Paragraph>
        </View>

        <RbcTextField
          label="Sample Transaction Note"
          value={sampleNote}
          onChangeText={setSampleNote}
          placeholder="Enter a short note"
          description="Verifies RbcTextField label, input, description, and error state."
          error={
            simulateFieldError || sampleNote.trim().length === 0
              ? "Please enter a short note or turn off simulated error."
              : undefined
          }
        />

        <View className="flex-row items-center justify-between">
          <Typography.Paragraph type="body-sm">Simulate input error</Typography.Paragraph>
          <Switch
            accessibilityLabel="Simulate input validation error"
            isSelected={simulateFieldError}
            onSelectedChange={setSimulateFieldError}
          />
        </View>

        <Pressable
          onPress={() => setOfflineCheck((prev) => !prev)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: offlineCheck }}
          className="flex-row items-center gap-3 py-1"
        >
          <Checkbox
            accessibilityLabel="Confirm local-first constraint"
            isSelected={offlineCheck}
            onSelectedChange={setOfflineCheck}
          />
          <Typography.Paragraph type="body-sm" className="flex-1">
            Local-first UI components only (no database or network calls)
          </Typography.Paragraph>
        </Pressable>

        <View className="flex-row gap-2">
          <RbcButton
            label="Open Sheet"
            variant="secondary"
            size="sm"
            className="flex-1"
            onPress={() => sampleSheetRef.current?.present()}
          />
          <RbcButton
            label="Confirm Dialog"
            variant="outline"
            size="sm"
            className="flex-1"
            onPress={() => setConfirmOpen(true)}
          />
          <RbcButton
            label="Undo Toast"
            variant="outline"
            size="sm"
            className="flex-1"
            onPress={() =>
              showToast({
                label: "Sample entry archived",
                description: "Tap Undo to verify action callback.",
                variant: "accent",
                actionLabel: "Undo",
                onActionPress: () => {
                  showToast({ label: "Undo action triggered", variant: "success" });
                },
              })
            }
          />
        </View>
      </RbcCard>

      {/* 8. Empty State */}
      <RbcEmptyState
        icon={<ShieldCheck size={24} color={accentColor} />}
        title="No records in this sample view"
        description="Reusable empty state with optional action button and clear guidance."
        actionLabel="Trigger sample toast"
        onActionPress={() => showToast({ label: "Empty state CTA pressed" })}
      />

      {/* 9. Phase 04C Animation Gallery */}
      <AnimationGallerySection />

      <RbcBottomSheet
        ref={sampleSheetRef}
        title="Reusable RbcBottomSheet"
        description="Powered by HeroUI Native BottomSheet + TrueSheet"
        footer={
          <RbcButton
            label="Close sheet"
            variant="primary"
            fullWidth
            onPress={() => sampleSheetRef.current?.dismiss()}
          />
        }
      >
        <Typography.Paragraph type="body-sm" color="muted">
          Detents, overlay background token, close button, and reduced-motion settings are wired
          through RbcBottomSheet.
        </Typography.Paragraph>
      </RbcBottomSheet>

      <RbcConfirmationDialog
        isOpen={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete sample item?"
        description="This verifies RbcConfirmationDialog with explicit destructive and cancel actions."
        confirmLabel="Delete"
        cancelLabel="Keep"
        destructive
        onConfirm={() => showToast({ label: "Confirmed destructive action", variant: "danger" })}
      />
    </RbcScreen>
  );
}
