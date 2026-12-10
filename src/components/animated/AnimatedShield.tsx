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
import { RBC_ANIMATION_SIZES } from "@/theme/tokens";

export function AnimatedShield({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Local privacy shield animation",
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
      withTiming(1.08, { duration: 200, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    scale.value = shouldLoop ? withRepeat(seq, -1, false) : seq;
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
        <Path
          d="M32 14l14 5.5v11.5c0 9-6 15.5-14 19-8-3.5-14-10-14-19V19.5L32 14z"
          fill={colors.surface}
          stroke={colors.accent}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <Path
          d="M26 32l4 4 8.5-8.5"
          stroke={colors.income}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}
