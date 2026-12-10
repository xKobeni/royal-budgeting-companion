import { Typography, useThemeColor } from "heroui-native";
import { ArrowLeft } from "lucide-react-native";
import type { JSX, ReactNode } from "react";
import { View } from "react-native";

import { RbcIconButton } from "@/components/ui/RbcIconButton";
import { RBC_FONT_FAMILIES, RBC_SPACING, RBC_TYPOGRAPHY } from "@/theme/tokens";

export interface RbcScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBackPress?: () => void;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
}

export function RbcScreenHeader({
  title,
  subtitle,
  onBackPress,
  leftSlot,
  rightSlot,
}: RbcScreenHeaderProps): JSX.Element {
  const foregroundColor = useThemeColor("foreground");

  return (
    <View
      className="flex-row items-center justify-between gap-3 bg-background"
      style={{
        paddingHorizontal: RBC_SPACING.screen,
        paddingTop: RBC_SPACING.sm,
        paddingBottom: RBC_SPACING.sm,
      }}
    >
      <View className="flex-1 flex-row items-center gap-2.5">
        {onBackPress ? (
          <RbcIconButton
            accessibilityLabel="Go back"
            tone="surface"
            size="sm"
            onPress={onBackPress}
            icon={<ArrowLeft size={18} color={foregroundColor} />}
          />
        ) : (
          leftSlot
        )}
        <View className="flex-1 gap-0.5">
          <Typography.Heading
            type="h4"
            style={{
              ...RBC_TYPOGRAPHY.pageTitle,
              fontFamily: RBC_FONT_FAMILIES.bold,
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
      </View>

      {rightSlot}
    </View>
  );
}
