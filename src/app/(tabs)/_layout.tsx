import { Redirect, Tabs, useFocusEffect, useSegments } from "expo-router";
import { useThemeColor } from "heroui-native";
import { ArrowLeftRight, Home, LayoutGrid, PieChart, PiggyBank } from "lucide-react-native";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type JSX,
  type ReactNode,
  type RefObject,
} from "react";
import { BackHandler, Pressable, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickAddButton } from "@/components/financial/QuickAddButton";
import { QuickAddSheet } from "@/components/financial/QuickAddSheet";
import { RbcConfirmationDialog } from "@/components/ui/RbcConfirmationDialog";
import type { RbcBottomSheetRef } from "@/components/ui/RbcBottomSheet";
import { QuickAddProvider, useQuickAdd } from "@/state/QuickAddContext";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_DIMENSIONS, RBC_ELEVATION, RBC_FONT_FAMILIES, RBC_MOTION } from "@/theme/tokens";

function AnimatedTabIcon({
  focused,
  children,
}: {
  focused: boolean;
  children: ReactNode;
}): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();
  const scale = useSharedValue(focused ? 1 : 0.96);

  useEffect(() => {
    const target = focused ? 1.04 : 1;
    if (effectiveReducedMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withTiming(target, {
      duration: RBC_MOTION.tabMs,
      easing: Easing.out(Easing.cubic),
    });
  }, [focused, effectiveReducedMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={animStyle}
      className={`min-h-[30px] items-center justify-center rounded-xl px-2 py-1 ${
        focused ? "bg-rbc-lavender" : "bg-transparent"
      }`}
    >
      {children}
    </Animated.View>
  );
}

export default function TabsLayout(): JSX.Element {
  const segments = useSegments();
  const { preferences } = useUserPreferences();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const quickAddSheetRef = useRef<RbcBottomSheetRef>(null);
  const [accentColor, mutedColor, surfaceColor, borderColor] = useThemeColor([
    "accent",
    "muted",
    "surface",
    "border",
  ]);

  const tabBarHeight =
    RBC_DIMENSIONS.tabBarHeight + Math.max(0, fontScale - 1) * 16 + insets.bottom;
  const openSheet = () => {
    quickAddSheetRef.current?.present();
  };

  if (!preferences.onboardingComplete) {
    return <Redirect href="/setup" />;
  }

  return (
    <QuickAddProvider onOpenRequest={openSheet}>
      <TabsWithQuickAdd
        isHomeTab={segments[0] === "(tabs)" && segments.length === 1}
        quickAddSheetRef={quickAddSheetRef}
        tabBarHeight={tabBarHeight}
        accentColor={accentColor}
        mutedColor={mutedColor}
        surfaceColor={surfaceColor}
        borderColor={borderColor}
        insetsBottom={insets.bottom}
      />
    </QuickAddProvider>
  );
}

function TabsWithQuickAdd({
  isHomeTab,
  quickAddSheetRef,
  tabBarHeight,
  accentColor,
  mutedColor,
  surfaceColor,
  borderColor,
  insetsBottom,
}: {
  isHomeTab: boolean;
  quickAddSheetRef: RefObject<RbcBottomSheetRef | null>;
  tabBarHeight: number;
  accentColor: string;
  mutedColor: string;
  surfaceColor: string;
  borderColor: string;
  insetsBottom: number;
}): JSX.Element {
  const { request, openQuickAdd } = useQuickAdd();
  const { effectiveReducedMotion } = useMotionPreference();
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const tabRippleColor = withAlpha(accentColor, 0.16);

  useFocusEffect(
    useCallback(() => {
      if (!isHomeTab) {
        return;
      }
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (quickAddVisible) {
          return false;
        }
        if (exitDialogOpen) {
          setExitDialogOpen(false);
          return true;
        }
        setExitDialogOpen(true);
        return true;
      });

      return () => subscription.remove();
    }, [exitDialogOpen, isHomeTab, quickAddVisible])
  );

  return (
    <View className="flex-1 bg-background">
      <Tabs
        screenOptions={{
          headerShown: false,
          animation: effectiveReducedMotion ? "none" : "fade",
          transitionSpec: {
            animation: "timing",
            config: { duration: 220 },
          },
          tabBarActiveTintColor: accentColor,
          tabBarInactiveTintColor: mutedColor,
          tabBarStyle: [
            {
              height: tabBarHeight,
              paddingTop: 4,
              paddingBottom: Math.max(8, insetsBottom),
              backgroundColor: surfaceColor,
              borderTopColor: borderColor,
              borderTopWidth: 1,
            },
            RBC_ELEVATION.tabBar,
          ],
          tabBarItemStyle: {
            flex: 1,
            minWidth: 0,
            paddingHorizontal: 0,
          },
          tabBarIconStyle: {
            height: 30,
            justifyContent: "center",
          },
          tabBarLabelStyle: {
            fontFamily: RBC_FONT_FAMILIES.semiBold,
            fontSize: 11,
            lineHeight: 14,
            textAlign: "center",
            marginTop: 1,
          },
          tabBarButton: ({ ref: _ref, ...props }) => (
            <Pressable
              {...props}
              style={({ pressed }) => [
                props.style,
                pressed ? { backgroundColor: tabRippleColor, borderRadius: 18 } : undefined,
              ]}
              android_ripple={{
                color: tabRippleColor,
                borderless: false,
              }}
            />
          ),
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ color, focused }) => (
              <AnimatedTabIcon focused={focused}>
                <Home size={20} color={color} />
              </AnimatedTabIcon>
            ),
          }}
        />
        <Tabs.Screen
          name="activity"
          options={{
            title: "Activity",
            tabBarIcon: ({ color, focused }) => (
              <AnimatedTabIcon focused={focused}>
                <ArrowLeftRight size={20} color={color} />
              </AnimatedTabIcon>
            ),
          }}
        />
        <Tabs.Screen
          name="budget"
          options={{
            title: "Budget",
            tabBarIcon: ({ color, focused }) => (
              <AnimatedTabIcon focused={focused}>
                <PieChart size={20} color={color} />
              </AnimatedTabIcon>
            ),
          }}
        />
        <Tabs.Screen
          name="savings"
          options={{
            title: "Savings",
            tabBarIcon: ({ color, focused }) => (
              <AnimatedTabIcon focused={focused}>
                <PiggyBank size={20} color={color} />
              </AnimatedTabIcon>
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: "More",
            tabBarIcon: ({ color, focused }) => (
              <AnimatedTabIcon focused={focused}>
                <LayoutGrid size={20} color={color} />
              </AnimatedTabIcon>
            ),
          }}
        />
      </Tabs>

      {!quickAddVisible ? (
        <QuickAddButton
          bottomOffset={tabBarHeight + 12}
          rightOffset={16}
          onPress={() => openQuickAdd()}
        />
      ) : null}

      <QuickAddSheet
        ref={quickAddSheetRef}
        requestId={request.id}
        requestedKind={request.kind}
        requestedSavingsAction={request.savingsAction}
        requestedGoalId={request.goalId}
        transactionToEdit={request.transactionToEdit}
        onVisibilityChange={setQuickAddVisible}
      />
      <RbcConfirmationDialog
        isOpen={exitDialogOpen}
        onOpenChange={setExitDialogOpen}
        title="Are you sure you want to exit?"
        description="Your saved financial records will remain on this device."
        confirmLabel="Exit"
        cancelLabel="Stay"
        destructive
        onConfirm={() => BackHandler.exitApp()}
      />
    </View>
  );
}

function withAlpha(color: string, alpha: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return "rgba(157, 0, 157, 0.16)";
  const value = Number.parseInt(match[1], 16);
  const red = (value >> 16) & 0xff;
  const green = (value >> 8) & 0xff;
  const blue = value & 0xff;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
