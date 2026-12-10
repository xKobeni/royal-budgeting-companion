import { LinearGradient } from "expo-linear-gradient";
import { Typography } from "heroui-native";
import { Eye, EyeOff } from "lucide-react-native";
import { useEffect, type JSX, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUniwind } from "uniwind";

import { CurrencyText } from "@/components/financial/CurrencyText";
import { TutorialTarget } from "@/components/tutorial/AppTutorial";
import { RbcMainTabHeader } from "@/components/ui/RbcMainTabHeader";
import { RbcChip } from "@/components/ui/RbcChip";
import { RbcIconButton } from "@/components/ui/RbcIconButton";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_FONT_FAMILIES, RBC_GRADIENTS, RBC_MOTION } from "@/theme/tokens";
import { formatCentavos } from "@/utils/currency";

export interface BalanceHeaderProps {
  greeting: string;
  dateLabel: string;
  balanceCentavos: number;
  savingsCentavos: number;
  hideAmounts: boolean;
  onToggleHideAmounts: () => void;
  badgeLabel?: string;
  rightAction?: ReactNode;
  safeAreaTop?: boolean;
  incomeCentavos?: number;
  expenseCentavos?: number;
}

export function BalanceHeader({
  greeting,
  dateLabel,
  balanceCentavos,
  savingsCentavos,
  hideAmounts,
  onToggleHideAmounts,
  badgeLabel,
  rightAction,
  safeAreaTop = false,
  incomeCentavos = 0,
  expenseCentavos = 0,
}: BalanceHeaderProps): JSX.Element {
  const { theme } = useUniwind();
  const { effectiveReducedMotion } = useMotionPreference();
  const gradientColors = theme === "dark" ? RBC_GRADIENTS.darkHeader : RBC_GRADIENTS.lightHeader;

  const amountOpacity = useSharedValue(1);
  const amountScale = useSharedValue(1);
  useEffect(() => {
    if (effectiveReducedMotion) {
      amountOpacity.value = 1;
      amountScale.value = 1;
      return;
    }
    amountOpacity.value = 0.6;
    amountScale.value = 0.98;
    amountOpacity.value = withTiming(1, {
      duration: RBC_MOTION.balanceMs,
      easing: Easing.out(Easing.cubic),
    });
    amountScale.value = withTiming(1, {
      duration: RBC_MOTION.balanceMs,
      easing: Easing.out(Easing.cubic),
    });
  }, [hideAmounts, balanceCentavos, effectiveReducedMotion, amountOpacity, amountScale]);

  const animatedAmountStyle = useAnimatedStyle(() => ({
    opacity: amountOpacity.value,
    transform: [{ scale: amountScale.value }],
  }));

  const rightSlot =
    badgeLabel || rightAction ? (
      <View className="flex-row items-center gap-2">
          {badgeLabel ? <RbcChip label={badgeLabel} tone="default" variant="secondary" /> : null}
          {rightAction}
      </View>
    ) : undefined;

  const content = (
    <View className="bg-background">
      <RbcMainTabHeader title={greeting} eyebrow={dateLabel} rightSlot={rightSlot} />
      <View className="px-4 pb-3">
        <TutorialTarget targetId="available-balance">
          <LinearGradient
            colors={[...gradientColors]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              marginTop: 4,
              borderRadius: 20,
              paddingHorizontal: 16,
              paddingVertical: 14,
              overflow: "hidden",
            }}
          >
            <View className="flex-row items-center justify-between">
              <Typography.Paragraph
                type="body-xs"
                className="text-white/85"
                style={{ fontFamily: RBC_FONT_FAMILIES.medium }}
              >
                Available balance
              </Typography.Paragraph>
              <RbcIconButton
                accessibilityLabel={hideAmounts ? "Show balances" : "Hide balances"}
                tone="hero"
                size="sm"
                onPress={onToggleHideAmounts}
                icon={
                  hideAmounts ? (
                    <EyeOff size={16} color="#FFFFFF" />
                  ) : (
                    <Eye size={16} color="#FFFFFF" />
                  )
                }
              />
            </View>
            <Animated.View style={animatedAmountStyle}>
              <CurrencyText
                centavos={balanceCentavos}
                hidden={hideAmounts}
                tone="inverted"
                size="xl"
              />
            </Animated.View>
            <View className="mt-3 flex-row">
              <View className="flex-1 gap-0.5">
                <Typography.Paragraph type="body-xs" className="text-white/75">
                  Income
                </Typography.Paragraph>
                <Typography.Paragraph
                  type="body-sm"
                  className="text-white"
                  style={{ fontFamily: RBC_FONT_FAMILIES.bold }}
                >
                  {formatCentavos(incomeCentavos, { hidden: hideAmounts })}
                </Typography.Paragraph>
              </View>
              <View className="flex-1 gap-0.5 border-l border-r border-white/20 px-3">
                <Typography.Paragraph type="body-xs" className="text-white/75">
                  Expenses
                </Typography.Paragraph>
                <Typography.Paragraph
                  type="body-sm"
                  className="text-white"
                  style={{ fontFamily: RBC_FONT_FAMILIES.bold }}
                >
                  {formatCentavos(expenseCentavos, { hidden: hideAmounts })}
                </Typography.Paragraph>
              </View>
              <View className="flex-1 items-end gap-0.5">
                <Typography.Paragraph type="body-xs" className="text-white/75">
                  Savings
                </Typography.Paragraph>
                <Typography.Paragraph
                  type="body-sm"
                  className="text-white"
                  style={{ fontFamily: RBC_FONT_FAMILIES.bold }}
                >
                  {formatCentavos(savingsCentavos, { hidden: hideAmounts })}
                </Typography.Paragraph>
              </View>
            </View>
          </LinearGradient>
        </TutorialTarget>
      </View>
    </View>
  );

  return safeAreaTop ? <SafeAreaView edges={["top"]}>{content}</SafeAreaView> : content;
}
