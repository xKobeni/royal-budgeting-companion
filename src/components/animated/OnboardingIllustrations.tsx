import { PiggyBank, Target } from "lucide-react-native";
import { useEffect, type JSX, type ReactNode } from "react";
import { Text, View } from "react-native";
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
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import type { RbcAnimatedProps } from "@/components/animated/types";
import { useRbcAnimationColors, useRbcPlayback } from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES, RBC_FONT_FAMILIES, RBC_MOTION } from "@/theme/tokens";

function OnboardingBackdrop({
  size,
  children,
}: {
  size: number;
  children: ReactNode;
}): JSX.Element {
  const colors = useRbcAnimationColors();
  const height = Math.round((size * 240) / 280);

  return (
    <View style={{ width: size, height }}>
      <Svg width={size} height={height} viewBox="0 0 280 240" fill="none">
        <Defs>
          <LinearGradient id="rbcOnboardGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.orchid} />
            <Stop offset="1" stopColor={colors.accent} />
          </LinearGradient>
        </Defs>
        <Circle cx="140" cy="120" r="99" fill={colors.border} opacity={0.45} />
        <Circle cx="140" cy="120" r="79" fill={colors.lavender} />
        <Path d="M224 57l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill={colors.orchid} />
        <Path d="M52 155l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill={colors.orchid} />
        {children}
      </Svg>
    </View>
  );
}

/**
 * 1. "Know your money" — wallet, peeking note, and floating PHP coin.
 */
export function OnboardingWalletIllustration({
  size = RBC_ANIMATION_SIZES.onboarding,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Know your money wallet illustration",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const floatY = useSharedValue(0);

  useEffect(() => {
    if (!shouldAnimate) {
      floatY.value = 0;
      return;
    }

    const seq = withSequence(
      withTiming(-5, { duration: 420, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      })
    );

    floatY.value = shouldLoop ? withRepeat(seq, -1, false) : seq;
  }, [shouldAnimate, shouldLoop, playTrigger, floatY, notifyFinished]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={animStyle}
    >
      <OnboardingBackdrop size={size}>
        <Path
          d="M74 88l13-23 96-12 14 35"
          fill={colors.surface}
          stroke={colors.plum}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <Rect x="63" y="88" width="154" height="99" rx="22" fill="url(#rbcOnboardGrad)" />
        <Rect x="161" y="113" width="62" height="36" rx="12" fill={colors.plum} />
        <Circle cx="173" cy="131" r="4" fill="#FFFFFF" />
        <Path
          d="M81 165h32"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          opacity={0.75}
        />

        <Circle
          cx="140"
          cy="53"
          r="27"
          fill={colors.surface}
          stroke={colors.accent}
          strokeWidth="3"
        />
        <Circle cx="140" cy="53" r="21" fill={colors.lavender} />
        <SvgText
          x="140"
          y="63"
          fontSize="28"
          fontWeight="700"
          fill={colors.accent}
          textAnchor="middle"
        >
          ₱
        </SvgText>
      </OnboardingBackdrop>
    </Animated.View>
  );
}

/**
 * 2. "Spend smarter" — budgeting card, progress bar, expense columns, and check badge.
 */
export function OnboardingBudgetIllustration({
  size = RBC_ANIMATION_SIZES.onboarding,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Spend smarter budgeting illustration",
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

    scale.value = 0.96;
    const seq = withSequence(
      withTiming(1.03, { duration: 360, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) }, (finished) => {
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
      style={animStyle}
    >
      <OnboardingBackdrop size={size}>
        <Rect
          x="54"
          y="54"
          width="172"
          height="139"
          rx="22"
          fill={colors.surface}
          stroke={colors.border}
          strokeWidth="2"
        />
        <SvgText x="72" y="79" fontSize="12" fill={colors.muted}>
          This month
        </SvgText>
        <SvgText x="72" y="103" fontSize="22" fontWeight="700" fill={colors.foreground}>
          ₱3,500
        </SvgText>
        <Rect x="72" y="116" width="136" height="11" rx="5.5" fill={colors.lavender} />
        <Rect x="72" y="116" width="104" height="11" rx="5.5" fill={colors.accent} />

        <Rect x="76" y="153" width="20" height="23" rx="6" fill={colors.lavender} />
        <Rect x="110" y="143" width="20" height="33" rx="6" fill={colors.orchid} opacity={0.65} />
        <Rect x="144" y="133" width="20" height="43" rx="6" fill={colors.orchid} />
        <Rect x="178" y="139" width="20" height="37" rx="6" fill={colors.accent} />

        <Circle cx="208" cy="56" r="22" fill={colors.plum} />
        <Path
          d="M199 56l7 7 12-14"
          stroke="#FFFFFF"
          fill="none"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </OnboardingBackdrop>
    </Animated.View>
  );
}

/**
 * 3. "Reach your goals" — layered lucide PiggyBank with a peso coin drop
 * and a Target badge over the shared lavender backdrop.
 */
export function OnboardingGoalsIllustration({
  size = RBC_ANIMATION_SIZES.onboarding,
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
  accessibilityLabel = "Reach your goals savings illustration",
}: RbcAnimatedProps): JSX.Element {
  const colors = useRbcAnimationColors();
  const { shouldAnimate, shouldLoop, notifyFinished } = useRbcPlayback({
    autoPlay,
    loop,
    playTrigger,
    onAnimationFinish,
  });

  const coinY = useSharedValue(0);
  const coinOpacity = useSharedValue(1);

  useEffect(() => {
    if (!shouldAnimate) {
      // Reduced motion / paused: coin rests visible above the piggy.
      coinY.value = 0;
      coinOpacity.value = 1;
      return;
    }

    const dropMs = RBC_MOTION.piggyDropMs;
    const fallMs = Math.round(dropMs * 0.65);
    const holdMs = Math.round(dropMs * 0.35);
    const coinTravel = Math.round(size * 0.26);

    // Coin fades in above the piggy, drops in, then vanishes on arrival.
    const opacitySeq = withSequence(
      withTiming(1, { duration: 100, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: fallMs }),
      withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && !shouldLoop) {
          runOnJS(notifyFinished)();
        }
      }),
      withDelay(holdMs, withTiming(0, { duration: 1 }))
    );
    const ySeq = withSequence(
      withTiming(0, { duration: 100 }),
      withTiming(coinTravel, { duration: fallMs, easing: Easing.in(Easing.cubic) }),
      withTiming(coinTravel, { duration: holdMs + 180 }),
      withTiming(0, { duration: 1 })
    );

    if (shouldLoop) {
      coinOpacity.value = withRepeat(opacitySeq, -1, false);
      coinY.value = withRepeat(ySeq, -1, false);
    } else {
      coinOpacity.value = opacitySeq;
      coinY.value = ySeq;
    }
  }, [shouldAnimate, shouldLoop, playTrigger, coinY, coinOpacity, size, notifyFinished]);

  const coinStyle = useAnimatedStyle(() => ({
    opacity: coinOpacity.value,
    transform: [{ translateY: coinY.value }],
  }));

  const height = Math.round((size * 240) / 280);
  const pigSize = Math.round(size * 0.4);
  const coinSize = Math.max(16, Math.round(size * 0.14));
  const badgeSize = Math.round(size * 0.2);

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height }}
    >
      <OnboardingBackdrop size={size}>
        <Rect x="188" y="126" width="38" height="33" rx="11" fill={colors.plum} />
        <Circle cx="183" cy="121" r="4.5" fill="#FFFFFF" />
      </OnboardingBackdrop>

      {/* Lucide piggy centered on the lavender disc. */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: Math.round((size - pigSize) / 2),
          top: Math.round(height / 2 - pigSize / 2),
          width: pigSize,
          height: pigSize,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <PiggyBank size={pigSize} color={colors.accent} strokeWidth={1.8} />
      </View>

      {/* Peso coin dropping into the piggy. */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: Math.round((size - coinSize) / 2),
            top: Math.round(height / 2 - pigSize / 2 - coinSize - size * 0.05),
            width: coinSize,
            height: coinSize,
            borderRadius: coinSize / 2,
            backgroundColor: colors.accent,
            borderWidth: 2,
            borderColor: colors.surface,
            alignItems: "center",
            justifyContent: "center",
          },
          coinStyle,
        ]}
      >
        <Text
          style={{
            fontFamily: RBC_FONT_FAMILIES.bold,
            fontSize: Math.round(coinSize * 0.55),
            color: "#FFFFFF",
          }}
        >
          ₱
        </Text>
      </Animated.View>

      {/* Target badge, top-right of the disc. */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: Math.round(size * 0.68),
          top: Math.round(height * 0.16),
          width: badgeSize,
          height: badgeSize,
          borderRadius: badgeSize / 2,
          backgroundColor: colors.surface,
          borderWidth: 2,
          borderColor: colors.accent,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Target size={Math.round(badgeSize * 0.55)} color={colors.accent} strokeWidth={2.2} />
      </View>
    </Animated.View>
  );
}
