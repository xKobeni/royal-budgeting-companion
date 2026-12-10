import { Check, ChevronDown, Search, X } from "lucide-react-native";
import { useMemo, useState, type JSX } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";

import { Typography, useThemeColor } from "heroui-native";

import { CategoryIcon, type RbcCategoryTone } from "@/components/financial/CategoryIcon";
import {
  RBC_CATEGORY_ICON_OPTIONS,
  type RbcCategoryIconName,
} from "@/utils/categoryIcons";

export interface RbcIconPickerProps {
  label: string;
  value: RbcCategoryIconName;
  tone: RbcCategoryTone;
  onValueChange: (value: RbcCategoryIconName) => void;
}

export function RbcIconPicker({
  label,
  value,
  tone,
  onValueChange,
}: RbcIconPickerProps): JSX.Element {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [foreground, muted, accent] = useThemeColor(["foreground", "muted", "accent"]);
  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return normalized
      ? RBC_CATEGORY_ICON_OPTIONS.filter((option) =>
          option.label.toLocaleLowerCase().includes(normalized)
        )
      : RBC_CATEGORY_ICON_OPTIONS;
  }, [query]);
  const selectedOption = RBC_CATEGORY_ICON_OPTIONS.find((option) => option.id === value);

  const selectIcon = (icon: RbcCategoryIconName) => {
    onValueChange(icon);
    setQuery("");
    setExpanded(false);
  };

  return (
    <View className="gap-2">
      <Typography.Paragraph type="body-xs" color="muted">
        {label}
      </Typography.Paragraph>
      <Pressable
        onPress={() => setExpanded((current) => !current)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selectedOption?.label ?? "Selected icon"}`}
        accessibilityState={{ expanded }}
        className="min-h-[52px] flex-row items-center gap-3 rounded-2xl border border-border bg-surface px-3"
      >
        <CategoryIcon icon={value} tone={tone} size="sm" />
        <Typography.Paragraph type="body-sm" className="flex-1">
          {selectedOption?.label ?? "Selected icon"}
        </Typography.Paragraph>
        <ChevronDown size={18} color={foreground} />
      </Pressable>

      {expanded ? (
        <View className="gap-2 rounded-2xl border border-border bg-surface p-3">
          <View className="min-h-[48px] flex-row items-center rounded-xl border border-border px-3">
            <Search size={17} color={accent} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search icons"
              placeholderTextColor={muted}
              className="min-h-[48px] flex-1 px-2 text-foreground"
              accessibilityLabel={`Search ${label.toLocaleLowerCase()}`}
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => setQuery("")}
                accessibilityRole="button"
                accessibilityLabel="Clear icon search"
                className="min-h-[44px] min-w-[44px] items-center justify-center"
              >
                <X size={18} color={foreground} />
              </Pressable>
            ) : null}
          </View>
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={{ maxHeight: 208 }}
            contentContainerStyle={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 8,
              paddingBottom: 4,
            }}
          >
            {filteredOptions.map((option) => {
              const selected = option.id === value;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => selectIcon(option.id)}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected }}
                  className={`relative h-12 w-12 items-center justify-center rounded-2xl border ${
                    selected ? "border-accent bg-rbc-lavender" : "border-border bg-surface"
                  }`}
                >
                  <CategoryIcon icon={option.id} tone={tone} size="sm" />
                  {selected ? (
                    <View className="absolute right-0 top-0 h-4 w-4 items-center justify-center rounded-full bg-accent">
                      <Check size={10} color="#FFFFFF" />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
            {filteredOptions.length === 0 ? (
              <Typography.Paragraph type="body-xs" color="muted">
                No matching icons.
              </Typography.Paragraph>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
