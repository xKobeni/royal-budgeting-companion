import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState, type JSX } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUniwind } from "uniwind";

import { RbcCrest } from "@/components/RbcCrest";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

/**
 * Phase 05C.2 timeline, anchored at `started` (the moment the opaque custom
 * surface is visible and the native splash handoff begins — so 2.5 s is
 * measured from when the branded splash becomes visible, not from mount):
 *
 * - crest fade + scale: 0–700 ms
 * - "RBC": 250–700 ms
 * - "Royal Budgeting Companion": 550–1000 ms
 * - "Make every peso count.": 850–1300 ms
 * - decorative progress bar in at 1200 ms with a looping sweep
 *   (decorative only — it never claims initialization progress)
 * - surface fade-out: 2200–2500 ms, then onComplete at 2500 ms
 *
 * Reduced motion: everything static, same 2.5 s hold, then hand off.
 * No AppState listener, so returning from the background never replays it.
 */
const SPLASH_TOTAL_MS = 2500;

interface BrandedSplashScreenProps {
  reducedMotion: boolean;
  hideNativeOnReady: boolean;
  onHideNativeSplash: () => Promise<void>;
  onComplete: () => void;
}

export function BrandedSplashScreen({
  reducedMotion,
  hideNativeOnReady,
  onHideNativeSplash,
  onComplete,
}: BrandedSplashScreenProps): JSX.Element {
  const { theme } = useUniwind();
  const [started, setStarted] = useState(false);
  const surfaceReady = useRef(false);
  const crestOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const crestScale = useSharedValue(reducedMotion ? 1 : 0.94);
  const titleOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const subtitleOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const taglineOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const progressOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const progressX = useSharedValue(0);
  const surfaceOpacity = useSharedValue(1);
  const complete = useRef(onComplete);
  const finishSplash = useCallback(() => complete.current(), []);

  useEffect(() => {
    complete.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!started) {
      return;
    }

    if (reducedMotion) {
      crestOpacity.value = 1;
      crestScale.value = 1;
      titleOpacity.value = 1;
      subtitleOpacity.value = 1;
      taglineOpacity.value = 1;
      progressOpacity.value = 1;
      progressX.value = 0;
      surfaceOpacity.value = 1;
      const timer = setTimeout(() => complete.current(), SPLASH_TOTAL_MS);
      return () => {
        clearTimeout(timer);
        surfaceOpacity.value = 1;
      };
    }

    crestOpacity.value = withTiming(1, {
      duration: 700,
      easing: Easing.out(Easing.cubic),
    });
    crestScale.value = withTiming(1, {
      duration: 700,
      easing: Easing.out(Easing.cubic),
    });
    titleOpacity.value = withDelay(
      250,
      withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) })
    );
    subtitleOpacity.value = withDelay(
      550,
      withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) })
    );
    taglineOpacity.value = withDelay(
      850,
      withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) })
    );
    progressOpacity.value = withDelay(
      1200,
      withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) })
    );
    // Decorative looping sweep — never tied to real initialization progress.
    progressX.value = withDelay(
      1400,
      withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true)
    );
    surfaceOpacity.value = withDelay(
      2200,
      withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished) {
          runOnJS(finishSplash)();
        }
      })
    );

    return () => {
      crestOpacity.value = 0;
      crestScale.value = 0.94;
      titleOpacity.value = 0;
      subtitleOpacity.value = 0;
      taglineOpacity.value = 0;
      progressOpacity.value = 0;
      progressX.value = 0;
      surfaceOpacity.value = 1;
    };
  }, [
    crestOpacity,
    crestScale,
    finishSplash,
    progressOpacity,
    progressX,
    reducedMotion,
    started,
    subtitleOpacity,
    surfaceOpacity,
    taglineOpacity,
    titleOpacity,
  ]);

  const handleSurfaceLayout = () => {
    if (surfaceReady.current) {
      return;
    }
    surfaceReady.current = true;
    void (async () => {
      if (hideNativeOnReady) {
        await onHideNativeSplash();
      }
      setStarted(true);
    })();
  };

  const crestStyle = useAnimatedStyle(() => ({
    opacity: crestOpacity.value,
    transform: [{ scale: crestScale.value }],
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: (1 - titleOpacity.value) * 6 }],
  }));
  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
    transform: [{ translateY: (1 - subtitleOpacity.value) * 6 }],
  }));
  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
    transform: [{ translateY: (1 - taglineOpacity.value) * 6 }],
  }));
  const progressFadeStyle = useAnimatedStyle(() => ({
    opacity: progressOpacity.value,
  }));
  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progressX.value, [0, 1], [-16, 40]) }],
  }));
  const surfaceStyle = useAnimatedStyle(() => ({ opacity: surfaceOpacity.value }));

  return (
    <Animated.View
      onLayout={handleSurfaceLayout}
      pointerEvents="auto"
      accessibilityViewIsModal
      style={[
        {
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 1000,
          flex: 1,
        },
        surfaceStyle,
      ]}
    >
      <LinearGradient
        colors={
          theme === "dark" ? ["#5E1767", "#35143E", "#211329"] : ["#9D009D", "#67166F", "#35153E"]
        }
        locations={[0, 0.56, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={{ flex: 1, minHeight: 0, width: "100%" }}
      >
        <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, minHeight: 0, width: "100%" }}>
          <View
            style={{
              flex: 1,
              minHeight: 0,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 24,
            }}
          >
            <Animated.View style={crestStyle}>
              <RbcCrest size={104} />
            </Animated.View>
            <Animated.View style={{ alignItems: "center", marginTop: 24 }}>
              <Animated.Text
                style={[
                  {
                    color: "#FFFFFF",
                    fontFamily: RBC_FONT_FAMILIES.bold,
                    fontSize: 24,
                    lineHeight: 32,
                    textAlign: "center",
                  },
                  titleStyle,
                ]}
              >
                RBC
              </Animated.Text>
              <Animated.Text
                style={[
                  {
                    color: "#FFFFFF",
                    fontFamily: RBC_FONT_FAMILIES.semiBold,
                    fontSize: 17,
                    lineHeight: 24,
                    marginTop: 4,
                    textAlign: "center",
                  },
                  subtitleStyle,
                ]}
              >
                Royal Budgeting Companion
              </Animated.Text>
              <Animated.Text
                style={[
                  {
                    color: "rgba(255,255,255,0.82)",
                    fontFamily: RBC_FONT_FAMILIES.medium,
                    fontSize: 14,
                    lineHeight: 20,
                    marginTop: 8,
                    textAlign: "center",
                  },
                  taglineStyle,
                ]}
              >
                Make every peso count.
              </Animated.Text>
              <Animated.View
                style={[
                  {
                    backgroundColor: "rgba(255,255,255,0.28)",
                    borderRadius: 2,
                    height: 3,
                    marginTop: 18,
                    width: 40,
                    overflow: "hidden",
                  },
                  progressFadeStyle,
                ]}
              >
                <Animated.View
                  style={[
                    {
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      left: 0,
                      width: 14,
                      borderRadius: 2,
                      backgroundColor: "#F3D6F3",
                    },
                    sweepStyle,
                  ]}
                />
              </Animated.View>
            </Animated.View>
          </View>
        </SafeAreaView>
      </LinearGradient>
    </Animated.View>
  );
}
