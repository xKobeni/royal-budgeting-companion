import { useEffect, type JSX } from "react";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import type { RbcAnimatedProps } from "@/components/animated/types";
import {
  useRbcAnimationColors,
  useRbcPlayback,
} from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES, RBC_MOTION } from "@/theme/tokens";

export function AnimatedExpense({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Expense receipt animation",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!shouldAnimate) {
      translateY.value = 0;
      scale.value = 1;
      return;
    }

    const slideSeq = withSequence(
      withTiming(3, { duration: Math.round(RBC_MOTION.receiptCheckMs * 0.5), easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: Math.round(RBC_MOTION.receiptCheckMs * 0.5), easing: Easing.out(Easing.cubic) })
    );
    const scaleSeq = withSequence(
      withTiming(0.94, { duration: 160 }),
      withTiming(1.04, { duration: 180 }),
      withTiming(1, { duration: 140 }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    if (shouldLoop) {
      translateY.value = withRepeat(slideSeq, -1, false);
      scale.value = withRepeat(scaleSeq, -1, false);
    } else {
      translateY.value = slideSeq;
      scale.value = scaleSeq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, translateY, scale, notifyFinished]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[{ width: size, height: size }, animStyle]}
    >
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Circle cx="32" cy="32" r="28" fill={colors.lavender} />
        <Rect
          x="19"
          y="14"
          width="26"
          height="36"
          rx="5"
          fill={colors.surface}
          stroke={colors.accent}
          strokeWidth="2.2"
        />
        <Path
          d="M25 24h14M25 31h10"
          stroke={colors.muted}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <Circle cx="44" cy="42" r="9" fill={colors.expense} />
        <Path
          d="M44 38v8m0 0l-3-3m3 3l3-3"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}
