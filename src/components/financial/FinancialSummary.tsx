import { Typography } from "heroui-native";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react-native";
import type { JSX } from "react";
import { Pressable, View } from "react-native";
import { useCSSVariable } from "uniwind";

import { CurrencyText } from "@/components/financial/CurrencyText";
import { RbcCard } from "@/components/ui/RbcCard";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export interface FinancialSummaryProps {
  incomeCentavos: number;
  expenseCentavos: number;
  periodLabel: string;
  hideAmounts?: boolean;
  onChangePeriodPress?: () => void;
}

export function FinancialSummary({
  incomeCentavos,
  expenseCentavos,
  periodLabel,
  hideAmounts = false,
  onChangePeriodPress,
}: FinancialSummaryProps): JSX.Element {
  const incomeVar = useCSSVariable("--rbc-income");
  const expenseVar = useCSSVariable("--rbc-expense");
  const incomeColor = typeof incomeVar === "string" ? incomeVar : "#15803D";
  const expenseColor = typeof expenseVar === "string" ? expenseVar : "#C62828";

  return (
    <RbcCard variant="surface" className="gap-3">
      <View className="flex-row items-stretch">
        <View className="flex-1 gap-1 pr-3">
          <View className="flex-row items-center gap-1.5">
            <ArrowDownLeft size={15} color={incomeColor} />
            <Typography.Paragraph type="body-xs" color="muted">
              Money in
            </Typography.Paragraph>
          </View>
          <CurrencyText
            centavos={incomeCentavos}
            hidden={hideAmounts}
            tone="default"
            size="lg"
          />
        </View>

        <View className="w-px bg-border" />

        <View className="flex-1 gap-1 pl-4">
          <View className="flex-row items-center gap-1.5">
            <ArrowUpRight size={15} color={expenseColor} />
            <Typography.Paragraph type="body-xs" color="muted">
              Money out
            </Typography.Paragraph>
          </View>
          <CurrencyText
            centavos={expenseCentavos}
            hidden={hideAmounts}
            tone="default"
            size="lg"
          />
        </View>
      </View>

      <View className="flex-row items-center justify-between border-t border-border pt-2.5">
        <Typography.Paragraph type="body-xs" color="muted">
          {periodLabel}
        </Typography.Paragraph>
        {onChangePeriodPress ? (
          <Pressable
            onPress={onChangePeriodPress}
            accessibilityRole="button"
            accessibilityLabel="Change period"
            className="min-h-[32px] justify-center px-1 active:opacity-70"
          >
            <Typography.Paragraph
              type="body-xs"
              className="text-accent"
              style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
            >
              Change period
            </Typography.Paragraph>
          </Pressable>
        ) : null}
      </View>
    </RbcCard>
  );
}
