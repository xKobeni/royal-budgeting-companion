import Tabs from "expo-router/js-top-tabs";
import { SwipeTabBar } from "@/navigation/SwipeTabBar";
import { getTabSwipeBlocked, subscribeTabSwipeBlock, canSwipeTabs } from "@/navigation/tabSwipe";
import { getDataOperation, subscribeDataOperation } from "@/core/dataManagement/operation";
import { useAppTutorial } from "@/components/tutorial/AppTutorial";
import { Redirect, useFocusEffect, useSegments, useIsFocused } from "expo-router";
import { useThemeColor } from "heroui-native";
import { ArrowLeftRight, Home, LayoutGrid, PieChart, PiggyBank } from "lucide-react-native";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type JSX,
  type ReactNode,
  type RefObject,
} from "react";
import { BackHandler, Keyboard, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickAddButton } from "@/components/financial/QuickAddButton";
import { QuickAddSheet } from "@/components/financial/QuickAddSheet";
import { RbcConfirmationDialog } from "@/components/ui/RbcConfirmationDialog";
import type { RbcBottomSheetRef } from "@/components/ui/RbcBottomSheet";
import { QuickAddProvider, useQuickAdd } from "@/state/QuickAddContext";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_DIMENSIONS } from "@/theme/tokens";

function TabIcon({ focused, children }: { focused: boolean; children: ReactNode }): JSX.Element {
  return (
    <View
      className={`min-h-[30px] items-center justify-center rounded-xl px-2 py-1 ${
        focused ? "bg-rbc-lavender" : "bg-transparent"
      }`}
    >
      {children}
    </View>
  );
}

export default function TabsLayout(): JSX.Element {
  const segments = useSegments();
  const { preferences } = useUserPreferences();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const quickAddSheetRef = useRef<RbcBottomSheetRef>(null);
  const surfaceColor = useThemeColor("surface");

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
        surfaceColor={surfaceColor}
      />
    </QuickAddProvider>
  );
}

function TabsWithQuickAdd({
  isHomeTab,
  quickAddSheetRef,
  tabBarHeight,
  surfaceColor,
}: {
  isHomeTab: boolean;
  quickAddSheetRef: RefObject<RbcBottomSheetRef | null>;
  tabBarHeight: number;
  surfaceColor: string;
}): JSX.Element {
  const { request, openQuickAdd } = useQuickAdd();
  const { effectiveReducedMotion } = useMotionPreference();
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const blocked = useSyncExternalStore(
    subscribeTabSwipeBlock,
    getTabSwipeBlocked,
    getTabSwipeBlocked
  );
  const operation = useSyncExternalStore(
    subscribeDataOperation,
    getDataOperation,
    getDataOperation
  );
  const focused = useIsFocused();
  const { currentStep } = useAppTutorial();
  const [keyboardVisible, setKeyboardVisible] = useState(Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const swipeEnabled = canSwipeTabs(
    blocked || quickAddVisible || exitDialogOpen,
    keyboardVisible,
    !!currentStep,
    !!operation,
    focused
  );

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
        backBehavior="firstRoute"
        tabBarPosition="bottom"
        keyboardDismissMode="none"
        overdrag={false}
        overScrollMode="never"
        tabBar={(props) => (
          <SwipeTabBar
            {...props}
            height={tabBarHeight}
            disabled={blocked || !!operation || !!currentStep}
          />
        )}
        screenOptions={{
          swipeEnabled,
          animationEnabled: !effectiveReducedMotion && !currentStep,
          lazy: false,
          sceneStyle: { backgroundColor: surfaceColor },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon focused={focused}>
                <Home size={20} color={color} />
              </TabIcon>
            ),
          }}
        />
        <Tabs.Screen
          name="activity"
          options={{
            title: "Activity",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon focused={focused}>
                <ArrowLeftRight size={20} color={color} />
              </TabIcon>
            ),
          }}
        />
        <Tabs.Screen
          name="budget"
          options={{
            title: "Budget",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon focused={focused}>
                <PieChart size={20} color={color} />
              </TabIcon>
            ),
          }}
        />
        <Tabs.Screen
          name="savings"
          options={{
            title: "Savings",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon focused={focused}>
                <PiggyBank size={20} color={color} />
              </TabIcon>
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: "More",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon focused={focused}>
                <LayoutGrid size={20} color={color} />
              </TabIcon>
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
