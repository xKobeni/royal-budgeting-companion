import { Typography } from "heroui-native";
import type { JSX, ReactNode } from "react";
import { View } from "react-native";

import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export interface RbcEmptyStateProps {
  icon?: ReactNode;
  illustration?: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onActionPress?: () => void;
}

export function RbcEmptyState({
  icon,
  illustration,
  title,
  description,
  actionLabel,
  onActionPress,
}: RbcEmptyStateProps): JSX.Element {
  return (
    <RbcCard variant="surface" className="items-center gap-3 px-5 py-6">
      {illustration ? (
        <View className="items-center justify-center">{illustration}</View>
      ) : icon ? (
        <View className="h-14 w-14 items-center justify-center rounded-2xl bg-rbc-lavender">
          {icon}
        </View>
      ) : null}

      <View className="items-center gap-1">
        <Typography.Heading
          type="h6"
          align="center"
          style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
        >
          {title}
        </Typography.Heading>
        <Typography.Paragraph type="body-sm" color="muted" align="center">
          {description}
        </Typography.Paragraph>
      </View>
      {actionLabel && onActionPress ? (
        <RbcButton
          variant="primary"
          size="md"
          label={actionLabel}
          onPress={onActionPress}
          className="mt-1"
        />
      ) : null}
    </RbcCard>
  );
}
