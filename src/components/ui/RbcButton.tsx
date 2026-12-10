import { Button, Spinner, useThemeColor } from "heroui-native";
import type { JSX, ReactNode } from "react";

import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_TYPOGRAPHY } from "@/theme/tokens";

export type RbcButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type RbcButtonSize = "sm" | "md" | "lg";

export interface RbcButtonProps {
  label: string;
  onPress?: () => void;
  variant?: RbcButtonVariant;
  size?: RbcButtonSize;
  fullWidth?: boolean;
  isDisabled?: boolean;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  className?: string;
  accessibilityLabel?: string;
}

export function RbcButton({
  label,
  onPress,
  variant = "primary",
  size = "md",
  fullWidth = false,
  isDisabled = false,
  isLoading = false,
  leftIcon,
  rightIcon,
  className,
  accessibilityLabel,
}: RbcButtonProps): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();
  const [accentForeground, foregroundColor] = useThemeColor(["accent-foreground", "foreground"]);
  const spinnerColor =
    variant === "primary" || variant === "danger" ? accentForeground : foregroundColor;

  const sizeClass =
    size === "lg"
      ? "min-h-[52px] rounded-2xl px-5"
      : size === "md"
        ? "min-h-[48px] rounded-2xl px-4"
        : "min-h-[44px] rounded-xl px-3.5";

  return (
    <Button
      variant={variant}
      size={size}
      isDisabled={isDisabled || isLoading}
      onPress={onPress}
      animation={effectiveReducedMotion ? "disable-all" : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      className={`flex-row items-center justify-center gap-2 ${sizeClass} ${
        isDisabled || isLoading ? "opacity-50" : ""
      } ${fullWidth ? "w-full" : ""} ${className ?? ""}`}
    >
      {isLoading ? <Spinner size="sm" color={spinnerColor} /> : leftIcon}
      <Button.Label
        style={{
          ...RBC_TYPOGRAPHY.button,
          textAlign: "center",
          flexShrink: 1,
        }}
      >
        {label}
      </Button.Label>
      {!isLoading ? rightIcon : null}
    </Button>
  );
}
