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
import { RBC_ANIMATION_SIZES } from "@/theme/tokens";

export function AnimatedCalendar({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Calendar reminder animation",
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
      withTiming(1.07, { duration: 190, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }, (finished) => {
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
        <Rect
          x="16"
          y="18"
          width="32"
          height="30"
          rx="6"
          fill={colors.surface}
          stroke={colors.accent}
          strokeWidth="2.2"
        />
        <Rect x="16" y="18" width="32" height="9" rx="5" fill={colors.accent} />
        <Path
          d="M24 14v6M40 14v6"
          stroke={colors.plum}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <Circle cx="25" cy="34" r="2.2" fill={colors.muted} />
        <Circle cx="32" cy="34" r="2.2" fill={colors.muted} />
        <Circle cx="39" cy="34" r="3" fill={colors.orchid} />
        <Circle cx="25" cy="41" r="2.2" fill={colors.muted} />
        <Circle cx="32" cy="41" r="2.2" fill={colors.muted} />
      </Svg>
    </Animated.View>
  );
}
