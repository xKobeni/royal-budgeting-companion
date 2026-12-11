import { Animated, Pressable, View, useWindowDimensions } from "react-native";
import type { MaterialTopTabBarProps } from "expo-router/js-top-tabs";
import { useThemeColor } from "heroui-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RBC_ELEVATION, RBC_FONT_FAMILIES } from "@/theme/tokens";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";

export function SwipeTabBar({
  state,
  descriptors,
  emitter,
  jumpTo,
  position,
  height,
  disabled,
}: MaterialTopTabBarProps & { height: number; disabled: boolean }) {
  const [accent, muted, surface, border] = useThemeColor(["accent", "muted", "surface", "border"]);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { effectiveReducedMotion } = useMotionPreference();
  const cellWidth = (width - insets.left - insets.right) / state.routes.length;
  const translateX = effectiveReducedMotion
    ? state.index * cellWidth
    : position.interpolate({
        inputRange: state.routes.map((_, index) => index),
        outputRange: state.routes.map((_, index) => index * cellWidth),
        extrapolate: "clamp",
      });
  return (
    <View
      style={[
        RBC_ELEVATION.tabBar,
        {
          height,
          paddingTop: 4,
          paddingBottom: Math.max(8, insets.bottom),
          paddingLeft: insets.left,
          paddingRight: insets.right,
          backgroundColor: surface,
          borderTopColor: border,
          borderTopWidth: 1,
          flexDirection: "row",
        },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: insets.left + cellWidth * 0.3,
          width: cellWidth * 0.4,
          height: 3,
          borderRadius: 2,
          backgroundColor: accent,
          transform: [{ translateX }],
        }}
      />
      {state.routes.map((route, index) => {
        const options = descriptors[route.key].options;
        const focused = state.index === index;
        const activeOpacity = effectiveReducedMotion
          ? focused
            ? 1
            : 0
          : position.interpolate({
              inputRange: [index - 1, index, index + 1],
              outputRange: [0, 1, 0],
              extrapolate: "clamp",
            });
        const inactiveOpacity = effectiveReducedMotion
          ? focused
            ? 0
            : 1
          : position.interpolate({
              inputRange: [index - 1, index, index + 1],
              outputRange: [1, 0, 1],
              extrapolate: "clamp",
            });
        return (
          <Pressable
            key={route.key}
            disabled={disabled}
            accessibilityRole="tab"
            accessibilityLabel={options.tabBarAccessibilityLabel ?? options.title ?? route.name}
            accessibilityState={{ selected: focused, disabled }}
            onPress={() => {
              const event = emitter.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) jumpTo(route.key);
            }}
            onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 44,
              minWidth: 0,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 18,
              opacity: pressed ? 0.65 : 1,
            })}
            android_ripple={{ color: "transparent" }}
          >
            <View
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              style={{ alignItems: "center" }}
            >
              <Animated.View style={{ opacity: inactiveOpacity }}>
                {options.tabBarIcon?.({ color: muted, focused: false })}
              </Animated.View>
              <Animated.View style={{ position: "absolute", opacity: activeOpacity }}>
                {options.tabBarIcon?.({ color: accent, focused: true })}
              </Animated.View>
            </View>
            <View accessible={false} importantForAccessibility="no-hide-descendants">
              <Animated.Text
                style={{
                  opacity: inactiveOpacity,
                  color: muted,
                  fontFamily: RBC_FONT_FAMILIES.semiBold,
                  fontSize: 11,
                  lineHeight: 14,
                  marginTop: 1,
                  textAlign: "center",
                }}
              >
                {options.title ?? route.name}
              </Animated.Text>
              <Animated.Text
                style={{
                  position: "absolute",
                  opacity: activeOpacity,
                  color: accent,
                  fontFamily: RBC_FONT_FAMILIES.semiBold,
                  fontSize: 11,
                  lineHeight: 14,
                  marginTop: 1,
                  textAlign: "center",
                  left: 0,
                  right: 0,
                }}
              >
                {options.title ?? route.name}
              </Animated.Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
