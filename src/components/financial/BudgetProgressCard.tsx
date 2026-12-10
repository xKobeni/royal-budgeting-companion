import { PressableFeedback, Typography } from "heroui-native";
import type { JSX } from "react";
import { View } from "react-native";

import { CurrencyText } from "@/components/financial/CurrencyText";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcChip } from "@/components/ui/RbcChip";
import { RbcProgressBar, type RbcProgressTone } from "@/components/ui/RbcProgressBar";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";
import { formatCentavos } from "@/utils/currency";

export interface BudgetProgressCardProps {
  title: string;
  subtitle?: string;
  spentCentavos: number;
  limitCentavos: number;
  hideAmounts?: boolean;
  onPress?: () => void;
}

export function BudgetProgressCard({
  title,
  subtitle,
  spentCentavos,
  limitCentavos,
  hideAmounts = false,
  onPress,
}: BudgetProgressCardProps): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();
  const safeLimit = Math.max(1, limitCentavos);
  const rawPercent = Math.round((spentCentavos / safeLimit) * 100);
  const remainingCentavos = limitCentavos - spentCentavos;
  const isOver = remainingCentavos < 0;
  const isReached = spentCentavos >= limitCentavos;
  const isWarning = !isOver && !isReached && spentCentavos * 100 >= limitCentavos * 80;

  const progressTone: RbcProgressTone = isOver
    ? "danger"
    : isWarning || isReached
      ? "warning"
      : "accent";

  const statusLabel = isOver
    ? `${formatCentavos(Math.abs(remainingCentavos), { hidden: hideAmounts })} over`
    : `${formatCentavos(remainingCentavos, { hidden: hideAmounts })} left`;

  const cardContent = (
    <RbcCard variant="surface" className="gap-3">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1 gap-0.5">
          <Typography.Paragraph
            type="body-sm"
            style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
          >
            {title}
          </Typography.Paragraph>
          {subtitle ? (
            <Typography.Paragraph type="body-xs" color="muted">
              {subtitle}
            </Typography.Paragraph>
          ) : null}
        </View>
        <RbcChip
          label={
            isOver
              ? `${rawPercent}% • Over`
              : isReached
                ? `${rawPercent}% • Reached`
                : isWarning
                  ? `${rawPercent}% • Near limit`
                  : `${rawPercent}% used`
          }
          tone={isOver ? "danger" : isWarning || isReached ? "warning" : "accent"}
        />
      </View>

      <CurrencyText
        centavos={spentCentavos}
        hidden={hideAmounts}
        size="lg"
        tone={isOver ? "expense" : "default"}
      />

      <RbcProgressBar
        percent={rawPercent}
        tone={progressTone}
        accessibilityLabel={`${title} budget ${rawPercent}% used`}
      />

      <View className="flex-row items-center justify-between gap-2">
        <Typography.Paragraph type="body-xs" color="muted">
          of {formatCentavos(limitCentavos, { hidden: hideAmounts })}
        </Typography.Paragraph>
        <Typography.Paragraph
          type="body-xs"
          className={
            isOver
              ? "text-rbc-expense"
              : isWarning
                ? "text-rbc-warning"
                : "text-muted"
          }
          style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
        >
          {statusLabel}
        </Typography.Paragraph>
      </View>
    </RbcCard>
  );

  if (!onPress) {
    return cardContent;
  }

  return (
    <PressableFeedback
      onPress={onPress}
      animation={effectiveReducedMotion ? "disable-all" : undefined}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${rawPercent}% used`}
      className="rounded-[20px]"
    >
      {cardContent}
    </PressableFeedback>
  );
}
