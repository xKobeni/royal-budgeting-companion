import { Chip } from "heroui-native";
import type { JSX, ReactNode } from "react";

import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export type RbcChipTone = "accent" | "default" | "success" | "warning" | "danger";

export interface RbcChipProps {
  label: string;
  tone?: RbcChipTone;
  variant?: "soft" | "primary" | "secondary";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
  onPress?: () => void;
  isDisabled?: boolean;
  className?: string;
}

export function RbcChip({
  label,
  tone = "accent",
  variant = "soft",
  size = "sm",
  icon,
  onPress,
  isDisabled = false,
  className,
}: RbcChipProps): JSX.Element {
  return (
    <Chip
      color={tone}
      variant={variant}
      size={size}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityState={{ disabled: isDisabled }}
      className={`flex-row items-center justify-center gap-1 ${
        onPress ? "min-h-[44px]" : "min-h-[28px]"
      } ${isDisabled ? "opacity-50" : ""} ${className ?? ""}`}
    >
      {icon}
      <Chip.Label
        numberOfLines={1}
        style={{
          fontFamily: RBC_FONT_FAMILIES.semiBold,
          fontSize: 12,
          lineHeight: 16,
          textAlign: "center",
        }}
      >
        {label}
      </Chip.Label>
    </Chip>
  );
}
