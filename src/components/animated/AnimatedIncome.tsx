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
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";

import type { RbcAnimatedProps } from "@/components/animated/types";
import {
  useRbcAnimationColors,
  useRbcPlayback,
} from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES, RBC_MOTION } from "@/theme/tokens";

export function AnimatedIncome({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Income animation",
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

    translateY.value = -8;
    const dropSeq = withSequence(
      withTiming(1.5, {
        duration: Math.round(RBC_MOTION.incomeCoinMs * 0.55),
        easing: Easing.out(Easing.cubic),
      }),
      withTiming(0, {
        duration: Math.round(RBC_MOTION.incomeCoinMs * 0.45),
        easing: Easing.out(Easing.cubic),
      })
    );
    const scaleSeq = withSequence(
      withTiming(1.08, { duration: 220, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    if (shouldLoop) {
      translateY.value = withRepeat(dropSeq, -1, false);
      scale.value = withRepeat(scaleSeq, -1, false);
    } else {
      translateY.value = dropSeq;
      scale.value = scaleSeq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, translateY, scale, notifyFinished]);

  const coinStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[{ width: size, height: size }, coinStyle]}
    >
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Circle cx="32" cy="32" r="28" fill={colors.lavender} />
        <Circle
          cx="32"
          cy="32"
          r="17"
          fill={colors.surface}
          stroke={colors.income}
          strokeWidth="3"
        />
        <SvgText
          x="32"
          y="39"
          fontSize="20"
          fontWeight="700"
          fill={colors.income}
          textAnchor="middle"
        >
          ₱
        </SvgText>
        <Path
          d="M47 16v9m0 0l-3.5-3.5M47 25l3.5-3.5"
          stroke={colors.income}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}
