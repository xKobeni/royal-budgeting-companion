import { Typography } from "heroui-native";
import type { JSX, ReactNode } from "react";
import { View } from "react-native";

import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RBC_FONT_FAMILIES, RBC_TYPOGRAPHY } from "@/theme/tokens";

interface PlaceholderNoticeProps {
  areaLabel: string;
  summary: string;
  icon?: ReactNode;
  actionLabel?: string;
  onActionPress?: () => void;
}

export function PlaceholderNotice({
  areaLabel,
  summary,
  icon,
  actionLabel,
  onActionPress,
}: PlaceholderNoticeProps): JSX.Element {
  return (
    <RbcCard variant="surface" className="gap-4 p-4">
      <View className="flex-row items-start gap-3">
        {icon ? (
          <View className="h-10 w-10 items-center justify-center rounded-xl bg-rbc-lavender">
            {icon}
          </View>
        ) : null}
        <View className="flex-1 gap-1">
          <Typography.Heading
            type="h6"
            style={{
              ...RBC_TYPOGRAPHY.sectionHeading,
              fontFamily: RBC_FONT_FAMILIES.semiBold,
            }}
          >
            {areaLabel}
          </Typography.Heading>
          <Typography.Paragraph type="body-sm" color="muted" style={RBC_TYPOGRAPHY.body}>
            {summary}
          </Typography.Paragraph>
        </View>
      </View>

      {actionLabel && onActionPress ? (
        <RbcButton
          label={actionLabel}
          variant="primary"
          size="md"
          fullWidth
          onPress={onActionPress}
        />
      ) : null}
    </RbcCard>
  );
}
