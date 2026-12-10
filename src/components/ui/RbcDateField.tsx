import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Typography, useThemeColor } from "heroui-native";
import { CalendarDays, X } from "lucide-react-native";
import { useState, type JSX } from "react";
import { Platform, Pressable, View } from "react-native";

export interface RbcDateFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  accessibilityLabel?: string;
}

export function RbcDateField({
  label,
  value,
  onChange,
  optional = false,
  accessibilityLabel,
}: RbcDateFieldProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const muted = useThemeColor("muted");
  const date = value ? localDateFromStorage(value) : new Date();

  const handleChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setOpen(false);
    if (event.type === "dismissed") return;
    if (!selectedDate) return;
    onChange(localDateToStorage(selectedDate));
  };

  return (
    <View className="gap-1.5">
      <Typography.Paragraph type="body-xs" color="muted">
        {label}
      </Typography.Paragraph>
      <View className="min-h-[48px] flex-row items-center rounded-2xl border border-border bg-surface px-3.5">
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
          className="flex-1 flex-row items-center gap-3 py-3"
        >
          <CalendarDays size={18} color={muted} />
          <Typography.Paragraph type="body-sm" className="flex-1">
            {value ? formatFriendlyDate(value) : optional ? "No date" : "Choose date"}
          </Typography.Paragraph>
        </Pressable>
        {optional && value ? (
          <Pressable
            onPress={() => onChange("")}
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            className="min-h-[44px] min-w-[44px] items-center justify-center"
          >
            <X size={18} color={muted} />
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <DateTimePicker
          value={date}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleChange}
        />
      ) : null}
    </View>
  );
}

function localDateFromStorage(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function localDateToStorage(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatFriendlyDate(value: string): string {
  const date = localDateFromStorage(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
