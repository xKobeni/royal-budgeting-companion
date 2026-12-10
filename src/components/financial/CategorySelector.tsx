import { Typography } from "heroui-native";
import type { JSX } from "react";
import { Pressable, View } from "react-native";

import {
  CategoryIcon,
  type RbcCategoryIconName,
  type RbcCategoryTone,
} from "@/components/financial/CategoryIcon";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export interface CategoryOption {
  id: string;
  label: string;
  icon: RbcCategoryIconName;
  tone: RbcCategoryTone;
  disabled?: boolean;
}

export interface CategorySelectorProps {
  categories: CategoryOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  accessibilityLabel?: string;
}

export function CategorySelector({
  categories,
  selectedId,
  onSelect,
  accessibilityLabel = "Category selector",
}: CategorySelectorProps): JSX.Element {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      className="flex-row flex-wrap gap-2"
    >
      {categories.map((item) => {
        const isSelected = item.id === selectedId;
        return (
          <Pressable
            key={item.id}
            onPress={() => onSelect(item.id)}
            disabled={item.disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, disabled: item.disabled }}
            accessibilityLabel={item.label}
            className={`min-h-[48px] flex-row items-center gap-2 rounded-2xl border px-3 py-2 ${
              isSelected ? "border-accent bg-rbc-lavender" : "border-border bg-surface"
            } ${item.disabled ? "opacity-50" : ""}`}
          >
            <CategoryIcon icon={item.icon} tone={item.tone} size="sm" />
            <Typography.Paragraph
              type="body-xs"
              className={isSelected ? "text-accent" : "text-foreground"}
              style={{
                fontFamily: isSelected ? RBC_FONT_FAMILIES.bold : RBC_FONT_FAMILIES.medium,
                fontSize: 13,
                lineHeight: 18,
              }}
              numberOfLines={1}
            >
              {item.label}
            </Typography.Paragraph>
          </Pressable>
        );
      })}
    </View>
  );
}
