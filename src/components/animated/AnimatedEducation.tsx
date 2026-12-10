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

export function AnimatedEducation({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Financial education book animation",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const lift = useSharedValue(0);

  useEffect(() => {
    if (!shouldAnimate) {
      lift.value = 0;
      return;
    }

    const seq = withSequence(
      withTiming(-3, { duration: 240, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    if (shouldLoop) {
      lift.value = withRepeat(seq, -1, false);
    } else {
      lift.value = seq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, lift, notifyFinished]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.value }],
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
          d="M16 21c6 0 11 2 16 5 5-3 10-5 16-5v22c-6 0-11 2-16 5-5-3-10-5-16-5V21z"
          fill={colors.surface}
          stroke={colors.accent}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <Path d="M32 26v22" stroke={colors.accent} strokeWidth="2" />
        <Path
          d="M44 13l1.5 3.5L49 18l-3.5 1.5L44 23l-1.5-3.5L39 18l3.5-1.5L44 13z"
          fill={colors.orchid}
        />
      </Svg>
    </Animated.View>
  );
}
