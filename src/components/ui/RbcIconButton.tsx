import { Button } from "heroui-native";
import type { JSX, ReactNode } from "react";

import { useMotionPreference } from "@/theme/MotionPreferenceContext";

export type RbcIconButtonTone = "surface" | "lavender" | "ghost" | "hero";

export interface RbcIconButtonProps {
  icon: ReactNode;
  accessibilityLabel: string;
  onPress?: () => void;
  tone?: RbcIconButtonTone;
  size?: "sm" | "md" | "lg";
  isDisabled?: boolean;
  className?: string;
}

const TONE_CLASS_MAP: Record<RbcIconButtonTone, string> = {
  surface: "bg-surface border border-border",
  lavender: "bg-rbc-lavender",
  ghost: "bg-transparent",
  hero: "bg-white/15 border border-white/25",
};

export function RbcIconButton({
  icon,
  accessibilityLabel,
  onPress,
  tone = "surface",
  size = "md",
  isDisabled = false,
  className,
}: RbcIconButtonProps): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();

  const sizeClass = size === "sm" ? "h-11 w-11" : "h-12 w-12";

  return (
    <Button
      isIconOnly
      variant="ghost"
      size={size}
      isDisabled={isDisabled}
      onPress={onPress}
      animation={effectiveReducedMotion ? "disable-all" : undefined}
      accessibilityLabel={accessibilityLabel}
      className={`${sizeClass} items-center justify-center rounded-full ${
        isDisabled ? "opacity-50" : ""
      } ${TONE_CLASS_MAP[tone]} ${className ?? ""}`}
    >
      {icon}
    </Button>
  );
}
