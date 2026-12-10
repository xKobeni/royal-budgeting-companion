import { Typography } from "heroui-native";
import type { JSX } from "react";
import { Pressable, View } from "react-native";

import { AnimatedEducation } from "@/components/animated/AnimatedEducation";
import { RbcCard } from "@/components/ui/RbcCard";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export interface FinancialTipCardProps {
  title?: string;
  body: string;
  actionLabel?: string;
  onActionPress?: () => void;
  animateIcon?: boolean;
}

export function FinancialTipCard({
  title = "A little money tip",
  body,
  actionLabel = "Learn more",
  onActionPress,
  animateIcon = false,
}: FinancialTipCardProps): JSX.Element {
  return (
    <RbcCard variant="lavender" className="gap-2.5">
      <View className="flex-row items-start gap-3">
        <AnimatedEducation
          size={38}
          autoPlay={animateIcon}
          loop={false}
          accessibilityLabel="Financial tip icon"
        />
        <View className="flex-1 gap-1">
          <Typography.Paragraph
            type="body-sm"
            style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
          >
            {title}
          </Typography.Paragraph>
          <Typography.Paragraph type="body-xs" color="muted">
            {body}
          </Typography.Paragraph>
          {onActionPress ? (
            <Pressable
              onPress={onActionPress}
              accessibilityRole="button"
              accessibilityLabel={actionLabel}
              className="mt-0.5 self-start py-1 active:opacity-70"
            >
              <Typography.Paragraph
                type="body-xs"
                className="text-accent"
                style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
              >
                {actionLabel}
              </Typography.Paragraph>
            </Pressable>
          ) : null}
        </View>
      </View>
    </RbcCard>
  );
}
