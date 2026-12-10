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
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";

import type { RbcAnimatedProps } from "@/components/animated/types";
import {
  useRbcAnimationColors,
  useRbcPlayback,
} from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES, RBC_MOTION } from "@/theme/tokens";

export function AnimatedPiggyBank({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Savings piggy bank animation",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const bounce = useSharedValue(0);
  const scaleY = useSharedValue(1);

  useEffect(() => {
    if (!shouldAnimate) {
      bounce.value = 0;
      scaleY.value = 1;
      return;
    }

    const bounceSeq = withSequence(
      withTiming(-4, { duration: Math.round(RBC_MOTION.piggyDropMs * 0.45), easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: Math.round(RBC_MOTION.piggyDropMs * 0.3), easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: Math.round(RBC_MOTION.piggyDropMs * 0.25), easing: Easing.out(Easing.cubic) })
    );
    const squashSeq = withSequence(
      withTiming(1.06, { duration: 200 }),
      withTiming(0.95, { duration: 160 }),
      withTiming(1, { duration: 180 }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    if (shouldLoop) {
      bounce.value = withRepeat(bounceSeq, -1, false);
      scaleY.value = withRepeat(squashSeq, -1, false);
    } else {
      bounce.value = bounceSeq;
      scaleY.value = squashSeq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, bounce, scaleY, notifyFinished]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bounce.value }, { scaleY: scaleY.value }],
  }));

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[{ width: size, height: size }, animStyle]}
    >
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Defs>
          <LinearGradient id="rbcPiggyGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.orchid} />
            <Stop offset="1" stopColor={colors.accent} />
          </LinearGradient>
        </Defs>
        <Circle cx="32" cy="32" r="28" fill={colors.lavender} />
        <Circle cx="31" cy="14" r="6" fill={colors.surface} stroke={colors.accent} strokeWidth="2" />
        <SvgText x="31" y="17" fontSize="8" fontWeight="700" fill={colors.accent} textAnchor="middle">
          ₱
        </SvgText>
        <Ellipse cx="31" cy="36" rx="17" ry="12" fill="url(#rbcPiggyGrad)" />
        <Path d="M41 26l6-5 1 9" fill={colors.accent} />
        <Rect x="19" y="44" width="5" height="7" rx="2" fill={colors.plum} />
        <Rect x="36" y="44" width="5" height="7" rx="2" fill={colors.plum} />
        <Rect x="44" y="33" width="8" height="7" rx="3" fill={colors.plum} />
        <Circle cx="42" cy="32" r="1.5" fill="#FFFFFF" />
        <Path d="M26 27h8" stroke={colors.plum} strokeWidth="2.4" strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}
