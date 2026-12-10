import { Typography } from "heroui-native";
import type { JSX, ReactNode } from "react";
import { Pressable, View } from "react-native";

import { RBC_FONT_FAMILIES, RBC_TYPOGRAPHY } from "@/theme/tokens";

export interface RbcSectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  rightSlot?: ReactNode;
}

export function RbcSectionHeader({
  title,
  subtitle,
  actionLabel,
  onActionPress,
  rightSlot,
}: RbcSectionHeaderProps): JSX.Element {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="flex-1 gap-0.5">
        <Typography.Heading
          type="h6"
          style={{
            ...RBC_TYPOGRAPHY.sectionHeading,
            fontFamily: RBC_FONT_FAMILIES.semiBold,
          }}
        >
          {title}
        </Typography.Heading>
        {subtitle ? (
          <Typography.Paragraph type="body-xs" color="muted" style={RBC_TYPOGRAPHY.supporting}>
            {subtitle}
          </Typography.Paragraph>
        ) : null}
      </View>

      {rightSlot ??
        (actionLabel && onActionPress ? (
          <Pressable
            onPress={onActionPress}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            className="min-h-[44px] justify-center rounded-xl px-2 py-1 active:opacity-70"
          >
            <Typography.Paragraph
              type="body-sm"
              className="text-accent"
              style={{
                fontFamily: RBC_FONT_FAMILIES.semiBold,
                fontSize: 14,
                lineHeight: 18,
              }}
            >
              {actionLabel}
            </Typography.Paragraph>
          </Pressable>
        ) : null)}
    </View>
  );
}
