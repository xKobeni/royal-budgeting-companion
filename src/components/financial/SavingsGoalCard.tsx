import { Typography, useThemeColor } from "heroui-native";
import { MoreVertical } from "lucide-react-native";
import type { JSX } from "react";
import { View } from "react-native";

import { CategoryIcon, type RbcCategoryIconName } from "@/components/financial/CategoryIcon";
import { CurrencyText } from "@/components/financial/CurrencyText";
import { RbcButton } from "@/components/ui/RbcButton";
import { RbcCard } from "@/components/ui/RbcCard";
import { RbcChip } from "@/components/ui/RbcChip";
import { RbcProgressBar } from "@/components/ui/RbcProgressBar";
import { RbcIconButton } from "@/components/ui/RbcIconButton";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";
import { formatCentavos } from "@/utils/currency";

export interface SavingsGoalCardProps {
  title: string;
  targetDateLabel?: string;
  goalIcon?: RbcCategoryIconName;
  savedCentavos: number;
  targetCentavos: number;
  hideAmounts?: boolean;
  onContributePress?: () => void;
  onMenuPress?: () => void;
}

export function SavingsGoalCard({
  title,
  targetDateLabel,
  goalIcon = "piggy-bank",
  savedCentavos,
  targetCentavos,
  hideAmounts = false,
  onContributePress,
  onMenuPress,
}: SavingsGoalCardProps): JSX.Element {
  const accentColor = useThemeColor("accent");
  const safeTarget = Math.max(1, targetCentavos);
  const percent = Math.min(100, Math.round((savedCentavos / safeTarget) * 100));
  const isComplete = savedCentavos >= targetCentavos;

  return (
    <RbcCard variant="surface" className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 flex-row items-center gap-3">
          <CategoryIcon icon={goalIcon} tone="purple" size="sm" />
          <View className="flex-1 gap-0.5">
            <Typography.Paragraph
              type="body-sm"
              truncate
              style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
            >
              {title}
            </Typography.Paragraph>
          </View>
        </View>
        <View className="flex-row items-center gap-1">
          <RbcChip
            label={isComplete ? "Reached" : `${percent}%`}
            tone={isComplete ? "success" : "accent"}
          />
          {onMenuPress ? (
            <RbcIconButton
              accessibilityLabel={`Actions for ${title}`}
              tone="ghost"
              size="sm"
              onPress={onMenuPress}
              icon={<MoreVertical size={20} color={accentColor} />}
            />
          ) : null}
        </View>
      </View>
      {targetDateLabel ? (
        <Typography.Paragraph type="body-xs" color="muted">
          Target {formatTargetDate(targetDateLabel)}
        </Typography.Paragraph>
      ) : null}

      <View className="flex-row items-baseline justify-between gap-2">
        <CurrencyText centavos={savedCentavos} hidden={hideAmounts} size="lg" />
        <Typography.Paragraph type="body-xs" color="muted">
          Goal {formatCentavos(targetCentavos, { hidden: hideAmounts })}
        </Typography.Paragraph>
      </View>

      <RbcProgressBar
        percent={percent}
        tone={isComplete ? "success" : "accent"}
        accessibilityLabel={`${title} savings ${percent}% complete`}
      />

      {onContributePress ? (
        <RbcButton
          label={isComplete ? "Add to goal" : "Add savings"}
          variant="secondary"
          size="sm"
          className="w-full"
          onPress={onContributePress}
        />
      ) : null}
    </RbcCard>
  );
}

function formatTargetDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
