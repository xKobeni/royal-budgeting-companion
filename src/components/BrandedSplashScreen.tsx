import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState, type JSX } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUniwind } from "uniwind";

import { RbcCrest } from "@/components/RbcCrest";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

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
  const surfaceOpacity = useSharedValue(1);
  const complete = useRef(onComplete);
  complete.current = onComplete;
  const finishSplash = useCallback(() => complete.current(), []);

  useEffect(() => {
    if (!started) {
      return;
    }

    if (reducedMotion) {
      crestOpacity.value = 1;
      crestScale.value = 1;
      titleOpacity.value = 1;
      surfaceOpacity.value = 1;
      const timer = setTimeout(() => complete.current(), 900);
      return () => {
        clearTimeout(timer);
        surfaceOpacity.value = 1;
      };
    }

    crestOpacity.value = withTiming(1, {
      duration: 520,
      easing: Easing.out(Easing.cubic),
    });
    crestScale.value = withTiming(1, {
      duration: 720,
      easing: Easing.out(Easing.cubic),
    });
    titleOpacity.value = withDelay(
      200,
      withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) })
    );
    surfaceOpacity.value = withDelay(
      900,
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
      surfaceOpacity.value = 1;
    };
  }, [crestOpacity, crestScale, reducedMotion, started, surfaceOpacity, titleOpacity]);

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
  const titleStyle = useAnimatedStyle(() => ({ opacity: titleOpacity.value }));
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
            <Animated.View style={[titleStyle, { alignItems: "center", marginTop: 24 }]}>
              <Text
                style={{
                  color: "#FFFFFF",
                  fontFamily: RBC_FONT_FAMILIES.bold,
                  fontSize: 24,
                  lineHeight: 32,
                  textAlign: "center",
                }}
              >
                RBC
              </Text>
              <Text
                style={{
                  color: "#FFFFFF",
                  fontFamily: RBC_FONT_FAMILIES.semiBold,
                  fontSize: 17,
                  lineHeight: 24,
                  marginTop: 4,
                  textAlign: "center",
                }}
              >
                Royal Budgeting Companion
              </Text>
              <Text
                style={{
                  color: "rgba(255,255,255,0.82)",
                  fontFamily: RBC_FONT_FAMILIES.medium,
                  fontSize: 14,
                  lineHeight: 20,
                  marginTop: 8,
                  textAlign: "center",
                }}
              >
                Make every peso count.
              </Text>
              <View
                style={{
                  backgroundColor: "#E8B4E8",
                  borderRadius: 2,
                  height: 3,
                  marginTop: 18,
                  width: 40,
                }}
              />
            </Animated.View>
          </View>
        </SafeAreaView>
      </LinearGradient>
    </Animated.View>
  );
}
