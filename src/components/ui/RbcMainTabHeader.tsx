import { Typography } from "heroui-native";
import type { JSX, ReactNode } from "react";
import { View } from "react-native";

import { RbcCrest } from "@/components/RbcCrest";
import { RBC_FONT_FAMILIES, RBC_TYPOGRAPHY } from "@/theme/tokens";

export interface RbcMainTabHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  rightSlot?: ReactNode;
}

export function RbcMainTabHeader({
  title,
  subtitle,
  eyebrow,
  rightSlot,
}: RbcMainTabHeaderProps): JSX.Element {
  return (
    <View className="min-h-[64px] flex-row items-center gap-3 bg-background px-5 py-2">
      <RbcCrest size={40} />
      <View className="flex-1 gap-0.5">
        {eyebrow ? (
          <Typography.Paragraph type="body-xs" color="muted">
            {eyebrow}
          </Typography.Paragraph>
        ) : null}
        <Typography.Heading
          type="h5"
          style={{ ...RBC_TYPOGRAPHY.pageTitle, fontFamily: RBC_FONT_FAMILIES.bold }}
        >
          {title}
        </Typography.Heading>
        {subtitle ? (
          <Typography.Paragraph type="body-xs" color="muted" style={RBC_TYPOGRAPHY.supporting}>
            {subtitle}
          </Typography.Paragraph>
        ) : null}
      </View>
      {rightSlot}
    </View>
  );
}
