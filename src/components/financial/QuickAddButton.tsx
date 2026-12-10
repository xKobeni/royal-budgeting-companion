import { LinearGradient } from "expo-linear-gradient";
import { Plus } from "lucide-react-native";
import type { JSX } from "react";
import { Pressable } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import {
  RBC_DIMENSIONS,
  RBC_ELEVATION,
  RBC_GRADIENTS,
  RBC_MOTION,
  RBC_RADIUS,
} from "@/theme/tokens";
import { triggerLightHaptic } from "@/utils/haptics";

export interface QuickAddButtonProps {
  onPress: () => void;
  accessibilityLabel?: string;
  enableHaptics?: boolean;
  bottomOffset?: number;
  rightOffset?: number;
  floating?: boolean;
}

export function QuickAddButton({
  onPress,
  accessibilityLabel = "Quick add transaction",
  enableHaptics = true,
  bottomOffset = 18,
  rightOffset = 20,
  floating = true,
}: QuickAddButtonProps): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (effectiveReducedMotion) {
      return;
    }
    scale.value = withTiming(0.93, {
      duration: RBC_MOTION.quickAddMs,
      easing: Easing.out(Easing.cubic),
    });
  };

  const handlePressOut = () => {
    if (effectiveReducedMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withTiming(1, {
      duration: RBC_MOTION.quickAddMs,
      easing: Easing.out(Easing.cubic),
    });
  };

  const handlePress = () => {
    void triggerLightHaptic(enableHaptics);
    onPress();
  };

  return (
    <Animated.View
      style={[
        floating
          ? {
              position: "absolute",
              bottom: bottomOffset,
              right: rightOffset,
              zIndex: 20,
            }
          : undefined,
        RBC_ELEVATION.fab,
        animatedStyle,
      ]}
    >
      <Pressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        <LinearGradient
          colors={[...RBC_GRADIENTS.fab]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: RBC_DIMENSIONS.fabSize,
            height: RBC_DIMENSIONS.fabSize,
            borderRadius: RBC_RADIUS.fab,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}
