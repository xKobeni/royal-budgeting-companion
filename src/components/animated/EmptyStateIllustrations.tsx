import { useEffect, type JSX, type ReactNode } from "react";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Ellipse, Path, Rect, Text as SvgText } from "react-native-svg";

import type { RbcAnimatedProps } from "@/components/animated/types";
import {
  useRbcAnimationColors,
  useRbcPlayback,
} from "@/components/animated/useAnimationControls";
import { RBC_ANIMATION_SIZES, RBC_MOTION } from "@/theme/tokens";

function EmptySceneWrapper({
  size = RBC_ANIMATION_SIZES.emptyState,
  autoPlay,
  loop,
  playTrigger,
  onAnimationFinish,
  accessibilityLabel,
  children,
}: RbcAnimatedProps & { children: (colors: ReturnType<typeof useRbcAnimationColors>) => ReactNode }): JSX.Element {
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

    const half = Math.round(RBC_MOTION.emptyGentleMs / 2);
    const seq = withSequence(
      withTiming(-3, { duration: half, easing: Easing.inOut(Easing.ease) }),
      withTiming(0, { duration: half, easing: Easing.inOut(Easing.ease) }, (finished) => {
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

  const height = Math.round((size * 120) / 140);

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[{ width: size, height }, animStyle]}
    >
      <Svg width={size} height={height} viewBox="0 0 140 120" fill="none">
        <Circle cx="70" cy="60" r="52" fill={colors.lavender} />
        <Circle cx="70" cy="60" r="40" fill={colors.surface} opacity={0.65} />
        {children(colors)}
      </Svg>
    </Animated.View>
  );
}

export function EmptyTransactionsIllustration(props: RbcAnimatedProps): JSX.Element {
  const size = props.size ?? RBC_ANIMATION_SIZES.emptyState;
  return (
    <EmptySceneWrapper
      {...props}
      size={size}
      accessibilityLabel={props.accessibilityLabel ?? "No transactions yet illustration"}
    >
      {(colors) => (
        <>
          <Rect
            x="41"
            y="26"
            width="58"
            height="68"
            rx="12"
            fill={colors.surface}
            stroke={colors.accent}
            strokeWidth="2.5"
          />
          <Path
            d="M52 46h36M52 58h24M52 70h30"
            stroke={colors.muted}
            strokeWidth="3"
            strokeLinecap="round"
            opacity={0.7}
          />
          <Circle cx="94" cy="78" r="14" fill={colors.accent} />
          <SvgText x="94" y="83" fontSize="14" fontWeight="700" fill="#FFFFFF" textAnchor="middle">
            ₱
          </SvgText>
        </>
      )}
    </EmptySceneWrapper>
  );
}

export function EmptyBudgetsIllustration(props: RbcAnimatedProps): JSX.Element {
  const size = props.size ?? RBC_ANIMATION_SIZES.emptyState;
  return (
    <EmptySceneWrapper
      {...props}
      size={size}
      accessibilityLabel={props.accessibilityLabel ?? "No active budgets illustration"}
    >
      {(colors) => (
        <>
          <Rect
            x="32"
            y="34"
            width="76"
            height="52"
            rx="14"
            fill={colors.surface}
            stroke={colors.accent}
            strokeWidth="2.5"
          />
          <Rect x="44" y="48" width="52" height="7" rx="3.5" fill={colors.lavender} />
          <Rect x="44" y="48" width="22" height="7" rx="3.5" fill={colors.orchid} />
          <Rect x="44" y="64" width="52" height="7" rx="3.5" fill={colors.lavender} />
          <Circle cx="74" cy="67.5" r="6" fill={colors.accent} />
        </>
      )}
    </EmptySceneWrapper>
  );
}

export function EmptyGoalsIllustration(props: RbcAnimatedProps): JSX.Element {
  const size = props.size ?? RBC_ANIMATION_SIZES.emptyState;
  return (
    <EmptySceneWrapper
      {...props}
      size={size}
      accessibilityLabel={props.accessibilityLabel ?? "No savings goals illustration"}
    >
      {(colors) => (
        <>
          <Ellipse cx="68" cy="68" rx="31" ry="21" fill={colors.orchid} />
          <Path d="M87 51l11-9 2 17" fill={colors.accent} />
          <Rect x="47" y="81" width="9" height="12" rx="4" fill={colors.plum} />
          <Rect x="79" y="81" width="9" height="12" rx="4" fill={colors.plum} />
          <Rect x="91" y="62" width="14" height="13" rx="5" fill={colors.plum} />
          <Circle cx="68" cy="33" r="11" fill={colors.surface} stroke={colors.accent} strokeWidth="2.5" />
          <Path
            d="M68 27l1.5 3.2 3.5.5-2.5 2.5.6 3.5-3.1-1.7-3.1 1.7.6-3.5-2.5-2.5 3.5-.5L68 27z"
            fill={colors.accent}
          />
        </>
      )}
    </EmptySceneWrapper>
  );
}

export function EmptyInsightsIllustration(props: RbcAnimatedProps): JSX.Element {
  const size = props.size ?? RBC_ANIMATION_SIZES.emptyState;
  return (
    <EmptySceneWrapper
      {...props}
      size={size}
      accessibilityLabel={props.accessibilityLabel ?? "No financial insights illustration"}
    >
      {(colors) => (
        <>
          <Rect
            x="33"
            y="32"
            width="74"
            height="56"
            rx="14"
            fill={colors.surface}
            stroke={colors.accent}
            strokeWidth="2.5"
          />
          <Rect x="46" y="61" width="10" height="16" rx="3" fill={colors.lavender} />
          <Rect x="62" y="51" width="10" height="26" rx="3" fill={colors.orchid} />
          <Rect x="78" y="43" width="10" height="34" rx="3" fill={colors.accent} />
          <Path
            d="M99 24l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"
            fill={colors.orchid}
          />
        </>
      )}
    </EmptySceneWrapper>
  );
}

export function EmptyRemindersIllustration(props: RbcAnimatedProps): JSX.Element {
  const size = props.size ?? RBC_ANIMATION_SIZES.emptyState;
  return (
    <EmptySceneWrapper
      {...props}
      size={size}
      accessibilityLabel={props.accessibilityLabel ?? "No reminders illustration"}
    >
      {(colors) => (
        <>
          <Rect
            x="36"
            y="32"
            width="64"
            height="58"
            rx="14"
            fill={colors.surface}
            stroke={colors.accent}
            strokeWidth="2.5"
          />
          <Rect x="36" y="32" width="64" height="16" rx="10" fill={colors.accent} />
          <Path d="M52 25v10M84 25v10" stroke={colors.plum} strokeWidth="3" strokeLinecap="round" />
          <Circle cx="54" cy="62" r="4" fill={colors.lavender} />
          <Circle cx="68" cy="62" r="4" fill={colors.lavender} />
          <Circle cx="82" cy="62" r="4" fill={colors.orchid} />
          <Circle cx="94" cy="78" r="12" fill={colors.plum} />
          <Path
            d="M89 80v-3a5 5 0 0 1 10 0v3l1.5 2h-13l1.5-2z"
            fill="#FFFFFF"
          />
        </>
      )}
    </EmptySceneWrapper>
  );
}
