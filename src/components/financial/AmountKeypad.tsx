import { Typography, useThemeColor } from "heroui-native";
import { Delete, RotateCcw } from "lucide-react-native";
import type { JSX } from "react";
import { Pressable, View } from "react-native";

import { RbcButton } from "@/components/ui/RbcButton";
import { RBC_DIMENSIONS, RBC_FONT_FAMILIES, RBC_TYPOGRAPHY } from "@/theme/tokens";
import { applyKeypadKey, parseAmountStringToCentavos, type KeypadKey } from "@/utils/currency";
import { triggerLightHaptic } from "@/utils/haptics";

export interface AmountKeypadProps {
  value: string;
  onValueChange: (nextValue: string, centavos: number) => void;
  onConfirm?: (centavos: number) => void;
  confirmLabel?: string;
  showAmount?: boolean;
  showCentavos?: boolean;
  amountLabel?: string;
  enableHaptics?: boolean;
  maxCentavos?: number;
  error?: string;
}

const KEYPAD_ROWS: KeypadKey[][] = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [".", "0", "backspace"],
];

export function AmountKeypad({
  value,
  onValueChange,
  onConfirm,
  confirmLabel = "Confirm amount",
  showAmount = true,
  showCentavos = true,
  amountLabel = "Amount in PHP",
  enableHaptics = true,
  maxCentavos = 99999999999,
  error,
}: AmountKeypadProps): JSX.Element {
  const [foregroundColor, mutedColor] = useThemeColor(["foreground", "muted"]);
  const centavos = parseAmountStringToCentavos(value);
  const exceedsMax = centavos > maxCentavos;
  const isValidAmount = Number.isSafeInteger(centavos) && centavos > 0 && !exceedsMax;

  const displayText = value.length > 0 ? value : "0.00";
  const resolvedError = error || (exceedsMax ? "Amount exceeds the supported limit." : undefined);

  const handleKeyPress = (key: KeypadKey) => {
    void triggerLightHaptic(enableHaptics);
    const nextValue = applyKeypadKey(value, key);
    const nextCentavos = parseAmountStringToCentavos(nextValue);
    onValueChange(nextValue, nextCentavos);
  };

  return (
    <View className="gap-3">
      {showAmount ? (
        <View className="items-center gap-1 rounded-2xl border border-border bg-surface-secondary px-4 py-3">
          <View className="w-full flex-row items-center justify-between">
            <Typography.Paragraph type="body-xs" color="muted">
              {amountLabel}
            </Typography.Paragraph>
            <Pressable
              onPress={() => handleKeyPress("clear")}
              disabled={value.length === 0}
              accessibilityRole="button"
              accessibilityLabel="Clear amount"
              className={`min-h-[44px] flex-row items-center gap-1 rounded-lg px-2 py-1 ${
                value.length === 0 ? "opacity-40" : "active:opacity-70"
              }`}
            >
              <RotateCcw size={13} color={mutedColor} />
              <Typography.Paragraph
                type="body-xs"
                color="muted"
                style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
              >
                Clear
              </Typography.Paragraph>
            </Pressable>
          </View>

          <Typography.Heading
            type="h1"
            className={value.length === 0 ? "text-muted" : "text-foreground"}
            style={{
              ...RBC_TYPOGRAPHY.transactionAmount,
              fontVariant: ["tabular-nums"],
            }}
            accessibilityLabel={`Entered amount ₱${displayText}`}
          >
            ₱{displayText}
          </Typography.Heading>

          {resolvedError || showCentavos ? (
            <Typography.Paragraph
              type="body-xs"
              className={resolvedError ? "text-rbc-expense" : "text-muted"}
            >
              {resolvedError ?? `Integer centavos: ${centavos.toLocaleString()}`}
            </Typography.Paragraph>
          ) : null}
        </View>
      ) : null}

      {/* 3x4 keypad grid */}
      <View className="gap-2" accessibilityLabel="Numeric keypad">
        {KEYPAD_ROWS.map((row, rowIdx) => (
          <View key={rowIdx} className="flex-row gap-2">
            {row.map((keyItem) => {
              const label =
                keyItem === "backspace" ? "Backspace" : keyItem === "." ? "Decimal point" : keyItem;
              return (
                <Pressable
                  key={keyItem}
                  onPress={() => handleKeyPress(keyItem)}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  className="flex-1 items-center justify-center rounded-2xl border border-border bg-surface active:bg-rbc-lavender"
                  style={{ minHeight: RBC_DIMENSIONS.keypadKeyHeight }}
                >
                  {keyItem === "backspace" ? (
                    <Delete size={20} color={foregroundColor} />
                  ) : (
                    <Typography.Heading
                      type="h5"
                      style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
                    >
                      {keyItem}
                    </Typography.Heading>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {onConfirm ? (
        <RbcButton
          label={confirmLabel}
          variant="primary"
          size="lg"
          fullWidth
          isDisabled={!isValidAmount}
          onPress={() => {
            if (isValidAmount) {
              void triggerLightHaptic(enableHaptics);
              onConfirm(centavos);
            }
          }}
        />
      ) : null}
    </View>
  );
}
