import { Typography, useThemeColor } from "heroui-native";
import { Check, ChevronDown, Search } from "lucide-react-native";
import { useMemo, useState, type JSX } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  View,
  Platform,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import {
  CategoryIcon,
  type RbcCategoryIconName,
  type RbcCategoryTone,
} from "@/components/financial/CategoryIcon";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";
import { getSelectListHeight } from "@/utils/selectListSizing";

export interface RbcSelectOption {
  id: string;
  label: string;
  icon?: RbcCategoryIconName;
  tone?: RbcCategoryTone;
  disabled?: boolean;
}

export interface RbcSelectFieldProps {
  label: string;
  value: string;
  options: RbcSelectOption[];
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  accessibilityLabel?: string;
}

export function RbcSelectField({
  label,
  value,
  options,
  onValueChange,
  placeholder = "Choose one",
  searchable = true,
  accessibilityLabel,
}: RbcSelectFieldProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [headerHeight, setHeaderHeight] = useState(0);
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [surface, foreground, border, muted] = useThemeColor([
    "surface",
    "foreground",
    "border",
    "muted",
  ]);
  const selected = options.find((option) => option.id === value);
  const visibleOptions = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return normalized
      ? options.filter((option) => option.label.toLocaleLowerCase().includes(normalized))
      : options;
  }, [options, query]);
  const maxSheetHeight = Math.max(
    0,
    Math.min(windowHeight * 0.9, windowHeight - insets.top - insets.bottom - 8)
  );
  const availableListHeight = Math.max(0, maxSheetHeight - headerHeight - 16);
  const listHeight = getSelectListHeight(visibleOptions.length, availableListHeight);

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <View className="gap-1.5">
      <Typography.Paragraph type="body-xs" color="muted">
        {label}
      </Typography.Paragraph>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        className="min-h-[48px] flex-row items-center gap-3 rounded-2xl border border-border bg-surface px-3.5"
      >
        {selected?.icon ? (
          <CategoryIcon
            icon={selected.icon}
            tone={selected.tone ?? "purple"}
            size="sm"
          />
        ) : null}
        <Typography.Paragraph
          type="body-sm"
          numberOfLines={1}
          className={`flex-1 ${selected ? "text-foreground" : "text-muted"}`}
        >
          {selected?.label ?? placeholder}
        </Typography.Paragraph>
        <ChevronDown size={18} color={muted} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType={Platform.OS === "ios" ? "slide" : "fade"}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={close}
      >
        <Pressable className="flex-1 justify-end bg-black/45" onPress={close}>
          <Pressable
            onPress={() => undefined}
            style={{
              maxHeight: maxSheetHeight,
              backgroundColor: surface,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderTopWidth: 1,
              borderColor: border,
              overflow: "hidden",
            }}
          >
            <SafeAreaView
              edges={["top", "bottom"]}
              style={{ paddingHorizontal: 20, paddingBottom: 8 }}
            >
              <View
                onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
              >
                <View className="mb-3 mt-2 items-center">
                  <View className="h-1 w-10 rounded-full" style={{ backgroundColor: border }} />
                </View>
                <View className="mb-3 flex-row items-center justify-between">
                  <Typography.Heading type="h5">{label}</Typography.Heading>
                  <Pressable
                    onPress={close}
                    accessibilityRole="button"
                    accessibilityLabel={`Close ${label}`}
                    className="min-h-[44px] min-w-[44px] items-center justify-center"
                  >
                    <Typography.Paragraph type="body-sm" className="text-accent">
                      Close
                    </Typography.Paragraph>
                  </Pressable>
                </View>
                {searchable && options.length > 6 ? (
                  <View className="mb-3 flex-row items-center rounded-2xl border border-border px-3">
                    <Search size={18} color={muted} />
                    <TextInput
                      value={query}
                      onChangeText={setQuery}
                      placeholder="Search"
                      placeholderTextColor={muted}
                      style={{
                        flex: 1,
                        minHeight: 48,
                        paddingHorizontal: 10,
                        color: foreground,
                        fontFamily: RBC_FONT_FAMILIES.regular,
                      }}
                      accessibilityLabel={`Search ${label}`}
                    />
                  </View>
                ) : null}
              </View>
              <ScrollView
                style={{ height: listHeight }}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 2 }}
                showsVerticalScrollIndicator={false}
              >
                {visibleOptions.map((option) => {
                  const isSelected = option.id === value;
                  return (
                    <Pressable
                      key={option.id}
                      disabled={option.disabled}
                      onPress={() => {
                        onValueChange(option.id);
                        close();
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected, disabled: option.disabled }}
                      className={`h-[52px] flex-row items-center gap-3 rounded-xl px-3 ${
                        isSelected ? "bg-rbc-lavender" : "bg-surface"
                      } ${option.disabled ? "opacity-50" : ""}`}
                    >
                      {option.icon ? (
                        <CategoryIcon
                          icon={option.icon}
                          tone={option.tone ?? "purple"}
                          size="sm"
                        />
                      ) : null}
                      <Typography.Paragraph
                        type="body-sm"
                        numberOfLines={1}
                        className="flex-1"
                      >
                        {option.label}
                      </Typography.Paragraph>
                      {isSelected ? <Check size={18} color={foreground} /> : null}
                    </Pressable>
                  );
                })}
                {visibleOptions.length === 0 ? (
                  <Typography.Paragraph type="body-sm" color="muted" align="center">
                    No matching options.
                  </Typography.Paragraph>
                ) : null}
              </ScrollView>
            </SafeAreaView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
