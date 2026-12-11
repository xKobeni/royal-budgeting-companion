import { PiggyBank } from "lucide-react-native";
import { useEffect, type JSX } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import type { RbcAnimatedProps } from "@/components/animated/types";
import { useRbcAnimationColors, useRbcPlayback } from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES, RBC_MOTION } from "@/theme/tokens";

/**
 * Lucide PiggyBank on a soft lavender disc with a gentle peso-coin drop.
 * Replaces the legacy hand-drawn SVG pig; keeps the gallery's play/loop API.
 */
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

  const iconBounce = useSharedValue(0);
  const iconScaleY = useSharedValue(1);
  const coinY = useSharedValue(0);
  const coinOpacity = useSharedValue(0);

  useEffect(() => {
    if (!shouldAnimate) {
      iconBounce.value = 0;
      iconScaleY.value = 1;
      coinY.value = 0;
      coinOpacity.value = 0;
      return;
    }

    const dropMs = RBC_MOTION.piggyDropMs;
    const fallMs = Math.round(dropMs * 0.6);
    const holdMs = Math.round(dropMs * 0.4);
    const coinTravel = Math.round(size * 0.2);

    // Coin fades in above the pig, drops into it, disappears, then resets.
    const coinSeq = withSequence(
      withTiming(1, { duration: 120, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: fallMs }),
      withTiming(0, { duration: 200, easing: Easing.out(Easing.cubic) }),
      withDelay(holdMs, withTiming(0, { duration: 1 }))
    );
    const coinYSeq = withSequence(
      withTiming(0, { duration: 120 }),
      withTiming(coinTravel, { duration: fallMs, easing: Easing.in(Easing.cubic) }),
      withTiming(coinTravel, { duration: holdMs + 200 }),
      withTiming(0, { duration: 1 })
    );

    const bounceSeq = withDelay(
      fallMs,
      withSequence(
        withTiming(-4, { duration: Math.round(dropMs * 0.45), easing: Easing.out(Easing.cubic) }),
        withTiming(1, { duration: Math.round(dropMs * 0.3), easing: Easing.out(Easing.cubic) }),
        withTiming(0, { duration: Math.round(dropMs * 0.25), easing: Easing.out(Easing.cubic) })
      )
    );
    const squashSeq = withDelay(
      fallMs,
      withSequence(
        withTiming(1.06, { duration: 200 }),
        withTiming(0.95, { duration: 160 }),
        withTiming(1, { duration: 180 }, (finished) => {
          if (finished && !shouldLoop) {
            runOnJS(notifyFinished)();
          }
        })
      )
    );

    if (shouldLoop) {
      iconBounce.value = withRepeat(bounceSeq, -1, false);
      iconScaleY.value = withRepeat(squashSeq, -1, false);
      coinY.value = withRepeat(coinYSeq, -1, false);
      coinOpacity.value = withRepeat(coinSeq, -1, false);
    } else {
      iconBounce.value = bounceSeq;
      iconScaleY.value = squashSeq;
      coinY.value = coinYSeq;
      coinOpacity.value = coinSeq;
    }
  }, [
    shouldAnimate,
    shouldLoop,
    playTrigger,
    iconBounce,
    iconScaleY,
    coinY,
    coinOpacity,
    size,
    notifyFinished,
  ]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: iconBounce.value }, { scaleY: iconScaleY.value }],
  }));
  const coinStyle = useAnimatedStyle(() => ({
    opacity: coinOpacity.value,
    transform: [{ translateY: coinY.value }],
  }));

  const coinSize = Math.max(10, Math.round(size * 0.18));

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.lavender,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Animated.View style={iconStyle}>
          <PiggyBank size={Math.round(size * 0.52)} color={colors.accent} strokeWidth={1.8} />
        </Animated.View>
      </View>

      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            top: Math.round(size * 0.06),
            width: coinSize,
            height: coinSize,
            borderRadius: coinSize / 2,
            backgroundColor: colors.orchid,
            alignItems: "center",
            justifyContent: "center",
          },
          coinStyle,
        ]}
      >
        <View
          style={{
            width: Math.round(coinSize * 0.5),
            height: Math.round(coinSize * 0.5),
            borderRadius: coinSize,
            borderWidth: 1.5,
            borderColor: "#FFFFFF",
            opacity: 0.9,
          }}
        />
      </Animated.View>
    </Animated.View>
  );
}
