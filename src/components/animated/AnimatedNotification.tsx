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

export function AnimatedNotification({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Notification bell animation",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const rotation = useSharedValue(0);

  useEffect(() => {
    if (!shouldAnimate) {
      rotation.value = 0;
      return;
    }

    const swingSeq = withSequence(
      withTiming(-12, { duration: 100, easing: Easing.out(Easing.cubic) }),
      withTiming(12, { duration: 130, easing: Easing.out(Easing.cubic) }),
      withTiming(-6, { duration: 110, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 110, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    if (shouldLoop) {
      rotation.value = withRepeat(swingSeq, -1, false);
    } else {
      rotation.value = swingSeq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, rotation, notifyFinished]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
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
          d="M22 36v-6a10 10 0 0 1 20 0v6l3 4H19l3-4z"
          fill={colors.surface}
          stroke={colors.accent}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <Path
          d="M28.5 43a3.5 3.5 0 0 0 7 0"
          stroke={colors.accent}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <Circle cx="42" cy="21" r="4.5" fill={colors.orchid} />
      </Svg>
    </Animated.View>
  );
}
