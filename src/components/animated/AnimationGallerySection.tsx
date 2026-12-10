import { Switch, Typography, useThemeColor } from "heroui-native";
import { RotateCw, Sparkles } from "lucide-react-native";
import { useState, type ComponentType, type JSX } from "react";
import { Pressable, View } from "react-native";

import {
  AnimatedBudget,
  AnimatedCalendar,
  AnimatedChart,
  AnimatedEducation,
  AnimatedExpense,
  AnimatedGoal,
  AnimatedIncome,
  AnimatedNotification,
  AnimatedPiggyBank,
  AnimatedShield,
  AnimatedSuccess,
  AnimatedWallet,
} from "@/components/animated";
import {
  EmptyBudgetsIllustration,
  EmptyGoalsIllustration,
  EmptyInsightsIllustration,
  EmptyRemindersIllustration,
  EmptyTransactionsIllustration,
} from "@/components/animated/EmptyStateIllustrations";
import {
  OnboardingBudgetIllustration,
  OnboardingGoalsIllustration,
  OnboardingWalletIllustration,
} from "@/components/animated/OnboardingIllustrations";
import type { RbcAnimatedProps } from "@/components/animated/types";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcChip } from "@/components/ui/RbcChip";
import { RbcEmptyState } from "@/components/ui/RbcEmptyState";
import { RbcSectionHeader } from "@/components/ui/RbcSectionHeader";
import { RbcSegmentedControl } from "@/components/ui/RbcSegmentedControl";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

type OnboardingSlideKey = "peso" | "control" | "goals";
type EmptyVariantKey = "tx" | "budget" | "goals" | "insights" | "reminders";

const ANIMATED_ICON_ITEMS: {
  id: string;
  label: string;
  Component: ComponentType<RbcAnimatedProps>;
}[] = [
  { id: "wallet", label: "Wallet", Component: AnimatedWallet },
  { id: "income", label: "Income", Component: AnimatedIncome },
  { id: "expense", label: "Expense", Component: AnimatedExpense },
  { id: "piggy", label: "Piggy Bank", Component: AnimatedPiggyBank },
  { id: "budget", label: "Budget", Component: AnimatedBudget },
  { id: "goal", label: "Goal", Component: AnimatedGoal },
  { id: "chart", label: "Chart", Component: AnimatedChart },
  { id: "notify", label: "Notify", Component: AnimatedNotification },
  { id: "calendar", label: "Calendar", Component: AnimatedCalendar },
  { id: "learn", label: "Education", Component: AnimatedEducation },
  { id: "shield", label: "Shield", Component: AnimatedShield },
  { id: "success", label: "Success", Component: AnimatedSuccess },
];

export function AnimationGallerySection(): JSX.Element {
  const accentColor = useThemeColor("accent");
  const [globalTrigger, setGlobalTrigger] = useState(0);
  const [itemTriggers, setItemTriggers] = useState<Record<string, number>>({});
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [lastCompleted, setLastCompleted] = useState<string>("Waiting for playback");
  const [onboardingSlide, setOnboardingSlide] = useState<OnboardingSlideKey>("peso");
  const [onboardingTrigger, setOnboardingTrigger] = useState(0);
  const [emptyVariant, setEmptyVariant] = useState<EmptyVariantKey>("tx");

  const handleReplayAll = () => {
    setGlobalTrigger((prev) => prev + 1);
    setOnboardingTrigger((prev) => prev + 1);
  };

  const handleReplayItem = (id: string) => {
    setItemTriggers((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

  const renderOnboardingIllustration = () => {
    const commonProps: RbcAnimatedProps = {
      size: 210,
      autoPlay: true,
      loop: loopEnabled,
      playTrigger: onboardingTrigger,
      onAnimationFinish: () => setLastCompleted(`Onboarding (${onboardingSlide}) finished`),
    };
    if (onboardingSlide === "peso") {
      return <OnboardingWalletIllustration {...commonProps} />;
    }
    if (onboardingSlide === "control") {
      return <OnboardingBudgetIllustration {...commonProps} />;
    }
    return <OnboardingGoalsIllustration {...commonProps} />;
  };

  const renderEmptyState = () => {
    const commonProps: RbcAnimatedProps = {
      autoPlay: true,
      loop: loopEnabled,
      playTrigger: globalTrigger,
    };

    switch (emptyVariant) {
      case "tx":
        return (
          <RbcEmptyState
            illustration={<EmptyTransactionsIllustration {...commonProps} />}
            title="No transactions yet"
            description="Your income and everyday expenses will appear here once recorded."
          />
        );
      case "budget":
        return (
          <RbcEmptyState
            illustration={<EmptyBudgetsIllustration {...commonProps} />}
            title="No active budgets"
            description="Set a daily, weekly, or monthly limit to track spending peacefully."
          />
        );
      case "goals":
        return (
          <RbcEmptyState
            illustration={<EmptyGoalsIllustration {...commonProps} />}
            title="No savings goals"
            description="Start a goal to set money aside separately from everyday expenses."
          />
        );
      case "insights":
        return (
          <RbcEmptyState
            illustration={<EmptyInsightsIllustration {...commonProps} />}
            title="No financial insights yet"
            description="Record a few transactions to unlock period summaries and breakdowns."
          />
        );
      case "reminders":
        return (
          <RbcEmptyState
            illustration={<EmptyRemindersIllustration {...commonProps} />}
            title="No reminders scheduled"
            description="Add recurring allowances or bills to preview upcoming dates."
          />
        );
    }
  };

  return (
    <View className="gap-4">
      <RbcSectionHeader
        title="Phase 04C Animation Gallery"
        subtitle="Vector SVG + Reanimated & bundled Lottie sequences"
        rightSlot={<Sparkles size={18} color={accentColor} />}
      />

      {/* Playback controls & completion readout */}
      <RbcCard variant="surface" className="gap-3">
        <View className="flex-row items-center justify-between gap-3">
          <RbcButton
            label="Replay All"
            variant="primary"
            size="sm"
            leftIcon={<RotateCw size={14} color="#FFFFFF" />}
            onPress={handleReplayAll}
          />
          <View className="flex-row items-center gap-2">
            <Typography.Paragraph type="body-xs" color="muted">
              Loop
            </Typography.Paragraph>
            <Switch
              accessibilityLabel="Loop gallery animations"
              isSelected={loopEnabled}
              onSelectedChange={setLoopEnabled}
            />
          </View>
        </View>

        <View className="flex-row items-center justify-between gap-2 rounded-xl bg-rbc-lavender px-3 py-2">
          <Typography.Paragraph
            type="body-xs"
            className="flex-1 text-foreground"
            style={{ fontFamily: RBC_FONT_FAMILIES.medium }}
          >
            Feedback: {lastCompleted}
          </Typography.Paragraph>
          <RbcChip label={loopEnabled ? "Looping" : "One-shot"} tone="accent" />
        </View>
      </RbcCard>

      {/* 12 Animated Financial Components */}
      <RbcCard variant="surface" className="gap-3">
        <RbcSectionHeader
          title="Animated Financial Icons (12)"
          subtitle="Tap any icon tile to replay"
        />
        <View className="flex-row flex-wrap gap-2.5">
          {ANIMATED_ICON_ITEMS.map(({ id, label, Component }) => (
            <Pressable
              key={id}
              onPress={() => handleReplayItem(id)}
              accessibilityRole="button"
              accessibilityLabel={`Replay ${label} animation`}
              className="w-[31%] items-center gap-1.5 rounded-2xl border border-border bg-surface-secondary px-2 py-3 active:border-accent"
            >
              <Component
                size={46}
                autoPlay
                loop={loopEnabled}
                playTrigger={globalTrigger + (itemTriggers[id] ?? 0)}
                onAnimationFinish={() => setLastCompleted(`${label} finished`)}
              />
              <Typography.Paragraph
                type="body-xs"
                align="center"
                style={{ fontFamily: RBC_FONT_FAMILIES.medium }}
              >
                {label}
              </Typography.Paragraph>
            </Pressable>
          ))}
        </View>
      </RbcCard>

      {/* 3 Onboarding Illustrations */}
      <RbcCard variant="surface" className="gap-3">
        <RbcSectionHeader
          title="Onboarding Illustrations (3)"
          subtitle="Matched to approved HTML prototype"
          actionLabel="Replay"
          onActionPress={() => setOnboardingTrigger((prev) => prev + 1)}
        />
        <RbcSegmentedControl<OnboardingSlideKey>
          value={onboardingSlide}
          onValueChange={(next) => {
            setOnboardingSlide(next);
            setOnboardingTrigger((prev) => prev + 1);
          }}
          options={[
            { value: "peso", label: "1. Peso" },
            { value: "control", label: "2. Control" },
            { value: "goals", label: "3. Goals" },
          ]}
        />
        <View className="items-center py-2">{renderOnboardingIllustration()}</View>
      </RbcCard>

      {/* 5 Empty-State Illustrations inside RbcEmptyState */}
      <View className="gap-3">
        <RbcSectionHeader
          title="Empty-State Illustrations (5)"
          subtitle="Integrated via RbcEmptyState illustration prop"
        />
        <RbcSegmentedControl<EmptyVariantKey>
          value={emptyVariant}
          onValueChange={setEmptyVariant}
          options={[
            { value: "tx", label: "Activity" },
            { value: "budget", label: "Budget" },
            { value: "goals", label: "Goals" },
            { value: "insights", label: "Insights" },
            { value: "reminders", label: "Alerts" },
          ]}
        />
        {renderEmptyState()}
      </View>
    </View>
  );
}
