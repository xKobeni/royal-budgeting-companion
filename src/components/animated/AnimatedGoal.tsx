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
import Svg, { Circle, Path } from "react-native-svg";

import type { RbcAnimatedProps } from "@/components/animated/types";
import {
  useRbcAnimationColors,
  useRbcPlayback,
} from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES, RBC_MOTION } from "@/theme/tokens";

export function AnimatedGoal({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Savings goal target animation",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const scale = useSharedValue(1);

  useEffect(() => {
    if (!shouldAnimate) {
      scale.value = 1;
      return;
    }

    const seq = withSequence(
      withTiming(0.88, { duration: 120 }),
      withTiming(1.12, { duration: Math.round(RBC_MOTION.celebrationMs * 0.45), easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 220 }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    if (shouldLoop) {
      scale.value = withRepeat(seq, -1, false);
    } else {
      scale.value = seq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, scale, notifyFinished]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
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
        <Circle cx="32" cy="32" r="19" stroke={colors.orchid} strokeWidth="2.5" fill={colors.surface} />
        <Circle cx="32" cy="32" r="11" stroke={colors.accent} strokeWidth="2.5" />
        <Path
          d="M32 19l2.4 5 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8L32 19z"
          fill={colors.accent}
        />
      </Svg>
    </Animated.View>
  );
}
