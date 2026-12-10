import { useEffect, type JSX } from "react";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Rect } from "react-native-svg";

import type { RbcAnimatedProps } from "@/components/animated/types";
import {
  useRbcAnimationColors,
  useRbcPlayback,
} from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES, RBC_MOTION } from "@/theme/tokens";

const AnimatedRect = Animated.createAnimatedComponent(Rect);

export function AnimatedBudget({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Budget meter animation",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const fillWidth = useSharedValue(22);

  useEffect(() => {
    if (!shouldAnimate) {
      fillWidth.value = 22;
      return;
    }

    fillWidth.value = 6;
    const seq = withSequence(
      withTiming(24, { duration: RBC_MOTION.progressMs, easing: Easing.out(Easing.cubic) }),
      withTiming(22, { duration: 140 }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    if (shouldLoop) {
      fillWidth.value = withRepeat(seq, -1, false);
    } else {
      fillWidth.value = seq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, fillWidth, notifyFinished]);

  const barProps = useAnimatedProps(() => ({
    width: fillWidth.value,
  }));

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <Circle cx="32" cy="32" r="28" fill={colors.lavender} />
      <Rect
        x="14"
        y="18"
        width="36"
        height="28"
        rx="7"
        fill={colors.surface}
        stroke={colors.accent}
        strokeWidth="2"
      />
      <Rect x="20" y="25" width="14" height="3.5" rx="1.75" fill={colors.muted} />
      <Rect x="20" y="34" width="24" height="5" rx="2.5" fill={colors.lavender} />
      <AnimatedRect
        x="20"
        y="34"
        height="5"
        rx="2.5"
        fill={colors.accent}
        animatedProps={barProps}
      />
    </Svg>
  );
}
