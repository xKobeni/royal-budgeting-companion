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

export function AnimatedChart({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Analytics bar chart animation",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const progress = useSharedValue(1);

  useEffect(() => {
    if (!shouldAnimate) {
      progress.value = 1;
      return;
    }

    progress.value = 0.2;
    const seq = withSequence(
      withTiming(1, { duration: RBC_MOTION.progressMs, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    if (shouldLoop) {
      progress.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 420 }),
          withTiming(0.4, { duration: 420 })
        ),
        -1,
        false
      );
    } else {
      progress.value = seq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, progress, notifyFinished]);

  const bar1Props = useAnimatedProps(() => {
    const h = 10 * progress.value;
    return { y: 45 - h, height: h };
  });
  const bar2Props = useAnimatedProps(() => {
    const h = 16 * progress.value;
    return { y: 45 - h, height: h };
  });
  const bar3Props = useAnimatedProps(() => {
    const h = 22 * progress.value;
    return { y: 45 - h, height: h };
  });
  const bar4Props = useAnimatedProps(() => {
    const h = 19 * progress.value;
    return { y: 45 - h, height: h };
  });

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
      <AnimatedRect x="17" width="6" rx="3" fill={colors.orchid} animatedProps={bar1Props} />
      <AnimatedRect x="25" width="6" rx="3" fill={colors.accent} animatedProps={bar2Props} />
      <AnimatedRect x="33" width="6" rx="3" fill={colors.orchid} animatedProps={bar3Props} />
      <AnimatedRect x="41" width="6" rx="3" fill={colors.plum} animatedProps={bar4Props} />
    </Svg>
  );
}
