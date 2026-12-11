import { DataManagementSection } from "@/components/dataManagement/DataManagementSection";
import {
  ArrowLeft,
  Building2,
  ChartNoAxesCombined,
  GraduationCap,
  PiggyBank,
  UserRound,
  WalletCards,
} from "lucide-react-native";
import {
  Component,
  type ComponentType,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ErrorInfo,
  type JSX,
  type ReactNode,
} from "react";
import { useRouter } from "expo-router";
import {
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  interpolateColor,
  SlideInLeft,
  SlideInRight,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useThemeColor } from "heroui-native";
import { Uniwind } from "uniwind";

import {
  OnboardingBudgetIllustration,
  OnboardingGoalsIllustration,
  OnboardingWalletIllustration,
} from "@/components/animated";
import { AmountKeypad } from "@/components/financial/AmountKeypad";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcIconButton } from "@/components/ui/RbcIconButton";
import { RbcSegmentedControl } from "@/components/ui/RbcSegmentedControl";
import { RbcTextField } from "@/components/ui/RbcTextField";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_ANIMATION_SIZES, RBC_FONT_FAMILIES, RBC_TYPOGRAPHY } from "@/theme/tokens";
import {
  INITIAL_BALANCE_SOURCE_ID,
  type AppearancePreference,
  type BudgetPeriod,
  type UserPreferences,
  type UserRole,
} from "@/storage/userPreferences";
import { triggerLightHaptic } from "@/utils/haptics";
import { parseAmountStringToCentavos } from "@/utils/currency";

const INTRO_PAGES = [
  {
    title: "Know your money",
    description:
      "Track the money coming in and the everyday expenses going out. Participation is voluntary and your budget stays private on this device.",
    Illustration: OnboardingWalletIllustration,
  },
  {
    title: "Spend smarter",
    description: "See how your spending fits your budget, one day at a time.",
    Illustration: OnboardingBudgetIllustration,
  },
  {
    title: "Reach your goals",
    description: "Build savings habits and make progress toward what matters to you.",
    Illustration: OnboardingGoalsIllustration,
  },
] as const;

/** Cooldown that keeps rapid taps/swipes from skipping onboarding steps. */
const TRANSITION_COOLDOWN_MS = 360;

const ROLE_OPTIONS: {
  value: UserRole;
  title: string;
  description: string;
  Icon: typeof GraduationCap;
}[] = [
  {
    value: "student",
    title: "Student",
    description: "Study costs and allowance",
    Icon: GraduationCap,
  },
  {
    value: "teacher",
    title: "Teacher",
    description: "School and personal spending",
    Icon: UserRound,
  },
  {
    value: "schoolStaff",
    title: "School staff",
    description: "Work and everyday costs",
    Icon: Building2,
  },
];

const PERIOD_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
] satisfies { value: BudgetPeriod; label: string }[];

const APPEARANCE_OPTIONS = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] satisfies { value: AppearancePreference; label: string }[];

type SetupStage = "introduction" | "profile" | "preferences";

export function SetupFlow(): JSX.Element {
  const { preferences, savePreferences } = useUserPreferences();
  const router = useRouter();
  const [foregroundColor, accentColor, mutedColor] = useThemeColor([
    "foreground",
    "accent",
    "muted",
  ]);
  const [surfaceColor, surfaceSecondaryColor, borderColor] = useThemeColor([
    "surface",
    "surface-secondary",
    "border",
  ]);
  const backgroundColor = useThemeColor("background");
  const { width, height } = useWindowDimensions();
  const [stage, setStage] = useState<SetupStage>("introduction");
  const [introPage, setIntroPage] = useState(0);
  const [role, setRole] = useState<UserRole | null>(preferences.role);
  const [preferredName, setPreferredName] = useState(preferences.preferredName ?? "");
  const [period, setPeriod] = useState<BudgetPeriod>(preferences.preferredBudgetPeriod);
  const [appearance, setAppearance] = useState<AppearancePreference>(preferences.appearance);
  const [startingBalance, setStartingBalance] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { effectiveReducedMotion } = useMotionPreference();

  const [introDirection, setIntroDirection] = useState(1);
  const [transitionLocked, setTransitionLocked] = useState(false);

  useEffect(() => {
    if (!transitionLocked) {
      return;
    }
    const timer = setTimeout(() => setTransitionLocked(false), TRANSITION_COOLDOWN_MS);
    return () => clearTimeout(timer);
  }, [transitionLocked]);

  /** Runs one navigation step; repeats inside the cooldown are ignored. */
  const navigate = useCallback(
    (mutate: () => void) => {
      if (transitionLocked) {
        return;
      }
      mutate();
      setTransitionLocked(true);
    },
    [transitionLocked]
  );

  const changeIntroPage = useCallback(
    (nextPage: number) => {
      const clamped = Math.max(0, Math.min(INTRO_PAGES.length - 1, nextPage));
      if (clamped === introPage) {
        return;
      }
      const direction = clamped > introPage ? 1 : -1;
      navigate(() => {
        setIntroDirection(direction);
        setIntroPage(clamped);
      });
    },
    [introPage, navigate]
  );

  const changeStage = useCallback(
    (nextStage: SetupStage, resetIntroPage = false) => {
      navigate(() => {
        setStage(nextStage);
        if (resetIntroPage) {
          setIntroDirection(-1);
          setIntroPage(0);
        }
      });
    },
    [navigate]
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gestureState) =>
          Math.abs(gestureState.dx) > 18 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
        onPanResponderRelease: (_event, gestureState) => {
          if (gestureState.dx < -48) {
            changeIntroPage(introPage + 1);
          } else if (gestureState.dx > 48) {
            changeIntroPage(introPage - 1);
          }
        },
      }),
    [changeIntroPage, introPage]
  );

  const goBack = useCallback(() => {
    if (transitionLocked) {
      // Swallow back presses while a transition is in flight so a rapid
      // double-back cannot skip an onboarding step.
      return true;
    }
    if (stage === "preferences") {
      changeStage("profile");
      return true;
    }
    if (stage === "profile") {
      changeStage("introduction", true);
      return true;
    }
    if (introPage > 0) {
      changeIntroPage(introPage - 1);
      return true;
    }
    return false;
  }, [changeIntroPage, changeStage, introPage, stage, transitionLocked]);

  const handleBack = useCallback(() => {
    goBack();
  }, [goBack]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", goBack);
    return () => subscription.remove();
  }, [goBack]);

  const handleComplete = async () => {
    if (!role || saving) {
      return;
    }

    const startingBalanceCentavos = parseAmountStringToCentavos(startingBalance);
    const nextPreferences: UserPreferences = {
      ...preferences,
      onboardingComplete: true,
      role,
      preferredName: preferredName.trim() || null,
      preferredBudgetPeriod: period,
      appearance,
      pendingStartingBalance:
        startingBalanceCentavos > 0
          ? {
              sourceId: INITIAL_BALANCE_SOURCE_ID,
              centavos: startingBalanceCentavos,
              imported: false,
            }
          : null,
    };

    setSaving(true);
    setSaveError(null);
    try {
      await savePreferences(nextPreferences);
      router.replace("/(tabs)");
    } catch (error) {
      console.error("Failed to save local RBC setup preferences.", error);
      setSaveError("Your setup could not be saved. Check your device storage and try again.");
    } finally {
      setSaving(false);
    }
  };

  if (stage === "introduction") {
    const page = INTRO_PAGES[introPage];
    const Illustration = page.Illustration;
    const illustrationSize = Math.min(
      RBC_ANIMATION_SIZES.onboarding,
      width - 48,
      Math.max(150, height * 0.34)
    );

    return (
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor }}>
        <View style={{ flex: 1, minHeight: 0, paddingHorizontal: 16 }}>
          <View
            style={{
              height: 56,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            {introPage > 0 ? (
              <RbcIconButton
                icon={<ArrowLeft size={20} color={foregroundColor} />}
                accessibilityLabel="Previous introduction screen"
                onPress={() => {
                  void triggerLightHaptic();
                  changeIntroPage(introPage - 1);
                }}
                size="sm"
              />
            ) : (
              <View
                style={{
                  width: 44,
                  height: 44,
                  overflow: "hidden",
                  borderRadius: 22,
                  backgroundColor: surfaceColor,
                }}
              >
                <Image
                  source={require("../../../assets/branding/school-logo.png")}
                  resizeMode="contain"
                  accessible
                  accessibilityLabel="Royal British College crest"
                  style={{ width: 44, height: 44 }}
                />
              </View>
            )}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <ProgressIndicators page={introPage} reducedMotion={effectiveReducedMotion} />
              <RbcButton
                label="Skip"
                variant="ghost"
                size="sm"
                onPress={() => {
                  void triggerLightHaptic();
                  changeStage("profile");
                }}
              />
            </View>
          </View>

          <ScrollView
            style={{ flex: 1, minHeight: 0 }}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              alignItems: "center",
              paddingVertical: 12,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View
              key={introPage}
              entering={
                effectiveReducedMotion
                  ? undefined
                  : introDirection >= 0
                    ? SlideInRight.duration(340).easing(Easing.out(Easing.cubic))
                    : SlideInLeft.duration(340).easing(Easing.out(Easing.cubic))
              }
              style={{
                width: "100%",
                alignItems: "center",
                justifyContent: "center",
                gap: 20,
              }}
              {...panResponder.panHandlers}
            >
              <Animated.View entering={effectiveReducedMotion ? undefined : FadeIn.duration(360)}>
                <AnimatedIllustrationBoundary
                  key={page.title}
                  size={illustrationSize}
                  title={page.title}
                  Illustration={Illustration}
                  autoPlay={!effectiveReducedMotion}
                />
              </Animated.View>
              <View style={{ width: "100%", alignItems: "center", gap: 8, paddingHorizontal: 8 }}>
                <Animated.View
                  entering={
                    effectiveReducedMotion
                      ? undefined
                      : FadeInDown.duration(320).delay(80).easing(Easing.out(Easing.cubic))
                  }
                >
                  <TextBlockTitle>{page.title}</TextBlockTitle>
                </Animated.View>
                <Animated.View
                  entering={
                    effectiveReducedMotion
                      ? undefined
                      : FadeInDown.duration(320).delay(160).easing(Easing.out(Easing.cubic))
                  }
                >
                  <TextBlockBody>{page.description}</TextBlockBody>
                </Animated.View>
              </View>
            </Animated.View>
          </ScrollView>

          <View style={{ gap: 8, paddingTop: 12, paddingBottom: 8 }}>
            <DataManagementSection onboarding />
            {introPage < INTRO_PAGES.length - 1 ? (
              <RbcButton
                label="Continue"
                variant="primary"
                size="lg"
                fullWidth
                onPress={() => {
                  void triggerLightHaptic();
                  changeIntroPage(introPage + 1);
                }}
              />
            ) : (
              <RbcButton
                label="Set up my profile"
                variant="primary"
                size="lg"
                fullWidth
                onPress={() => {
                  void triggerLightHaptic();
                  changeStage("profile");
                }}
              />
            )}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (stage === "profile") {
    return (
      <SetupPage
        key="profile"
        title="A little about you"
        subtitle="Your role helps suggest relevant categories. It never limits access."
        onBack={handleBack}
        continueDisabled={!role}
        onContinue={() => changeStage("preferences")}
      >
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Choose your school role"
          style={{ gap: 8 }}
        >
          {ROLE_OPTIONS.map(({ value, title, description, Icon }) => {
            const selected = role === value;
            return (
              <Pressable
                key={value}
                onPress={() => {
                  void triggerLightHaptic();
                  setRole(value);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={{
                  minHeight: 72,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  borderWidth: 1,
                  borderColor: selected ? accentColor : borderColor,
                  borderRadius: 16,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  backgroundColor: selected ? `${accentColor}18` : surfaceColor,
                }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 12,
                    backgroundColor: selected ? surfaceColor : surfaceSecondaryColor,
                  }}
                >
                  <Icon size={22} color={selected ? accentColor : mutedColor} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <TextBlockLabel>{title}</TextBlockLabel>
                  <TextBlockHint>{description}</TextBlockHint>
                </View>
                <View
                  style={{
                    width: 20,
                    height: 20,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: selected ? accentColor : borderColor,
                    borderRadius: 10,
                    backgroundColor: selected ? accentColor : "transparent",
                  }}
                >
                  {selected ? (
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: surfaceColor,
                      }}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <RbcTextField
          label="Preferred name (optional)"
          value={preferredName}
          onChangeText={setPreferredName}
          placeholder="What should we call you?"
          maxLength={50}
          accessibilityLabel="Preferred name"
        />
      </SetupPage>
    );
  }

  return (
    <SetupPage
      key="preferences"
      title="Make it yours"
      subtitle="You can change these preferences later."
      onBack={handleBack}
      footer={
        <View className="gap-2">
          {saveError ? <TextBlockError>{saveError}</TextBlockError> : null}
          <RbcButton
            label="Finish setup"
            variant="primary"
            size="lg"
            fullWidth
            isDisabled={!role}
            isLoading={saving}
            onPress={() => void handleComplete()}
          />
          <TextBlockHint>
            Starting funds stay separate from transactions until the ledger is available.
          </TextBlockHint>
        </View>
      }
    >
      <View className="gap-2">
        <TextBlockLabel>Budget period</TextBlockLabel>
        <RbcSegmentedControl options={PERIOD_OPTIONS} value={period} onValueChange={setPeriod} />
      </View>

      <View className="gap-2">
        <TextBlockLabel>Appearance</TextBlockLabel>
        <RbcSegmentedControl
          options={APPEARANCE_OPTIONS}
          value={appearance}
          onValueChange={(nextAppearance) => {
            setAppearance(nextAppearance);
            Uniwind.setTheme(nextAppearance);
          }}
        />
      </View>

      <View className="gap-2">
        <View className="gap-0.5">
          <TextBlockLabel>Starting available balance (optional)</TextBlockLabel>
          <TextBlockHint>Enter an amount now, or leave it blank to skip.</TextBlockHint>
        </View>
        <AmountKeypad
          value={startingBalance}
          onValueChange={setStartingBalance}
          showCentavos={false}
          amountLabel="Starting balance"
        />
      </View>
    </SetupPage>
  );
}

function SetupPage({
  title,
  subtitle,
  onBack,
  onContinue,
  continueDisabled = false,
  footer,
  children,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
  onContinue?: () => void;
  continueDisabled?: boolean;
  footer?: JSX.Element;
  children: JSX.Element | JSX.Element[];
}): JSX.Element {
  const foregroundColor = useThemeColor("foreground");
  const backgroundColor = useThemeColor("background");
  const borderColor = useThemeColor("border");
  const { effectiveReducedMotion } = useMotionPreference();

  return (
    <Animated.View
      style={{ flex: 1 }}
      entering={
        effectiveReducedMotion
          ? undefined
          : FadeInDown.duration(300).easing(Easing.out(Easing.cubic))
      }
    >
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor }}>
        <KeyboardAvoidingView
          style={{ flex: 1, minHeight: 0 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View
            style={{
              minHeight: 56,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingHorizontal: 16,
              paddingVertical: 4,
            }}
          >
            <RbcIconButton
              icon={<ArrowLeft size={20} color={foregroundColor} />}
              accessibilityLabel="Go back"
              onPress={onBack}
              size="sm"
            />
            <View style={{ flex: 1 }}>
              <TextBlockTitle align="left">{title}</TextBlockTitle>
            </View>
          </View>
          <ScrollView
            style={{ flex: 1, minHeight: 0 }}
            contentContainerStyle={{
              flexGrow: 1,
              gap: 20,
              paddingHorizontal: 16,
              paddingTop: 16,
              paddingBottom: 24,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <TextBlockBody align="left">{subtitle}</TextBlockBody>
            {children}
          </ScrollView>
          {footer ? (
            <View
              style={{
                gap: 12,
                borderTopWidth: 1,
                borderTopColor: borderColor,
                paddingHorizontal: 16,
                paddingTop: 12,
                paddingBottom: 12,
              }}
            >
              {footer}
            </View>
          ) : null}
          {!footer ? (
            <View
              style={{
                borderTopWidth: 1,
                borderTopColor: borderColor,
                paddingHorizontal: 16,
                paddingTop: 12,
                paddingBottom: 12,
              }}
            >
              <RbcButton
                label="Continue"
                variant="primary"
                size="lg"
                fullWidth
                isDisabled={!onContinue || continueDisabled}
                onPress={onContinue}
              />
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Animated.View>
  );
}

function AnimatedIllustrationBoundary({
  Illustration,
  size,
  title,
  autoPlay,
}: {
  Illustration: ComponentType<{
    size: number;
    autoPlay: boolean;
    accessibilityLabel: string;
  }>;
  size: number;
  title: string;
  autoPlay: boolean;
}): JSX.Element {
  return (
    <IllustrationErrorBoundary
      key={title}
      fallback={<StaticIllustration size={size} title={title} />}
    >
      <Illustration size={size} autoPlay={autoPlay} accessibilityLabel={title} />
    </IllustrationErrorBoundary>
  );
}

class IllustrationErrorBoundary extends Component<
  { children: ReactNode; fallback: JSX.Element },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Onboarding illustration failed; showing its static fallback.", error, info);
  }

  render(): ReactNode {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function StaticIllustration({ size, title }: { size: number; title: string }): JSX.Element {
  const [accentColor, surfaceColor, borderColor] = useThemeColor(["accent", "surface", "border"]);
  const Icon =
    title === "Know your money"
      ? WalletCards
      : title === "Spend smarter"
        ? ChartNoAxesCombined
        : PiggyBank;
  const height = Math.round((size * 240) / 280);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${title} illustration`}
      style={{
        width: size,
        height,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: size / 2,
        borderWidth: 1,
        borderColor,
        backgroundColor: surfaceColor,
      }}
    >
      <View
        style={{
          width: size * 0.62,
          height: size * 0.62,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: size,
          backgroundColor: `${accentColor}20`,
        }}
      >
        <Icon size={size * 0.3} color={accentColor} strokeWidth={1.8} />
      </View>
    </View>
  );
}

function ProgressDot({
  active,
  reducedMotion,
}: {
  active: boolean;
  reducedMotion: boolean;
}): JSX.Element {
  const [accentColor, borderColor] = useThemeColor(["accent", "border"]);
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      progress.value = active ? 1 : 0;
      return;
    }
    progress.value = withSpring(active ? 1 : 0, {
      damping: 18,
      stiffness: 220,
      mass: 0.7,
    });
  }, [active, progress, reducedMotion]);

  const dotStyle = useAnimatedStyle(() => ({
    width: 6 + progress.value * 14,
    backgroundColor: interpolateColor(progress.value, [0, 1], [borderColor, accentColor]),
  }));

  return <Animated.View style={[{ height: 6, borderRadius: 3 }, dotStyle]} />;
}

function ProgressIndicators({
  page,
  reducedMotion,
}: {
  page: number;
  reducedMotion: boolean;
}): JSX.Element {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Introduction, screen ${page + 1} of ${INTRO_PAGES.length}`}
      accessibilityValue={{ min: 1, max: INTRO_PAGES.length, now: page + 1 }}
      style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
    >
      {INTRO_PAGES.map((intro, index) => (
        <ProgressDot key={intro.title} active={index === page} reducedMotion={reducedMotion} />
      ))}
    </View>
  );
}

function TextBlockTitle({
  children,
  align = "center",
}: {
  children: string;
  align?: "left" | "center";
}): JSX.Element {
  const foregroundColor = useThemeColor("foreground");

  return (
    <Text
      style={{
        ...RBC_TYPOGRAPHY.pageTitle,
        color: foregroundColor,
        textAlign: align,
        fontFamily: RBC_FONT_FAMILIES.bold,
      }}
    >
      {children}
    </Text>
  );
}

function TextBlockBody({
  children,
  align = "center",
}: {
  children: string;
  align?: "left" | "center";
}): JSX.Element {
  const mutedColor = useThemeColor("muted");

  return (
    <Text
      style={{
        color: mutedColor,
        fontFamily: RBC_FONT_FAMILIES.regular,
        fontSize: 14,
        lineHeight: 21,
        textAlign: align,
      }}
    >
      {children}
    </Text>
  );
}

function TextBlockLabel({ children }: { children: string }): JSX.Element {
  const foregroundColor = useThemeColor("foreground");

  return (
    <Text
      style={{
        color: foregroundColor,
        fontFamily: RBC_FONT_FAMILIES.semiBold,
        fontSize: 15,
        lineHeight: 20,
      }}
    >
      {children}
    </Text>
  );
}

function TextBlockHint({ children }: { children: string }): JSX.Element {
  const mutedColor = useThemeColor("muted");

  return (
    <Text
      style={{
        color: mutedColor,
        fontFamily: RBC_FONT_FAMILIES.regular,
        fontSize: 12,
        lineHeight: 17,
      }}
    >
      {children}
    </Text>
  );
}

function TextBlockError({ children }: { children: string }): JSX.Element {
  const errorColor = useThemeColor("danger");

  return (
    <Text
      accessibilityRole="alert"
      style={{
        color: errorColor,
        fontFamily: RBC_FONT_FAMILIES.medium,
        fontSize: 13,
        lineHeight: 18,
      }}
    >
      {children}
    </Text>
  );
}
