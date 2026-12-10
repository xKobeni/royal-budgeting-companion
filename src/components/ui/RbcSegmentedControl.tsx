import { Tabs } from "heroui-native";
import type { JSX } from "react";

import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export interface RbcSegmentOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface RbcSegmentedControlProps<T extends string> {
  options: RbcSegmentOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  variant?: "primary" | "secondary";
  className?: string;
}

export function RbcSegmentedControl<T extends string>({
  options,
  value,
  onValueChange,
  variant = "primary",
  className,
}: RbcSegmentedControlProps<T>): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();

  return (
    <Tabs
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      variant={variant}
      animation={effectiveReducedMotion ? "disable-all" : undefined}
      className={className}
    >
      <Tabs.List className="w-full rounded-2xl p-1">
        <Tabs.Indicator className="rounded-xl" />
        {options.map((option) => (
          <Tabs.Trigger
            key={option.value}
            value={option.value}
            isDisabled={option.disabled}
            className={`min-h-[44px] flex-1 items-center justify-center px-1 ${
              option.disabled ? "opacity-50" : ""
            }`}
            accessibilityLabel={option.label}
          >
            <Tabs.Label
              numberOfLines={1}
              style={{
                fontFamily: RBC_FONT_FAMILIES.semiBold,
                fontSize: 14,
                lineHeight: 18,
                textAlign: "center",
              }}
            >
              {option.label}
            </Tabs.Label>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs>
  );
}
