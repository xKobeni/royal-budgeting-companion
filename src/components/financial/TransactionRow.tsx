import { PressableFeedback, Typography } from "heroui-native";
import type { JSX } from "react";
import { View } from "react-native";

import {
  CategoryIcon,
  type RbcCategoryIconName,
  type RbcCategoryTone,
} from "@/components/financial/CategoryIcon";
import { CurrencyText, type CurrencyTone } from "@/components/financial/CurrencyText";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export type TransactionKind = "opening" | "income" | "expense" | "contribution" | "withdrawal";

export interface TransactionRowProps {
  title: string;
  subtitle: string;
  amountCentavos: number;
  kind: TransactionKind;
  icon: RbcCategoryIconName;
  tone?: RbcCategoryTone;
  hideAmounts?: boolean;
  onPress?: () => void;
}

export function TransactionRow({
  title,
  subtitle,
  amountCentavos,
  kind,
  icon,
  tone = "purple",
  hideAmounts = false,
  onPress,
}: TransactionRowProps): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();

  const signedAmount =
    kind === "expense" || kind === "contribution" ? -Math.abs(amountCentavos) : Math.abs(amountCentavos);
  const amountTone: CurrencyTone =
    kind === "income"
      ? "income"
      : kind === "expense"
        ? "expense"
        : kind === "contribution"
          ? "default"
          : kind === "opening"
            ? "default"
            : "muted";

  const content = (
    <View className="min-h-[60px] flex-row items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3">
      <CategoryIcon icon={icon} tone={tone} size="md" />

      <View className="flex-1 gap-0.5">
        <Typography.Paragraph
          type="body-sm"
          truncate
          style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
        >
          {title}
        </Typography.Paragraph>
        <Typography.Paragraph type="body-xs" color="muted" truncate>
          {subtitle}
        </Typography.Paragraph>
      </View>

      <CurrencyText
        centavos={signedAmount}
        signed
        hidden={hideAmounts}
        tone={amountTone}
        size="md"
      />
    </View>
  );

  if (!onPress) {
    return content;
  }

  return (
    <PressableFeedback
      onPress={onPress}
      animation={effectiveReducedMotion ? "disable-all" : undefined}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      className="rounded-2xl"
    >
      {content}
    </PressableFeedback>
  );
}
