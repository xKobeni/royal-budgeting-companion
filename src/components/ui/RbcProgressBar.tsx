import { useThemeColor } from "heroui-native";
import { useEffect, type JSX } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_MOTION } from "@/theme/tokens";

export type RbcProgressTone = "accent" | "success" | "warning" | "danger";

export interface RbcProgressBarProps {
  /** Percentage from 0 to 100+ (visual bar clamps between 0 and 100). */
  percent: number;
  tone?: RbcProgressTone;
  height?: number;
  accessibilityLabel?: string;
}

export function RbcProgressBar({
  percent,
  tone = "accent",
  height = 10,
  accessibilityLabel,
}: RbcProgressBarProps): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();
  const [accentColor, successColor, warningColor, dangerColor] = useThemeColor([
    "accent",
    "success",
    "warning",
    "danger",
  ]);

  const fillColor =
    tone === "success"
      ? successColor
      : tone === "warning"
        ? warningColor
        : tone === "danger"
          ? dangerColor
          : accentColor;

  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const animatedPercent = useSharedValue(clamped);

  useEffect(() => {
    if (effectiveReducedMotion) {
      animatedPercent.value = clamped;
      return;
    }
    animatedPercent.value = withTiming(clamped, {
      duration: RBC_MOTION.progressMs,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, effectiveReducedMotion, animatedPercent]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${animatedPercent.value}%`,
  }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      className="w-full overflow-hidden rounded-full bg-rbc-lavender"
      style={{ height }}
    >
      <Animated.View
        style={[
          {
            height: "100%",
            borderRadius: 999,
            backgroundColor: fillColor,
          },
          barStyle,
        ]}
      />
    </View>
  );
}
