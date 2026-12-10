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
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import type { RbcAnimatedProps } from "@/components/animated/types";
import {
  useRbcAnimationColors,
  useRbcPlayback,
} from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES, RBC_MOTION } from "@/theme/tokens";

export function AnimatedWallet({
  size = RBC_ANIMATION_SIZES.iconMd,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Wallet icon",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const billLift = useSharedValue(0);
  const walletScale = useSharedValue(1);

  useEffect(() => {
    if (!shouldAnimate) {
      billLift.value = 0;
      walletScale.value = 1;
      return;
    }

    const liftSeq = withSequence(
      withTiming(-3, { duration: 200, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) })
    );
    const scaleSeq = withSequence(
      withTiming(1.06, { duration: 180, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    if (shouldLoop) {
      billLift.value = withRepeat(liftSeq, -1, false);
      walletScale.value = withRepeat(scaleSeq, -1, false);
    } else {
      billLift.value = liftSeq;
      walletScale.value = scaleSeq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, billLift, walletScale, notifyFinished]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: walletScale.value }, { translateY: billLift.value }],
  }));

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[{ width: size, height: size }, containerStyle]}
    >
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Defs>
          <LinearGradient id="rbcWalletGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.orchid} />
            <Stop offset="1" stopColor={colors.accent} />
          </LinearGradient>
        </Defs>
        <Circle cx="32" cy="32" r="28" fill={colors.lavender} />
        <Path
          d="M17 24l4-7 23-3 3 10"
          fill={colors.surface}
          stroke={colors.plum}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <Rect x="13" y="22" width="38" height="26" rx="7" fill="url(#rbcWalletGrad)" />
        <Rect x="36" y="29" width="17" height="11" rx="4" fill={colors.plum} />
        <Circle cx="41.5" cy="34.5" r="2" fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}
