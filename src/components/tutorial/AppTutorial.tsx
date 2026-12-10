import { useFocusEffect, useRouter, useSegments } from "expo-router";
import { useThemeColor } from "heroui-native";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type JSX,
  type ReactNode,
} from "react";
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ScrollViewProps,
  type ViewInstance,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUniwind } from "uniwind";

import { RbcButton } from "@/components/ui/RbcButton";
import { useUserPreferences } from "@/state/UserPreferencesContext";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_DIMENSIONS, RBC_FONT_FAMILIES } from "@/theme/tokens";

import {
  APP_TUTORIAL_STEPS,
  createTutorialCompletion,
  createTutorialDismissal,
  createTutorialTransitionGuard,
  getTutorialMotionDuration,
  getTutorialSpotlightFrame,
  getTutorialTooltipLayout,
  isTutorialRouteActive,
  isTutorialTargetReady,
  isValidTutorialFrame,
  normalizeTutorialFrame,
  shouldAutomaticallyStartTutorial,
  transitionTutorial,
  type TutorialFrame,
} from "./tutorialFlow";

type TutorialStep = (typeof APP_TUTORIAL_STEPS)[number];
type NativeView = ViewInstance;
type NativeScrollView = ScrollViewInstance;
type TutorialAction = "back" | "next" | "skip" | "finish";
type MeasuredTargetFrame = TutorialFrame & { targetId: string };

interface AppTutorialContextValue {
  currentStep: TutorialStep | null;
  stepIndex: number | null;
  targetFrame: MeasuredTargetFrame | null;
  routeReady: boolean;
  savingStatus: boolean;
  refreshTarget: (targetId: string, view: NativeView | null) => void;
  refreshCurrentTarget: () => void;
  clearTarget: (targetId: string, view: NativeView | null) => void;
  startTutorial: () => void;
  goBack: () => void;
  goNext: () => void;
  skipTutorial: () => Promise<boolean>;
  finishTutorial: () => Promise<boolean>;
}

interface TutorialScrollContextValue {
  ensureTargetVisible: (view: NativeView) => void;
}

const AppTutorialContext = createContext<AppTutorialContextValue | null>(null);
const TutorialScrollContext = createContext<TutorialScrollContextValue | null>(null);

export function AppTutorialProvider({ children }: { children: ReactNode }): JSX.Element {
  const router = useRouter();
  const segments = useSegments();
  const { preferences, savePreferences } = useUserPreferences();
  const [stepIndex, setStepIndex] = useState<number | null>(null);
  const [targetFrame, setTargetFrame] = useState<MeasuredTargetFrame | null>(null);
  const [routeReady, setRouteReady] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const automaticStartHandled = useRef(false);
  const activeStepRef = useRef<TutorialStep | null>(null);
  const activeTargetRef = useRef<{ targetId: string; view: NativeView } | null>(null);
  const measureGeneration = useRef(0);
  const scheduledMeasure = useRef<number | null>(null);
  const navigationPending = useRef(false);
  const currentStep = stepIndex === null ? null : APP_TUTORIAL_STEPS[stepIndex];
  const segmentsKey = segments.join("/");

  const cancelPendingMeasurement = useCallback(() => {
    measureGeneration.current += 1;
    if (scheduledMeasure.current !== null) {
      cancelAnimationFrame(scheduledMeasure.current);
      scheduledMeasure.current = null;
    }
  }, []);

  const refreshTarget = useCallback(
    (targetId: string, view: NativeView | null) => {
      if (!view || activeStepRef.current?.targetId !== targetId) return;
      activeTargetRef.current = { targetId, view };
      cancelPendingMeasurement();
      const requestGeneration = measureGeneration.current;
      let attempts = 0;
      let previousFrame: TutorialFrame | null = null;

      const measure = () => {
        scheduledMeasure.current = null;
        if (
          requestGeneration !== measureGeneration.current ||
          activeStepRef.current?.targetId !== targetId ||
          activeTargetRef.current?.view !== view
        ) {
          return;
        }

        view.measureInWindow((x, y, width, height) => {
          if (
            requestGeneration !== measureGeneration.current ||
            activeStepRef.current?.targetId !== targetId ||
            activeTargetRef.current?.view !== view
          ) {
            return;
          }
          attempts += 1;
          const nextFrame = { targetId, x, y, width, height };
          if (isValidTutorialFrame(nextFrame)) {
            const stable =
              previousFrame !== null &&
              Math.abs(previousFrame.x - x) < 1 &&
              Math.abs(previousFrame.y - y) < 1 &&
              Math.abs(previousFrame.width - width) < 1 &&
              Math.abs(previousFrame.height - height) < 1;
            previousFrame = nextFrame;
            if (stable || attempts >= 4) {
              setTargetFrame((current) =>
                current &&
                current.targetId === targetId &&
                Math.abs(current.x - x) < 1 &&
                Math.abs(current.y - y) < 1 &&
                Math.abs(current.width - width) < 1 &&
                Math.abs(current.height - height) < 1
                  ? current
                  : nextFrame
              );
              return;
            }
          } else if (attempts >= 4) {
            return;
          }
          scheduledMeasure.current = requestAnimationFrame(measure);
        });
      };

      scheduledMeasure.current = requestAnimationFrame(measure);
    },
    [cancelPendingMeasurement]
  );

  const refreshCurrentTarget = useCallback(() => {
    const activeTarget = activeTargetRef.current;
    if (activeTarget) refreshTarget(activeTarget.targetId, activeTarget.view);
  }, [refreshTarget]);

  const clearTarget = useCallback(
    (targetId: string, view: NativeView | null) => {
      if (
        activeTargetRef.current?.targetId !== targetId ||
        (view !== null && activeTargetRef.current.view !== view)
      ) {
        return;
      }
      activeTargetRef.current = null;
      cancelPendingMeasurement();
      setTargetFrame(null);
    },
    [cancelPendingMeasurement]
  );

  const showStep = useCallback(
    (nextIndex: number, replace = false) => {
      const step = APP_TUTORIAL_STEPS[nextIndex];
      if (!step) return;
      cancelPendingMeasurement();
      navigationPending.current = true;
      activeStepRef.current = step;
      activeTargetRef.current = null;
      setTargetFrame(null);
      setRouteReady(false);
      setStepIndex(nextIndex);
      if (replace) {
        router.replace(step.route);
      } else {
        router.navigate(step.route);
      }
    },
    [cancelPendingMeasurement, router]
  );

  const startTutorial = useCallback(() => {
    automaticStartHandled.current = true;
    const transition = transitionTutorial(null, "start");
    if (transition.stepIndex !== null) showStep(transition.stepIndex, true);
  }, [showStep]);

  useEffect(() => {
    if (automaticStartHandled.current || !shouldAutomaticallyStartTutorial(preferences)) {
      return;
    }
    automaticStartHandled.current = true;
    const transition = transitionTutorial(null, "start");
    if (transition.stepIndex !== null) showStep(transition.stepIndex, true);
  }, [preferences, showStep]);

  useEffect(() => {
    setRouteReady(false);
    const routeSegments = segmentsKey.split("/").filter(Boolean);
    if (!currentStep || !isTutorialRouteActive(currentStep.route, routeSegments)) return;

    const step = currentStep;
    const readyFrame = requestAnimationFrame(() => {
      if (activeStepRef.current === step && isTutorialRouteActive(step.route, routeSegments)) {
        navigationPending.current = false;
        setRouteReady(true);
      }
    });
    return () => cancelAnimationFrame(readyFrame);
  }, [currentStep, segmentsKey]);

  useEffect(() => {
    const showSubscription = Keyboard.addListener("keyboardDidShow", refreshCurrentTarget);
    const hideSubscription = Keyboard.addListener("keyboardDidHide", refreshCurrentTarget);
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [refreshCurrentTarget]);

  const persistTutorialStatus = useCallback(
    async (nextPreferences: typeof preferences, action: "skip" | "finish"): Promise<boolean> => {
      if (savingStatus) return false;
      setSavingStatus(true);
      try {
        await savePreferences(nextPreferences);
        cancelPendingMeasurement();
        activeStepRef.current = null;
        activeTargetRef.current = null;
        setTargetFrame(null);
        setStepIndex(null);
        setRouteReady(false);
        navigationPending.current = false;
        if (action === "finish") router.replace("/(tabs)");
        return true;
      } catch (error) {
        console.error(`Unable to save tutorial ${action} status.`, error);
        Alert.alert(
          "Tutorial status was not saved",
          "Check your device storage and try again. Your financial records are unchanged."
        );
        return false;
      } finally {
        setSavingStatus(false);
      }
    },
    [cancelPendingMeasurement, router, savePreferences, savingStatus]
  );

  const goBack = useCallback(() => {
    if (navigationPending.current) return;
    const transition = transitionTutorial(stepIndex, "back");
    if (transition.stepIndex !== null) showStep(transition.stepIndex);
  }, [showStep, stepIndex]);

  const goNext = useCallback(() => {
    if (navigationPending.current) return;
    const transition = transitionTutorial(stepIndex, "next");
    if (transition.stepIndex !== null) showStep(transition.stepIndex);
    else void persistTutorialStatus(createTutorialCompletion(preferences), "finish");
  }, [persistTutorialStatus, preferences, showStep, stepIndex]);

  const skipTutorial = useCallback(
    () => persistTutorialStatus(createTutorialDismissal(preferences), "skip"),
    [persistTutorialStatus, preferences]
  );
  const finishTutorial = useCallback(
    () => persistTutorialStatus(createTutorialCompletion(preferences), "finish"),
    [persistTutorialStatus, preferences]
  );

  const value: AppTutorialContextValue = {
    currentStep,
    stepIndex,
    targetFrame,
    routeReady,
    savingStatus,
    refreshTarget,
    refreshCurrentTarget,
    clearTarget,
    startTutorial,
    goBack,
    goNext,
    skipTutorial,
    finishTutorial,
  };

  return <AppTutorialContext.Provider value={value}>{children}</AppTutorialContext.Provider>;
}

export function useAppTutorial(): AppTutorialContextValue {
  const context = useContext(AppTutorialContext);
  if (!context) {
    throw new Error("useAppTutorial must be used inside AppTutorialProvider");
  }
  return context;
}

export function TutorialScrollView({
  onScroll,
  scrollEventThrottle = 16,
  ...props
}: ScrollViewProps): JSX.Element {
  const scrollRef = useRef<NativeScrollView>(null);
  const scrollOffset = useRef(0);
  const { currentStep, refreshCurrentTarget } = useAppTutorial();
  const { effectiveReducedMotion } = useMotionPreference();

  const ensureTargetVisible = useCallback(
    (target: NativeView) => {
      const scrollView = scrollRef.current;
      if (!scrollView || !currentStep) return;
      target.measureInWindow((_x, targetY, _width, targetHeight) => {
        scrollView.measureInWindow((_scrollX, viewportY, _viewportWidth, viewportHeight) => {
          const margin = 16;
          const visibleTop = viewportY + margin;
          const visibleBottom = viewportY + viewportHeight - margin;
          let nextOffset: number | null = null;
          if (targetY < visibleTop) {
            nextOffset = scrollOffset.current + targetY - visibleTop;
          } else if (targetY + targetHeight > visibleBottom) {
            nextOffset = scrollOffset.current + targetY + targetHeight - visibleBottom;
          }
          if (nextOffset !== null) {
            scrollView.scrollTo({
              y: Math.max(0, nextOffset),
              animated: !effectiveReducedMotion,
            });
          }
        });
      });
    },
    [currentStep, effectiveReducedMotion]
  );

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffset.current = event.nativeEvent.contentOffset.y;
      onScroll?.(event);
      if (currentStep) refreshCurrentTarget();
    },
    [currentStep, onScroll, refreshCurrentTarget]
  );
  const scrollContextValue = useMemo(
    () => ({ ensureTargetVisible }),
    [ensureTargetVisible]
  );

  return (
    <TutorialScrollContext.Provider value={scrollContextValue}>
      <ScrollView
        {...props}
        ref={scrollRef}
        onScroll={handleScroll}
        scrollEventThrottle={scrollEventThrottle}
      />
    </TutorialScrollContext.Provider>
  );
}

export function TutorialTarget({
  targetId,
  children,
  style,
}: {
  targetId: string;
  children: ReactNode;
  style?: ViewStyle;
}): JSX.Element {
  const { currentStep, refreshTarget, clearTarget } = useAppTutorial();
  const targetRef = useRef<NativeView>(null);
  const scrollContext = useContext(TutorialScrollContext);
  const { width, height, fontScale } = useWindowDimensions();
  const isActiveTarget = currentStep?.targetId === targetId;
  const laidOut = useRef(false);
  const focused = useRef(false);

  const measureIfReady = useCallback(() => {
    const target = targetRef.current;
    if (
      !isActiveTarget ||
      !isTutorialTargetReady(focused.current, laidOut.current) ||
      !target
    ) {
      return;
    }
    scrollContext?.ensureTargetVisible(target);
    refreshTarget(targetId, target);
  }, [isActiveTarget, refreshTarget, scrollContext, targetId]);

  useEffect(() => {
    measureIfReady();
  }, [fontScale, height, measureIfReady, width]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      measureIfReady();
      return () => {
        focused.current = false;
        clearTarget(targetId, targetRef.current);
      };
    }, [clearTarget, measureIfReady, targetId])
  );

  return (
    <View
      ref={targetRef}
      collapsable={false}
      nativeID={`tutorial-target-${targetId}`}
      testID={`tutorial-target-${targetId}`}
      onLayout={() => {
        laidOut.current = true;
        measureIfReady();
      }}
      style={style ?? { width: "100%" }}
    >
      {children}
    </View>
  );
}

export function AppTutorialOverlay(): JSX.Element | null {
  const {
    currentStep,
    stepIndex,
    targetFrame,
    routeReady,
    savingStatus,
    goBack,
    goNext,
    skipTutorial,
    finishTutorial,
  } = useAppTutorial();
  const { effectiveReducedMotion } = useMotionPreference();
  const { theme } = useUniwind();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const [accentColor, backgroundColor, foregroundColor, mutedColor, borderColor] = useThemeColor([
    "accent",
    "background",
    "foreground",
    "muted",
    "border",
  ]);
  const [tooltipHeight, setTooltipHeight] = useState(0);
  const [overlayBounds, setOverlayBounds] = useState({
    x: 0,
    y: 0,
    width,
    height,
  });
  const [overlayMeasured, setOverlayMeasured] = useState(false);
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  const overlayRef = useRef<NativeView>(null);
  const overlayMeasureGeneration = useRef(0);
  const actionGate = useRef(createTutorialTransitionGuard());
  const [transitioning, setTransitioning] = useState(false);
  const scrimOpacity = useSharedValue(0);
  const spotlightX = useSharedValue(0);
  const spotlightY = useSharedValue(0);
  const spotlightWidth = useSharedValue(0);
  const spotlightHeight = useSharedValue(0);
  const tooltipX = useSharedValue(0);
  const tooltipY = useSharedValue(0);

  const measureOverlay = useCallback(() => {
    overlayMeasureGeneration.current += 1;
    const requestGeneration = overlayMeasureGeneration.current;
    overlayRef.current?.measureInWindow((x, y, measuredWidth, measuredHeight) => {
      if (
        requestGeneration !== overlayMeasureGeneration.current ||
        measuredWidth <= 0 ||
        measuredHeight <= 0
      ) {
        return;
      }
      setOverlayBounds((current) =>
        current.x === x &&
        current.y === y &&
        current.width === measuredWidth &&
        current.height === measuredHeight
          ? current
          : { x, y, width: measuredWidth, height: measuredHeight }
      );
      setOverlayMeasured(true);
    });
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(measureOverlay);
    return () => cancelAnimationFrame(frame);
  }, [height, measureOverlay, width]);

  useEffect(() => {
    const showSubscription = Keyboard.addListener("keyboardDidShow", (event) => {
      setKeyboardTop(event.endCoordinates.screenY);
    });
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardTop(null);
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const onOverlayLayout = useCallback(() => measureOverlay(), [measureOverlay]);

  const localTarget =
    currentStep && targetFrame?.targetId === currentStep.targetId && overlayMeasured
      ? normalizeTutorialFrame(targetFrame, overlayBounds)
      : null;
  const usesTabBar = currentStep?.route.startsWith("/(tabs)") ?? false;
  const tabBarHeight = usesTabBar
    ? RBC_DIMENSIONS.tabBarHeight + Math.max(0, fontScale - 1) * 16 + insets.bottom
    : 0;
  const safeTop = Math.max(0, insets.top - overlayBounds.y);
  const safeBottomGlobal =
    height - (usesTabBar ? tabBarHeight : insets.bottom);
  const safeBottom = Math.max(
    safeTop,
    Math.min(
      overlayBounds.height,
      Math.min(safeBottomGlobal, keyboardTop ?? safeBottomGlobal) - overlayBounds.y
    )
  );
  const maxTooltipHeight = Math.max(0, safeBottom - safeTop - 32);
  const tooltipWidth = Math.min(440, Math.max(0, overlayBounds.width - 32));
  const position = getTutorialTooltipLayout({
    frame: localTarget,
    viewportWidth: overlayBounds.width,
    safeTop,
    safeBottom,
    tooltipHeight: Math.min(tooltipHeight || 240, maxTooltipHeight),
  });
  const progress =
    stepIndex === null ? 0 : ((stepIndex + 1) / APP_TUTORIAL_STEPS.length) * 100;

  const releaseTransition = useCallback(() => {
    actionGate.current.release();
    setTransitioning(false);
  }, []);

  const revealAfterFailedSave = useCallback(() => {
    actionGate.current.release();
    setTransitioning(false);
    if (effectiveReducedMotion) {
      scrimOpacity.value = 1;
      return;
    }
    scrimOpacity.value = withTiming(1, {
      duration: getTutorialMotionDuration(effectiveReducedMotion, 180),
      easing: Easing.out(Easing.cubic),
    });
  }, [effectiveReducedMotion, scrimOpacity]);

  const performAction = useCallback(
    (action: TutorialAction) => {
      if (action === "back") {
        goBack();
      } else if (action === "next") {
        goNext();
      } else {
        const save = action === "skip" ? skipTutorial : finishTutorial;
        void save().then((saved) => {
          if (!saved) revealAfterFailedSave();
        });
      }
    },
    [finishTutorial, goBack, goNext, revealAfterFailedSave, skipTutorial]
  );

  const beginAction = useCallback(
    (action: TutorialAction) => {
      if (!routeReady || savingStatus || !actionGate.current.tryAcquire()) return;
      setTransitioning(true);
      if (effectiveReducedMotion) {
        scrimOpacity.value = 0;
        performAction(action);
        return;
      }
      scrimOpacity.value = withTiming(
        0,
        { duration: getTutorialMotionDuration(effectiveReducedMotion, 140) },
        (finished) => {
          if (finished) runOnJS(performAction)(action);
        }
      );
    },
    [effectiveReducedMotion, performAction, routeReady, savingStatus, scrimOpacity]
  );

  useEffect(() => {
    if (!currentStep || !routeReady) {
      scrimOpacity.value = 0;
      return;
    }
    if (effectiveReducedMotion) {
      scrimOpacity.value = 1;
      releaseTransition();
      return;
    }
    scrimOpacity.value = withTiming(
      1,
      {
        duration: getTutorialMotionDuration(effectiveReducedMotion, 220),
        easing: Easing.out(Easing.cubic),
      },
      (finished) => {
        if (finished) runOnJS(releaseTransition)();
      }
    );
  }, [currentStep, effectiveReducedMotion, releaseTransition, routeReady, scrimOpacity]);

  useEffect(() => {
    const spotlight =
      routeReady && localTarget
        ? getTutorialSpotlightFrame(localTarget, overlayBounds, 7)
        : null;
    const duration = getTutorialMotionDuration(effectiveReducedMotion, 220);
    const setValue = (shared: typeof spotlightX, value: number) => {
      shared.value =
        duration === 0
          ? value
          : withTiming(value, { duration, easing: Easing.out(Easing.cubic) });
    };
    setValue(spotlightX, spotlight?.x ?? 0);
    setValue(spotlightY, spotlight?.y ?? 0);
    setValue(spotlightWidth, spotlight?.width ?? 0);
    setValue(spotlightHeight, spotlight?.height ?? 0);
  }, [
    effectiveReducedMotion,
    localTarget?.height,
    localTarget?.width,
    localTarget?.x,
    localTarget?.y,
    overlayBounds,
    routeReady,
    spotlightHeight,
    spotlightWidth,
    spotlightX,
    spotlightY,
  ]);

  useEffect(() => {
    const duration = getTutorialMotionDuration(effectiveReducedMotion, 220);
    const update = (shared: typeof tooltipX, value: number) => {
      shared.value =
        duration === 0
          ? value
          : withTiming(value, { duration, easing: Easing.out(Easing.cubic) });
    };
    update(tooltipX, position.left);
    update(tooltipY, position.top);
  }, [
    effectiveReducedMotion,
    position.left,
    position.top,
    tooltipX,
    tooltipY,
  ]);

  const dimTopStyle = useAnimatedStyle(() => ({
    height: Math.max(0, spotlightY.value),
    opacity: scrimOpacity.value,
  }));
  const dimLeftStyle = useAnimatedStyle(() => ({
    top: spotlightY.value,
    width: Math.max(0, spotlightX.value),
    height: Math.max(0, spotlightHeight.value),
    opacity: scrimOpacity.value,
  }));
  const dimRightStyle = useAnimatedStyle(() => ({
    top: spotlightY.value,
    left: spotlightX.value + spotlightWidth.value,
    width: Math.max(0, overlayBounds.width - spotlightX.value - spotlightWidth.value),
    height: Math.max(0, spotlightHeight.value),
    opacity: scrimOpacity.value,
  }));
  const dimBottomStyle = useAnimatedStyle(() => ({
    top: spotlightY.value + spotlightHeight.value,
    opacity: scrimOpacity.value,
  }));
  const ringStyle = useAnimatedStyle(() => ({
    top: spotlightY.value,
    left: spotlightX.value,
    width: spotlightWidth.value,
    height: spotlightHeight.value,
    opacity: scrimOpacity.value,
  }));
  const tooltipStyle = useAnimatedStyle(() => ({
    opacity: scrimOpacity.value,
    transform: [{ translateX: tooltipX.value }, { translateY: tooltipY.value }],
  }));

  if (!currentStep || stepIndex === null) return null;

  const isCompletion = currentStep.targetId === null;
  const scrimColor = theme === "dark" ? "rgba(0, 0, 0, 0.72)" : "rgba(14, 8, 18, 0.66)";

  return (
    <View
      ref={overlayRef}
      onLayout={onOverlayLayout}
      pointerEvents="box-none"
      style={{ position: "absolute", inset: 0, zIndex: 1000 }}
    >
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        onPress={() => undefined}
        style={{ position: "absolute", inset: 0 }}
      />
      {localTarget && routeReady ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: scrimColor },
              dimTopStyle,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              { position: "absolute", left: 0, backgroundColor: scrimColor },
              dimLeftStyle,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[{ position: "absolute", backgroundColor: scrimColor }, dimRightStyle]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: scrimColor,
              },
              dimBottomStyle,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                borderRadius: 18,
                borderWidth: 2,
                borderColor: accentColor,
              },
              ringStyle,
            ]}
          />
        </>
      ) : (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: scrimColor,
            opacity: scrimOpacity,
          }}
        />
      )}

      <Animated.View
        accessibilityViewIsModal
        onLayout={(event) => {
          const measuredHeight = event.nativeEvent.layout.height;
          setTooltipHeight((current) =>
            Math.abs(current - measuredHeight) < 1 ? current : measuredHeight
          );
        }}
        style={[
          tooltipStyle,
          {
            position: "absolute",
            top: 0,
            left: 0,
            width: tooltipWidth,
            maxHeight: maxTooltipHeight,
            borderRadius: 24,
            borderWidth: 1,
            borderColor,
            backgroundColor,
            padding: 16,
            shadowColor: "#140A16",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.24,
            shadowRadius: 18,
            elevation: 12,
          },
        ]}
      >
        {localTarget && routeReady && position.side !== "center" ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              zIndex: 1,
              top: position.side === "below" ? -5 : undefined,
              bottom: position.side === "above" ? -5 : undefined,
              left: Math.max(12, Math.min(position.pointerX - 5, tooltipWidth - 22)),
              width: 10,
              height: 10,
              backgroundColor,
              transform: [{ rotate: "45deg" }],
            }}
          />
        ) : null}
        <View className="mb-3 flex-row items-center justify-between gap-3">
          <Text
            style={{
              color: mutedColor,
              fontFamily: RBC_FONT_FAMILIES.semiBold,
              fontSize: 12,
              lineHeight: 16,
            }}
          >
            Step {stepIndex + 1} of {APP_TUTORIAL_STEPS.length}
          </Text>
          {!isCompletion ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip app tutorial"
              disabled={savingStatus || transitioning}
              onPress={() => beginAction("skip")}
              hitSlop={8}
              className="min-h-[40px] justify-center px-2"
            >
              <Text
                style={{
                  color: accentColor,
                  fontFamily: RBC_FONT_FAMILIES.semiBold,
                  fontSize: 13,
                  lineHeight: 18,
                }}
              >
                Skip
              </Text>
            </Pressable>
          ) : null}
        </View>
        <View className="mb-3 h-1.5 overflow-hidden rounded-full bg-rbc-lavender">
          <View className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
        </View>
        <ScrollView
          className="shrink"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text
            accessibilityRole="header"
            style={{
              color: foregroundColor,
              fontFamily: RBC_FONT_FAMILIES.bold,
              fontSize: 18,
              lineHeight: 24,
            }}
          >
            {currentStep.title}
          </Text>
          <Text
            style={{
              marginTop: 6,
              marginBottom: 16,
              color: foregroundColor,
              fontFamily: RBC_FONT_FAMILIES.regular,
              fontSize: 14,
              lineHeight: 20,
            }}
          >
            {currentStep.description}
          </Text>
        </ScrollView>
        <View className="flex-row gap-2">
          {stepIndex > 0 ? (
            <RbcButton
              label="Back"
              variant="outline"
              size="sm"
              className="flex-1"
              isDisabled={savingStatus || transitioning}
              onPress={() => beginAction("back")}
            />
          ) : null}
          {isCompletion ? (
            <RbcButton
              label="Finish"
              size="sm"
              fullWidth
              className="flex-1"
              isLoading={savingStatus}
              isDisabled={transitioning}
              onPress={() => beginAction("finish")}
            />
          ) : (
            <RbcButton
              label="Continue"
              size="sm"
              className="flex-1"
              isLoading={savingStatus}
              isDisabled={transitioning}
              onPress={() => beginAction("next")}
            />
          )}
        </View>
      </Animated.View>
    </View>
  );
}
