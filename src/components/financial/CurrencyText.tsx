import { Typography } from "heroui-native";
import type { JSX } from "react";
import type { TextStyle } from "react-native";

import { RBC_FONT_FAMILIES, RBC_TYPOGRAPHY } from "@/theme/tokens";
import { formatCentavos } from "@/utils/currency";

export type CurrencyTone = "default" | "income" | "expense" | "warning" | "muted" | "inverted";
export type CurrencySize = "display" | "xl" | "lg" | "md" | "sm";

export interface CurrencyTextProps {
  centavos: number;
  signed?: boolean;
  hidden?: boolean;
  tone?: CurrencyTone;
  size?: CurrencySize;
  className?: string;
  style?: TextStyle;
}

const TONE_CLASS: Record<CurrencyTone, string> = {
  default: "text-foreground",
  income: "text-rbc-income",
  expense: "text-rbc-expense",
  warning: "text-rbc-warning",
  muted: "text-muted",
  inverted: "text-white",
};

const SIZE_STYLE: Record<CurrencySize, TextStyle> = {
  display: RBC_TYPOGRAPHY.balanceDisplay,
  xl: RBC_TYPOGRAPHY.headingLg,
  lg: { fontSize: 20, lineHeight: 26, fontFamily: RBC_FONT_FAMILIES.bold },
  md: { fontSize: 16, lineHeight: 22, fontFamily: RBC_FONT_FAMILIES.semiBold },
  sm: { fontSize: 14, lineHeight: 20, fontFamily: RBC_FONT_FAMILIES.semiBold },
};

export function CurrencyText({
  centavos,
  signed = false,
  hidden = false,
  tone = "default",
  size = "md",
  className,
  style,
}: CurrencyTextProps): JSX.Element {
  const formatted = formatCentavos(centavos, { signed, hidden });

  return (
    <Typography.Paragraph
      className={`${TONE_CLASS[tone]} ${className ?? ""}`}
      style={[{ fontVariant: ["tabular-nums"] }, SIZE_STYLE[size], style]}
      accessibilityLabel={hidden ? "Balance hidden" : formatted}
    >
      {formatted}
    </Typography.Paragraph>
  );
}
