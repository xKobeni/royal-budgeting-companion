import LottieView from "lottie-react-native";
import { useEffect, useRef, type JSX } from "react";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import type { RbcAnimatedProps } from "@/components/animated/types";
import {
  useRbcAnimationColors,
  useRbcPlayback,
} from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES } from "@/theme/tokens";

const SUCCESS_LOTTIE = require("../../../assets/animations/feedback/success-burst.json");

export function AnimatedSuccess({
  size = RBC_ANIMATION_SIZES.iconLg,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Success confirmation animation",
}: RbcAnimatedProps): JSX.Element {
  const lottieRef = useRef<LottieView>(null);
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, effectiveReducedMotion, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  useEffect(() => {
    if (effectiveReducedMotion || !shouldAnimate) {
      return;
    }
    if (playTrigger > 0) {
      lottieRef.current?.reset();
      lottieRef.current?.play();
    }
  }, [playTrigger, shouldAnimate, effectiveReducedMotion]);

  if (effectiveReducedMotion) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={{ width: size, height: size }}
      >
        <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
          <Circle cx="32" cy="32" r="28" fill={colors.lavender} />
          <Circle cx="32" cy="32" r="20" fill={colors.accent} />
          <Path
            d="M23 32.5l6 6 12-13"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size }}
    >
      <LottieView
        ref={lottieRef}
        source={SUCCESS_LOTTIE}
        autoPlay={shouldAnimate}
        loop={shouldLoop}
        style={{ width: size, height: size }}
        colorFilters={[
          { keypath: "CenterBadge", color: colors.accent },
          { keypath: "OuterHalo", color: colors.orchid },
        ]}
        onAnimationFinish={(isCancelled) => {
          if (!isCancelled) {
            notifyFinished();
          }
        }}
      />
    </View>
  );
}
